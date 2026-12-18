/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * store/deviceStore.ts — 设备状态仓库 + 单飞 TaskRunner（含 90s 超时看门狗与日志队列解耦）
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  buildWriteChannelSequence,
  buildWriteEnvSequence,
  cmdReadBtVersion,
  cmdReadChannelDelay,
  cmdReadChannelGain,
  cmdReadChannelMute,
  cmdReadChannelPage,
  cmdReadChannelPan,
  cmdReadEnv,
  cmdReadEqBand,
  cmdReadEqPage,
  cmdReadFactory,
  cmdReadHpf,
  cmdReadLineIn,
  cmdReadLpf,
  cmdReadMixPage,
  cmdReadNoiseGate,
  cmdReadScenario,
  cmdReadThroughBitmap,
  cmdReadTotalVolume,
  cmdReadVersion,
  cmdSaveScenario,
  cmdSwitchScenario,
  cmdWriteChannelThrough,
  cmdWriteEqBatchPage,
  cmdWriteEqSingle,
  cmdWriteMixGain,
  cmdWriteThroughBatch,
  cmdWriteTotalVolume,
} from '../core/commands';
import {
  ProtocolError,
  pad64,
  parseEnvFrame,
  parseEqPage,
  parseFactoryFrame,
  parseFilterSingle,
  parseMixPage,
  parseChannelPage,
  parseVersionFrame,
  readI16LE,
  readI32LE,
  readS8,
  readU16LE,
  readU32LE,
  validateResponse,
} from '../core/frames';
import {
  ChannelData,
  DspData,
  DspModel,
  EqBand,
  createDefaultDspData,
  createDefaultModel,
  deserializeDspConfig,
  serializeDspConfig,
} from '../core/model';
import {
  DEFAULT_EQ_FREQ_15,
  DEFAULT_EQ_FREQ_31,
  GAIN_0DB_REF,
  outTypeLabel,
  parseHexInput,
  toHexString,
  wireToEqDb,
  wireToQ,
} from '../core/units';
import { FaultMode, FrameLogDirection, HidDeviceEntry, HidLink } from '../transport/hidLink';

export interface LogEntry {
  id: number;
  time: string;
  dir: FrameLogDirection;
  hex: string;
  note: string;
}

export interface DirtyState {
  channel: boolean;
  eq: boolean;
  env: boolean;
  mix: boolean;
}

const MAX_LOG_LINES = 4000;
const TRIM_LOG_LINES = 1200;
const WATCHDOG_TIMEOUT_MS = 90_000; // D4 修复：90 秒超时看门狗

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function useDspDeviceStore() {
  const linkRef = useRef<HidLink | null>(null);
  if (!linkRef.current) {
    linkRef.current = new HidLink();
  }
  const link = linkRef.current;

  const [devices, setDevices] = useState<HidDeviceEntry[]>([]);
  const [selectedDevicePath, setSelectedDevicePath] = useState<string>('');
  const [connected, setConnected] = useState<boolean>(false);
  const [eqCountSetting, setEqCountSetting] = useState<15 | 31>(31);
  const [model, setModel] = useState<DspModel>(() => createDefaultModel(31));
  const [data, setData] = useState<DspData>(() => createDefaultDspData(createDefaultModel(31)));
  const [chCur, setChCur] = useState<number>(0);
  const [eqCh, setEqCh] = useState<number>(0);
  const [selectedEqBand, setSelectedEqBand] = useState<number | null>(0);
  const [dirty, setDirty] = useState<DirtyState>({
    channel: false,
    eq: false,
    env: false,
    mix: false,
  });

  // 单飞 TaskRunner 状态
  const busyRef = useRef<boolean>(false);
  const [busy, setBusy] = useState<boolean>(false);
  const [progressText, setProgressText] = useState<string>('');
  const [progressPct, setProgressPct] = useState<number>(0);
  const [statusText, setStatusText] = useState<string>('未连接 · 请先刷新并连接 DSP 设备');
  const [errorAlert, setErrorAlert] = useState<string | null>(null);
  const [faultMode, setFaultModeState] = useState<FaultMode>('none');

  // 独立日志队列与自检文本
  const logQueueRef = useRef<LogEntry[]>([]);
  const logIdRef = useRef<number>(1);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [infoLines, setInfoLines] = useState<string[]>([]);

  // 注册协议层日志回调（协议层只推原始帧，不耦合 UI）
  useEffect(() => {
    link.setLogger((dir, rawBytes, note) => {
      try {
        const entry: LogEntry = {
          id: logIdRef.current++,
          time: new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }),
          dir,
          hex: toHexString(rawBytes),
          note: note ?? '',
        };
        logQueueRef.current.push(entry);
      } catch {
        // D1 修复：日志解析异常绝不中断主轮询
      }
    });

    // 60ms 批量排空日志队列到 UI，超 4000 行删前 1200 行 (§1)
    const timer = setInterval(() => {
      try {
        if (logQueueRef.current.length === 0) return;
        const batch = logQueueRef.current.splice(0, logQueueRef.current.length);
        setLogs((prev) => {
          const merged = prev.concat(batch);
          if (merged.length > MAX_LOG_LINES) {
            return merged.slice(TRIM_LOG_LINES);
          }
          return merged;
        });
      } catch {
        // D1 修复：容错保护
      }
    }, 60);

    return () => clearInterval(timer);
  }, [link]);

  // 初次加载自动刷新一次设备列表
  useEffect(() => {
    link.enumerate().then((list) => {
      setDevices(list);
      if (list.length > 0) {
        setSelectedDevicePath(list[0].path);
      }
    });
  }, [link]);

  const setFaultMode = useCallback(
    (mode: FaultMode) => {
      link.setFaultMode(mode);
      setFaultModeState(mode);
    },
    [link]
  );

  /**
   * 单飞 TaskRunner (§1 + D4 90s 看门狗)
   */
  const runTask = useCallback(
    async <T,>(
      fn: (reportProgress: (msg: string, pct?: number) => void) => Promise<T>,
      busyLabel: string
    ): Promise<T | null> => {
      if (busyRef.current) {
        setErrorAlert('上一个操作还没完成，请等待当前事务结束');
        return null;
      }

      busyRef.current = true;
      setBusy(true);
      setErrorAlert(null);
      setProgressText(busyLabel);
      setProgressPct(5);

      let timerId: ReturnType<typeof setTimeout> | null = null;
      const watchdog = new Promise<never>((_, reject) => {
        timerId = setTimeout(() => {
          reject(new Error(`操作超时 (>90s)：${busyLabel}，已强制复位总线状态`));
        }, WATCHDOG_TIMEOUT_MS);
      });

      const reportProgress = (msg: string, pct?: number) => {
        setProgressText(msg);
        if (typeof pct === 'number') setProgressPct(Math.max(0, Math.min(100, pct)));
      };

      try {
        const result = await Promise.race([fn(reportProgress), watchdog]);
        setProgressPct(100);
        return result;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorAlert(msg);
        setStatusText(`失败: ${msg}`);
        return null;
      } finally {
        if (timerId) clearTimeout(timerId);
        busyRef.current = false;
        setBusy(false);
        setTimeout(() => {
          setProgressText('');
          setProgressPct(0);
        }, 1200);
      }
    },
    []
  );

  // ---------------- 内部事务逻辑（可在 connect / switchScenario / readAll 中复用） ----------------

  const executeReadAll = useCallback(
    async (
      targetModel: DspModel,
      reportProgress: (msg: string, pct?: number) => void
    ): Promise<DspData> => {
      const nextData = createDefaultDspData(targetModel);
      const warnings: string[] = [];

      const safeStep = async <T,>(label: string, fn: () => Promise<T>): Promise<T | null> => {
        try {
          return await fn();
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          warnings.push(`${label}: ${msg}`);
          return null;
        }
      };

      // 1. 读环境
      reportProgress('读取环境参数…', 10);
      const envRsp = await safeStep('读环境整帧', () => link.request(cmdReadEnv().frame, '读环境整帧'));
      if (envRsp) {
        nextData.env = parseEnvFrame(envRsp, targetModel.outCount);
      }
      const lineInRsp = await safeStep('读当前输入源', () =>
        link.request(cmdReadLineIn().frame, '读当前输入源')
      );
      if (lineInRsp) {
        nextData.lineIn = readS8(lineInRsp, 5);
      } else {
        nextData.lineIn = nextData.env.defaultSource;
      }
      const scnRsp = await safeStep('读当前场景', () => link.request(cmdReadScenario().frame, '读当前场景'));
      if (scnRsp) {
        nextData.scenario = Math.max(1, Math.min(6, readI32LE(scnRsp, 4) || 1));
      }

      // 2. 读直通位图
      reportProgress('读取直通状态…', 20);
      const thruRsp = await safeStep('读直通位图', () =>
        link.request(cmdReadThroughBitmap().frame, '读直通位图')
      );
      const thruMask = thruRsp ? thruRsp[4] : 0;

      // 3. 读通道页 (ceil(out/4))
      reportProgress('读取输出通道参数…', 32);
      const chPages = Math.ceil(targetModel.outCount / 4);
      for (let p = 0; p < chPages; p++) {
        const rsp = await safeStep(`读通道页${p}`, () =>
          link.request(cmdReadChannelPage(p).frame, `读通道页${p}`)
        );
        if (rsp) {
          const parsedChs = parseChannelPage(rsp, nextData.channels, targetModel.eqCount);
          for (const c of parsedChs) {
            if (c.ch < targetModel.outCount) {
              c.through = ((thruMask >> c.ch) & 1) !== 0 || c.through;
              c.outType = nextData.env.outputTypes[c.ch] ?? c.outType;
              nextData.channels[c.ch] = c;
            }
          }
        }
      }

      // 4. 逐通道读输出增益 & Pan
      reportProgress('读取输出增益与 Pan…', 45);
      for (let ch = 0; ch < targetModel.outCount; ch++) {
        const gRsp = await safeStep(`CH${ch} 读增益`, () =>
          link.request(cmdReadChannelGain(ch).frame, `CH${ch} 读增益`)
        );
        if (gRsp && nextData.channels[ch]) {
          nextData.channels[ch].gain = Math.min(GAIN_0DB_REF, readU32LE(gRsp, 8));
        }
      }

      // 5. 读 EQ 页 (ceil(eqCount/11) × outCount)
      const eqPages = Math.ceil(targetModel.eqCount / 11);
      for (let ch = 0; ch < targetModel.outCount; ch++) {
        reportProgress(`读取 CH${ch} EQ (${ch + 1}/${targetModel.outCount})…`, 50 + Math.round((ch / targetModel.outCount) * 35));
        const allBands: EqBand[] = [];
        for (let p = 0; p < eqPages; p++) {
          const eqRsp = await safeStep(`CH${ch} 读EQ页${p}`, () =>
            link.request(cmdReadEqPage(ch, p).frame, `CH${ch} 读EQ页${p}`)
          );
          if (eqRsp) {
            allBands.push(...parseEqPage(eqRsp));
          }
        }
        if (allBands.length > 0 && nextData.channels[ch]) {
          nextData.channels[ch].eq = allBands.slice(0, targetModel.eqCount);
        }
      }

      // 6. 读混音矩阵页 (ceil(out/3))
      reportProgress('读取混音矩阵…', 90);
      const mixPages = Math.ceil(targetModel.outCount / 3);
      for (let p = 0; p < mixPages; p++) {
        const mixRsp = await safeStep(`读混音页${p}`, () =>
          link.request(cmdReadMixPage(p).frame, `读混音页${p}`)
        );
        if (mixRsp) {
          const rows = parseMixPage(mixRsp, targetModel.inCount);
          for (const row of rows) {
            nextData.mix[row.outCh] = row.gains;
          }
        }
      }

      nextData.warnings = warnings;
      return nextData;
    },
    [link]
  );

  // 公共安全写 EQ（统一 #14 与 #15，优先批量，失败自动逐段降级，修复 D8）
  const writeEqSafeInternal = useCallback(
    async (
      ch: number,
      bands: EqBand[],
      reportProgress?: (msg: string, pct?: number) => void
    ): Promise<{ ok: boolean; fallbackCount: number; failedCmd?: string }> => {
      const pages = Math.ceil(bands.length / 11);
      let batchFailed = false;

      for (let p = 0; p < pages; p++) {
        const slice = bands.slice(p * 11, (p + 1) * 11);
        try {
          await link.request(cmdWriteEqBatchPage(ch, p, slice).frame, `CH${ch} 批量写EQ页${p}`);
          await sleep(20);
        } catch {
          batchFailed = true;
          break;
        }
      }

      if (!batchFailed) {
        return { ok: true, fallbackCount: 0 };
      }

      // 自动降级逐段写入
      let fallbackCount = 0;
      for (let i = 0; i < bands.length; i++) {
        reportProgress?.(`CH${ch} 批量异常，降级逐段写 EQ ${i + 1}/${bands.length}…`);
        const cmd = cmdWriteEqSingle(ch, i, bands[i]);
        try {
          await link.request(cmd.frame, cmd.name);
          fallbackCount++;
          await sleep(30);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return { ok: false, fallbackCount, failedCmd: `${cmd.name} (${msg})` };
        }
      }
      return { ok: true, fallbackCount };
    },
    [link]
  );

  // ---------------- 25 个按钮业务处理函数 ----------------

  // #1 刷新
  const refreshDevices = useCallback(async () => {
    const list = await link.enumerate();
    setDevices(list);
    if (list.length > 0 && !list.some((d) => d.path === selectedDevicePath)) {
      setSelectedDevicePath(list[0].path);
    }
    setStatusText(list.length > 0 ? `发现 ${list.length} 个 HID 设备` : '未发现目标 HID 设备');
  }, [link, selectedDevicePath]);

  const requestRealWebHid = useCallback(async () => {
    try {
      const list = await link.requestBrowserHidPermission();
      setDevices(list);
      const real = list.find((d) => d.kind === 'webhid');
      if (real) setSelectedDevicePath(real.path);
      setStatusText(`已授权设备列表（共 ${list.length} 个）`);
    } catch (err) {
      setErrorAlert(err instanceof Error ? err.message : String(err));
    }
  }, [link]);

  // #2 连接
  const connect = useCallback(
    async (manualPath?: string) => {
      const targetPath = (manualPath ?? selectedDevicePath).split('|').pop()?.trim() ?? '';
      if (!targetPath) {
        setErrorAlert('请先选择或输入一个设备路径');
        return;
      }

      await runTask(async (report) => {
        report('正在打开 HID 接口…', 5);
        await link.open(targetPath, devices);

        try {
          report('握手：读取版本与工厂配置…', 12);
          const verRsp = await link.request(cmdReadVersion().frame, '握手读版本');
          const verPart = parseVersionFrame(verRsp);

          const facRsp = await link.request(cmdReadFactory().frame, '握手读工厂配置');
          const facPart = parseFactoryFrame(facRsp, eqCountSetting);

          const nextModel: DspModel = {
            ...createDefaultModel(eqCountSetting),
            ...verPart,
            ...facPart,
            eqCount: eqCountSetting,
          };

          const loaded = await executeReadAll(nextModel, report);
          setModel(nextModel);
          setData(loaded);
          setConnected(true);
          setDirty({ channel: false, eq: false, env: false, mix: false });
          setStatusText(
            loaded.warnings.length > 0
              ? `已连接：${nextModel.display} | 警告 ${loaded.warnings.length} 条`
              : `已连接：${nextModel.display} | ${nextModel.protocolStr} | ${nextModel.firmware} | ${nextModel.inCount}x${nextModel.outCount} EQ${nextModel.eqCount} | ${nextModel.btVersion}`
          );
        } catch (err) {
          await link.close();
          setConnected(false);
          throw err;
        }
      }, '正在连接设备…');
    },
    [devices, eqCountSetting, executeReadAll, link, runTask, selectedDevicePath]
  );

  // #3 断开
  const disconnect = useCallback(async () => {
    await link.close();
    setConnected(false);
    setStatusText('已断开连接');
  }, [link]);

  // #4 读取全部
  const readAll = useCallback(async () => {
    if (!connected) {
      setErrorAlert('请先连接设备');
      return;
    }
    await runTask(async (report) => {
      const loaded = await executeReadAll(model, report);
      setData(loaded);
      setDirty({ channel: false, eq: false, env: false, mix: false });
      setStatusText(
        loaded.warnings.length > 0
          ? `读取全部完成（警告 ${loaded.warnings.length} 条）`
          : '读取全部完成（41 帧校验正常）'
      );
    }, '读取全部参数 (41 帧)…');
  }, [connected, executeReadAll, model, runTask]);

  // #5 写入全部 (174 帧，§6 严格顺序 + 事务汇报)
  const writeAll = useCallback(async () => {
    if (!connected) {
      setErrorAlert('请先连接设备');
      return;
    }
    await runTask(async (report) => {
      const failedSteps: string[] = [];
      let sentFrames = 0;

      // 1. 环境段 (13 帧：总音量 + 7路音量 + 噪声门/时间 + PWM + 主源衰减 + 开机延时)
      report('1/7 写入环境与输入音量…', 5);
      const envSeq = buildWriteEnvSequence(data.env, data.lineIn).slice(0, 13);
      for (const cmd of envSeq) {
        try {
          await link.request(cmd.frame, cmd.name);
          sentFrames++;
        } catch (err) {
          failedSteps.push(`${cmd.name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      // 2. 逐通道增益
      report('2/7 写入通道增益…', 15);
      for (let ch = 0; ch < model.outCount; ch++) {
        const chData = data.channels[ch];
        if (!chData) continue;
        const seq = buildWriteChannelSequence(chData);
        try {
          await link.request(seq[0].frame, seq[0].name);
          sentFrames++;
        } catch (err) {
          failedSteps.push(`${seq[0].name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      // 3. 逐通道静音（必须在增益之后）
      report('3/7 写入通道静音状态…', 25);
      for (let ch = 0; ch < model.outCount; ch++) {
        const chData = data.channels[ch];
        if (!chData) continue;
        const seq = buildWriteChannelSequence(chData);
        try {
          await link.request(seq[1].frame, seq[1].name);
          sentFrames++;
        } catch (err) {
          failedSteps.push(`${seq[1].name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      // 4. 直通（优先批量，失败逐通道）
      report('4/7 写入直通配置…', 32);
      const thruFlags = Array.from({ length: model.outCount }, (_, i) => !!data.channels[i]?.through);
      try {
        await link.request(cmdWriteThroughBatch(thruFlags).frame, '批量写直通');
        sentFrames++;
      } catch {
        for (let ch = 0; ch < model.outCount; ch++) {
          const cmd = cmdWriteChannelThrough(ch, thruFlags[ch]);
          try {
            await link.request(cmd.frame, cmd.name);
            sentFrames++;
          } catch (err) {
            failedSteps.push(`${cmd.name}: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }

      // 5. 逐通道 Pan → 延时 → 输出类型 → HPF → LPF
      report('5/7 写入 Pan / 延时 / 分频滤波器…', 45);
      for (let ch = 0; ch < model.outCount; ch++) {
        const chData = data.channels[ch];
        if (!chData) continue;
        const seq = buildWriteChannelSequence(chData).slice(3); // Pan, Delay, OutType, HPF, LPF
        for (const cmd of seq) {
          try {
            await link.request(cmd.frame, cmd.name);
            sentFrames++;
          } catch (err) {
            failedSteps.push(`${cmd.name}: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }

      // 6. 逐通道 EQ (优先批量，失败回退逐段)
      let totalFallback = 0;
      for (let ch = 0; ch < model.outCount; ch++) {
        report(`6/7 写入 CH${ch} EQ (${ch + 1}/${model.outCount})…`, 58 + Math.round((ch / model.outCount) * 20));
        const bands = data.channels[ch]?.eq ?? [];
        const res = await writeEqSafeInternal(ch, bands, report);
        totalFallback += res.fallbackCount;
        if (!res.ok && res.failedCmd) {
          failedSteps.push(res.failedCmd);
        } else {
          sentFrames += Math.ceil(bands.length / 11);
        }
      }

      // 7. 混音矩阵逐格下发
      const totalMix = model.outCount * model.inCount;
      let mixDone = 0;
      for (let outCh = 0; outCh < model.outCount; outCh++) {
        for (let inCh = 0; inCh < model.inCount; inCh++) {
          mixDone++;
          if (mixDone % 10 === 0 || mixDone === totalMix) {
            report(`7/7 写入混音矩阵 (${mixDone}/${totalMix})…`, 80 + Math.round((mixDone / totalMix) * 20));
          }
          const g = data.mix[outCh]?.[inCh] ?? 0;
          const cmd = cmdWriteMixGain(inCh, outCh, g);
          try {
            await link.request(cmd.frame, cmd.name);
            sentFrames++;
          } catch (err) {
            failedSteps.push(`${cmd.name}: ${err instanceof Error ? err.message : String(err)}`);
          }
        }
      }

      if (failedSteps.length > 0) {
        throw new Error(`写入全部存在 ${failedSteps.length} 处子命令失败：${failedSteps.slice(0, 3).join('；')}`);
      }

      setDirty({ channel: false, eq: false, env: false, mix: false });
      setStatusText(
        `写入全部成功（共发送 ${sentFrames} 帧${totalFallback > 0 ? `，EQ降级逐段 ${totalFallback} 次` : ''}；注：不含输入源与场景存盘）`
      );
    }, '写入全部参数到设备…');
  }, [connected, data, link, model, runTask, writeEqSafeInternal]);

  // #6 保存场景 (D13 修复：等应答确认)
  const saveScenario = useCallback(
    async (scnNo: number) => {
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      await runTask(async (report) => {
        report(`正在保存到场景 ${scnNo}…`, 40);
        const cmd = cmdSaveScenario(scnNo);
        await link.request(cmd.frame, cmd.name);
        setData((prev) => ({ ...prev, scenario: scnNo }));
        setStatusText(`已保存并确认写入场景 ${scnNo}`);
      }, `保存场景 ${scnNo}…`);
    },
    [connected, link, runTask]
  );

  // #7 切换场景 (D13 修复：切换后自动触发增量重读)
  const switchScenario = useCallback(
    async (scnNo: number) => {
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      await runTask(async (report) => {
        report(`切换到场景 ${scnNo}…`, 10);
        const cmd = cmdSwitchScenario(scnNo);
        await link.request(cmd.frame, cmd.name);
        report(`正在重读场景 ${scnNo} 参数…`, 25);
        const loaded = await executeReadAll(model, report);
        loaded.scenario = scnNo;
        setData(loaded);
        setDirty({ channel: false, eq: false, env: false, mix: false });
        setStatusText(`已切换到场景 ${scnNo} 并同步最新参数`);
      }, `切换场景 ${scnNo}…`);
    },
    [connected, executeReadAll, link, model, runTask]
  );

  // #8 应用总音量
  const applyTotalVolume = useCallback(
    async (vol: number) => {
      setData((prev) => ({ ...prev, env: { ...prev.env, totalVolume: vol } }));
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      await runTask(async () => {
        const cmd = cmdWriteTotalVolume(vol);
        await link.request(cmd.frame, cmd.name);
        setStatusText(`总音量 ${vol} 已下发 (0x0B)`);
      }, '应用总音量…');
    },
    [connected, link, runTask]
  );

  // #9 写入本通道 (严格 8 帧事务，D9 修复：收集每帧结果，失败定位具体子命令)
  const writeChannel = useCallback(
    async (ch: number) => {
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      const chData = data.channels[ch];
      if (!chData) return;

      await runTask(async (report) => {
        const seq = buildWriteChannelSequence(chData);
        for (let i = 0; i < seq.length; i++) {
          const cmd = seq[i];
          report(`CH${ch}: ${cmd.name} (${i + 1}/8)…`, Math.round(((i + 1) / seq.length) * 100));
          try {
            await link.request(cmd.frame, cmd.name);
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            throw new Error(`写入 CH${ch} 在子命令「${cmd.name}」处失败 (${msg})`);
          }
        }
        setDirty((prev) => ({ ...prev, channel: false }));
        setStatusText(`CH${ch} 全部 8 帧写入成功并校验`);
      }, `写入 CH${ch}…`);
    },
    [connected, data.channels, link, runTask]
  );

  // #10 读回本通道 (6 帧：增益/静音/Pan/延时 + 独立 try 的 HPF/LPF)
  const readChannel = useCallback(
    async (ch: number) => {
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      await runTask(async (report) => {
        const base = { ...(data.channels[ch] ?? createDefaultDspData(model).channels[ch]) };
        report(`读回 CH${ch} 基础参数…`, 30);

        const gRsp = await link.request(cmdReadChannelGain(ch).frame, `CH${ch} 读增益`);
        base.gain = Math.min(GAIN_0DB_REF, readU32LE(gRsp, 8));

        const mRsp = await link.request(cmdReadChannelMute(ch).frame, `CH${ch} 读静音`);
        base.mute = readU32LE(mRsp, 8) === 0;

        const pRsp = await link.request(cmdReadChannelPan(ch).frame, `CH${ch} 读Pan`);
        base.pan = readI32LE(pRsp, 8);

        const dRsp = await link.request(cmdReadChannelDelay(ch).frame, `CH${ch} 读延时`);
        base.delay = readU32LE(dRsp, 8);

        report(`读回 CH${ch} 分频滤波器…`, 75);
        try {
          const hRsp = await link.request(cmdReadHpf(ch).frame, `CH${ch} 读HPF`);
          base.hpf = parseFilterSingle(hRsp, false);
        } catch (err) {
          // 独立 try：失败记警告不阻断其余回填
          setData((prev) => ({
            ...prev,
            warnings: [...prev.warnings, `CH${ch} 读HPF失败: ${err instanceof Error ? err.message : String(err)}`],
          }));
        }

        try {
          const lRsp = await link.request(cmdReadLpf(ch).frame, `CH${ch} 读LPF`);
          base.lpf = parseFilterSingle(lRsp, true);
        } catch (err) {
          setData((prev) => ({
            ...prev,
            warnings: [...prev.warnings, `CH${ch} 读LPF失败: ${err instanceof Error ? err.message : String(err)}`],
          }));
        }

        setData((prev) => ({
          ...prev,
          channels: { ...prev.channels, [ch]: base },
        }));
        setDirty((prev) => ({ ...prev, channel: false }));
        setStatusText(`CH${ch} 参数已从设备读回`);
      }, `读回 CH${ch}…`);
    },
    [connected, data.channels, link, model, runTask]
  );

  // #11 导出全部配置
  const exportConfigJson = useCallback(() => {
    const json = serializeDspConfig(data);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `acme_dsp_config_${model.customerModel}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusText('已导出全部配置 JSON');
  }, [data, model.customerModel]);

  // #12 导入配置到界面 (D7 修复：保留 model 键)
  const importConfigJson = useCallback(
    (jsonText: string) => {
      try {
        const imported = deserializeDspConfig(jsonText, model);
        setData(imported);
        setModel(imported.model);
        setDirty({ channel: true, eq: true, env: true, mix: true });
        setStatusText('已导入配置到界面（仅内存，尚未下发至设备）');
      } catch (err) {
        setErrorAlert(`导入配置失败: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [model]
  );

  // #13 读本通道 EQ
  const readEqChannel = useCallback(
    async (ch: number) => {
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      await runTask(async (report) => {
        const pages = Math.ceil(model.eqCount / 11);
        const allBands: EqBand[] = [];
        for (let p = 0; p < pages; p++) {
          report(`读取 CH${ch} EQ 页 ${p + 1}/${pages}…`, Math.round(((p + 1) / pages) * 100));
          const rsp = await link.request(cmdReadEqPage(ch, p).frame, `CH${ch} 读EQ页${p}`);
          allBands.push(...parseEqPage(rsp));
        }
        if (allBands.length === 0) {
          throw new Error('EQ 回读为空');
        }
        setData((prev) => ({
          ...prev,
          channels: {
            ...prev.channels,
            [ch]: { ...prev.channels[ch], eq: allBands.slice(0, model.eqCount) },
          },
        }));
        setDirty((prev) => ({ ...prev, eq: false }));
        setStatusText(`CH${ch} EQ (${allBands.length} 段) 已读回`);
      }, `读 CH${ch} EQ…`);
    },
    [connected, link, model.eqCount, runTask]
  );

  // #14 写本通道 EQ（批量，自动降级逐段）
  const writeEqChannel = useCallback(
    async (ch: number) => {
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      const bands = data.channels[ch]?.eq ?? [];
      await runTask(async (report) => {
        const res = await writeEqSafeInternal(ch, bands, report);
        if (!res.ok) {
          throw new Error(`写 CH${ch} EQ 失败：${res.failedCmd}`);
        }
        setDirty((prev) => ({ ...prev, eq: false }));
        setStatusText(
          res.fallbackCount > 0
            ? `CH${ch} EQ 已降级逐段写入 (${res.fallbackCount} 段)`
            : `CH${ch} EQ 批量写入成功`
        );
      }, `写 CH${ch} EQ…`);
    },
    [connected, data.channels, runTask, writeEqSafeInternal]
  );

  // #15 全部通道写 EQ（统一安全路径，修复 D8）
  const writeEqAll = useCallback(async () => {
    if (!connected) {
      setErrorAlert('请先连接设备');
      return;
    }
    await runTask(async (report) => {
      let totalFallback = 0;
      for (let ch = 0; ch < model.outCount; ch++) {
        report(`写入全部 EQ：CH${ch} (${ch + 1}/${model.outCount})…`, Math.round(((ch + 1) / model.outCount) * 100));
        const bands = data.channels[ch]?.eq ?? [];
        const res = await writeEqSafeInternal(ch, bands, report);
        totalFallback += res.fallbackCount;
        if (!res.ok) {
          throw new Error(`全部通道写 EQ 在 CH${ch} 失败：${res.failedCmd}`);
        }
      }
      setDirty((prev) => ({ ...prev, eq: false }));
      setStatusText(
        `全部 ${model.outCount} 通道 EQ 写入完成${totalFallback > 0 ? `（降级逐段 ${totalFallback} 次）` : ''}`
      );
    }, '全部通道写 EQ…');
  }, [connected, data.channels, model.outCount, runTask, writeEqSafeInternal]);

  // #16 应用到选中段
  const applyEqBand = useCallback(
    async (ch: number, bandIdx: number | null, bandData: EqBand) => {
      if (bandIdx === null || bandIdx < 0) {
        setErrorAlert('先在表里选一段 EQ');
        return;
      }
      setData((prev) => {
        const chItem = prev.channels[ch];
        if (!chItem) return prev;
        const nextEq = [...chItem.eq];
        nextEq[bandIdx] = bandData;
        return { ...prev, channels: { ...prev.channels, [ch]: { ...chItem, eq: nextEq } } };
      });
      if (!connected) {
        setDirty((prev) => ({ ...prev, eq: true }));
        setStatusText(`未连接：CH${ch} 段${bandIdx + 1} 仅更新内存`);
        return;
      }
      await runTask(async () => {
        const cmd = cmdWriteEqSingle(ch, bandIdx, bandData);
        await link.request(cmd.frame, cmd.name);
        setStatusText(`CH${ch} EQ 段${bandIdx + 1} 已应用到设备`);
      }, `应用 EQ 段${bandIdx + 1}…`);
    },
    [connected, link, runTask]
  );

  // #17 恢复默认频点 (仅内存 + D10 脏标记)
  const resetEqFreqsMemory = useCallback(
    (ch: number) => {
      const defaults = model.eqCount === 15 ? DEFAULT_EQ_FREQ_15 : DEFAULT_EQ_FREQ_31;
      setData((prev) => {
        const chItem = prev.channels[ch];
        if (!chItem) return prev;
        const nextEq = chItem.eq.map((b, i) => ({ ...b, freq: defaults[i] ?? b.freq }));
        return { ...prev, channels: { ...prev.channels, [ch]: { ...chItem, eq: nextEq } } };
      });
      setDirty((prev) => ({ ...prev, eq: true }));
      setStatusText(`CH${ch} 频点已恢复默认（仅内存，未下发，请点「写本通道 EQ」）`);
    },
    [model.eqCount]
  );

  // #18 全部段置 0 dB (仅内存 + D10 脏标记)
  const zeroEqMemory = useCallback((ch: number) => {
    setData((prev) => {
      const chItem = prev.channels[ch];
      if (!chItem) return prev;
      const nextEq = chItem.eq.map((b) => ({ ...b, gain: 0 }));
      return { ...prev, channels: { ...prev.channels, [ch]: { ...chItem, eq: nextEq } } };
    });
    setDirty((prev) => ({ ...prev, eq: true }));
    setStatusText(`CH${ch} 全部 EQ 段已置 0 dB（仅内存，未下发，请点「写本通道 EQ」）`);
  }, []);

  // #19 读回环境 (2帧)
  const readEnv = useCallback(async () => {
    if (!connected) {
      setErrorAlert('请先连接设备');
      return;
    }
    await runTask(async (report) => {
      report('读取环境整帧…', 50);
      const envRsp = await link.request(cmdReadEnv().frame, '读环境整帧');
      const parsedEnv = parseEnvFrame(envRsp, model.outCount);

      let nextLineIn = parsedEnv.defaultSource;
      try {
        const lineRsp = await link.request(cmdReadLineIn().frame, '读当前输入源');
        nextLineIn = readS8(lineRsp, 5);
      } catch {
        // 第二帧失败可忽略
      }

      setData((prev) => ({ ...prev, env: parsedEnv, lineIn: nextLineIn }));
      setDirty((prev) => ({ ...prev, env: false }));
      setStatusText(`环境已读回 (实测起始偏移 offset=${parsedEnv._offset})`);
    }, '读回环境参数…');
  }, [connected, link, model.outCount, runTask]);

  // #20 写入环境 (15 帧固定顺序)
  const writeEnv = useCallback(async () => {
    if (!connected) {
      setErrorAlert('请先连接设备');
      return;
    }
    await runTask(async (report) => {
      const seq = buildWriteEnvSequence(data.env, data.lineIn);
      for (let i = 0; i < seq.length; i++) {
        const cmd = seq[i];
        report(`写入环境：${cmd.name} (${i + 1}/15)…`, Math.round(((i + 1) / seq.length) * 100));
        try {
          await link.request(cmd.frame, cmd.name);
        } catch (err) {
          throw new Error(`写入环境在「${cmd.name}」处失败: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
      setDirty((prev) => ({ ...prev, env: false }));
      setStatusText('环境参数 15 帧全部写入成功');
    }, '写入环境参数 (15 帧)…');
  }, [connected, data.env, data.lineIn, link, runTask]);

  // 混音矩阵单格写入
  const writeMixCell = useCallback(
    async (inCh: number, outCh: number, gain: number) => {
      const clamped = Math.max(0, Math.min(GAIN_0DB_REF, Math.round(gain)));
      setData((prev) => {
        const row = [...(prev.mix[outCh] ?? [])];
        row[inCh] = clamped;
        return { ...prev, mix: { ...prev.mix, [outCh]: row } };
      });
      if (!connected) {
        setDirty((prev) => ({ ...prev, mix: true }));
        setStatusText(`未连接：混音 IN${inCh}→OUT${outCh}=${clamped} 仅内存`);
        return;
      }
      await runTask(async () => {
        const cmd = cmdWriteMixGain(inCh, outCh, clamped);
        await link.request(cmd.frame, cmd.name);
        setStatusText(`混音 IN${inCh}→OUT${outCh} 已写入 ${clamped}`);
      }, `写入混音格…`);
    },
    [connected, link, runTask]
  );

  // #21 逐条自检（含 11 项单点读 + D12 EQ 增益单位往返标定测试）
  const runSelfTest = useCallback(async () => {
    if (!connected) {
      setErrorAlert('未连接设备，请先连接后再执行逐条自检');
      return;
    }
    await runTask(async (report) => {
      const lines: string[] = [];
      const push = (s: string) => lines.push(s);

      push(`=== ACME DSP 协议自检 (${new Date().toLocaleTimeString()}) ===`);
      push(`[1] 版本帧解析: 协议=${model.protocolStr} 前缀=${model.customerPrefix} 客户ID=${model.customerId} 型号=${model.customerModel} 硬件=${model.hwModel} 固件=${model.firmware} BT=${model.btVersion}`);
      if (model.rawVersion.length > 0) {
        push(`    版本原始 Hex: ${toHexString(model.rawVersion).slice(0, 80)}…`);
      }

      push(`[2] 工厂配置帧解析: 输入=${model.inCount} 输出=${model.outCount} EQ=${model.eqCount} 高电平=${model.highN} 低电平=${model.lowN} OTG=${model.otg}`);
      push(`    输入映射: ${Object.entries(model.inputMap).map(([k, v]) => `${k}:${v}`).join(' ')}`);

      report('自检：读环境整帧…', 20);
      try {
        const eRsp = await link.request(cmdReadEnv().frame, '自检读环境');
        const e = parseEnvFrame(eRsp, model.outCount);
        push(`[3] 环境帧解析 (实测偏移 offset=${e._offset}): 总音量=${e.totalVolume} 默认源=${e.defaultSource} 噪声门=${e.noiseGate}dB PWM=${e.pwm} 开机语音延时=${e.bootVoiceDelay}`);
        push(`    输出类型: ${e.outputTypes.map((t, i) => `CH${i}=${outTypeLabel(t)}`).join(' | ')}`);
      } catch (err) {
        push(`[3] 失败: 环境整帧 (${err instanceof Error ? err.message : String(err)})`);
      }

      push('[4] 11 项单点读抽样:');
      const checks: Array<{ label: string; run: () => Promise<string> }> = [
        {
          label: '当前场景',
          run: async () => `${readI32LE(await link.request(cmdReadScenario().frame, '自检场景'), 4)}`,
        },
        {
          label: '总音量',
          run: async () => `${(await link.request(cmdReadTotalVolume().frame, '自检音量'))[4]}`,
        },
        {
          label: '输入源',
          run: async () => `${readS8(await link.request(cmdReadLineIn().frame, '自检输入源'), 5)}`,
        },
        {
          label: '噪声门限',
          run: async () => `-${readI32LE(await link.request(cmdReadNoiseGate().frame, '自检噪声门'), 4)} dB`,
        },
        {
          label: 'CH0 增益',
          run: async () => `${readU32LE(await link.request(cmdReadChannelGain(0).frame, '自检CH0增益'), 8)} (4096=0dB)`,
        },
        {
          label: 'CH0 延时',
          run: async () => `${readU32LE(await link.request(cmdReadChannelDelay(0).frame, '自检CH0延时'), 8)} samples`,
        },
        {
          label: 'CH0 静音',
          run: async () => (readU32LE(await link.request(cmdReadChannelMute(0).frame, '自检CH0静音'), 8) === 0 ? '静音(0)' : '非静音(1)'),
        },
        {
          label: 'CH0 EQ段1',
          run: async () => {
            const r = await link.request(cmdReadEqBand(0, 0).frame, '自检EQ段1');
            return `freq=${readU16LE(r, 6)}Hz Q=${wireToQ(r[5])} gain=${wireToEqDb(readI16LE(r, 8))}dB (raw=${readI16LE(r, 8)})`;
          },
        },
        {
          label: 'CH0 HPF',
          run: async () => {
            const f = parseFilterSingle(await link.request(cmdReadHpf(0).frame, '自检HPF'), false);
            return `type=${f.type} freq=${f.freq}Hz slope=${f.slope}`;
          },
        },
        {
          label: 'CH0 LPF',
          run: async () => {
            const f = parseFilterSingle(await link.request(cmdReadLpf(0).frame, '自检LPF'), true);
            return `type=${f.type} freq=${f.freq}Hz slope=${f.slope}`;
          },
        },
        {
          label: '蓝牙版本',
          run: async () => {
            const r = await link.request(cmdReadBtVersion().frame, '自检蓝牙版本');
            return new TextDecoder().decode(r.slice(4, 20)).replace(/\0+$/, '');
          },
        },
      ];

      for (let i = 0; i < checks.length; i++) {
        const c = checks[i];
        report(`自检 (${i + 1}/${checks.length}): ${c.label}…`, 30 + Math.round((i / checks.length) * 55));
        try {
          const val = await c.run();
          push(`    ✓ ${c.label}: ${val}`);
        } catch (err) {
          push(`    ✗ 失败: ${c.label} — ${err instanceof Error ? err.message : String(err)}`);
        }
      }

      // D12 EQ 增益单位往返标定（写已知值 +3.5dB -> 读回校验 -> 恢复原值）
      report('自检：EQ 增益单位往返标定…', 90);
      try {
        const origBand = data.channels[0]?.eq[0] ?? { freq: 20, q: 1.4, gain: 0 };
        const testBand: EqBand = { ...origBand, gain: 3.5 };
        await link.request(cmdWriteEqSingle(0, 0, testBand).frame, '标定写EQ(+3.5dB)');
        const readBack = await link.request(cmdReadEqBand(0, 0).frame, '标定读EQ');
        const rawI16 = readI16LE(readBack, 8);
        const decodedDb = wireToEqDb(rawI16);
        await link.request(cmdWriteEqSingle(0, 0, origBand).frame, '标定恢复原EQ');
        push(`[5] EQ 增益往返标定 (D12): 写入 +3.5 dB → 线值 i16=${rawI16} → 回读=${decodedDb} dB (${rawI16 === 35 ? '标定通过: ×0.1 dB' : '需重标定'})`);
      } catch (err) {
        push(`[5] 失败: EQ 往返标定 — ${err instanceof Error ? err.message : String(err)}`);
      }

      setInfoLines(lines);
      setStatusText('逐条自检完成');
    }, '正在逐条自检…');
  }, [connected, data.channels, link, model, runTask]);

  // #22 清空自检信息
  const clearInfo = useCallback(() => setInfoLines([]), []);

  // #23 发送原始帧
  const sendRawHex = useCallback(
    async (hexStr: string, expectReply: boolean) => {
      if (!connected) {
        setErrorAlert('请先连接设备');
        return;
      }
      const parsed = parseHexInput(hexStr);
      if (!parsed) {
        setErrorAlert('格式错误：请输入用空格分隔的十六进制字节（如 51 03 00 04）');
        return;
      }
      const frame = pad64(parsed);
      await runTask(async () => {
        if (expectReply) {
          const rsp = await link.request(frame, '原始帧请求');
          validateResponse(rsp, '原始帧应答');
          setStatusText(`原始帧已发送并收到合法应答 (0x11)`);
        } else {
          await link.send(frame, '原始帧单发');
          setStatusText('原始帧已单发 (无回读)');
        }
      }, '发送原始帧…');
    },
    [connected, link, runTask]
  );

  // #24 导出日志 (acme_log.txt UTF-8)
  const exportLogs = useCallback(() => {
    const content = logs
      .map((l) => `[${l.time}] [${l.dir}] ${l.note ? `(${l.note}) ` : ''}${l.hex}`)
      .join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'acme_log.txt';
    a.click();
    URL.revokeObjectURL(url);
    setStatusText(`已导出 ${logs.length} 条日志到 acme_log.txt`);
  }, [logs]);

  // #25 清空日志
  const clearLogs = useCallback(() => {
    logQueueRef.current = [];
    setLogs([]);
  }, []);

  // 本地修改通道字段（仅更新内存 + 置脏标记）
  const updateChannelLocal = useCallback((ch: number, patch: Partial<ChannelData>) => {
    setData((prev) => {
      const existing = prev.channels[ch];
      if (!existing) return prev;
      return {
        ...prev,
        channels: {
          ...prev.channels,
          [ch]: { ...existing, ...patch },
        },
      };
    });
    setDirty((prev) => ({ ...prev, channel: true }));
  }, []);

  const updateEnvLocal = useCallback((patch: Partial<DspData['env']>, lineIn?: number) => {
    setData((prev) => ({
      ...prev,
      env: { ...prev.env, ...patch },
      lineIn: typeof lineIn === 'number' ? lineIn : prev.lineIn,
    }));
    setDirty((prev) => ({ ...prev, env: true }));
  }, []);

  return {
    devices,
    selectedDevicePath,
    setSelectedDevicePath,
    connected,
    eqCountSetting,
    setEqCountSetting,
    model,
    data,
    chCur,
    setChCur,
    eqCh,
    setEqCh,
    selectedEqBand,
    setSelectedEqBand,
    dirty,
    busy,
    progressText,
    progressPct,
    statusText,
    errorAlert,
    setErrorAlert,
    faultMode,
    setFaultMode,
    logs,
    infoLines,
    refreshDevices,
    requestRealWebHid,
    connect,
    disconnect,
    readAll,
    writeAll,
    saveScenario,
    switchScenario,
    applyTotalVolume,
    writeChannel,
    readChannel,
    exportConfigJson,
    importConfigJson,
    readEqChannel,
    writeEqChannel,
    writeEqAll,
    applyEqBand,
    resetEqFreqsMemory,
    zeroEqMemory,
    readEnv,
    writeEnv,
    writeMixCell,
    runSelfTest,
    clearInfo,
    sendRawHex,
    exportLogs,
    clearLogs,
    updateChannelLocal,
    updateEnvLocal,
  };
}

export type DspDeviceStore = ReturnType<typeof useDspDeviceStore>;
