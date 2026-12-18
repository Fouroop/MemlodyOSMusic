/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * core/model.ts — DSP 数据模型与配置 JSON 序列化（修复 D7：导入时保留/校验 model）
 */

import { DEFAULT_EQ_FREQ_31, GAIN_0DB_REF } from './units';

export interface DspModel {
  protocol: number;
  protocolStr: string;
  customerPrefix: string;
  customerId: string;
  customerModel: string;
  hwModel: string;
  firmware: string;
  btVersion: string;
  inCount: number;
  outCount: number;
  eqCount: number;
  highN: number;
  lowN: number;
  otg: number;
  inputMap: Record<string, number>; // -1 = 未用
  rawVersion: number[];
  rawFactory: number[];
  display: string;
}

export interface FilterConfig {
  type: number;  // HPF: 0,2,4 / LPF: 1,3,5
  freq: number;  // Hz
  slope: number; // 0..8
}

export interface EqBand {
  freq: number; // Hz (u16)
  q: number;    // 浮点 Q (线值 ×10)
  gain: number; // 浮点 dB (-24.0 ~ +24.0, 线值 ×10)
}

export interface ChannelData {
  ch: number;
  gain: number;       // 0–4096 (4096 = 0 dB)
  pan: number;        // -100 ~ 100
  delay: number;      // samples (48/ms)
  through: boolean;   // 直通
  mute: boolean;      // true = 静音 (线上 m=0)
  outType: number;    // OUT_TYPES
  hpf: FilterConfig;
  lpf: FilterConfig;
  eq: EqBand[];
}

export interface EnvData {
  defaultSource: number;
  auxSource: number;
  noiseGate: number; // 负 dB (如 -60)
  totalVolume: number; // 0–100
  btDefaultVolume: number;
  volHigh: number;
  volLow: number;
  volBt: number;
  volUsb: number;
  volSpdif: number;
  volSub: number;
  mainSourceDec: number;
  outputTypes: number[];
  bootVoiceDelay: number;
  pwm: number;
  noiseAttachMs: number;
  noiseDetachMs: number;
  otgVolume: number;
  _offset: number; // 实测环境帧偏移 (4 或 3)
}

export interface DspData {
  model: DspModel;
  channels: Record<number, ChannelData>;
  env: EnvData;
  mix: Record<number, number[]>; // outCh -> [gain per inCh]
  lineIn: number;
  scenario: number;
  warnings: string[];
}

export function createDefaultModel(eqCount = 31): DspModel {
  return {
    protocol: 0x16,
    protocolStr: 'V1.6',
    customerPrefix: 'ACME',
    customerId: '01',
    customerModel: 'MOS-DSP-Pro900',
    hwModel: 'AKM-7738',
    firmware: 'FW-15.2.08',
    btVersion: 'BT5.3-LDAC',
    inCount: 10,
    outCount: 8,
    eqCount,
    highN: 4,
    lowN: 2,
    otg: 1,
    inputMap: {
      HIGH_1: 0,
      HIGH_2: 1,
      HIGH_3: 2,
      HIGH_4: 3,
      LOW_1: 4,
      LOW_2: 5,
      BT_L: 6,
      BT_R: 7,
      USB_L: 8,
      USB_R: 9,
      SPDIF_L: -1,
      SPDIF_R: -1,
      OTG_L: -1,
      OTG_R: -1,
    },
    rawVersion: [],
    rawFactory: [],
    display: 'MOS-DSP-Pro900',
  };
}

export function createDefaultChannel(ch: number, eqCount = 31): ChannelData {
  const defaultOutTypes = [1, 11, 5, 15, 23, 33, 46, 53];
  const freqs = DEFAULT_EQ_FREQ_31.slice(0, eqCount);
  return {
    ch,
    gain: GAIN_0DB_REF,
    pan: 0,
    delay: 0,
    through: false,
    mute: false,
    outType: defaultOutTypes[ch % defaultOutTypes.length] ?? 6,
    hpf: {
      type: 4,
      freq: ch < 2 ? 2500 : ch === 7 ? 30 : 80,
      slope: 4,
    },
    lpf: {
      type: 5,
      freq: ch === 7 ? 120 : 20000,
      slope: ch === 7 ? 4 : 0,
    },
    eq: freqs.map((f) => ({ freq: f, q: 1.4, gain: 0 })),
  };
}

export function createDefaultEnv(outCount = 8): EnvData {
  return {
    defaultSource: 5,
    auxSource: 4,
    noiseGate: -60,
    totalVolume: 65,
    btDefaultVolume: 70,
    volHigh: 80,
    volLow: 80,
    volBt: 85,
    volUsb: 90,
    volSpdif: 90,
    volSub: 75,
    mainSourceDec: 10,
    outputTypes: Array.from({ length: outCount }, (_, i) => [1, 11, 5, 15, 23, 33, 46, 53][i % 8] ?? 6),
    bootVoiceDelay: 2,
    pwm: 500,
    noiseAttachMs: 40,
    noiseDetachMs: 120,
    otgVolume: 85,
    _offset: 4,
  };
}

export function createDefaultDspData(model: DspModel = createDefaultModel()): DspData {
  const channels: Record<number, ChannelData> = {};
  const mix: Record<number, number[]> = {};
  for (let ch = 0; ch < model.outCount; ch++) {
    channels[ch] = createDefaultChannel(ch, model.eqCount);
    // 默认混音矩阵：前输入直通对应输出 4096
    mix[ch] = Array.from({ length: model.inCount }, (_, inCh) =>
      inCh === ch % Math.max(1, model.inCount) ? GAIN_0DB_REF : 0
    );
  }
  return {
    model,
    channels,
    env: createDefaultEnv(model.outCount),
    mix,
    lineIn: 5,
    scenario: 1,
    warnings: [],
  };
}

export interface ExportedConfigJson {
  model: {
    display: string;
    protocol: string;
    firmware: string;
    in: number;
    out: number;
    eq: number;
  };
  channels: Record<string, ChannelData>;
  env: EnvData;
  mix: Record<string, number[]>;
}

export function serializeDspConfig(data: DspData): string {
  const payload: ExportedConfigJson = {
    model: {
      display: data.model.display,
      protocol: data.model.protocolStr,
      firmware: data.model.firmware,
      in: data.model.inCount,
      out: data.model.outCount,
      eq: data.model.eqCount,
    },
    channels: data.channels as unknown as Record<string, ChannelData>,
    env: data.env,
    mix: data.mix as unknown as Record<string, number[]>,
  };
  return JSON.stringify(payload, null, 1);
}

/**
 * 导入 JSON 并修复 D7：始终保留并回填 model，确保后续点「写入全部」不会 KeyError
 */
export function deserializeDspConfig(jsonText: string, fallbackModel: DspModel): DspData {
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || !parsed.channels || !parsed.env) {
    throw new Error('配置文件缺少 channels 或 env 字段');
  }

  const importedModel: DspModel = {
    ...fallbackModel,
    display: parsed.model?.display ?? fallbackModel.display,
    protocolStr: parsed.model?.protocol ?? fallbackModel.protocolStr,
    firmware: parsed.model?.firmware ?? fallbackModel.firmware,
    inCount: Number(parsed.model?.in ?? fallbackModel.inCount),
    outCount: Number(parsed.model?.out ?? fallbackModel.outCount),
    eqCount: Number(parsed.model?.eq ?? fallbackModel.eqCount),
  };

  const channels: Record<number, ChannelData> = {};
  for (const [k, v] of Object.entries(parsed.channels as Record<string, ChannelData>)) {
    const idx = Number.parseInt(k, 10);
    if (!Number.isNaN(idx)) {
      channels[idx] = { ...createDefaultChannel(idx, importedModel.eqCount), ...v, ch: idx };
    }
  }

  const mix: Record<number, number[]> = {};
  if (parsed.mix && typeof parsed.mix === 'object') {
    for (const [k, v] of Object.entries(parsed.mix as Record<string, number[]>)) {
      const idx = Number.parseInt(k, 10);
      if (!Number.isNaN(idx) && Array.isArray(v)) {
        mix[idx] = v.map((n) => Math.max(0, Math.min(4096, Number(n) || 0)));
      }
    }
  }

  return {
    model: importedModel,
    channels,
    env: { ...createDefaultEnv(importedModel.outCount), ...parsed.env },
    mix,
    lineIn: Number(parsed.env?.defaultSource ?? 5),
    scenario: 1,
    warnings: [],
  };
}
