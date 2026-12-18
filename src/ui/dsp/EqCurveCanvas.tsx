/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ui/dsp/EqCurveCanvas.tsx — 对数频率 20–20000Hz / -24~+24dB 实时 EQ + HPF/LPF 曲线画布
 */

import React, { useMemo } from 'react';
import { ChannelData } from '../../core/model';
import { gainToDb } from '../../core/units';

interface EqCurveCanvasProps {
  channel: ChannelData;
  selectedBand: number | null;
  onSelectBand: (idx: number) => void;
  isDarkMode: boolean;
}

const LOG_MIN = Math.log10(20);
const LOG_MAX = Math.log10(20000);
const W = 760;
const H = 240;
const PAD_L = 42;
const PAD_R = 16;
const PAD_T = 24;
const PAD_B = 26;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;

function freqToX(freq: number): number {
  const clamped = Math.max(20, Math.min(20000, freq));
  const t = (Math.log10(clamped) - LOG_MIN) / (LOG_MAX - LOG_MIN);
  return PAD_L + t * PLOT_W;
}

function dbToY(db: number): number {
  const clamped = Math.max(-24, Math.min(24, db));
  const t = (24 - clamped) / 48;
  return PAD_T + t * PLOT_H;
}

function computePeakingDb(freq: number, centerFreq: number, q: number, gainDb: number): number {
  if (Math.abs(gainDb) < 0.01) return 0;
  const ratio = freq / Math.max(20, centerFreq);
  const logDist = Math.log2(ratio);
  const bw = 1 / Math.max(0.2, q);
  return gainDb * Math.exp(-(logDist * logDist) / (bw * bw * 0.65));
}

function computeFilterRollOffDb(freq: number, cutoff: number, slopeIdx: number, isHpf: boolean): number {
  if (slopeIdx <= 0) return 0;
  const dbPerOct = slopeIdx * 6;
  const octaves = isHpf ? Math.log2(Math.max(1, cutoff) / freq) : Math.log2(freq / Math.max(20, cutoff));
  if (octaves <= -0.5) return 0;
  // 过渡带平滑
  const roll = -Math.max(0, octaves + 0.25) * dbPerOct * 0.7;
  return Math.max(-36, roll);
}

export const EqCurveCanvas: React.FC<EqCurveCanvasProps> = ({
  channel,
  selectedBand,
  onSelectBand,
  isDarkMode,
}) => {
  const gridFreqs = [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000];
  const gridDbs = [-24, -12, 0, 12, 24];

  const { eqPath, hpfPath, lpfPath } = useMemo(() => {
    const samples = 140;
    const eqPts: string[] = [];
    const hpfPts: string[] = [];
    const lpfPts: string[] = [];

    for (let i = 0; i <= samples; i++) {
      const logF = LOG_MIN + (i / samples) * (LOG_MAX - LOG_MIN);
      const f = Math.pow(10, logF);
      let sumDb = 0;
      for (const b of channel.eq) {
        sumDb += computePeakingDb(f, b.freq, b.q, b.gain);
      }
      const x = freqToX(f).toFixed(1);
      eqPts.push(`${i === 0 ? 'M' : 'L'} ${x} ${dbToY(sumDb).toFixed(1)}`);

      const hDb = computeFilterRollOffDb(f, channel.hpf.freq, channel.hpf.slope, true);
      hpfPts.push(`${i === 0 ? 'M' : 'L'} ${x} ${dbToY(hDb).toFixed(1)}`);

      const lDb = computeFilterRollOffDb(f, channel.lpf.freq, channel.lpf.slope, false);
      lpfPts.push(`${i === 0 ? 'M' : 'L'} ${x} ${dbToY(lDb).toFixed(1)}`);
    }

    return {
      eqPath: eqPts.join(' '),
      hpfPath: hpfPts.join(' '),
      lpfPath: lpfPts.join(' '),
    };
  }, [channel.eq, channel.hpf.freq, channel.hpf.slope, channel.lpf.freq, channel.lpf.slope]);

  const chGainDb = gainToDb(channel.gain);
  const gridStroke = isDarkMode ? 'rgba(148,163,184,0.16)' : 'rgba(100,116,139,0.2)';
  const zeroStroke = isDarkMode ? 'rgba(148,163,184,0.45)' : 'rgba(71,85,105,0.45)';
  const labelFill = isDarkMode ? '#94a3b8' : '#475569';

  return (
    <div
      className={`w-full rounded-2xl border overflow-hidden ${
        isDarkMode ? 'bg-slate-950/90 border-slate-800' : 'bg-white border-slate-200 shadow-xs'
      }`}
    >
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none">
        {/* 水平 dB 网格 */}
        {gridDbs.map((db) => {
          const y = dbToY(db);
          return (
            <g key={db}>
              <line
                x1={PAD_L}
                y1={y}
                x2={W - PAD_R}
                y2={y}
                stroke={db === 0 ? zeroStroke : gridStroke}
                strokeWidth={db === 0 ? 1.2 : 1}
              />
              <text
                x={PAD_L - 6}
                y={y + 3}
                textAnchor="end"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                fill={labelFill}
              >
                {db > 0 ? `+${db}` : db}
              </text>
            </g>
          );
        })}

        {/* 垂直对数频率网格 */}
        {gridFreqs.map((f) => {
          const x = freqToX(f);
          const lbl = f >= 1000 ? `${f / 1000}k` : `${f}`;
          return (
            <g key={f}>
              <line x1={x} y1={PAD_T} x2={x} y2={H - PAD_B} stroke={gridStroke} strokeWidth={1} />
              <text
                x={x}
                y={H - 8}
                textAnchor="middle"
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                fill={labelFill}
              >
                {lbl}
              </text>
            </g>
          );
        })}

        {/* HPF / LPF 虚线 */}
        {channel.hpf.slope > 0 && (
          <path d={hpfPath} fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="4 4" opacity={0.85} />
        )}
        {channel.lpf.slope > 0 && (
          <path d={lpfPath} fill="none" stroke="#fb923c" strokeWidth="1.5" strokeDasharray="4 4" opacity={0.85} />
        )}

        {/* 主 EQ 曲线 */}
        <path d={eqPath} fill="none" stroke="#a855f7" strokeWidth="2.2" />

        {/* 频段交互控制点 (含触控热区扩大) */}
        {channel.eq.map((b, idx) => {
          const x = freqToX(b.freq);
          const y = dbToY(b.gain);
          const active = selectedBand === idx;
          return (
            <g
              key={idx}
              onClick={() => onSelectBand(idx)}
              className="cursor-pointer"
            >
              <circle cx={x} cy={y} r={13} fill="transparent" />
              <circle
                cx={x}
                cy={y}
                r={active ? 6 : 3.8}
                fill={active ? '#f43f5e' : '#a855f7'}
                stroke={isDarkMode ? '#0f172a' : '#ffffff'}
                strokeWidth="1.5"
              />
            </g>
          );
        })}

        {/* 右上角实时参数标注 */}
        <text
          x={W - PAD_R - 4}
          y={15}
          textAnchor="end"
          fontSize="10"
          fontFamily="JetBrains Mono, monospace"
          fill={isDarkMode ? '#e2e8f0' : '#1e293b'}
        >
          {`CH${channel.ch} · HPF ${channel.hpf.slope > 0 ? `${channel.hpf.freq}Hz` : 'Off'} / LPF ${channel.lpf.slope > 0 ? `${channel.lpf.freq}Hz` : 'Off'} · 增益 ${chGainDb} dB`}
        </text>
      </svg>
    </div>
  );
};
