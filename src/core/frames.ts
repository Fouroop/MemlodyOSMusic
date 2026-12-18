/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * core/frames.ts — 纯协议帧构造器（64字节定长）与应答解析器（纯函数，无 IO/UI 依赖）
 */

import {
  ChannelData,
  DspModel,
  EnvData,
  EqBand,
  createDefaultChannel,
  createDefaultEnv,
  createDefaultModel,
} from './model';
import {
  GAIN_0DB_REF,
  OUT_TYPE_SET,
  wireToEqDb,
  wireToNoiseGateDb,
  wireToQ,
} from './units';

export const FRAME_SIZE = 64;
export const REQ_HEAD = 0x51;
export const RSP_HEAD = 0x11;

export const ERR_CODE_MAP: Record<number, string> = {
  0xfd: 'FD 不支持该命令',
  0xfe: 'FE 写入失败',
  0xfc: 'FC 写入失败',
  0xff: 'FF 设备忙',
  0xfa: 'FA 参数越界',
  0xfb: 'FB 编号越界',
  0xf1: 'F1 帧长度错误',
};

export class ProtocolError extends Error {
  readonly code: number;
  readonly subCmd: string;
  constructor(message: string, code = 0, subCmd = '') {
    super(message);
    this.name = 'ProtocolError';
    this.code = code;
    this.subCmd = subCmd;
  }
}

// ---------------- 字节读写辅助 ----------------

export function pad64(bytes: number[]): Uint8Array {
  const out = new Uint8Array(FRAME_SIZE);
  for (let i = 0; i < Math.min(bytes.length, FRAME_SIZE); i++) {
    out[i] = bytes[i] & 0xff;
  }
  return out;
}

export function buildFrame(
  op: number,
  lenCode: number,
  subCmd: number,
  payload: number[] = [],
  appendTail = false
): Uint8Array {
  const raw = [REQ_HEAD, op & 0xff, lenCode & 0xff, subCmd & 0xff, ...payload];
  if (appendTail) {
    raw.push(0xeb, 0xeb);
  }
  return pad64(raw);
}

export function u16LE(v: number): number[] {
  const n = Math.trunc(v) & 0xffff;
  return [n & 0xff, (n >> 8) & 0xff];
}

export function i16LE(v: number): number[] {
  const buf = new ArrayBuffer(2);
  new DataView(buf).setInt16(0, Math.trunc(v), true);
  return Array.from(new Uint8Array(buf));
}

export function u32LE(v: number): number[] {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setUint32(0, Math.trunc(v) >>> 0, true);
  return Array.from(new Uint8Array(buf));
}

export function i32LE(v: number): number[] {
  const buf = new ArrayBuffer(4);
  new DataView(buf).setInt32(0, Math.trunc(v), true);
  return Array.from(new Uint8Array(buf));
}

export function readU16LE(buf: Uint8Array, offset: number): number {
  if (offset + 2 > buf.length) return 0;
  return new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint16(offset, true);
}

export function readI16LE(buf: Uint8Array, offset: number): number {
  if (offset + 2 > buf.length) return 0;
  return new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getInt16(offset, true);
}

export function readU32LE(buf: Uint8Array, offset: number): number {
  if (offset + 4 > buf.length) return 0;
  return new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getUint32(offset, true);
}

export function readI32LE(buf: Uint8Array, offset: number): number {
  if (offset + 4 > buf.length) return 0;
  return new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getInt32(offset, true);
}

export function readS8(buf: Uint8Array, offset: number): number {
  if (offset >= buf.length) return 0;
  const v = buf[offset];
  return v > 127 ? v - 256 : v;
}

export function readF32LE(buf: Uint8Array, offset: number): number {
  if (offset + 4 > buf.length) return 0;
  return new DataView(buf.buffer, buf.byteOffset, buf.byteLength).getFloat32(offset, true);
}

export function stripTailEBEB(buf: Uint8Array): Uint8Array {
  for (let i = 4; i < buf.length - 1; i++) {
    if (buf[i] === 0xeb && buf[i + 1] === 0xeb) {
      return buf.slice(0, i);
    }
  }
  return buf;
}

export function readAsciiClean(buf: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < Math.min(end, buf.length); i++) {
    const c = buf[i];
    // ASCII 可打印字母/数字/连字符/点/下划线
    if (
      (c >= 48 && c <= 57) ||
      (c >= 65 && c <= 90) ||
      (c >= 97 && c <= 122) ||
      c === 45 ||
      c === 46 ||
      c === 95
    ) {
      out += String.fromCharCode(c);
    } else {
      break;
    }
  }
  return out;
}

/**
 * 应答帧合法性与错误码检查 (§5.2)
 */
export function validateResponse(rsp: Uint8Array, subCmdName = ''): Uint8Array {
  if (!rsp || rsp.length < 8) {
    throw new ProtocolError(`应答长度不足 (${rsp?.length ?? 0}B)`, 0xf1, subCmdName);
  }
  if (rsp[0] !== RSP_HEAD) {
    throw new ProtocolError(
      `非法应答帧头 0x${rsp[0].toString(16).toUpperCase()}`,
      0xf1,
      subCmdName
    );
  }
  if ((rsp[1] & 0xf0) !== 0) {
    const errCode = rsp[7];
    const desc = ERR_CODE_MAP[errCode] ?? `0x${errCode.toString(16).toUpperCase()} 未知错误`;
    throw new ProtocolError(`${subCmdName ? subCmdName + ': ' : ''}${desc}`, errCode, subCmdName);
  }
  return rsp;
}

// ---------------- 解析器 (§5.3) ----------------

export function parseVersionFrame(rsp: Uint8Array): Partial<DspModel> {
  validateResponse(rsp, '版本帧');
  const protoByte = rsp[4];
  const major = (protoByte >> 4) & 0x0f;
  const minor = protoByte & 0x0f;
  const protocolStr = protoByte === 0x16 ? 'V1.6' : `V${major}.${minor}`;
  const customerPrefix = readAsciiClean(rsp, 5, 13) || 'ACME';
  const customerId = readAsciiClean(rsp, 13, 15) || `${rsp[13].toString(16).padStart(2, '0')}`;
  const customerModel = readAsciiClean(rsp, 15, 27) || 'MOS-DSP';
  const hwModel = readAsciiClean(rsp, 27, 35) || 'DSP-HW';
  const firmware = readAsciiClean(rsp, 35, 47) || 'FW-1.0';
  const btVersion = readAsciiClean(rsp, 47, 59) || 'BT5.0';

  return {
    protocol: protoByte,
    protocolStr,
    customerPrefix,
    customerId,
    customerModel,
    hwModel,
    firmware,
    btVersion,
    display: customerModel,
    rawVersion: Array.from(rsp),
  };
}

export function parseFactoryFrame(rsp: Uint8Array, eqCount: number): Partial<DspModel> {
  validateResponse(rsp, '工厂配置帧');
  const clean = stripTailEBEB(rsp);
  const isSmall = clean.length < 50;
  const highN = isSmall ? 8 : 12;
  const lowN = isSmall ? 8 : 12;

  let maxIdx = 0;
  for (let i = 4; i < Math.min(26, clean.length); i++) {
    const v = readS8(clean, i);
    if (v >= 0 && v < 32 && v > maxIdx) maxIdx = v;
  }
  const inCount = Math.max(2, Math.min(16, maxIdx + 1));

  // 读取 outCount（位于输入映射表之后，若未填充则默认为 8）
  const mapEnd = 26 + 6 + highN + lowN;
  const outRaw = mapEnd < clean.length ? clean[mapEnd] : 8;
  const outCount = outRaw > 0 && outRaw <= 16 ? outRaw : 8;

  const mapLabels = [
    'BT_L', 'BT_R', 'USB_L', 'USB_R', 'SPDIF_L', 'SPDIF_R',
    ...Array.from({ length: highN }, (_, i) => `HIGH_${i + 1}`),
    ...Array.from({ length: lowN }, (_, i) => `LOW_${i + 1}`),
  ];
  const inputMap: Record<string, number> = {};
  for (let i = 0; i < mapLabels.length; i++) {
    const idx = 26 + i;
    inputMap[mapLabels[i]] = idx < clean.length ? readS8(clean, idx) : -1;
  }
  const otgLIdx = mapEnd + 5;
  const otgRIdx = mapEnd + 6;
  inputMap['OTG_L'] = otgLIdx < clean.length ? readS8(clean, otgLIdx) : -1;
  inputMap['OTG_R'] = otgRIdx < clean.length ? readS8(clean, otgRIdx) : -1;

  return {
    inCount,
    outCount,
    eqCount,
    highN,
    lowN,
    otg: inputMap['OTG_L'] >= 0 ? 1 : 0,
    inputMap,
    rawFactory: Array.from(rsp),
  };
}

/**
 * 容错双偏移环境整帧解析 (先试 off=4, 再试 off=3)
 */
export function parseEnvFrame(rsp: Uint8Array, outCount: number): EnvData {
  validateResponse(rsp, '环境整帧');
  const tryOffset = (off: number): EnvData | null => {
    if (off + 12 + outCount > rsp.length) return null;
    const totalVolume = rsp[off + 3];
    if (totalVolume > 100) return null;
    const outputTypes: number[] = [];
    for (let i = 0; i < outCount; i++) {
      const t = rsp[off + 12 + i];
      if (!OUT_TYPE_SET.has(t)) return null;
      outputTypes.push(t);
    }
    return {
      defaultSource: readS8(rsp, off + 0),
      auxSource: readS8(rsp, off + 1),
      noiseGate: wireToNoiseGateDb(rsp[off + 2]),
      totalVolume,
      btDefaultVolume: rsp[off + 4],
      volHigh: rsp[off + 5],
      volLow: rsp[off + 6],
      volBt: rsp[off + 7],
      volUsb: rsp[off + 8],
      volSpdif: rsp[off + 9],
      volSub: rsp[off + 10],
      mainSourceDec: rsp[off + 11],
      outputTypes,
      bootVoiceDelay: rsp[31],
      pwm: readU16LE(rsp, 32),
      noiseAttachMs: readU16LE(rsp, 34),
      noiseDetachMs: readU16LE(rsp, 36),
      otgVolume: rsp[38],
      _offset: off,
    };
  };

  const parsed = tryOffset(4) ?? tryOffset(3);
  if (parsed) return parsed;

  // 若虚拟/异常帧仍需兜底，以 off=4 尽量读取
  const fallback = createDefaultEnv(outCount);
  fallback._offset = 4;
  return fallback;
}

/**
 * 通道页解析 (4 路/页，每路 14 字节，修复 D11 越界守卫 n+14)
 */
export function parseChannelPage(rsp: Uint8Array, existingChannels: Record<number, ChannelData>, eqCount: number): ChannelData[] {
  validateResponse(rsp, '通道页');
  const out: ChannelData[] = [];
  for (let slot = 0; slot < 4; slot++) {
    const n = 4 + slot * 14;
    if (n + 14 > rsp.length) break; // D11 修复：严格 n+14 越界守卫
    const ch = rsp[n];
    if (ch >= 16) continue;
    const panRaw = rsp[n + 1];
    const through = rsp[n + 2] !== 0;
    const delay = readU16LE(rsp, n + 3);
    const hpfType = rsp[n + 5];
    const hpfFreq = readU16LE(rsp, n + 6);
    const hpfSlope = rsp[n + 8];
    const lpfType = rsp[n + 9];
    const lpfFreq = readU16LE(rsp, n + 10);
    const lpfSlope = rsp[n + 12];
    const muted = rsp[n + 13] === 0; // 反逻辑：0 = 静音

    const prev = existingChannels[ch] ?? createDefaultChannel(ch, eqCount);
    out.push({
      ...prev,
      ch,
      pan: panRaw === 1 ? prev.pan : prev.pan, // pan 细值由单点或保留
      through,
      delay,
      hpf: { type: hpfType, freq: hpfFreq || 20, slope: hpfSlope },
      lpf: { type: lpfType, freq: lpfFreq || 20000, slope: lpfSlope },
      mute: muted,
    });
  }
  return out;
}

/**
 * EQ 页解析 (11 段/页，[7] 起每段 5 字节：freq(2) q(1) gain(2, i16))
 */
export function parseEqPage(rsp: Uint8Array): EqBand[] {
  validateResponse(rsp, 'EQ页');
  const bands: EqBand[] = [];
  for (let i = 0; i < 11; i++) {
    const off = 7 + i * 5;
    if (off + 5 > rsp.length) break;
    const freq = readU16LE(rsp, off);
    const qWire = rsp[off + 2];
    const gainWire = readI16LE(rsp, off + 3);
    if (freq === 0 && qWire === 0 && gainWire === 0) continue;
    bands.push({
      freq: freq || 1000,
      q: wireToQ(qWire || 14),
      gain: wireToEqDb(gainWire),
    });
  }
  return bands;
}

/**
 * 修复 D6：HPF/LPF 回读既兼容 f32 也兼容 u32（以常见数值合理域自动判定或按 §5.3 float32）
 */
export function parseFilterSingle(rsp: Uint8Array, isLpf: boolean): { type: number; freq: number; slope: number } {
  validateResponse(rsp, isLpf ? 'LPF读回' : 'HPF读回');
  if (isLpf) {
    const fType = Math.round(readF32LE(rsp, 8));
    const fFreq = Math.round(readF32LE(rsp, 12));
    const fSlope = Math.round(readF32LE(rsp, 16));
    const uType = readU32LE(rsp, 8);
    const uFreq = readU32LE(rsp, 12);
    const uSlope = readU32LE(rsp, 16);
    const useFloat = fType >= 0 && fType <= 5 && fFreq >= 20 && fFreq <= 20000;
    return {
      type: useFloat ? fType : (uType <= 5 ? uType : 5),
      freq: useFloat ? fFreq : (uFreq >= 20 && uFreq <= 20000 ? uFreq : 20000),
      slope: useFloat ? fSlope : (uSlope <= 8 ? uSlope : 0),
    };
  }
  const freq16 = readU16LE(rsp, 6);
  const fType = Math.round(readF32LE(rsp, 8));
  const fSlope = Math.round(readF32LE(rsp, 16));
  const uType = readU32LE(rsp, 8);
  const uSlope = readU32LE(rsp, 16);
  const useFloat = fType >= 0 && fType <= 5 && fSlope >= 0 && fSlope <= 8;
  return {
    type: useFloat ? fType : (uType <= 5 ? uType : 4),
    freq: freq16 >= 20 && freq16 <= 20000 ? freq16 : 80,
    slope: useFloat ? fSlope : (uSlope <= 8 ? uSlope : 4),
  };
}

export function parseMixPage(rsp: Uint8Array, inCount: number): Array<{ outCh: number; gains: number[] }> {
  validateResponse(rsp, '混音页');
  const rows: Array<{ outCh: number; gains: number[] }> = [];
  const stride = 1 + inCount;
  for (let i = 0; i < 3; i++) {
    const off = 5 + i * stride;
    if (off + stride > rsp.length) break;
    const outCh = rsp[off];
    if (outCh >= 16) continue;
    const gains: number[] = [];
    for (let j = 0; j < inCount; j++) {
      // 混音页单字节存储时按 0..255 映射或 0..100 映射；若为 0xFF 对应 4096
      const raw = rsp[off + 1 + j];
      gains.push(raw === 0 ? 0 : Math.min(GAIN_0DB_REF, Math.round((raw / 255) * GAIN_0DB_REF)));
    }
    rows.push({ outCh, gains });
  }
  return rows;
}

export function createHandshakeModelStub(eqCount = 31): DspModel {
  return createDefaultModel(eqCount);
}
