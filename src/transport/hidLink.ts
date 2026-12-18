/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * transport/hidLink.ts — HID 物理/虚拟传输层（只发收 64B 帧与报错误，严禁 import 任何 UI）
 */

import {
  FRAME_SIZE,
  ProtocolError,
  RSP_HEAD,
  i16LE,
  i32LE,
  pad64,
  readF32LE,
  readI16LE,
  readI32LE,
  readS8,
  readU16LE,
  readU32LE,
  u16LE,
  u32LE,
  validateResponse,
} from '../core/frames';
import {
  DspData,
  createDefaultDspData,
  createDefaultModel,
} from '../core/model';
import {
  GAIN_0DB_REF,
  eqDbToWire,
  noiseGateDbToWire,
  qToWire,
  wireToEqDb,
  wireToNoiseGateDb,
  wireToQ,
} from '../core/units';

export const ACME_VID = 0x0a67;
export const ACME_PIDS = new Set([0x30a2, 0x8f52]);

export interface HidDeviceEntry {
  id: string;
  vid: number;
  pid: number;
  productName: string;
  path: string;
  usagePage: number;
  kind: 'webhid' | 'virtual';
  displayLabel: string;
  rawDevice?: unknown;
}

export type FrameLogDirection = 'TX' | 'RX' | 'ERR';
export type FrameLogger = (dir: FrameLogDirection, data: Uint8Array, note: string) => void;
export type FaultMode = 'none' | 'batch_eq_fail' | 'write_busy' | 'unsupported_fd';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function writeAscii(buf: Uint8Array, offset: number, text: string, maxLen: number): void {
  for (let i = 0; i < Math.min(text.length, maxLen); i++) {
    buf[offset + i] = text.charCodeAt(i) & 0xff;
  }
}

function writeF32LE(buf: Uint8Array, offset: number, val: number): void {
  new DataView(buf.buffer, buf.byteOffset, buf.byteLength).setFloat32(offset, val, true);
}

/**
 * 完整 64 字节 ACME DSP 协议固件模拟器（严格按 §5.1–§5.5 字节布局构造 0x11 应答帧）
 */
class VirtualDspFirmware {
  private scenarios: Record<number, DspData> = {};
  private currentScenario = 1;
  private faultMode: FaultMode = 'none';
  private busyOnceFlag = false;

  constructor() {
    for (let s = 1; s <= 6; s++) {
      const data = createDefaultDspData(createDefaultModel(31));
      data.scenario = s;
      // 让不同场景有一点辨识度
      if (s === 2) {
        data.channels[0].eq[1].gain = 4.5;
        data.channels[7].gain = 3600;
      } else if (s === 3) {
        data.channels[0].eq[16].gain = 3.0;
      }
      this.scenarios[s] = data;
    }
  }

  setFaultMode(mode: FaultMode): void {
    this.faultMode = mode;
    this.busyOnceFlag = mode === 'write_busy';
  }

  getFaultMode(): FaultMode {
    return this.faultMode;
  }

  private get state(): DspData {
    return this.scenarios[this.currentScenario] ?? this.scenarios[1];
  }

  private errorRsp(op: number, subCmd: number, errCode: number): Uint8Array {
    const rsp = new Uint8Array(FRAME_SIZE);
    rsp[0] = RSP_HEAD;
    rsp[1] = (op & 0x0f) | 0x80;
    rsp[2] = 0x02;
    rsp[3] = subCmd & 0xff;
    rsp[7] = errCode & 0xff;
    return rsp;
  }

  private okRsp(op: number, lenCode: number, subCmd: number, payload: number[] = []): Uint8Array {
    const bytes = [RSP_HEAD, op & 0x0f, lenCode & 0xff, subCmd & 0xff, ...payload];
    return pad64(bytes);
  }

  processFrame(req: Uint8Array): Uint8Array {
    const op = req[1];
    const lenCode = req[2];
    const subCmd = req[3];

    // 故障注入测试
    if (this.faultMode === 'unsupported_fd' && op === 0x00 && subCmd === 0x03) {
      return this.errorRsp(op, subCmd, 0xfd);
    }
    if (this.faultMode === 'write_busy' && op === 0x00 && this.busyOnceFlag) {
      this.busyOnceFlag = false;
      return this.errorRsp(op, subCmd, 0xff);
    }
    if (this.faultMode === 'batch_eq_fail' && op === 0x02 && subCmd === 0x03) {
      return this.errorRsp(op, subCmd, 0xfe);
    }

    // 1. 批量读 op=0x03
    if (op === 0x03) {
      if (subCmd === 0x04) {
        // 版本帧
        const rsp = this.okRsp(0x03, 0x00, 0x04);
        rsp[4] = 0x16;
        writeAscii(rsp, 5, 'ACME', 8);
        writeAscii(rsp, 13, '01', 2);
        writeAscii(rsp, 15, 'MOS-DSP-Pro9', 12);
        writeAscii(rsp, 27, 'AKM7738', 8);
        writeAscii(rsp, 35, 'FW15.2.08', 12);
        writeAscii(rsp, 47, 'BT5.3-LDAC', 12);
        return rsp;
      }
      if (subCmd === 0x05) {
        // 工厂配置帧 (8入/8出/10入示例)
        const rsp = this.okRsp(0x03, 0x00, 0x05);
        for (let i = 0; i < 10; i++) rsp[4 + i] = i;
        for (let i = 10; i < 22; i++) rsp[4 + i] = 0xff;
        // [26:] 输入映射：BT_L..SPDIF_R(6) + high_n(8) + low_n(8)
        rsp[26] = 6; rsp[27] = 7; rsp[28] = 8; rsp[29] = 9; rsp[30] = 0xff; rsp[31] = 0xff;
        for (let i = 0; i < 4; i++) rsp[32 + i] = i;
        for (let i = 4; i < 8; i++) rsp[32 + i] = 0xff;
        rsp[40] = 4; rsp[41] = 5;
        for (let i = 2; i < 8; i++) rsp[40 + i] = 0xff;
        // mapEnd = 26+6+8+8 = 48
        rsp[48] = 8; // outCount = 8
        rsp[49] = 70; // bt_volume
        rsp[53] = 0xff; rsp[54] = 0xff; // otg_l/r
        rsp[56] = 0xeb; rsp[57] = 0xeb;
        return rsp;
      }
      if (subCmd === 0x06) {
        // 环境整帧 (off = 4)
        const env = this.state.env;
        const rsp = this.okRsp(0x03, 0x00, 0x06);
        const off = 4;
        rsp[off + 0] = env.defaultSource & 0xff;
        rsp[off + 1] = env.auxSource & 0xff;
        rsp[off + 2] = noiseGateDbToWire(env.noiseGate);
        rsp[off + 3] = env.totalVolume & 0xff;
        rsp[off + 4] = env.btDefaultVolume & 0xff;
        rsp[off + 5] = env.volHigh & 0xff;
        rsp[off + 6] = env.volLow & 0xff;
        rsp[off + 7] = env.volBt & 0xff;
        rsp[off + 8] = env.volUsb & 0xff;
        rsp[off + 9] = env.volSpdif & 0xff;
        rsp[off + 10] = env.volSub & 0xff;
        rsp[off + 11] = env.mainSourceDec & 0xff;
        for (let i = 0; i < 8; i++) {
          rsp[off + 12 + i] = (this.state.channels[i]?.outType ?? 6) & 0xff;
        }
        rsp[31] = env.bootVoiceDelay & 0xff;
        const pwmB = u16LE(env.pwm);
        rsp[32] = pwmB[0]; rsp[33] = pwmB[1];
        const attB = u16LE(env.noiseAttachMs);
        rsp[34] = attB[0]; rsp[35] = attB[1];
        const detB = u16LE(env.noiseDetachMs);
        rsp[36] = detB[0]; rsp[37] = detB[1];
        rsp[38] = env.otgVolume & 0xff;
        return rsp;
      }
      if (subCmd === 0x02) {
        // 通道页 (4路/页，每路14字节)
        const page = req[4];
        const rsp = this.okRsp(0x03, 0x00, 0x02);
        for (let slot = 0; slot < 4; slot++) {
          const ch = page * 4 + slot;
          const chData = this.state.channels[ch];
          if (!chData) break;
          const n = 4 + slot * 14;
          rsp[n] = ch;
          rsp[n + 1] = chData.pan >= 0 ? 1 : 0;
          rsp[n + 2] = chData.through ? 1 : 0;
          const d = u16LE(chData.delay);
          rsp[n + 3] = d[0]; rsp[n + 4] = d[1];
          rsp[n + 5] = chData.hpf.type & 0xff;
          const hf = u16LE(chData.hpf.freq);
          rsp[n + 6] = hf[0]; rsp[n + 7] = hf[1];
          rsp[n + 8] = chData.hpf.slope & 0xff;
          rsp[n + 9] = chData.lpf.type & 0xff;
          const lf = u16LE(chData.lpf.freq);
          rsp[n + 10] = lf[0]; rsp[n + 11] = lf[1];
          rsp[n + 12] = chData.lpf.slope & 0xff;
          rsp[n + 13] = chData.mute ? 0 : 1;
        }
        return rsp;
      }
      if (subCmd === 0x03) {
        // EQ 页 (11段/页，[7]起每段5字节: freq(2) q(1) gain(2,i16))
        const ch = req[4];
        const page = req[5];
        const rsp = this.okRsp(0x03, 0x00, 0x03);
        rsp[4] = ch; rsp[5] = page;
        const eq = this.state.channels[ch]?.eq ?? [];
        for (let i = 0; i < 11; i++) {
          const b = eq[page * 11 + i];
          if (!b) break;
          const off = 7 + i * 5;
          const fB = u16LE(b.freq);
          const gB = i16LE(eqDbToWire(b.gain));
          rsp[off] = fB[0]; rsp[off + 1] = fB[1];
          rsp[off + 2] = qToWire(b.q);
          rsp[off + 3] = gB[0]; rsp[off + 4] = gB[1];
        }
        return rsp;
      }
      if (subCmd === 0x01) {
        // 混音页 (3路/页，[5]起每路 1 + inCount 字节)
        const page = req[4];
        const inCount = this.state.model.inCount;
        const rsp = this.okRsp(0x03, 0x00, 0x01);
        const stride = 1 + inCount;
        for (let slot = 0; slot < 3; slot++) {
          const outCh = page * 3 + slot;
          const row = this.state.mix[outCh];
          if (!row) break;
          const off = 5 + slot * stride;
          if (off + stride > FRAME_SIZE) break;
          rsp[off] = outCh;
          for (let j = 0; j < inCount; j++) {
            rsp[off + 1 + j] = Math.round(((row[j] ?? 0) / GAIN_0DB_REF) * 255) & 0xff;
          }
        }
        return rsp;
      }
    }

    // 2. 单点读 op=0x01
    if (op === 0x01) {
      if (subCmd === 0x0b) {
        return this.okRsp(0x01, 0x02, 0x0b, [this.state.env.totalVolume & 0xff]);
      }
      if (subCmd === 0x11) {
        return this.okRsp(0x01, 0x02, 0x11, i32LE(this.currentScenario));
      }
      if (subCmd === 0x0a && req[4] === 0x10) {
        return this.okRsp(0x01, 0x02, 0x0a, [0x10, this.state.lineIn & 0xff]);
      }
      if (subCmd === 0x14) {
        return this.okRsp(0x01, 0x02, 0x14, i32LE(Math.abs(this.state.env.noiseGate)));
      }
      if (subCmd === 0x70) {
        const rsp = this.okRsp(0x01, 0x02, 0x70);
        writeAscii(rsp, 4, this.state.model.btVersion, 16);
        return rsp;
      }
      if (subCmd === 0x10) {
        let mask = 0;
        for (let i = 0; i < 8; i++) {
          if (this.state.channels[i]?.through) mask |= 1 << i;
        }
        return this.okRsp(0x01, 0x02, 0x10, [mask & 0xff]);
      }
      if (subCmd === 0x01) {
        const ch = readU32LE(req, 4);
        return this.okRsp(0x01, 0x02, 0x01, [...u32LE(ch), ...u32LE(this.state.channels[ch]?.gain ?? GAIN_0DB_REF)]);
      }
      if (subCmd === 0x02) {
        const ch = readU32LE(req, 4);
        return this.okRsp(0x01, 0x02, 0x02, [...u32LE(ch), ...i32LE(this.state.channels[ch]?.pan ?? 0)]);
      }
      if (subCmd === 0x03) {
        const ch = readU32LE(req, 4);
        return this.okRsp(0x01, 0x02, 0x03, [...u32LE(ch), ...u32LE(this.state.channels[ch]?.delay ?? 0)]);
      }
      if (subCmd === 0x04) {
        const ch = readU32LE(req, 4);
        const m = this.state.channels[ch]?.mute ? 0 : 1;
        return this.okRsp(0x01, 0x02, 0x04, [...u32LE(ch), ...u32LE(m)]);
      }
      if (lenCode === 0x04 && subCmd === 0x29) {
        const ch = req[4];
        const hpf = this.state.channels[ch]?.hpf ?? { type: 4, freq: 80, slope: 4 };
        const rsp = this.okRsp(0x01, 0x04, 0x29);
        rsp[4] = ch;
        const fB = u16LE(hpf.freq);
        rsp[6] = fB[0]; rsp[7] = fB[1];
        writeF32LE(rsp, 8, hpf.type);
        writeF32LE(rsp, 16, hpf.slope);
        return rsp;
      }
      if (lenCode === 0x04 && subCmd === 0x28) {
        const ch = req[4];
        const lpf = this.state.channels[ch]?.lpf ?? { type: 5, freq: 20000, slope: 0 };
        const rsp = this.okRsp(0x01, 0x04, 0x28);
        rsp[4] = ch;
        writeF32LE(rsp, 8, lpf.type);
        writeF32LE(rsp, 12, lpf.freq);
        writeF32LE(rsp, 16, lpf.slope);
        return rsp;
      }
      if (lenCode === 0x04) {
        // EQ 单段读: 51 01 04 band ch → q=[5] freq=[6:8] gain=[8:10]
        const band = subCmd;
        const ch = req[4];
        const b = this.state.channels[ch]?.eq[band] ?? { freq: 1000, q: 1.4, gain: 0 };
        const rsp = this.okRsp(0x01, 0x04, band);
        rsp[4] = ch;
        rsp[5] = qToWire(b.q);
        const fB = u16LE(b.freq);
        rsp[6] = fB[0]; rsp[7] = fB[1];
        const gB = i16LE(eqDbToWire(b.gain));
        rsp[8] = gB[0]; rsp[9] = gB[1];
        return rsp;
      }
    }

    // 3. 批量写 op=0x02
    if (op === 0x02) {
      if (subCmd === 0x03) {
        const ch = req[4];
        const page = req[5];
        const cnt = req[6];
        const eq = this.state.channels[ch]?.eq;
        if (eq) {
          for (let i = 0; i < cnt; i++) {
            const off = 7 + i * 5;
            const bandIdx = page * 11 + i;
            if (bandIdx < eq.length) {
              eq[bandIdx] = {
                freq: readU16LE(req, off),
                q: wireToQ(req[off + 2]),
                gain: wireToEqDb(readI16LE(req, off + 3)),
              };
            }
          }
        }
        return this.okRsp(0x02, 0x00, 0x03);
      }
      if (subCmd === 0x10) {
        for (let i = 0; i < 8; i++) {
          if (this.state.channels[i]) {
            this.state.channels[i].through = req[4 + i] !== 0;
          }
        }
        return this.okRsp(0x02, 0x00, 0x10);
      }
    }

    // 4. 写命令 op=0x00
    if (op === 0x00) {
      if (lenCode === 0x04 && subCmd === 0x29) {
        const ch = req[4];
        if (this.state.channels[ch]) {
          this.state.channels[ch].hpf = {
            type: readU32LE(req, 8),
            freq: readU32LE(req, 12),
            slope: readU32LE(req, 16),
          };
        }
        return this.okRsp(0x00, 0x04, 0x29);
      }
      if (lenCode === 0x04 && subCmd === 0x28) {
        const ch = req[4];
        if (this.state.channels[ch]) {
          this.state.channels[ch].lpf = {
            type: readU32LE(req, 8),
            freq: readU32LE(req, 12),
            slope: readU32LE(req, 16),
          };
        }
        return this.okRsp(0x00, 0x04, 0x28);
      }
      if (lenCode === 0x04) {
        // EQ 单段写: band=subCmd, ch=req[4], q=req[5], freq=[6:8], gain=[8:10]
        const band = subCmd;
        const ch = req[4];
        if (this.state.channels[ch]?.eq[band]) {
          this.state.channels[ch].eq[band] = {
            q: wireToQ(req[5]),
            freq: readU16LE(req, 6),
            gain: wireToEqDb(readI16LE(req, 8)),
          };
        }
        return this.okRsp(0x00, 0x04, band);
      }
      if (subCmd === 0x01) {
        const ch = readU32LE(req, 4);
        const gain = readU32LE(req, 8);
        if (this.state.channels[ch]) this.state.channels[ch].gain = Math.min(GAIN_0DB_REF, gain);
        return this.okRsp(0x00, 0x02, 0x01);
      }
      if (subCmd === 0x02) {
        const ch = readU32LE(req, 4);
        const pan = readI32LE(req, 8);
        if (this.state.channels[ch]) this.state.channels[ch].pan = pan;
        return this.okRsp(0x00, 0x02, 0x02);
      }
      if (subCmd === 0x03) {
        const ch = readU32LE(req, 4);
        const samples = readU32LE(req, 8);
        if (this.state.channels[ch]) this.state.channels[ch].delay = samples;
        return this.okRsp(0x00, 0x02, 0x03);
      }
      if (subCmd === 0x04) {
        const ch = readU32LE(req, 4);
        if (this.state.channels[ch]) this.state.channels[ch].mute = req[8] === 0;
        return this.okRsp(0x00, 0x02, 0x04);
      }
      if (subCmd === 0x10) {
        const ch = readU32LE(req, 4);
        if (this.state.channels[ch]) this.state.channels[ch].through = req[8] !== 0;
        return this.okRsp(0x00, 0x02, 0x10);
      }
      if (subCmd === 0x0d) {
        const ch = req[4];
        const type = req[5];
        if (this.state.channels[ch]) this.state.channels[ch].outType = type;
        return this.okRsp(0x00, 0x02, 0x0d);
      }
      if (subCmd === 0x0b) {
        this.state.env.totalVolume = Math.min(100, readU16LE(req, 4));
        return this.okRsp(0x00, 0x02, 0x0b);
      }
      if (subCmd === 0x05) {
        const src = req[4];
        const val = Math.min(100, readU16LE(req, 5));
        if (src === 0) this.state.env.volHigh = val;
        if (src === 1) this.state.env.otgVolume = val;
        if (src === 3) this.state.env.volLow = val;
        if (src === 4) this.state.env.volBt = val;
        if (src === 5) this.state.env.volUsb = val;
        if (src === 6) this.state.env.volSpdif = val;
        if (src === 9) this.state.env.volSub = val;
        return this.okRsp(0x00, 0x02, 0x05);
      }
      if (subCmd === 0x0a) {
        const kind = req[4];
        const val = readS8(req, 5);
        if (kind === 0x10) this.state.env.defaultSource = val;
        else this.state.lineIn = val;
        return this.okRsp(0x00, 0x02, 0x0a);
      }
      if (subCmd === 0x1e) {
        this.state.env.noiseGate = wireToNoiseGateDb(req[4]);
        return this.okRsp(0x00, 0x02, 0x1e);
      }
      if (subCmd === 0x2a) {
        this.state.env.noiseAttachMs = readU16LE(req, 4);
        this.state.env.noiseDetachMs = readU16LE(req, 6);
        return this.okRsp(0x00, 0x02, 0x2a);
      }
      if (subCmd === 0x1c) {
        this.state.env.pwm = readU32LE(req, 4);
        return this.okRsp(0x00, 0x02, 0x1c);
      }
      if (subCmd === 0x27) {
        this.state.env.mainSourceDec = req[4];
        return this.okRsp(0x00, 0x02, 0x27);
      }
      if (subCmd === 0x1a) {
        this.state.env.bootVoiceDelay = req[4];
        return this.okRsp(0x00, 0x02, 0x1a);
      }
      if (subCmd === 0x06) {
        const inCh = readU16LE(req, 4);
        const outCh = readU16LE(req, 6);
        const gain = readU32LE(req, 8);
        if (this.state.mix[outCh] && inCh < this.state.mix[outCh].length) {
          this.state.mix[outCh][inCh] = Math.min(GAIN_0DB_REF, gain);
        }
        return this.okRsp(0x00, 0x02, 0x06);
      }
      if (subCmd === 0x14) {
        const target = Math.max(1, Math.min(6, readU32LE(req, 4)));
        const copy = JSON.parse(JSON.stringify(this.state)) as DspData;
        copy.scenario = target;
        this.scenarios[target] = copy;
        return this.okRsp(0x00, 0x02, 0x14);
      }
      if (subCmd === 0x11) {
        const target = Math.max(1, Math.min(6, readU32LE(req, 4)));
        this.currentScenario = target;
        return this.okRsp(0x00, 0x02, 0x11);
      }
    }

    return this.okRsp(op, lenCode, subCmd);
  }
}

export class HidLink {
  private logger: FrameLogger | null = null;
  private virtualFirmware = new VirtualDspFirmware();
  private activeEntry: HidDeviceEntry | null = null;
  private webHidDevice: any = null;
  private openFlag = false;
  private pendingReadResolve: ((data: Uint8Array) => void) | null = null;

  setLogger(logger: FrameLogger | null): void {
    this.logger = logger;
  }

  setFaultMode(mode: FaultMode): void {
    this.virtualFirmware.setFaultMode(mode);
  }

  getFaultMode(): FaultMode {
    return this.virtualFirmware.getFaultMode();
  }

  isOpen(): boolean {
    return this.openFlag;
  }

  getCurrentEntry(): HidDeviceEntry | null {
    return this.activeEntry;
  }

  private emitLog(dir: FrameLogDirection, data: Uint8Array, note: string): void {
    if (this.logger) {
      this.logger(dir, data, note);
    }
  }

  /**
   * 枚举设备 (§4.1 #1)：先筛 VID=0x0A67 & PID∈{0x30A2,0x8F52}，为空则退回同 VID 全部 + 内置虚拟 DSP 仿真器
   */
  async enumerate(): Promise<HidDeviceEntry[]> {
    const entries: HidDeviceEntry[] = [];

    if (typeof navigator !== 'undefined' && 'hid' in navigator) {
      try {
        const hidApi = (navigator as unknown as { hid: { getDevices: () => Promise<any[]> } }).hid;
        const devs = await hidApi.getDevices();
        const filtered = devs.filter(
          (d) => d.vendorId === ACME_VID && ACME_PIDS.has(d.productId)
        );
        const list = filtered.length > 0 ? filtered : devs.filter((d) => d.vendorId === ACME_VID);
        list.forEach((d, idx) => {
          const usagePage = d.collections?.[0]?.usagePage ?? 0xff01;
          const path = `webhid://0A67:${d.productId.toString(16).toUpperCase()}/${idx}@${usagePage.toString(16).toUpperCase()}`;
          entries.push({
            id: path,
            vid: d.vendorId,
            pid: d.productId,
            productName: d.productName || 'ACME DSP USB HID',
            path,
            usagePage,
            kind: 'webhid',
            rawDevice: d,
            displayLabel: `VID=0A67 PID=${d.productId.toString(16).toUpperCase().padStart(4, '0')} ${d.productName || 'ACME DSP'} | ${path}`,
          });
        });
      } catch {
        // 浏览器禁用或无权限时忽略，回退虚拟设备
      }
    }

    // 始终提供双虚拟接口以真实演示 §4.1 #1 的双 HID 接口握手筛选语义
    entries.push({
      id: 'sim://0A67:30A2/if0@FF01',
      vid: ACME_VID,
      pid: 0x30a2,
      productName: 'MelodyOS DSP-Pro900 (仿真HID)',
      path: 'sim://0A67:30A2/if0@FF01',
      usagePage: 0xff01,
      kind: 'virtual',
      displayLabel: 'VID=0A67 PID=30A2 MelodyOS DSP-Pro900 (仿真HID) | sim://0A67:30A2/if0@FF01',
    });

    entries.push({
      id: 'sim://0A67:8F52/if1@FF00',
      vid: ACME_VID,
      pid: 0x8f52,
      productName: 'ACME CarDSP-8x10 (仿真HID)',
      path: 'sim://0A67:8F52/if1@FF00',
      usagePage: 0xff00,
      kind: 'virtual',
      displayLabel: 'VID=0A67 PID=8F52 ACME CarDSP-8x10 (仿真HID) | sim://0A67:8F52/if1@FF00',
    });

    return entries;
  }

  /**
   * 浏览器请求授权真实 USB HID 设备
   */
  async requestBrowserHidPermission(): Promise<HidDeviceEntry[]> {
    if (typeof navigator === 'undefined' || !('hid' in navigator)) {
      throw new Error('当前浏览器不支持 WebHID，请使用桌面版 Chrome/Edge 或仿真设备');
    }
    const hidApi = (navigator as unknown as {
      hid: { requestDevice: (opts: { filters: Array<{ vendorId: number }> }) => Promise<any[]> };
    }).hid;
    await hidApi.requestDevice({ filters: [{ vendorId: ACME_VID }] });
    return this.enumerate();
  }

  async open(entryOrPath: HidDeviceEntry | string, allEntries: HidDeviceEntry[] = []): Promise<HidDeviceEntry> {
    await this.close();
    const entry =
      typeof entryOrPath === 'string'
        ? allEntries.find((e) => e.path === entryOrPath || e.displayLabel.includes(entryOrPath)) ?? {
            id: entryOrPath,
            vid: ACME_VID,
            pid: 0x30a2,
            productName: '自定义路径设备',
            path: entryOrPath,
            usagePage: 0xff01,
            kind: 'virtual' as const,
            displayLabel: entryOrPath,
          }
        : entryOrPath;

    if (entry.kind === 'webhid' && entry.rawDevice) {
      const dev = entry.rawDevice as any;
      if (!dev.opened) {
        await dev.open();
      }
      dev.oninputreport = (event: any) => {
        const bytes = new Uint8Array(event.data.buffer);
        if (this.pendingReadResolve) {
          const res = this.pendingReadResolve;
          this.pendingReadResolve = null;
          res(bytes);
        }
      };
      this.webHidDevice = dev;
    }

    this.activeEntry = entry;
    this.openFlag = true;
    return entry;
  }

  async close(): Promise<void> {
    if (this.webHidDevice) {
      try {
        if (this.webHidDevice.opened) {
          await this.webHidDevice.close();
        }
      } catch {
        // ignore
      }
      this.webHidDevice = null;
    }
    this.pendingReadResolve = null;
    this.activeEntry = null;
    this.openFlag = false;
  }

  private async exchangeRaw(frame: Uint8Array, timeoutMs: number): Promise<Uint8Array> {
    if (!this.openFlag || !this.activeEntry) {
      throw new ProtocolError('设备未连接或已断开', 0xfe, '传输层');
    }

    if (this.activeEntry.kind === 'webhid' && this.webHidDevice) {
      const waitReply = new Promise<Uint8Array>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.pendingReadResolve = null;
          reject(new ProtocolError(`HID 读取超时 (${timeoutMs}ms)`, 0xff, 'HID超时'));
        }, timeoutMs);
        this.pendingReadResolve = (bytes) => {
          clearTimeout(timer);
          resolve(pad64(Array.from(bytes)));
        };
      });
      await this.webHidDevice.sendReport(0, frame);
      return waitReply;
    }

    // 虚拟固件仿真时延 (4ms，保证 174 帧写入全部平滑推进且可取消/有真实进度)
    await sleep(4);
    return this.virtualFirmware.processFrame(frame);
  }

  async send(frame: Uint8Array, subCmdName: string): Promise<void> {
    const padded = pad64(Array.from(frame));
    this.emitLog('TX', padded, `${subCmdName} (无回读)`);
    await this.exchangeRaw(padded, 250);
    await sleep(30);
  }

  /**
   * 统一事务请求 (§5.1–§5.2)：retries=2 (最多3次)，遇 0xFF 忙等 100ms 重试，检查错误位
   */
  async request(
    frame: Uint8Array,
    subCmdName: string,
    retries = 2,
    timeoutMs = 250
  ): Promise<Uint8Array> {
    const padded = pad64(Array.from(frame));
    let lastErr: Error | null = null;

    for (let attempt = 0; attempt <= retries; attempt++) {
      this.emitLog('TX', padded, attempt > 0 ? `${subCmdName} (重试#${attempt})` : subCmdName);
      try {
        const rsp = await this.exchangeRaw(padded, timeoutMs);
        this.emitLog('RX', rsp, subCmdName);
        validateResponse(rsp, subCmdName);
        await sleep(12);
        return rsp;
      } catch (err) {
        lastErr = err as Error;
        this.emitLog('ERR', padded, `${subCmdName}: ${lastErr.message}`);
        if (err instanceof ProtocolError && err.code === 0xff && attempt < retries) {
          await sleep(100);
          continue;
        }
        if (attempt >= retries) {
          throw lastErr;
        }
      }
    }

    throw lastErr ?? new ProtocolError(`${subCmdName}: 请求失败`, 0xfe, subCmdName);
  }
}
