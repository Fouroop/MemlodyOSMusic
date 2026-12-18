/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ui/dsp/DspTunerWorkspace.tsx — ACME DSP 专业调音台（5 页 / 25 按钮 / 3 勾选框 / 3 表格）
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Download,
  FileText,
  Play,
  Plug,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Sliders,
  Trash2,
  Unplug,
  Upload,
  Usb,
  Volume2,
} from 'lucide-react';
import { EqBand } from '../../core/model';
import {
  DEFAULT_SOURCES,
  GAIN_0DB_REF,
  HPF_TYPES,
  LINE_IN_SOURCES,
  LPF_TYPES,
  OUT_TYPES,
  SLOPES,
  SRC_KINDS,
  dbToGain,
  gainToDb,
  msToSamples,
  outTypeLabel,
  parseEnumSafe,
  samplesToMs,
} from '../../core/units';
import { DspDeviceStore } from '../../store/deviceStore';
import { FaultMode } from '../../transport/hidLink';
import { EqCurveCanvas } from './EqCurveCanvas';

interface DspTunerWorkspaceProps {
  store: DspDeviceStore;
  isDarkMode: boolean;
  primaryBtnClass: string;
  isCompact?: boolean;
}

type DspTab = 'channel' | 'eq' | 'env' | 'info' | 'log';

export const DspTunerWorkspace: React.FC<DspTunerWorkspaceProps> = ({
  store,
  isDarkMode,
  primaryBtnClass,
  isCompact = false,
}) => {
  const [tab, setTab] = useState<DspTab>('channel');
  const [manualPath, setManualPath] = useState<string>('');
  const [scnNo, setScnNo] = useState<number>(store.data.scenario || 1);
  const [volSlider, setVolSlider] = useState<number>(store.data.env.totalVolume);
  const [showWriteAllConfirm, setShowWriteAllConfirm] = useState<boolean>(false);

  // EQ 单段编辑框局部状态
  const [bandFreqInput, setBandFreqInput] = useState<string>('1000');
  const [bandQInput, setBandQInput] = useState<string>('1.4');
  const [bandGainInput, setBandGainInput] = useState<string>('0');

  // 日志原始帧页状态 (#23 & Checkbutton C)
  const [rawHexInput, setRawHexInput] = useState<string>('51 03 00 04');
  const [varEcho, setVarEcho] = useState<boolean>(true);

  // 混音矩阵单元格编辑弹窗 (替代 window.prompt)
  const [mixEditTarget, setMixEditTarget] = useState<{
    inCh: number;
    outCh: number;
    value: string;
  } | null>(null);

  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setVolSlider(store.data.env.totalVolume);
  }, [store.data.env.totalVolume]);

  useEffect(() => {
    setScnNo(store.data.scenario || 1);
  }, [store.data.scenario]);

  // 同步当前选中 EQ 段到编辑框
  const eqChannelData = store.data.channels[store.eqCh] ?? store.data.channels[0];
  useEffect(() => {
    if (store.selectedEqBand !== null && eqChannelData?.eq[store.selectedEqBand]) {
      const b = eqChannelData.eq[store.selectedEqBand];
      setBandFreqInput(String(b.freq));
      setBandQInput(String(b.q));
      setBandGainInput(String(b.gain));
    }
  }, [store.selectedEqBand, store.eqCh, eqChannelData]);

  const currentCh = store.data.channels[store.chCur] ?? store.data.channels[0];

  const surfaceCls = isDarkMode
    ? 'bg-slate-900/90 border-slate-800 text-slate-100'
    : 'bg-white/95 border-slate-200 text-slate-900 shadow-xs';
  const subSurfaceCls = isDarkMode
    ? 'bg-slate-950/70 border-slate-800 text-slate-200'
    : 'bg-slate-50 border-slate-200 text-slate-800';
  const mutedCls = isDarkMode ? 'text-slate-400' : 'text-slate-500';
  const inputCls = isDarkMode
    ? 'bg-slate-950 border-slate-700 text-slate-100 focus:border-purple-500'
    : 'bg-white border-slate-300 text-slate-900 focus:border-purple-500';
  const secBtnCls = isDarkMode
    ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
    : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800';

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        store.importConfigJson(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="@container flex flex-col gap-3 w-full">
      {/* 错误告警条（可手动关闭） */}
      {store.errorAlert && (
        <div
          className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
            isDarkMode
              ? 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              : 'bg-rose-50 border-rose-300 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
            <span className="truncate">{store.errorAlert}</span>
          </div>
          <button
            onClick={() => store.setErrorAlert(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            关闭
          </button>
        </div>
      )}

      {/* ---------------- 顶栏 (#1–#8) ---------------- */}
      <div className={`${isCompact ? 'p-3' : 'p-3.5'} rounded-2xl border ${surfaceCls} flex flex-col gap-2.5`}>
        {/* 第 1 排：设备选择 + 连接/断开 + 读写全部 */}
        <div className={isCompact ? 'flex flex-col gap-2' : 'flex flex-wrap items-center gap-2'}>
          <div className={`flex items-center gap-1.5 ${isCompact ? 'w-full' : 'flex-1 min-w-[220px]'}`}>
            <select
              value={store.selectedDevicePath}
              onChange={(e) => {
                store.setSelectedDevicePath(e.target.value);
                setManualPath('');
              }}
              className={`w-full min-w-0 border rounded-xl px-2.5 py-2 text-xs font-mono outline-none ${inputCls}`}
            >
              {store.devices.length === 0 ? (
                <option value="">未发现设备（可手动输入 path）</option>
              ) : (
                store.devices.map((d) => (
                  <option key={d.id} value={d.path}>
                    {d.displayLabel}
                  </option>
                ))
              )}
            </select>
            {store.devices.length === 0 && (
              <input
                type="text"
                placeholder="手动粘贴 | 后 path"
                value={manualPath}
                onChange={(e) => setManualPath(e.target.value)}
                className={`${isCompact ? 'w-32' : 'w-44'} border rounded-xl px-2.5 py-2 text-xs font-mono outline-none ${inputCls}`}
              />
            )}
          </div>

          <div className={isCompact ? 'grid grid-cols-3 gap-1.5' : 'flex flex-wrap items-center gap-1.5'}>
            {/* #1 刷新 */}
            <button
              onClick={store.refreshDevices}
              disabled={store.busy}
              className={`px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${secBtnCls}`}
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" /> 刷新
            </button>

            {/* 授权真实 WebHID */}
            <button
              onClick={store.requestRealWebHid}
              disabled={store.busy}
              title="浏览器连接真实 USB HID 设备 (VID=0x0A67)"
              className={`px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${secBtnCls}`}
            >
              <Usb className="w-3.5 h-3.5 shrink-0" /> USB授权
            </button>

            {/* #2 连接 / #3 断开 */}
            {!store.connected ? (
              <button
                onClick={() => store.connect(manualPath || undefined)}
                disabled={store.busy}
                className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${primaryBtnClass}`}
              >
                <Plug className="w-3.5 h-3.5 shrink-0" /> 连接
              </button>
            ) : (
              <button
                onClick={store.disconnect}
                disabled={store.busy}
                className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
              >
                <Unplug className="w-3.5 h-3.5 shrink-0" /> 断开
              </button>
            )}
          </div>

          <div className={isCompact ? 'grid grid-cols-2 gap-1.5' : 'flex items-center gap-1.5'}>
            {/* #4 读取全部 (41帧) */}
            <button
              onClick={store.readAll}
              disabled={store.busy || !store.connected}
              className={`px-3 py-2 rounded-xl border text-xs font-medium whitespace-nowrap text-center disabled:opacity-45 ${secBtnCls}`}
            >
              读取全部
            </button>

            {/* #5 写入全部 (174帧) */}
            <button
              onClick={() => setShowWriteAllConfirm(true)}
              disabled={store.busy || !store.connected}
              className={`px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap text-center disabled:opacity-45 ${primaryBtnClass}`}
            >
              写入全部
            </button>
          </div>
        </div>

        {/* 第 2 排：场景保存/切换 + 总音量应用 + 仿真测试 */}
        <div className={`flex ${isCompact ? 'flex-col items-stretch gap-2.5' : 'flex-wrap items-center justify-between gap-3'} pt-2 border-t border-slate-800/30`}>
          {/* 场景 1-6 (#6 保存, #7 切换) */}
          <div className="flex items-center gap-1.5">
            <span className={`text-xs font-medium shrink-0 ${mutedCls}`}>场景</span>
            <select
              value={scnNo}
              onChange={(e) => setScnNo(Number(e.target.value))}
              className={`${isCompact ? 'flex-1' : ''} border rounded-xl px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
            >
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <option key={n} value={n}>
                  场景 {n}
                </option>
              ))}
            </select>
            <button
              onClick={() => store.saveScenario(scnNo)}
              disabled={store.busy || !store.connected}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium disabled:opacity-45 whitespace-nowrap ${secBtnCls}`}
            >
              保存
            </button>
            <button
              onClick={() => store.switchScenario(scnNo)}
              disabled={store.busy || !store.connected}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium disabled:opacity-45 whitespace-nowrap ${secBtnCls}`}
            >
              切换
            </button>
          </div>

          {/* 总音量 (#8 应用，单一入口同步 env.totalVolume) */}
          <div className="flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-purple-500 shrink-0" />
            <span className={`text-xs ${mutedCls} whitespace-nowrap shrink-0`}>总音量</span>
            <input
              type="range"
              min={0}
              max={100}
              value={volSlider}
              onChange={(e) => setVolSlider(Number(e.target.value))}
              className={`${isCompact ? 'flex-1 min-w-0' : 'w-28'} accent-purple-500 cursor-pointer`}
            />
            <span className="text-xs font-mono tabular-nums w-7 text-right shrink-0">{volSlider}</span>
            <button
              onClick={() => store.applyTotalVolume(volSlider)}
              disabled={store.busy || !store.connected}
              className={`px-3 py-1.5 rounded-xl border text-xs font-medium disabled:opacity-45 whitespace-nowrap shrink-0 ${secBtnCls}`}
            >
              应用
            </button>
          </div>

          {/* 协议容错仿真测试选择 */}
          <div className="flex items-center gap-1.5">
            <span className={`text-[11px] shrink-0 ${mutedCls}`}>仿真测试:</span>
            <select
              value={store.faultMode}
              onChange={(e) => store.setFaultMode(e.target.value as FaultMode)}
              className={`${isCompact ? 'flex-1 min-w-0' : ''} border rounded-lg px-2 py-1.5 text-[11px] outline-none ${inputCls}`}
            >
              <option value="none">正常应答</option>
              <option value="batch_eq_fail">EQ批量失败→降级逐段</option>
              <option value="write_busy">写入忙0xFF→自动重试</option>
              <option value="unsupported_fd">延时0xFD不支持报错</option>
            </select>
          </div>
        </div>

        {/* 握手标签 / 进度条 */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1 border-t border-slate-800/20">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              className={`w-3.5 h-3.5 shrink-0 ${
                store.connected ? 'text-emerald-500' : 'text-slate-400'
              }`}
            />
            <span className="truncate font-mono text-[11px]">{store.statusText}</span>
          </div>

          {(store.busy || store.progressText) && (
            <div className={`flex items-center gap-2 ${isCompact ? 'w-full' : 'shrink-0'}`}>
              <div className={`${isCompact ? 'flex-1' : 'w-28'} h-1.5 rounded-full bg-slate-800/50 overflow-hidden`}>
                <div
                  className="h-full bg-purple-500 transition-all duration-150"
                  style={{ width: `${store.progressPct}%` }}
                />
              </div>
              <span className="text-[11px] text-purple-500 dark:text-purple-400 font-medium whitespace-nowrap">
                {store.progressText}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* ---------------- 5 页 Notebook 切换栏 ---------------- */}
      <div className={`no-scrollbar flex items-center gap-1 p-1 rounded-2xl border overflow-x-auto touch-pan-x ${surfaceCls}`}>
        {[
          { id: 'channel', label: '1. 输出通道', dirty: store.dirty.channel },
          { id: 'eq', label: '2. EQ 均衡', dirty: store.dirty.eq },
          { id: 'env', label: '3. 输入 / 环境 & 混音', dirty: store.dirty.env || store.dirty.mix },
          { id: 'info', label: '4. 信息 / 自检', dirty: false },
          { id: 'log', label: `5. 日志 / 原始帧 (${store.logs.length})`, dirty: false },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id as DspTab)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
              tab === item.id
                ? primaryBtnClass
                : isDarkMode
                ? 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <span>{item.label}</span>
            {item.dirty && (
              <span className="text-[10px] font-normal opacity-90">· 未下发</span>
            )}
          </button>
        ))}
      </div>

      {/* ================ 第 1 页：输出通道页 ================ */}
      {tab === 'channel' && currentCh && (
        <div className={`grid grid-cols-1 ${isCompact ? '' : '@3xl:grid-cols-12'} gap-3`}>
          {/* 小屏快速通道切换条 (CH0–CHn) */}
          {isCompact && (
            <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto touch-pan-x pb-0.5">
              {Array.from({ length: store.model.outCount }, (_, i) => store.data.channels[i]).map(
                (c) =>
                  c && (
                    <button
                      key={c.ch}
                      onClick={() => store.setChCur(c.ch)}
                      className={`px-3 py-2 rounded-xl border text-xs font-mono font-bold whitespace-nowrap shrink-0 transition-colors ${
                        store.chCur === c.ch
                          ? primaryBtnClass + ' border-transparent'
                          : isDarkMode
                          ? 'bg-slate-900 border-slate-800 text-slate-300'
                          : 'bg-white border-slate-200 text-slate-700'
                      }`}
                    >
                      CH{c.ch} {c.mute ? '🔇' : `${gainToDb(c.gain)}dB`}
                    </button>
                  )
              )}
            </div>
          )}

          {/* 左表：通道总览表 */}
          <div className={`${isCompact ? 'order-2 p-3' : '@3xl:col-span-5 p-3.5'} rounded-2xl border ${surfaceCls} flex flex-col gap-2.5`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold">输出通道列表 (CH0–CH{store.model.outCount - 1})</span>
              {store.data.warnings.length > 0 && (
                <span className="text-xs font-semibold text-rose-500">
                  警告 {store.data.warnings.length} 条
                </span>
              )}
            </div>

            <div className="no-scrollbar overflow-x-auto touch-pan-x">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className={`border-b ${isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                    <th className="py-1.5 px-2 whitespace-nowrap">通道</th>
                    <th className="py-1.5 px-2 whitespace-nowrap">类型</th>
                    <th className="py-1.5 px-2 whitespace-nowrap">增益</th>
                    <th className="py-1.5 px-2 whitespace-nowrap">延时</th>
                    <th className="py-1.5 px-2 whitespace-nowrap">状态</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: store.model.outCount }, (_, i) => store.data.channels[i]).map(
                    (c) =>
                      c && (
                        <tr
                          key={c.ch}
                          onClick={() => store.setChCur(c.ch)}
                          className={`border-b cursor-pointer transition-colors ${
                            isDarkMode ? 'border-slate-800/60' : 'border-slate-100'
                          } ${
                            store.chCur === c.ch
                              ? isDarkMode
                                ? 'bg-purple-950/50 text-white'
                                : 'bg-purple-50 text-purple-950 font-medium'
                              : isDarkMode
                              ? 'hover:bg-slate-800/50'
                              : 'hover:bg-slate-50'
                          }`}
                        >
                          <td className="py-2 px-2 font-mono font-bold whitespace-nowrap">CH{c.ch}</td>
                          <td className="py-2 px-2 truncate max-w-[90px]">{outTypeLabel(c.outType).split(' ')[1] ?? c.outType}</td>
                          <td className="py-2 px-2 font-mono whitespace-nowrap">{gainToDb(c.gain)} dB</td>
                          <td className="py-2 px-2 font-mono whitespace-nowrap">{samplesToMs(c.delay)} ms</td>
                          <td className="py-2 px-2 whitespace-nowrap">
                            {c.mute ? '静音' : c.through ? '直通' : '正常'}
                          </td>
                        </tr>
                      )
                  )}
                </tbody>
              </table>
            </div>

            {/* #11 导出 / #12 导入 JSON */}
            <div className="grid grid-cols-2 gap-2 pt-2 mt-auto border-t border-slate-800/20">
              <button
                onClick={store.exportConfigJson}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap ${secBtnCls}`}
              >
                <Download className="w-3.5 h-3.5 shrink-0" /> 导出配置…
              </button>
              <button
                onClick={() => importInputRef.current?.click()}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1 whitespace-nowrap ${secBtnCls}`}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" /> 导入配置…
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>

          {/* 右侧：当前通道 CHn 参数精调 */}
          <div className={`${isCompact ? 'order-1 p-3' : '@3xl:col-span-7 p-4'} rounded-2xl border ${surfaceCls} flex flex-col gap-3`}>
            <div className={`flex ${isCompact ? 'flex-col items-stretch gap-2' : 'flex-wrap items-center justify-between gap-2'}`}>
              <div>
                <h3 className="text-sm font-bold">
                  CH{currentCh.ch} 通道参数{' '}
                  <span className={`text-xs font-normal ${mutedCls}`}>
                    · {store.dirty.channel ? '有未下发修改' : '已与设备同步'}
                  </span>
                </h3>
              </div>
              <div className={isCompact ? 'grid grid-cols-2 gap-2' : 'flex items-center gap-2'}>
                {/* #10 读回本通道 */}
                <button
                  onClick={() => store.readChannel(currentCh.ch)}
                  disabled={store.busy || !store.connected}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium disabled:opacity-45 whitespace-nowrap text-center ${secBtnCls}`}
                >
                  读回本通道
                </button>
                {/* #9 写入本通道 (8帧顺序校验) */}
                <button
                  onClick={() => store.writeChannel(currentCh.ch)}
                  disabled={store.busy || !store.connected}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-45 whitespace-nowrap text-center ${primaryBtnClass}`}
                >
                  写入本通道 (8帧)
                </button>
              </div>
            </div>

            {/* 增益 (-40 ~ 0 dB, 4096 = 0 dB) & 静音/直通勾选 (A, B) */}
            <div className={`p-3 rounded-xl border ${subSurfaceCls} flex flex-col gap-3`}>
              <div className={isCompact ? 'flex flex-col gap-1.5' : 'flex items-center justify-between gap-3'}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium whitespace-nowrap">输出增益 (4096=0dB)</span>
                  {isCompact && (
                    <span className="text-xs font-mono tabular-nums">
                      {gainToDb(currentCh.gain)} dB ({currentCh.gain})
                    </span>
                  )}
                </div>
                <input
                  type="range"
                  min={-40}
                  max={0}
                  step={0.5}
                  value={Math.max(-40, gainToDb(currentCh.gain))}
                  onChange={(e) =>
                    store.updateChannelLocal(currentCh.ch, {
                      gain: dbToGain(Number(e.target.value)),
                    })
                  }
                  className="w-full flex-1 accent-purple-500 cursor-pointer h-2"
                />
                {!isCompact && (
                  <span className="text-xs font-mono tabular-nums w-24 text-right shrink-0">
                    {gainToDb(currentCh.gain)} dB ({currentCh.gain})
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs">
                {/* A 静音勾选 */}
                <label className="flex items-center gap-2 cursor-pointer py-1">
                  <input
                    type="checkbox"
                    checked={currentCh.mute}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, { mute: e.target.checked })
                    }
                    className="accent-rose-500 w-4 h-4"
                  />
                  <span>静音 (线上发 m=0)</span>
                </label>

                {/* B 直通勾选 */}
                <label className="flex items-center gap-2 cursor-pointer py-1">
                  <input
                    type="checkbox"
                    checked={currentCh.through}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, { through: e.target.checked })
                    }
                    className="accent-purple-500 w-4 h-4"
                  />
                  <span>直通 (Through)</span>
                </label>
              </div>
            </div>

            {/* 延时 / Pan / 输出类型 */}
            <div className={`grid ${isCompact ? 'grid-cols-2' : 'grid-cols-1 @md:grid-cols-3'} gap-2.5`}>
              <div className={`p-3 rounded-xl border ${subSurfaceCls}`}>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>延时 (0–40 ms)</label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  step={0.02}
                  value={samplesToMs(currentCh.delay)}
                  onChange={(e) =>
                    store.updateChannelLocal(currentCh.ch, {
                      delay: msToSamples(Number(e.target.value)),
                    })
                  }
                  className={`w-full border rounded-lg px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
                <div className={`text-[10px] mt-1 font-mono ${mutedCls}`}>{currentCh.delay} samples</div>
              </div>

              <div className={`p-3 rounded-xl border ${subSurfaceCls}`}>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>声像 Pan (-100~100)</label>
                <input
                  type="number"
                  min={-100}
                  max={100}
                  step={1}
                  value={currentCh.pan}
                  onChange={(e) =>
                    store.updateChannelLocal(currentCh.ch, {
                      pan: Math.max(-100, Math.min(100, Number(e.target.value) || 0)),
                    })
                  }
                  className={`w-full border rounded-lg px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>

              <div className={`p-3 rounded-xl border ${subSurfaceCls} ${isCompact ? 'col-span-2' : ''}`}>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>输出类型</label>
                <select
                  value={currentCh.outType}
                  onChange={(e) =>
                    store.updateChannelLocal(currentCh.ch, {
                      outType: parseEnumSafe(e.target.value, 6),
                    })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs outline-none ${inputCls}`}
                >
                  {OUT_TYPES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* HPF & LPF 分频滤波器 */}
            <div className={`grid ${isCompact ? 'grid-cols-1' : 'grid-cols-1 @md:grid-cols-2'} gap-2.5`}>
              {/* HPF */}
              <div className={`p-3 rounded-xl border ${subSurfaceCls} flex flex-col gap-2`}>
                <div className="text-xs font-bold text-sky-500">高通滤波器 (HPF)</div>
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={currentCh.hpf.type}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, {
                        hpf: { ...currentCh.hpf, type: parseEnumSafe(e.target.value, 4) },
                      })
                    }
                    className={`border rounded-lg px-1.5 py-1 text-[11px] outline-none ${inputCls}`}
                  >
                    {HPF_TYPES.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={20}
                    max={20000}
                    value={currentCh.hpf.freq}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, {
                        hpf: {
                          ...currentCh.hpf,
                          freq: Math.max(20, Math.min(20000, Number(e.target.value) || 20)),
                        },
                      })
                    }
                    className={`border rounded-lg px-2 py-1 text-xs font-mono outline-none ${inputCls}`}
                    title="HPF 频率 (Hz)"
                  />
                  <select
                    value={currentCh.hpf.slope}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, {
                        hpf: { ...currentCh.hpf, slope: parseEnumSafe(e.target.value, 0) },
                      })
                    }
                    className={`border rounded-lg px-1.5 py-1 text-[11px] outline-none ${inputCls}`}
                  >
                    {SLOPES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* LPF */}
              <div className={`p-3 rounded-xl border ${subSurfaceCls} flex flex-col gap-2`}>
                <div className="text-xs font-bold text-orange-500">低通滤波器 (LPF)</div>
                <div className="grid grid-cols-3 gap-1.5">
                  <select
                    value={currentCh.lpf.type}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, {
                        lpf: { ...currentCh.lpf, type: parseEnumSafe(e.target.value, 5) },
                      })
                    }
                    className={`border rounded-lg px-1.5 py-1 text-[11px] outline-none ${inputCls}`}
                  >
                    {LPF_TYPES.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={20}
                    max={20000}
                    value={currentCh.lpf.freq}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, {
                        lpf: {
                          ...currentCh.lpf,
                          freq: Math.max(20, Math.min(20000, Number(e.target.value) || 20000)),
                        },
                      })
                    }
                    className={`border rounded-lg px-2 py-1 text-xs font-mono outline-none ${inputCls}`}
                    title="LPF 频率 (Hz)"
                  />
                  <select
                    value={currentCh.lpf.slope}
                    onChange={(e) =>
                      store.updateChannelLocal(currentCh.ch, {
                        lpf: { ...currentCh.lpf, slope: parseEnumSafe(e.target.value, 0) },
                      })
                    }
                    className={`border rounded-lg px-1.5 py-1 text-[11px] outline-none ${inputCls}`}
                  >
                    {SLOPES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================ 第 2 页：EQ 均衡页 ================ */}
      {tab === 'eq' && eqChannelData && (
        <div className="flex flex-col gap-3">
          {/* 顶部工具栏 (#13–#18) */}
          <div className={`p-3 rounded-2xl border ${surfaceCls} flex flex-col gap-2.5`}>
            <div className={`grid ${isCompact ? 'grid-cols-2' : 'flex flex-wrap items-center'} gap-2`}>
              <select
                value={store.eqCh}
                onChange={(e) => store.setEqCh(Number(e.target.value))}
                className={`border rounded-xl px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
              >
                {Array.from({ length: store.model.outCount }, (_, i) => (
                  <option key={i} value={i}>
                    CH{i} · {outTypeLabel(store.data.channels[i]?.outType ?? 6).split(' ')[1] ?? ''}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-1.5">
                <select
                  value={store.eqCountSetting}
                  onChange={(e) => store.setEqCountSetting(Number(e.target.value) === 15 ? 15 : 31)}
                  className={`${isCompact ? 'w-full' : ''} border rounded-xl px-2.5 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                >
                  <option value={31}>31 段 EQ</option>
                  <option value={15}>15 段 EQ</option>
                </select>
                {!isCompact && (
                  <span className={`text-[11px] ${mutedCls}`}>(仅在连接握手时生效)</span>
                )}
              </div>
            </div>

            <div className={isCompact ? 'grid grid-cols-2 gap-1.5' : 'flex flex-wrap items-center gap-1.5'}>
              {/* #13 读本通道 EQ */}
              <button
                onClick={() => store.readEqChannel(store.eqCh)}
                disabled={store.busy || !store.connected}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium disabled:opacity-45 whitespace-nowrap ${secBtnCls}`}
              >
                读本通道 EQ
              </button>
              {/* #14 写本通道 EQ（批量） */}
              <button
                onClick={() => store.writeEqChannel(store.eqCh)}
                disabled={store.busy || !store.connected}
                className={`px-2.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-45 whitespace-nowrap ${primaryBtnClass}`}
              >
                写本通道 EQ
              </button>
              {/* #15 全部通道写 EQ */}
              <button
                onClick={store.writeEqAll}
                disabled={store.busy || !store.connected}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium disabled:opacity-45 whitespace-nowrap ${secBtnCls}`}
              >
                全部通道写 EQ
              </button>
              {/* #17 恢复默认频点 (明确标注仅内存) */}
              <button
                onClick={() => store.resetEqFreqsMemory(store.eqCh)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium whitespace-nowrap ${secBtnCls}`}
              >
                恢复频点(仅内存)
              </button>
              {/* #18 全部段置 0 dB (明确标注仅内存) */}
              <button
                onClick={() => store.zeroEqMemory(store.eqCh)}
                className={`px-2.5 py-2 rounded-xl border text-xs font-medium whitespace-nowrap ${isCompact ? 'col-span-2' : ''} ${secBtnCls}`}
              >
                全部段置 0 dB (仅内存)
              </button>
            </div>
          </div>

          {/* 实时频响曲线图 */}
          <EqCurveCanvas
            channel={eqChannelData}
            selectedBand={store.selectedEqBand}
            onSelectBand={(idx) => store.setSelectedEqBand(idx)}
            isDarkMode={isDarkMode}
          />

          {/* 选中段编辑器 (#16) + 31段参数表格 */}
          <div className={`${isCompact ? 'p-3' : 'p-3.5'} rounded-2xl border ${surfaceCls} flex flex-col gap-3`}>
            <div className={isCompact ? 'flex flex-col gap-2 pb-2.5 border-b border-slate-800/20' : 'flex flex-wrap items-center gap-2 pb-2.5 border-b border-slate-800/20'}>
              <span className="text-xs font-bold">
                选中段: {store.selectedEqBand !== null ? `第 ${store.selectedEqBand + 1} 段` : '未选中 (点击曲线节点或下方列表)'}
              </span>
              <div className={isCompact ? 'grid grid-cols-3 gap-2' : 'flex flex-wrap items-center gap-2'}>
                <div>
                  {isCompact && <label className={`text-[10px] block mb-0.5 ${mutedCls}`}>频率(Hz)</label>}
                  <div className="flex items-center gap-1">
                    {!isCompact && <label className={`text-xs ${mutedCls}`}>频率(Hz)</label>}
                    <input
                      type="number"
                      min={20}
                      max={20000}
                      value={bandFreqInput}
                      onChange={(e) => setBandFreqInput(e.target.value)}
                      className={`${isCompact ? 'w-full' : 'w-20'} border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                    />
                  </div>
                </div>
                <div>
                  {isCompact && <label className={`text-[10px] block mb-0.5 ${mutedCls}`}>Q值</label>}
                  <div className="flex items-center gap-1">
                    {!isCompact && <label className={`text-xs ${mutedCls}`}>Q值</label>}
                    <input
                      type="number"
                      min={0.1}
                      max={25.5}
                      step={0.1}
                      value={bandQInput}
                      onChange={(e) => setBandQInput(e.target.value)}
                      className={`${isCompact ? 'w-full' : 'w-16'} border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                    />
                  </div>
                </div>
                <div>
                  {isCompact && <label className={`text-[10px] block mb-0.5 ${mutedCls}`}>增益(dB)</label>}
                  <div className="flex items-center gap-1">
                    {!isCompact && <label className={`text-xs ${mutedCls}`}>增益(dB)</label>}
                    <input
                      type="number"
                      min={-24}
                      max={24}
                      step={0.1}
                      value={bandGainInput}
                      onChange={(e) => setBandGainInput(e.target.value)}
                      className={`${isCompact ? 'w-full' : 'w-20'} border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                    />
                  </div>
                </div>
              </div>
              {/* #16 应用到选中段 */}
              <button
                onClick={() => {
                  const bandObj: EqBand = {
                    freq: Math.max(20, Math.min(20000, Number(bandFreqInput) || 1000)),
                    q: Math.max(0.1, Math.min(25.5, Number(bandQInput) || 1.4)),
                    gain: Math.max(-24, Math.min(24, Number(bandGainInput) || 0)),
                  };
                  store.applyEqBand(store.eqCh, store.selectedEqBand, bandObj);
                }}
                disabled={store.busy}
                className={`px-3 py-2 rounded-xl text-xs font-semibold ${isCompact ? 'w-full' : ''} ${primaryBtnClass}`}
              >
                应用到选中段
              </button>
            </div>

            <div className="no-scrollbar max-h-56 overflow-y-auto touch-pan-y">
              <table className="w-full text-xs text-left border-collapse tabular-nums">
                <thead>
                  <tr className={`border-b ${isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                    <th className="py-1.5 px-2">段号</th>
                    <th className="py-1.5 px-2">频率 (Hz)</th>
                    <th className="py-1.5 px-2">Q 值</th>
                    <th className="py-1.5 px-2">增益 (dB)</th>
                  </tr>
                </thead>
                <tbody>
                  {eqChannelData.eq.map((b, idx) => (
                    <tr
                      key={idx}
                      onClick={() => store.setSelectedEqBand(idx)}
                      className={`border-b cursor-pointer ${
                        isDarkMode ? 'border-slate-800/60' : 'border-slate-100'
                      } ${
                        store.selectedEqBand === idx
                          ? isDarkMode
                            ? 'bg-purple-950/50 text-white'
                            : 'bg-purple-50 text-purple-950 font-semibold'
                          : isDarkMode
                          ? 'hover:bg-slate-800/40'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="py-1.5 px-2 font-mono">{idx + 1}</td>
                      <td className="py-1.5 px-2 font-mono">{b.freq}</td>
                      <td className="py-1.5 px-2 font-mono">{b.q.toFixed(1)}</td>
                      <td
                        className={`py-1.5 px-2 font-mono ${
                          b.gain > 0 ? 'text-emerald-500' : b.gain < 0 ? 'text-amber-500' : ''
                        }`}
                      >
                        {b.gain > 0 ? `+${b.gain.toFixed(1)}` : b.gain.toFixed(1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================ 第 3 页：输入 / 环境 & 混音矩阵页 ================ */}
      {tab === 'env' && (
        <div className="flex flex-col gap-3">
          <div className={`${isCompact ? 'p-3' : 'p-4'} rounded-2xl border ${surfaceCls} flex flex-col gap-3`}>
            <div className={`flex ${isCompact ? 'flex-col items-stretch gap-2' : 'items-center justify-between gap-2'}`}>
              <div className="text-xs font-bold">
                系统环境参数{' '}
                <span className={`font-mono font-normal ${mutedCls}`}>
                  (offset={store.data.env._offset})
                </span>
              </div>
              <div className={isCompact ? 'grid grid-cols-2 gap-2' : 'flex items-center gap-2'}>
                {/* #19 读回环境 */}
                <button
                  onClick={store.readEnv}
                  disabled={store.busy || !store.connected}
                  className={`px-3 py-2 rounded-xl border text-xs font-medium disabled:opacity-45 whitespace-nowrap text-center ${secBtnCls}`}
                >
                  读回环境
                </button>
                {/* #20 写入环境 (15帧) */}
                <button
                  onClick={store.writeEnv}
                  disabled={store.busy || !store.connected}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-45 whitespace-nowrap text-center ${primaryBtnClass}`}
                >
                  写入环境 (15帧)
                </button>
              </div>
            </div>

            {/* 输入源 & 系统杂项 */}
            <div className={`grid ${isCompact ? 'grid-cols-2' : 'grid-cols-2 @xl:grid-cols-4'} gap-2.5 text-xs`}>
              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>默认输入源</label>
                <select
                  value={store.data.env.defaultSource}
                  onChange={(e) =>
                    store.updateEnvLocal({ defaultSource: parseEnumSafe(e.target.value, 5) })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs outline-none ${inputCls}`}
                >
                  {DEFAULT_SOURCES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>当前输入源</label>
                <select
                  value={store.data.lineIn}
                  onChange={(e) =>
                    store.updateEnvLocal({}, parseEnumSafe(e.target.value, 5))
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs outline-none ${inputCls}`}
                >
                  {LINE_IN_SOURCES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>噪声门限 (-dB)</label>
                <input
                  type="number"
                  min={-120}
                  max={0}
                  value={store.data.env.noiseGate}
                  onChange={(e) =>
                    store.updateEnvLocal({ noiseGate: Number(e.target.value) || -60 })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>

              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>主源衰减 (0–100)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={store.data.env.mainSourceDec}
                  onChange={(e) =>
                    store.updateEnvLocal({ mainSourceDec: Number(e.target.value) || 0 })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>

              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>噪声吸附 (ms)</label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={store.data.env.noiseAttachMs}
                  onChange={(e) =>
                    store.updateEnvLocal({ noiseAttachMs: Number(e.target.value) || 0 })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>

              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>噪声释放 (ms)</label>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={store.data.env.noiseDetachMs}
                  onChange={(e) =>
                    store.updateEnvLocal({ noiseDetachMs: Number(e.target.value) || 0 })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>

              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>PWM 值</label>
                <input
                  type="number"
                  min={0}
                  max={65535}
                  value={store.data.env.pwm}
                  onChange={(e) =>
                    store.updateEnvLocal({ pwm: Number(e.target.value) || 0 })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>

              <div>
                <label className={`text-[11px] block mb-1 ${mutedCls}`}>开机语音延时 (s)</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={store.data.env.bootVoiceDelay}
                  onChange={(e) =>
                    store.updateEnvLocal({ bootVoiceDelay: Number(e.target.value) || 0 })
                  }
                  className={`w-full border rounded-lg px-2 py-1.5 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>
            </div>

            {/* 7 路输入源独立音量 */}
            <div className={`grid ${isCompact ? 'grid-cols-2' : 'grid-cols-2 @lg:grid-cols-4 @3xl:grid-cols-7'} gap-2 pt-2 border-t border-slate-800/20`}>
              {SRC_KINDS.map((sk) => {
                const val = (store.data.env as unknown as Record<string, number>)[sk.key] ?? 0;
                return (
                  <div key={sk.id} className={`p-2 rounded-xl border ${subSurfaceCls}`}>
                    <label className={`text-[10px] block mb-1 truncate ${mutedCls}`}>{sk.label}</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) =>
                        store.updateEnvLocal({
                          [sk.key]: Math.max(0, Math.min(100, Number(e.target.value) || 0)),
                        } as Partial<typeof store.data.env>)
                      }
                      className={`w-full border rounded-lg px-2 py-1 text-xs font-mono outline-none ${inputCls}`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* 混音矩阵表格 (点击单元格改 0–4096，小屏横向滑动固定 OUT 列) */}
          <div className={`${isCompact ? 'p-3' : 'p-4'} rounded-2xl border ${surfaceCls} flex flex-col gap-2`}>
            <div className={`flex ${isCompact ? 'flex-col gap-0.5' : 'items-center justify-between'}`}>
              <span className="text-xs font-bold">
                混音矩阵 (OUT0–{store.model.outCount - 1} × IN0–{store.model.inCount - 1})
              </span>
              <span className={`text-[11px] ${mutedCls}`}>点击任意单元格修改 (0–4096) 并下发</span>
            </div>

            <div className="no-scrollbar overflow-x-auto touch-pan-x">
              <table className="w-full text-[11px] text-center border-collapse tabular-nums font-mono">
                <thead>
                  <tr className={`border-b ${isDarkMode ? 'border-slate-800 text-slate-400' : 'border-slate-200 text-slate-500'}`}>
                    <th className={`py-1.5 px-2 text-left sticky left-0 z-10 ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
                      出\入
                    </th>
                    {Array.from({ length: store.model.inCount }, (_, inCh) => (
                      <th key={inCh} className="py-1.5 px-2 whitespace-nowrap">
                        IN{inCh}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: store.model.outCount }, (_, outCh) => (
                    <tr
                      key={outCh}
                      className={`border-b ${isDarkMode ? 'border-slate-800/50' : 'border-slate-100'}`}
                    >
                      <td className={`py-2 px-2 text-left font-bold sticky left-0 z-10 whitespace-nowrap ${isDarkMode ? 'bg-slate-900' : 'bg-white'}`}>
                        OUT{outCh}
                      </td>
                      {Array.from({ length: store.model.inCount }, (_, inCh) => {
                        const val = store.data.mix[outCh]?.[inCh] ?? 0;
                        return (
                          <td
                            key={inCh}
                            onClick={() =>
                              setMixEditTarget({ inCh, outCh, value: String(val) })
                            }
                            className={`py-2 px-2 cursor-pointer rounded transition-colors whitespace-nowrap ${
                              val > 0
                                ? isDarkMode
                                  ? 'bg-purple-500/20 text-purple-300 hover:bg-purple-500/35'
                                  : 'bg-purple-100 text-purple-900 hover:bg-purple-200'
                                : isDarkMode
                                ? 'text-slate-500 hover:bg-slate-800'
                                : 'text-slate-400 hover:bg-slate-100'
                            }`}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ================ 第 4 页：信息 / 自检页 ================ */}
      {tab === 'info' && (
        <div className={`${isCompact ? 'p-3' : 'p-4'} rounded-2xl border ${surfaceCls} flex flex-col gap-3`}>
          <div className={`flex ${isCompact ? 'flex-col items-stretch gap-2' : 'items-center justify-between'}`}>
            <div className="text-xs font-bold flex items-center gap-2">
              <Activity className="w-4 h-4 text-purple-500 shrink-0" />
              <span>协议逐条自检与 EQ 增益标定 (D12)</span>
            </div>
            <div className={isCompact ? 'grid grid-cols-2 gap-2' : 'flex items-center gap-2'}>
              {/* #21 逐条自检 */}
              <button
                onClick={store.runSelfTest}
                disabled={store.busy}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${primaryBtnClass}`}
              >
                <Play className="w-3.5 h-3.5 shrink-0" /> 逐条自检
              </button>
              {/* #22 清空 */}
              <button
                onClick={store.clearInfo}
                className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap ${secBtnCls}`}
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" /> 清空
              </button>
            </div>
          </div>

          <pre
            className={`p-3 rounded-xl border font-mono text-[11px] leading-relaxed ${isCompact ? 'min-h-[220px] max-h-[300px]' : 'min-h-[300px] max-h-[420px]'} overflow-auto whitespace-pre-wrap ${subSurfaceCls}`}
          >
            {store.infoLines.length > 0
              ? store.infoLines.join('\n')
              : '点击「逐条自检」：将依次读取版本帧、工厂配置、环境帧(含偏移检测)、11项单点读抽样及 EQ 增益单位往返标定结果。'}
          </pre>
        </div>
      )}

      {/* ================ 第 5 页：日志 / 原始帧页 ================ */}
      {tab === 'log' && (
        <div className={`${isCompact ? 'p-3' : 'p-4'} rounded-2xl border ${surfaceCls} flex flex-col gap-3`}>
          <div className={isCompact ? 'flex flex-col gap-2' : 'flex flex-wrap items-center gap-2'}>
            <input
              type="text"
              value={rawHexInput}
              onChange={(e) => setRawHexInput(e.target.value)}
              placeholder="空格分隔十六进制 (例: 51 03 00 04)"
              className={`${isCompact ? 'w-full' : 'flex-1 min-w-[200px]'} border rounded-xl px-3 py-2 text-xs font-mono outline-none ${inputCls}`}
            />
            <div className={isCompact ? 'flex items-center justify-between gap-2' : 'flex items-center gap-2'}>
              {/* Checkbutton C 读应答 */}
              <label className="flex items-center gap-1.5 text-xs cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={varEcho}
                  onChange={(e) => setVarEcho(e.target.checked)}
                  className="accent-purple-500 w-4 h-4"
                />
                <span>读应答</span>
              </label>
              {/* #23 发送 */}
              <button
                onClick={() => store.sendRawHex(rawHexInput, varEcho)}
                disabled={store.busy}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 ${primaryBtnClass}`}
              >
                <Send className="w-3.5 h-3.5" /> 发送
              </button>
            </div>
            <div className={isCompact ? 'grid grid-cols-2 gap-2' : 'flex items-center gap-2'}>
              {/* #24 导出日志 */}
              <button
                onClick={store.exportLogs}
                className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap ${secBtnCls}`}
              >
                <FileText className="w-3.5 h-3.5" /> 导出日志
              </button>
              {/* #25 清空 */}
              <button
                onClick={store.clearLogs}
                className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap ${secBtnCls}`}
              >
                <Trash2 className="w-3.5 h-3.5" /> 清空
              </button>
            </div>
          </div>

          <div
            className={`p-3 rounded-xl border font-mono text-[11px] leading-relaxed ${isCompact ? 'h-[240px]' : 'h-[340px]'} overflow-auto space-y-1 ${subSurfaceCls}`}
          >
            {store.logs.length === 0 ? (
              <div className={mutedCls}>暂无协议帧日志（连接或读写设备时实时记录 64 字节 TX/RX 报文）</div>
            ) : (
              store.logs.map((l) => (
                <div key={l.id} className="break-all">
                  <span className={mutedCls}>[{l.time}]</span>{' '}
                  <span
                    className={
                      l.dir === 'TX'
                        ? 'text-sky-500 font-bold'
                        : l.dir === 'RX'
                        ? 'text-emerald-500 font-bold'
                        : 'text-rose-500 font-bold'
                    }
                  >
                    {l.dir}
                  </span>{' '}
                  <span className="text-purple-500 dark:text-purple-300">({l.note})</span>{' '}
                  <span>{l.hex}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ---------------- 确认「写入全部」模态框 ---------------- */}
      {showWriteAllConfirm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-sm rounded-3xl border p-6 shadow-2xl flex flex-col gap-4 ${surfaceCls}`}>
            <h3 className="text-base font-bold">确认写入全部参数？</h3>
            <p className={`text-xs leading-relaxed ${mutedCls}`}>
              将把界面上的全部通道增益、静音、直通、延时、分频、EQ 及混音矩阵写入设备（约 174 帧）。注意：写入全部不包含「输入源切换」与「场景存盘」。
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowWriteAllConfirm(false)}
                className={`flex-1 py-2 rounded-xl border text-xs font-semibold ${secBtnCls}`}
              >
                取消
              </button>
              <button
                onClick={() => {
                  setShowWriteAllConfirm(false);
                  store.writeAll();
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold ${primaryBtnClass}`}
              >
                确认写入
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- 混音单元格编辑模态框 ---------------- */}
      {mixEditTarget && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className={`w-full max-w-xs rounded-3xl border p-5 shadow-2xl flex flex-col gap-3 ${surfaceCls}`}>
            <h3 className="text-sm font-bold">
              编辑混音增益 (IN{mixEditTarget.inCh} → OUT{mixEditTarget.outCh})
            </h3>
            <input
              type="number"
              min={0}
              max={GAIN_0DB_REF}
              value={mixEditTarget.value}
              onChange={(e) =>
                setMixEditTarget({ ...mixEditTarget, value: e.target.value })
              }
              className={`w-full border rounded-xl px-3 py-2 text-sm font-mono outline-none ${inputCls}`}
            />
            <div className={`text-[11px] ${mutedCls}`}>范围 0 – 4096（4096 = 0 dB）</div>
            <div className="flex gap-2">
              <button
                onClick={() => setMixEditTarget(null)}
                className={`flex-1 py-2 rounded-xl border text-xs font-semibold ${secBtnCls}`}
              >
                取消
              </button>
              <button
                onClick={() => {
                  const val = Math.max(0, Math.min(GAIN_0DB_REF, Number(mixEditTarget.value) || 0));
                  const { inCh, outCh } = mixEditTarget;
                  setMixEditTarget(null);
                  store.writeMixCell(inCh, outCh, val);
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold ${primaryBtnClass}`}
              >
                下发写入
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
