/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * core/commands.ts — 业务命令构造层（输入业务值，输出协议帧，纯函数无 IO/UI）
 */

import { ChannelData, EnvData, EqBand } from './model';
import {
  buildFrame,
  i16LE,
  i32LE,
  u16LE,
  u32LE,
} from './frames';
import { eqDbToWire, noiseGateDbToWire, qToWire } from './units';

export interface FramedCommand {
  name: string;
  frame: Uint8Array;
  expectReply: boolean;
}

// ---------------- 读命令 (§5.3) ----------------

export const cmdReadVersion = (): FramedCommand => ({
  name: '读版本信息',
  frame: buildFrame(0x03, 0x00, 0x04),
  expectReply: true,
});

export const cmdReadFactory = (): FramedCommand => ({
  name: '读工厂配置',
  frame: buildFrame(0x03, 0x00, 0x05),
  expectReply: true,
});

export const cmdReadEnv = (): FramedCommand => ({
  name: '读环境整帧',
  frame: buildFrame(0x03, 0x00, 0x06),
  expectReply: true,
});

export const cmdReadTotalVolume = (): FramedCommand => ({
  name: '读总音量',
  frame: buildFrame(0x01, 0x02, 0x0b),
  expectReply: true,
});

export const cmdReadScenario = (): FramedCommand => ({
  name: '读当前场景',
  frame: buildFrame(0x01, 0x02, 0x11),
  expectReply: true,
});

export const cmdReadLineIn = (): FramedCommand => ({
  name: '读当前输入源',
  frame: buildFrame(0x01, 0x02, 0x0a, [0x10]),
  expectReply: true,
});

export const cmdReadNoiseGate = (): FramedCommand => ({
  name: '读噪声门限',
  frame: buildFrame(0x01, 0x02, 0x14),
  expectReply: true,
});

export const cmdReadBtVersion = (): FramedCommand => ({
  name: '读蓝牙版本',
  frame: buildFrame(0x01, 0x02, 0x70),
  expectReply: true,
});

export const cmdReadChannelGain = (ch: number): FramedCommand => ({
  name: `CH${ch} 读增益`,
  frame: buildFrame(0x01, 0x02, 0x01, u32LE(ch)),
  expectReply: true,
});

export const cmdReadChannelPan = (ch: number): FramedCommand => ({
  name: `CH${ch} 读Pan`,
  frame: buildFrame(0x01, 0x02, 0x02, u32LE(ch)),
  expectReply: true,
});

export const cmdReadChannelDelay = (ch: number): FramedCommand => ({
  name: `CH${ch} 读延时`,
  frame: buildFrame(0x01, 0x02, 0x03, u32LE(ch)),
  expectReply: true,
});

export const cmdReadChannelMute = (ch: number): FramedCommand => ({
  name: `CH${ch} 读静音`,
  frame: buildFrame(0x01, 0x02, 0x04, u32LE(ch)),
  expectReply: true,
});

export const cmdReadThroughBitmap = (): FramedCommand => ({
  name: '读直通位图',
  frame: buildFrame(0x01, 0x02, 0x10),
  expectReply: true,
});

export const cmdReadEqBand = (ch: number, band: number): FramedCommand => ({
  name: `CH${ch} 读EQ段${band + 1}`,
  frame: buildFrame(0x01, 0x04, band, [ch & 0xff]),
  expectReply: true,
});

export const cmdReadHpf = (ch: number): FramedCommand => ({
  name: `CH${ch} 读HPF`,
  frame: buildFrame(0x01, 0x04, 0x29, [ch & 0xff, 0x00, 0x00, 0x00]),
  expectReply: true,
});

export const cmdReadLpf = (ch: number): FramedCommand => ({
  name: `CH${ch} 读LPF`,
  frame: buildFrame(0x01, 0x04, 0x28, [ch & 0xff, 0x00, 0x00, 0x00]),
  expectReply: true,
});

export const cmdReadChannelPage = (page: number): FramedCommand => ({
  name: `读通道页${page}`,
  frame: buildFrame(0x03, 0x00, 0x02, [page & 0xff]),
  expectReply: true,
});

export const cmdReadEqPage = (ch: number, page: number): FramedCommand => ({
  name: `CH${ch} 读EQ页${page}`,
  frame: buildFrame(0x03, 0x00, 0x03, [ch & 0xff, page & 0xff]),
  expectReply: true,
});

export const cmdReadMixPage = (page: number): FramedCommand => ({
  name: `读混音页${page}`,
  frame: buildFrame(0x03, 0x00, 0x01, [page & 0xff]),
  expectReply: true,
});

// ---------------- 写命令 (§5.4 & §5.5) ----------------

export const cmdWriteTotalVolume = (vol: number): FramedCommand => ({
  name: '写总音量',
  frame: buildFrame(0x00, 0x02, 0x0b, u16LE(Math.max(0, Math.min(100, vol)))),
  expectReply: true,
});

export const cmdWriteChannelGain = (ch: number, gain: number): FramedCommand => ({
  name: `CH${ch} 写增益`,
  frame: buildFrame(0x00, 0x02, 0x01, [...u32LE(ch), ...u32LE(gain)]),
  expectReply: true,
});

/**
 * 静音反逻辑：界面 mute=true → 线上 m=0
 */
export const cmdWriteChannelMute = (ch: number, mute: boolean): FramedCommand => ({
  name: `CH${ch} 写静音`,
  frame: buildFrame(0x00, 0x02, 0x04, [...u32LE(ch), mute ? 0 : 1, 0x00, 0x00, 0x00]),
  expectReply: true,
});

export const cmdWriteChannelThrough = (ch: number, through: boolean): FramedCommand => ({
  name: `CH${ch} 写直通`,
  frame: buildFrame(0x00, 0x02, 0x10, [...u32LE(ch), through ? 1 : 0, 0x00, 0x00, 0x00]),
  expectReply: true,
});

export const cmdWriteChannelPan = (ch: number, pan: number): FramedCommand => ({
  name: `CH${ch} 写Pan`,
  frame: buildFrame(0x00, 0x02, 0x02, [...u32LE(ch), ...i32LE(pan)]),
  expectReply: true,
});

export const cmdWriteChannelDelay = (ch: number, samples: number): FramedCommand => ({
  name: `CH${ch} 写延时`,
  frame: buildFrame(0x00, 0x02, 0x03, [...u32LE(ch), ...u32LE(samples)]),
  expectReply: true,
});

export const cmdWriteChannelOutType = (ch: number, type: number): FramedCommand => ({
  name: `CH${ch} 写输出类型`,
  frame: buildFrame(0x00, 0x02, 0x0d, [ch & 0xff, type & 0xff]),
  expectReply: true,
});

export const cmdWriteHpf = (ch: number, type: number, freq: number, slope: number): FramedCommand => ({
  name: `CH${ch} 写HPF`,
  frame: buildFrame(0x00, 0x04, 0x29, [
    ch & 0xff, 0x00, 0x00, 0x00,
    ...u32LE(type), ...u32LE(freq), ...u32LE(slope),
  ]),
  expectReply: true,
});

export const cmdWriteLpf = (ch: number, type: number, freq: number, slope: number): FramedCommand => ({
  name: `CH${ch} 写LPF`,
  frame: buildFrame(0x00, 0x04, 0x28, [
    ch & 0xff, 0x00, 0x00, 0x00,
    ...u32LE(type), ...u32LE(freq), ...u32LE(slope),
  ]),
  expectReply: true,
});

/**
 * 写入本通道 8 帧固定顺序（§4.2 #9：静音必须在增益之后）
 */
export function buildWriteChannelSequence(chData: ChannelData): FramedCommand[] {
  const ch = chData.ch;
  return [
    cmdWriteChannelGain(ch, chData.gain),
    cmdWriteChannelMute(ch, chData.mute),
    cmdWriteChannelThrough(ch, chData.through),
    cmdWriteChannelPan(ch, chData.pan),
    cmdWriteChannelDelay(ch, chData.delay),
    cmdWriteChannelOutType(ch, chData.outType),
    cmdWriteHpf(ch, chData.hpf.type, chData.hpf.freq, chData.hpf.slope),
    cmdWriteLpf(ch, chData.lpf.type, chData.lpf.freq, chData.lpf.slope),
  ];
}

/**
 * EQ 单段写：51 00 04 band ch q freq(2) gain(2,i16)  (注意字段顺序: q, freq, gain)
 */
export const cmdWriteEqSingle = (ch: number, band: number, b: EqBand): FramedCommand => ({
  name: `CH${ch} 写EQ段${band + 1}`,
  frame: buildFrame(0x00, 0x04, band & 0xff, [
    ch & 0xff,
    qToWire(b.q),
    ...u16LE(b.freq),
    ...i16LE(eqDbToWire(b.gain)),
  ]),
  expectReply: true,
});

/**
 * EQ 批量写（每页最多 11 段）：51 02 00 03 ch page cnt [freq(2) q gain(2)]×cnt EB EB
 * 注意字段顺序：freq, q, gain (与单段不同)
 */
export function cmdWriteEqBatchPage(ch: number, page: number, bands: EqBand[]): FramedCommand {
  const payload: number[] = [ch & 0xff, page & 0xff, bands.length & 0xff];
  for (const b of bands) {
    payload.push(...u16LE(b.freq), qToWire(b.q), ...i16LE(eqDbToWire(b.gain)));
  }
  return {
    name: `CH${ch} 批量写EQ页${page}`,
    frame: buildFrame(0x02, 0x00, 0x03, payload, true),
    expectReply: true,
  };
}

export const cmdWriteThroughBatch = (flags: boolean[]): FramedCommand => ({
  name: '批量写直通',
  frame: buildFrame(
    0x02,
    0x00,
    0x10,
    flags.map((f) => (f ? 1 : 0)),
    true
  ),
  expectReply: true,
});

export const cmdWriteMixGain = (inCh: number, outCh: number, gain: number): FramedCommand => ({
  name: `混音 IN${inCh}→OUT${outCh}`,
  frame: buildFrame(0x00, 0x02, 0x06, [...u16LE(inCh), ...u16LE(outCh), ...u32LE(gain)]),
  expectReply: true,
});

export const cmdWriteSourceVol = (src: number, vol: number): FramedCommand => ({
  name: `写输入源${src}音量`,
  frame: buildFrame(0x00, 0x02, 0x05, [src & 0xff, ...u16LE(Math.max(0, Math.min(100, vol)))]),
  expectReply: true,
});

export const cmdWriteInputSource = (kind: 0x00 | 0x10, val: number): FramedCommand => ({
  name: kind === 0x10 ? '写默认输入源' : '写当前输入源',
  frame: buildFrame(0x00, 0x02, 0x0a, [kind, val & 0xff]),
  expectReply: true,
});

export const cmdWriteNoiseGate = (db: number): FramedCommand => ({
  name: '写噪声门限',
  frame: buildFrame(0x00, 0x02, 0x1e, [noiseGateDbToWire(db)]),
  expectReply: true,
});

export const cmdWriteNoiseTime = (attachMs: number, detachMs: number): FramedCommand => ({
  name: '写噪声吸附/释放',
  frame: buildFrame(0x00, 0x02, 0x2a, [...u16LE(attachMs), ...u16LE(detachMs)]),
  expectReply: true,
});

export const cmdWritePwm = (pwm: number): FramedCommand => ({
  name: '写PWM',
  frame: buildFrame(0x00, 0x02, 0x1c, u32LE(pwm)),
  expectReply: true,
});

export const cmdWriteMainSourceDec = (v: number): FramedCommand => ({
  name: '写主源衰减',
  frame: buildFrame(0x00, 0x02, 0x27, [v & 0xff]),
  expectReply: true,
});

export const cmdWriteBootVoiceDelay = (v: number): FramedCommand => ({
  name: '写开机语音延时',
  frame: buildFrame(0x00, 0x02, 0x1a, [v & 0xff]),
  expectReply: true,
});

/**
 * 写入环境 15 帧固定顺序 (§4.4 #20)
 */
export function buildWriteEnvSequence(env: EnvData, lineIn: number): FramedCommand[] {
  return [
    cmdWriteTotalVolume(env.totalVolume),
    cmdWriteSourceVol(0, env.volHigh),
    cmdWriteSourceVol(3, env.volLow),
    cmdWriteSourceVol(4, env.volBt),
    cmdWriteSourceVol(5, env.volUsb),
    cmdWriteSourceVol(6, env.volSpdif),
    cmdWriteSourceVol(9, env.volSub),
    cmdWriteSourceVol(1, env.otgVolume),
    cmdWriteNoiseGate(env.noiseGate),
    cmdWriteNoiseTime(env.noiseAttachMs, env.noiseDetachMs),
    cmdWritePwm(env.pwm),
    cmdWriteMainSourceDec(env.mainSourceDec),
    cmdWriteBootVoiceDelay(env.bootVoiceDelay),
    cmdWriteInputSource(0x10, env.defaultSource),
    cmdWriteInputSource(0x00, lineIn),
  ];
}

export const cmdSaveScenario = (no: number): FramedCommand => ({
  name: `保存到场景${no}`,
  frame: buildFrame(0x00, 0x02, 0x14, u32LE(no)),
  expectReply: true, // D13 修复：等待应答确认，不再静默忽略
});

export const cmdSwitchScenario = (no: number): FramedCommand => ({
  name: `切换到场景${no}`,
  frame: buildFrame(0x00, 0x02, 0x11, u32LE(no)),
  expectReply: true,
});
