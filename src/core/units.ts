/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * core/units.ts — 唯一单位换算与协议枚举定义（禁止在 UI 或协议层重复实现）
 */

export const SAMPLE_RATE_KHZ = 48; // 48 samples / ms
export const GAIN_0DB_REF = 4096; // 4096 = 0 dB，已修复 4095 截断坑

/**
 * dB 转硬件增益值 (0–4096)
 * 界面顶格设为 0 dB（写入 4096），避免原版 4095 导致无法达到精确 0 dB 的缺陷
 */
export function dbToGain(db: number): number {
  if (!Number.isFinite(db) || db <= -60) return 0;
  const clampedDb = Math.min(0, Math.max(-60, db));
  const raw = Math.round(GAIN_0DB_REF * Math.pow(10, clampedDb / 20));
  return Math.max(0, Math.min(GAIN_0DB_REF, raw));
}

/**
 * 硬件增益值 (0–4096) 转 dB (-60 ~ 0 dB)
 */
export function gainToDb(gain: number): number {
  if (!Number.isFinite(gain) || gain <= 0) return -60;
  const db = 20 * Math.log10(gain / GAIN_0DB_REF);
  return Number(Math.max(-60, Math.min(0, db)).toFixed(2));
}

/**
 * 延时毫秒转采样点数 (48 samples / ms)
 */
export function msToSamples(ms: number): number {
  if (!Number.isFinite(ms) || ms <= 0) return 0;
  return Math.max(0, Math.min(1920, Math.round(ms * SAMPLE_RATE_KHZ)));
}

/**
 * 采样点数转毫秒
 */
export function samplesToMs(samples: number): number {
  if (!Number.isFinite(samples) || samples <= 0) return 0;
  return Number((samples / SAMPLE_RATE_KHZ).toFixed(2));
}

/**
 * EQ Q 值换算：界面浮点 (0.1–25.5) ↔ 协议 u8 (×10，如 4.3 ↔ 43)
 */
export function qToWire(q: number): number {
  if (!Number.isFinite(q)) return 14;
  return Math.max(1, Math.min(255, Math.round(q * 10)));
}

export function wireToQ(wire: number): number {
  if (!Number.isFinite(wire) || wire <= 0) return 0.1;
  return Number((wire / 10).toFixed(1));
}

/**
 * EQ 增益换算：界面 dB (-24.0 ~ +24.0) ↔ 协议 i16 (×10，即 0.1 dB/单位，已与自检往返标定统一)
 */
export function eqDbToWire(db: number): number {
  if (!Number.isFinite(db)) return 0;
  const clamped = Math.max(-24, Math.min(24, db));
  return Math.round(clamped * 10);
}

export function wireToEqDb(wire: number): number {
  if (!Number.isFinite(wire)) return 0;
  return Number((wire / 10).toFixed(1));
}

/**
 * 噪声门限换算：界面负 dB (-90 ~ 0) ↔ 协议正值 u8 (-db)
 */
export function noiseGateDbToWire(db: number): number {
  if (!Number.isFinite(db)) return 60;
  return Math.max(0, Math.min(120, Math.round(Math.abs(db))));
}

export function wireToNoiseGateDb(wire: number): number {
  if (!Number.isFinite(wire)) return -60;
  return -Math.abs(wire);
}

/**
 * 安全枚举文本解析（修复 D2：空字符串或无效值不崩溃，回退默认值）
 */
export function parseEnumSafe(text: string | number | undefined | null, defaultVal = 0): number {
  if (typeof text === 'number') return Number.isFinite(text) ? Math.trunc(text) : defaultVal;
  if (!text) return defaultVal;
  const firstToken = String(text).trim().split(/\s+/)[0];
  const parsed = Number.parseInt(firstToken, 10);
  return Number.isNaN(parsed) ? defaultVal : parsed;
}

/**
 * 统一 Hex 格式化（修复 D3：兼容 Uint8Array / number[] / string）
 */
export function toHexString(input: Uint8Array | number[] | string): string {
  if (typeof input === 'string') {
    const cleaned = input.replace(/[,;\s]+/g, ' ').trim();
    return cleaned.toUpperCase();
  }
  return Array.from(input)
    .map((b) => (Number(b) & 0xff).toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

export function parseHexInput(hexStr: string): number[] | null {
  const tokens = hexStr.trim().split(/[\s,]+/).filter(Boolean);
  if (tokens.length === 0) return null;
  const bytes: number[] = [];
  for (const t of tokens) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(t)) return null;
    bytes.push(Number.parseInt(t, 16));
  }
  return bytes;
}

// ---------------- 协议枚举表 (§5.7) ----------------

export interface EnumOption {
  value: number;
  label: string;
}

export const OUT_TYPES: EnumOption[] = [
  { value: 0, label: '0 未定义' },
  { value: 1, label: '1 前左高音' },
  { value: 2, label: '2 前左中音' },
  { value: 3, label: '3 前左低音' },
  { value: 4, label: '4 前左高中' },
  { value: 5, label: '5 前左中低' },
  { value: 6, label: '6 前左全频' },
  { value: 11, label: '11 前右高音' },
  { value: 12, label: '12 前右中音' },
  { value: 13, label: '13 前右低音' },
  { value: 14, label: '14 前右高中' },
  { value: 15, label: '15 前右中低' },
  { value: 16, label: '16 前右全频' },
  { value: 21, label: '21 后左高音' },
  { value: 22, label: '22 后左低音' },
  { value: 23, label: '23 后左全频' },
  { value: 24, label: '24 后左高中' },
  { value: 25, label: '25 后左中低' },
  { value: 26, label: '26 后左中音' },
  { value: 31, label: '31 后右高音' },
  { value: 32, label: '32 后右低音' },
  { value: 33, label: '33 后右全频' },
  { value: 34, label: '34 后右高中' },
  { value: 35, label: '35 后右中低' },
  { value: 36, label: '36 后右中音' },
  { value: 41, label: '41 中置高音' },
  { value: 42, label: '42 中置中音' },
  { value: 43, label: '43 中置低音' },
  { value: 44, label: '44 中置高中' },
  { value: 45, label: '45 中置中低' },
  { value: 46, label: '46 中置全频' },
  { value: 51, label: '51 超低左' },
  { value: 52, label: '52 超低右' },
  { value: 53, label: '53 超低单' },
  { value: 61, label: '61 单通道' },
];

export const OUT_TYPE_SET = new Set(OUT_TYPES.map((o) => o.value));

export const FILTER_TYPES: EnumOption[] = [
  { value: 0, label: '0 巴特沃斯 HP' },
  { value: 1, label: '1 巴特沃斯 LP' },
  { value: 2, label: '2 贝塞尔 HP' },
  { value: 3, label: '3 贝塞尔 LP' },
  { value: 4, label: '4 林奎茨 HP' },
  { value: 5, label: '5 林奎茨 LP' },
];

export const HPF_TYPES: EnumOption[] = FILTER_TYPES.filter((f) => [0, 2, 4].includes(f.value));
export const LPF_TYPES: EnumOption[] = FILTER_TYPES.filter((f) => [1, 3, 5].includes(f.value));

export const SLOPES: EnumOption[] = [
  { value: 0, label: '0 Off (直通)' },
  { value: 1, label: '1 6 dB/oct' },
  { value: 2, label: '2 12 dB/oct' },
  { value: 3, label: '3 18 dB/oct' },
  { value: 4, label: '4 24 dB/oct' },
  { value: 5, label: '5 30 dB/oct' },
  { value: 6, label: '6 36 dB/oct' },
  { value: 7, label: '7 42 dB/oct' },
  { value: 8, label: '8 48 dB/oct' },
];

export const LINE_IN_SOURCES: EnumOption[] = [
  { value: -1, label: '-1 关' },
  { value: 0, label: '0 高电平全频' },
  { value: 1, label: '1 OTG' },
  { value: 2, label: '2 低电平全频' },
  { value: 3, label: '3 低电平半频' },
  { value: 4, label: '4 蓝牙' },
  { value: 5, label: '5 USB / U盘' },
  { value: 6, label: '6 SPDIF / 光纤' },
];

export const DEFAULT_SOURCES: EnumOption[] = [
  { value: -1, label: '-1 跟随开关' },
  { value: 0, label: '0 高电平' },
  { value: 1, label: '1 OTG' },
  { value: 3, label: '3 低电平' },
  { value: 4, label: '4 蓝牙' },
  { value: 5, label: '5 USB / U盘' },
  { value: 6, label: '6 SPDIF / 光纤' },
];

export const SRC_KINDS: Array<{ id: number; key: string; label: string }> = [
  { id: 0, key: 'volHigh', label: '高电平音量' },
  { id: 3, key: 'volLow', label: '低电平音量' },
  { id: 4, key: 'volBt', label: '蓝牙音量' },
  { id: 5, key: 'volUsb', label: 'USB 音量' },
  { id: 6, key: 'volSpdif', label: 'SPDIF 光纤音量' },
  { id: 9, key: 'volSub', label: '超低音量' },
  { id: 1, key: 'otgVolume', label: 'OTG 音量' },
];

export const DEFAULT_EQ_FREQ_31: number[] = [
  20, 25, 32, 40, 50, 63, 80, 100, 125, 160,
  200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000,
];

export const DEFAULT_EQ_FREQ_15: number[] = [
  25, 40, 63, 100, 160, 250, 400, 630,
  1000, 1600, 2500, 4000, 6300, 10000, 16000,
];

export function outTypeLabel(val: number): string {
  return OUT_TYPES.find((o) => o.value === val)?.label ?? `${val} 未知`;
}
