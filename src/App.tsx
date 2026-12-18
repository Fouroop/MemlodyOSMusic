/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bluetooth,
  Check,
  CheckCircle2,
  Cloud,
  Cpu,
  Disc,
  Globe,
  Headphones,
  Heart,
  Key,
  ListMusic,
  Monitor,
  Moon,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  Shuffle,
  Signal,
  SkipBack,
  SkipForward,
  Sliders,
  Smartphone,
  Sun,
  Upload,
  Usb,
  Wifi,
  Zap,
} from 'lucide-react';
import { useDspDeviceStore } from './store/deviceStore';
import { CloudWebDavView } from './ui/cloud/CloudWebDavView';
import { DspTunerWorkspace } from './ui/dsp/DspTunerWorkspace';

interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number;
  coverUrl: string;
  audioUrl: string;
  genre: string;
  lyrics: string[];
  isFavorite?: boolean;
  themeGradient: {
    dark: string;
    light: string;
    accent: string;
  };
}

const DEFAULT_SONGS: Song[] = [
  {
    id: '1',
    title: '霓虹王朝 (Neon Dynasty)',
    artist: '合成灵魂 (Synthetic Soul)',
    album: '赛博地平线',
    duration: 214,
    coverUrl: '/src/assets/images/album_neon_city_1797492676748.jpg',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    genre: '合成器电音',
    lyrics: [
      '[00:05] 霓虹网格中闪烁的光芒',
      '[00:12] 赛博细雨里跳动的影子',
      '[00:20] 我们是数字世界的余音',
      '[00:28] 穿梭在城市流光溢彩的脉搏中',
      '[00:38] 感受合成器的律动',
      '[00:46] 永夜无法阻挡',
    ],
    themeGradient: {
      dark: 'from-purple-950/80 via-slate-950 to-slate-950',
      light: 'from-purple-100/90 via-slate-50 to-white',
      accent: 'text-purple-500',
    },
  },
  {
    id: '2',
    title: '午夜细雨与咖啡 (Midnight Rain)',
    artist: 'Lofi 宇航员',
    album: '深夜放松小筑',
    duration: 185,
    coverUrl: '/src/assets/images/album_lofi_rain_1797492677762.jpg',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
    genre: '轻音乐/说唱',
    lyrics: [
      '[00:04] 雨滴轻轻敲打着窗棂',
      '[00:12] 手中捧着温热的咖啡',
      '[00:21] 台灯下漂浮的尘埃',
      '[00:32] 平静的时光悄然流逝',
      '[00:45] 深呼吸，释放所有疲惫',
    ],
    themeGradient: {
      dark: 'from-amber-950/70 via-slate-950 to-slate-950',
      light: 'from-amber-100/90 via-slate-50 to-white',
      accent: 'text-amber-500',
    },
  },
  {
    id: '3',
    title: '大地与晨雾 (Earth & Mist)',
    artist: '埃利亚斯 (Elias Thorne)',
    album: '清晨松林',
    duration: 240,
    coverUrl: '/src/assets/images/album_acoustic_forest_1797492674554.jpg',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
    genre: '原声吉他',
    lyrics: [
      '[00:06] 清晨的阳光穿透高耸的松林',
      '[00:15] 脚步踩在松软的苔藓上',
      '[00:25] 原声吉他向清风低语',
      '[00:36] 拥抱大自然的纯粹自由',
    ],
    themeGradient: {
      dark: 'from-emerald-950/70 via-slate-950 to-slate-950',
      light: 'from-emerald-100/90 via-slate-50 to-white',
      accent: 'text-emerald-500',
    },
  },
  {
    id: '4',
    title: '霓虹仪式 (Neon Ritual)',
    artist: '过载乐团 (Overload)',
    album: '工业重机核心',
    duration: 198,
    coverUrl: '/src/assets/images/album_cyber_punk_1797492675819.jpg',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
    genre: '工业重金属',
    lyrics: [
      '[00:05] 暗色铬金与激光射线',
      '[00:14] 厚重的低音震颤着地板',
      '[00:24] 系统已上线，协议已启动',
      '[00:35] 潜入声学核心',
    ],
    themeGradient: {
      dark: 'from-blue-950/80 via-slate-950 to-slate-950',
      light: 'from-blue-100/90 via-slate-50 to-white',
      accent: 'text-blue-500',
    },
  },
  {
    id: '5',
    title: '1984 日落狂飙 (Night Drive)',
    artist: '合成器梦境',
    album: '日落高速公路',
    duration: 225,
    coverUrl: '/src/assets/images/album_sunset_drive_1797492676466.jpg',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
    genre: '复古电音',
    lyrics: [
      '[00:08] 棕榈树剪影映衬着落日余晖',
      '[00:18] 跑车疾驰在沿海公路上',
      '[00:29] 磁带在卡座中缓缓旋转',
      '[00:40] 永远迷失在1984',
    ],
    themeGradient: {
      dark: 'from-orange-950/80 via-slate-950 to-slate-950',
      light: 'from-orange-100/90 via-slate-50 to-white',
      accent: 'text-orange-500',
    },
  },
  {
    id: '6',
    title: '午夜回响 (Midnight Echoes)',
    artist: '利奥·卡特 (Leo Carter)',
    album: '烟雾爵士酒吧',
    duration: 260,
    coverUrl: '/src/assets/images/album_jazz_club_1797492677625.jpg',
    audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
    genre: '爵士乐',
    lyrics: [
      '[00:10] 烟雾弥漫的房间里流淌着萨克斯',
      '[00:22] 钢琴和弦在黑暗中回荡',
      '[00:35] 黄金聚光灯下的午夜爵士',
      '[00:48] 这一刻时间静止',
    ],
    themeGradient: {
      dark: 'from-indigo-950/80 via-slate-950 to-slate-950',
      light: 'from-indigo-100/90 via-slate-50 to-white',
      accent: 'text-indigo-500',
    },
  },
];

type MainTab = 'library' | 'cloud' | 'source' | 'dsp' | 'scenes' | 'favorites' | 'settings';
type LyricProviderId = 'auto' | 'lrclib' | 'netease' | 'lyricsovh';

interface LyricProviderInfo {
  id: string;
  name: string;
  endpoint: string;
  auth: string;
  features: string;
  syncedSupport: boolean;
}

interface ParsedLyricLine {
  timeSec: number;
  text: string;
}

const DEFAULT_LYRIC_PROVIDERS: LyricProviderInfo[] = [
  {
    id: 'lrclib',
    name: 'LRCLIB 开源同步歌词库',
    endpoint: 'https://lrclib.net/api/search',
    auth: '免密钥公开接口',
    features: '支持 LRC 精确时间轴同步与纯文本，覆盖中/英/日韩曲库',
    syncedSupport: true,
  },
  {
    id: 'netease',
    name: '网易云音乐公开歌词接口',
    endpoint: 'https://music.163.com/api/song/lyric',
    auth: '免密钥公开接口',
    features: '专注华语/中文流行曲库，返回逐行标准 LRC 时间轴',
    syncedSupport: true,
  },
  {
    id: 'lyricsovh',
    name: 'Lyrics.ovh 公共歌词接口',
    endpoint: 'https://api.lyrics.ovh/v1/{artist}/{title}',
    auth: '免密钥公开接口',
    features: '标准 REST 国际欧美歌词接口（纯文本自动生成时间轴）',
    syncedSupport: false,
  },
];

function parseLrcLines(rawLines: string[]): ParsedLyricLine[] {
  return rawLines
    .map((line, idx) => {
      const m = line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/);
      if (m) {
        const mins = Number(m[1]);
        const secs = Number(m[2]);
        const frac = m[3] ? Number(`0.${m[3]}`) : 0;
        const text = (m[4] || '').trim();
        return { timeSec: mins * 60 + secs + frac, text: text || '♪' };
      }
      return { timeSec: idx * 5, text: line.trim() };
    })
    .filter((item) => item.text.length > 0);
}

const PANE_WIDTH_KEY = 'melodyos_pane_widths_v1';
const LYRIC_OFFSETS_KEY = 'melodyos_lyric_offsets_v1';
const LYRIC_CACHE_KEY = 'melodyos_cached_lyrics_v1';
const LYRIC_PROVIDER_KEY = 'melodyos_lyric_provider_v1';

export default function App() {
  const dspStore = useDspDeviceStore();

  const [songs, setSongs] = useState<Song[]>(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(LYRIC_CACHE_KEY) || '{}') as Record<
        string,
        { lines: string[] }
      >;
      return DEFAULT_SONGS.map((s) =>
        cached[s.id]?.lines?.length ? { ...s, lyrics: cached[s.id].lines } : s
      );
    } catch {
      return DEFAULT_SONGS;
    }
  });
  const [currentSongIndex, setCurrentSongIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(DEFAULT_SONGS[0].duration);
  const [volume] = useState<number>(0.8);
  const [isMuted] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');

  // UI 导航 & 视图
  const [activeTab, setActiveTab] = useState<MainTab>('library');
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState<boolean>(false);
  const [fullPlayerView, setFullPlayerView] = useState<'vinyl' | 'lyrics'>('vinyl');
  const [deviceFrameMode, setDeviceFrameMode] = useState<boolean>(false);
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true);
  const [accentTheme, setAccentTheme] = useState<'purple' | 'emerald' | 'sunset' | 'cyber'>('purple');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // 歌词同步偏移、公开 API 列表与联网抓取状态
  const [lyricOffsets, setLyricOffsets] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(LYRIC_OFFSETS_KEY) || '{}');
    } catch {
      return {};
    }
  });
  const [lyricSources, setLyricSources] = useState<Record<string, string>>(() => {
    try {
      const cached = JSON.parse(localStorage.getItem(LYRIC_CACHE_KEY) || '{}') as Record<
        string,
        { source?: string }
      >;
      const out: Record<string, string> = {};
      for (const [k, v] of Object.entries(cached)) {
        if (v?.source) out[k] = v.source;
      }
      return out;
    } catch {
      return {};
    }
  });
  const [preferredLyricProvider, setPreferredLyricProvider] = useState<LyricProviderId>(() => {
    try {
      const saved = localStorage.getItem(LYRIC_PROVIDER_KEY);
      if (saved === 'lrclib' || saved === 'netease' || saved === 'lyricsovh' || saved === 'auto') {
        return saved;
      }
    } catch {
      // ignore
    }
    return 'auto';
  });
  const [lyricProviders, setLyricProviders] = useState<LyricProviderInfo[]>(DEFAULT_LYRIC_PROVIDERS);
  const [isFetchingLyrics, setIsFetchingLyrics] = useState<boolean>(false);
  const [lyricKeywordInput, setLyricKeywordInput] = useState<string>('');
  const [lyricStatusMsg, setLyricStatusMsg] = useState<string>('');
  const [isDraggingLyrics, setIsDraggingLyrics] = useState<boolean>(false);
  const lyricDragStartYRef = useRef<number>(0);
  const lyricDragBaseOffsetRef = useRef<number>(0);
  const lyricDragLatestOffsetRef = useRef<number>(0);
  const lyricScrollBoxRef = useRef<HTMLDivElement | null>(null);

  // 大屏三分栏可调宽度状态
  const [leftPaneWidth, setLeftPaneWidth] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PANE_WIDTH_KEY) || '{}');
      return typeof saved.left === 'number' ? saved.left : 240;
    } catch {
      return 240;
    }
  });
  const [rightPaneWidth, setRightPaneWidth] = useState<number>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(PANE_WIDTH_KEY) || '{}');
      return typeof saved.right === 'number' ? saved.right : 290;
    } catch {
      return 290;
    }
  });
  const [resizingSide, setResizingSide] = useState<'left' | 'right' | null>(null);
  const wideMainRef = useRef<HTMLElement | null>(null);
  const [isSmallViewport, setIsSmallViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => setIsSmallViewport(e.matches);
    setIsSmallViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isCompactView = isSmallViewport || deviceFrameMode;

  // 同步 html.dark 类
  useEffect(() => {
    const root = document.documentElement;
    if (isDarkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDarkMode]);

  // 持久化三分栏宽度
  useEffect(() => {
    try {
      localStorage.setItem(
        PANE_WIDTH_KEY,
        JSON.stringify({ left: leftPaneWidth, right: rightPaneWidth })
      );
    } catch {
      // ignore
    }
  }, [leftPaneWidth, rightPaneWidth]);

  // 三分栏拖拽逻辑
  useEffect(() => {
    if (!resizingSide) return;
    const handleMove = (e: MouseEvent) => {
      const container = wideMainRef.current;
      if (!container) return;
      const rect = container.getBoundingClientRect();
      if (resizingSide === 'left') {
        const next = Math.max(190, Math.min(380, e.clientX - rect.left));
        setLeftPaneWidth(Math.round(next));
      } else {
        const next = Math.max(240, Math.min(440, rect.right - e.clientX));
        setRightPaneWidth(Math.round(next));
      }
    };
    const handleUp = () => setResizingSide(null);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [resizingSide]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  // 音源选择状态
  const [audioSource, setAudioSource] = useState<'high_level' | 'low_level' | 'usb' | 'bluetooth' | 'optical'>('usb');

  // 场景预设 1-5
  const [activeScene, setActiveScene] = useState<number>(1);
  const scenePresets = [
    { id: 1, name: '沉浸发烧', short: '发烧', desc: '全景声场优化，高低音均衡宽广', bass: 6, mid: 2, treble: 5 },
    { id: 2, name: '动感DJ', short: 'DJ', desc: '强劲低频爆发，节奏动感震撼', bass: 9, mid: 0, treble: 4 },
    { id: 3, name: '人声毒物', short: '人声', desc: '中频人声特调，温润细腻贴耳', bass: 2, mid: 8, treble: 3 },
    { id: 4, name: '古典大厅', short: '古典', desc: '超宽声场模拟，剧院空灵回响', bass: 3, mid: 4, treble: 7 },
    { id: 5, name: '纯净原音', short: '原音', desc: '无损直通模式，还原母带真实质感', bass: 0, mid: 0, treble: 0 },
  ];

  // 设置页状态：自动获取网络IP、联网激活、DSP连接信息
  const [autoIp, setAutoIp] = useState<string>('正在获取...');
  const [isScanningIp, setIsScanningIp] = useState<boolean>(false);
  const [isActivated, setIsActivated] = useState<boolean>(true);
  const [activationCodeInput, setActivationCodeInput] = useState<string>('MOS-8839-2026-X9');

  const fetchDeviceIp = () => {
    setIsScanningIp(true);
    setTimeout(() => {
      const randomSubnet = Math.floor(Math.random() * 50) + 100;
      setAutoIp(`192.168.1.${randomSubnet}`);
      setIsScanningIp(false);
    }, 500);
  };

  useEffect(() => {
    fetchDeviceIp();
  }, []);

  const [playlists, setPlaylists] = useState<{ id: string; name: string; songIds: string[] }[]>([
    { id: 'p1', name: '深夜发烧精选', songIds: ['1', '2', '6'] },
    { id: 'p2', name: '车载狂飙重低音', songIds: ['4', '5'] },
  ]);
  const [newPlaylistName, setNewPlaylistName] = useState<string>('');
  const [showNewPlaylistModal, setShowNewPlaylistModal] = useState<boolean>(false);

  // 持久化歌词偏移 (自动保存) & 首选歌词 API
  useEffect(() => {
    try {
      localStorage.setItem(LYRIC_OFFSETS_KEY, JSON.stringify(lyricOffsets));
    } catch {
      // ignore
    }
  }, [lyricOffsets]);

  useEffect(() => {
    try {
      localStorage.setItem(LYRIC_PROVIDER_KEY, preferredLyricProvider);
    } catch {
      // ignore
    }
  }, [preferredLyricProvider]);

  // 加载后端支持的公开歌词 API 列表
  useEffect(() => {
    fetch('/api/lyrics/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.providers && Array.isArray(data.providers)) {
          setLyricProviders(data.providers);
        }
      })
      .catch(() => {
        // 保留内置清单
      });
  }, []);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentSong = songs[currentSongIndex] || songs[0];

  const currentLyricOffset = lyricOffsets[currentSong.id] ?? 0;

  const parsedLyrics = useMemo(() => parseLrcLines(currentSong.lyrics), [currentSong.lyrics]);

  const activeLyricIdx = useMemo(() => {
    if (parsedLyrics.length === 0) return -1;
    const effectiveTime = Math.max(0, currentTime + currentLyricOffset);
    let idx = 0;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (parsedLyrics[i].timeSec <= effectiveTime) idx = i;
      else break;
    }
    return idx;
  }, [parsedLyrics, currentTime, currentLyricOffset]);

  // 切歌时重置临时搜索框提示
  useEffect(() => {
    setLyricKeywordInput(currentSong.title);
    setLyricStatusMsg('');
  }, [currentSong.id, currentSong.title]);

  // 歌词自动跟随高亮行滚动
  useEffect(() => {
    if (!isFullPlayerOpen || fullPlayerView !== 'lyrics' || isDraggingLyrics || activeLyricIdx < 0) return;
    const box = lyricScrollBoxRef.current;
    if (!box) return;
    const el = box.querySelector(`[data-lyric-idx="${activeLyricIdx}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeLyricIdx, isFullPlayerOpen, fullPlayerView, isDraggingLyrics]);

  const setSongLyricOffset = (songId: string, nextOffset: number): number => {
    const clamped = Math.max(-15, Math.min(15, Math.round(nextOffset * 10) / 10));
    lyricDragLatestOffsetRef.current = clamped;
    setLyricOffsets((prev) => ({ ...prev, [songId]: clamped }));
    return clamped;
  };

  const formatOffsetBadge = (sec: number) => {
    if (Math.abs(sec) < 0.05) return '原轴 0.0s';
    return sec > 0 ? `提前 +${sec.toFixed(1)}s` : `延迟 ${sec.toFixed(1)}s`;
  };

  const fetchOnlineLyrics = async (overrideQuery?: string, providerOverride?: LyricProviderId) => {
    const raw = (overrideQuery ?? lyricKeywordInput ?? currentSong.title).trim();
    if (!raw) return;
    setIsFetchingLyrics(true);
    setLyricStatusMsg('正在从公开歌词 API 获取...');
    try {
      const prov = providerOverride ?? preferredLyricProvider;
      const params = new URLSearchParams({
        title: raw,
        artist: overrideQuery ? '' : currentSong.artist,
        provider: prov,
      });
      const resp = await fetch(`/api/lyrics/search?${params.toString()}`);
      const json = await resp.json();
      if (!resp.ok || !json.found || !Array.isArray(json.lines) || json.lines.length === 0) {
        setLyricStatusMsg(json.error || '未找到匹配歌词，请尝试输入「歌手 歌名」');
        showToast('未匹配到在线歌词，可修改关键词重试');
        return;
      }

      const sourceLabel = `${json.providerName}${json.synced ? ' · 时间轴同步' : ' · 自动生成轴'}`;
      setSongs((prev) =>
        prev.map((s) => (s.id === currentSong.id ? { ...s, lyrics: json.lines } : s))
      );
      setLyricSources((prev) => ({ ...prev, [currentSong.id]: sourceLabel }));
      setLyricStatusMsg(`已匹配「${json.matchedTitle}」(${sourceLabel})`);
      showToast(`已获取歌词：${json.providerName}`);

      // 自动保存获取的歌词到本地缓存
      try {
        const cached = JSON.parse(localStorage.getItem(LYRIC_CACHE_KEY) || '{}');
        cached[currentSong.id] = { lines: json.lines, source: sourceLabel };
        localStorage.setItem(LYRIC_CACHE_KEY, JSON.stringify(cached));
      } catch {
        // ignore
      }
    } catch {
      setLyricStatusMsg('请求公开歌词接口失败，请检查网络连接');
      showToast('获取歌词失败');
    } finally {
      setIsFetchingLyrics(false);
    }
  };

  const [systemTime, setSystemTime] = useState<string>('09:41');
  useEffect(() => {
    const updateClock = () => {
      const now = new Date();
      setSystemTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }));
    };
    updateClock();
    const interval = setInterval(updateClock, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
      audioRef.current.playbackRate = playbackSpeed;
    }
  }, [volume, isMuted, playbackSpeed]);

  useEffect(() => {
    if (isPlaying && audioRef.current) {
      audioRef.current.play().catch(() => {});
    }
  }, [currentSong.audioUrl, isPlaying]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(true));
    }
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
      if (audioRef.current.duration) {
        setDuration(audioRef.current.duration);
      }
    }
  };

  const handleSongEnded = () => {
    if (repeatMode === 'one') {
      if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play();
      }
    } else {
      handleNext();
    }
  };

  const handleNext = () => {
    if (isShuffle) {
      setCurrentSongIndex(Math.floor(Math.random() * songs.length));
    } else {
      setCurrentSongIndex((prev) => (prev + 1) % songs.length);
    }
    setIsPlaying(true);
  };

  const handlePrev = () => {
    setCurrentSongIndex((prev) => (prev - 1 + songs.length) % songs.length);
    setIsPlaying(true);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = parseFloat(e.target.value);
    setCurrentTime(newTime);
    if (audioRef.current) {
      audioRef.current.currentTime = newTime;
    }
  };

  const toggleFavorite = (songId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setSongs((prev) => prev.map((s) => (s.id === songId ? { ...s, isFavorite: !s.isFavorite } : s)));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    const newSongs: Song[] = Array.from(files).map((file, idx) => ({
      id: `local-${Date.now()}-${idx}`,
      title: file.name.replace(/\.[^/.]+$/, ''),
      artist: '本地音乐人',
      album: '本地U盘导入',
      duration: 180,
      coverUrl: '/src/assets/images/album_neon_city_1797492676748.jpg',
      audioUrl: URL.createObjectURL(file),
      genre: '本地无损',
      lyrics: ['[00:05] 本地音频文件播放中', '[00:15] 尽情享受您的专属曲库'],
      themeGradient: {
        dark: 'from-purple-950/80 via-slate-950 to-slate-950',
        light: 'from-purple-100/90 via-slate-50 to-white',
        accent: 'text-purple-500',
      },
    }));
    setSongs((prev) => [...newSongs, ...prev]);
    setCurrentSongIndex(0);
    setIsPlaying(true);
  };

  const handlePlayCloudTrack = (track: {
    title: string;
    artist: string;
    album: string;
    audioUrl: string;
    genre: string;
  }) => {
    const existingIdx = songs.findIndex((s) => s.audioUrl === track.audioUrl);
    if (existingIdx >= 0) {
      setCurrentSongIndex(existingIdx);
      setIsPlaying(true);
      return;
    }
    const cloudSong: Song = {
      id: `cloud-${Date.now()}`,
      title: track.title,
      artist: track.artist,
      album: track.album,
      duration: 240,
      coverUrl: '/src/assets/images/album_neon_city_1797492676748.jpg',
      audioUrl: track.audioUrl,
      genre: track.genre,
      lyrics: ['[00:05] 云端无损音频流播放中', `[00:15] 来源：${track.album}`],
      themeGradient: {
        dark: 'from-cyan-950/80 via-slate-950 to-slate-950',
        light: 'from-cyan-100/90 via-slate-50 to-white',
        accent: 'text-cyan-500',
      },
    };
    setSongs((prev) => [cloudSong, ...prev]);
    setCurrentSongIndex(0);
    setIsPlaying(true);
    showToast(`已加载云端曲目：${track.title}`);
  };

  const themeClasses = {
    purple: {
      primary: 'bg-purple-600 hover:bg-purple-500 text-white',
      accentText: 'text-purple-500 dark:text-purple-400',
      accentBg: 'bg-purple-500/15 text-purple-600 dark:text-purple-300',
    },
    emerald: {
      primary: 'bg-emerald-600 hover:bg-emerald-500 text-white',
      accentText: 'text-emerald-500 dark:text-emerald-400',
      accentBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
    },
    sunset: {
      primary: 'bg-orange-600 hover:bg-orange-500 text-white',
      accentText: 'text-orange-500 dark:text-orange-400',
      accentBg: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
    },
    cyber: {
      primary: 'bg-cyan-600 hover:bg-cyan-500 text-white',
      accentText: 'text-cyan-500 dark:text-cyan-400',
      accentBg: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300',
    },
  }[accentTheme];

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainSecs = Math.floor(secs % 60);
    return `${mins}:${remainSecs < 10 ? '0' : ''}${remainSecs}`;
  };

  const filteredSongs = songs.filter(
    (s) =>
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.genre.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sourcesList = [
    { id: 'usb', name: 'U盘播放', icon: Usb, desc: '支持 FLAC / WAV / MP3', dspCode: 5 },
    { id: 'bluetooth', name: '蓝牙音频', icon: Bluetooth, desc: 'LDAC / aptX HD 高清连接', dspCode: 4 },
    { id: 'optical', name: '光纤输入', icon: Zap, desc: 'Digital Optical 24bit/96kHz', dspCode: 6 },
    { id: 'high_level', name: '高电平输入', icon: Radio, desc: '车载功放高电平接入', dspCode: 0 },
    { id: 'low_level', name: '低电平输入', icon: Disc, desc: 'RCA 线路前级输入', dspCode: 2 },
  ];

  const navItems: Array<{ id: MainTab; label: string; icon: typeof Music }> = [
    { id: 'library', label: '音乐库', icon: Music },
    { id: 'cloud', label: '网盘 / WebDAV', icon: Cloud },
    { id: 'source', label: '音源通道', icon: Radio },
    { id: 'dsp', label: 'DSP 调音', icon: Cpu },
    { id: 'scenes', label: '声场场景', icon: Sliders },
    { id: 'favorites', label: '我的收藏', icon: Heart },
    { id: 'settings', label: '系统设置', icon: SettingsIcon },
  ];

  return (
    <div
      className={`min-h-screen ${
        isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      } flex flex-col items-center justify-center p-0 md:p-4 select-none font-sans transition-colors duration-300 relative`}
    >
      <audio
        ref={audioRef}
        src={currentSong.audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleSongEnded}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {toastMsg && (
        <div className="fixed top-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-medium shadow-xl border border-slate-700">
          {toastMsg}
        </div>
      )}

      {/* 顶部控制台栏（桌面端） */}
      <header
        className={`w-full max-w-[1440px] hidden md:flex items-center justify-between px-5 py-2.5 mb-3 ${
          isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/90 border-slate-200 shadow-sm'
        } backdrop-blur-xl border rounded-2xl transition-colors`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className={`w-9 h-9 rounded-xl ${themeClasses.primary} flex items-center justify-center shadow-md shrink-0`}>
            <Music className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-bold tracking-tight whitespace-nowrap truncate">
              MelodyOS 车载与 Hi-Fi 原生音乐播放器
            </h1>
            <p className={`text-[11px] whitespace-nowrap truncate ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
              当前音源: {sourcesList.find((s) => s.id === audioSource)?.name} · DSP {dspStore.connected ? `已连接 (${dspStore.model.customerModel})` : '待连接'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {/* 主题色切换 */}
          <div
            className={`flex items-center gap-1 ${
              isDarkMode ? 'bg-slate-800/60 border-slate-700/50' : 'bg-slate-100 border-slate-200'
            } p-1 rounded-xl border`}
          >
            <button onClick={() => setAccentTheme('purple')} className={`w-5 h-5 rounded-full bg-purple-600 ${accentTheme === 'purple' ? 'ring-2 ring-white' : 'opacity-60'}`} title="紫罗兰" />
            <button onClick={() => setAccentTheme('emerald')} className={`w-5 h-5 rounded-full bg-emerald-600 ${accentTheme === 'emerald' ? 'ring-2 ring-white' : 'opacity-60'}`} title="翡翠绿" />
            <button onClick={() => setAccentTheme('sunset')} className={`w-5 h-5 rounded-full bg-orange-600 ${accentTheme === 'sunset' ? 'ring-2 ring-white' : 'opacity-60'}`} title="落日橙" />
            <button onClick={() => setAccentTheme('cyber')} className={`w-5 h-5 rounded-full bg-cyan-600 ${accentTheme === 'cyber' ? 'ring-2 ring-white' : 'opacity-60'}`} title="赛博青" />
          </div>

          {/* 浅色/深色切换 */}
          <button
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              isDarkMode
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-400'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
            }`}
          >
            {isDarkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{isDarkMode ? '浅色系' : '深色系'}</span>
          </button>

          {/* 大屏三分栏 / 手机框切换 */}
          <button
            onClick={() => setDeviceFrameMode(!deviceFrameMode)}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
              isDarkMode
                ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800'
            }`}
          >
            {deviceFrameMode ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
            <span>{deviceFrameMode ? '大屏三分栏' : '安卓手机框'}</span>
          </button>

          {!deviceFrameMode && (
            <button
              onClick={() => {
                setLeftPaneWidth(240);
                setRightPaneWidth(290);
                showToast('三分栏宽度已重置');
              }}
              className={`px-2.5 py-1.5 text-[11px] font-medium rounded-xl border transition-colors whitespace-nowrap shrink-0 ${
                isDarkMode
                  ? 'bg-slate-800/70 hover:bg-slate-700 border-slate-700 text-slate-300'
                  : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-700'
              }`}
              title="重置大屏三分栏默认比例"
            >
              重置分栏
            </button>
          )}
        </div>
      </header>

      {/* 主容器：真实小屏自动进入全屏移动模式；大屏可切换「大屏三分栏」与「安卓手机框」 */}
      {isCompactView ? (
        <main
          className={
            isSmallViewport
              ? `touch-no-scrollbars w-full h-[100dvh] ${
                  isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'
                } overflow-hidden relative flex flex-col transition-colors`
              : `touch-no-scrollbars w-full max-w-[412px] h-[840px] rounded-[48px] border-[12px] ${
                  isDarkMode ? 'border-slate-900 bg-slate-950 text-slate-100' : 'border-slate-300 bg-slate-50 text-slate-900'
                } shadow-[0_25px_60px_-15px_rgba(0,0,0,0.35)] overflow-hidden relative flex flex-col transition-colors`
          }
        >
          {/* 安卓状态栏（仅桌面预览手机框时展示刘海状态栏，置于最上层 z-50） */}
          {!isSmallViewport && (
            <div
              className={`w-full ${
                isDarkMode ? 'bg-slate-950/95 text-slate-300' : 'bg-slate-100/95 text-slate-700'
              } px-6 py-2.5 flex items-center justify-between text-xs font-semibold tracking-wide shrink-0 z-50 pointer-events-none`}
            >
              <span>{systemTime}</span>
              <div className={`w-24 h-4 ${isDarkMode ? 'bg-slate-900' : 'bg-slate-200'} rounded-full mx-auto flex items-center justify-center`}>
                <div className={`w-3 h-3 rounded-full ${isDarkMode ? 'bg-black' : 'bg-white'}`} />
              </div>
              <div className="flex items-center gap-2 text-[11px]">
                <span>Hi-Fi</span>
              </div>
            </div>
          )}

          <div
            className={`no-scrollbar flex-1 overflow-y-auto overflow-x-hidden overscroll-contain touch-pan-y relative flex flex-col ${isSmallViewport ? 'p-3.5' : 'p-4'} bg-gradient-to-b ${
              isDarkMode ? currentSong.themeGradient.dark : currentSong.themeGradient.light
            } transition-all duration-700`}
          >
            <div className="flex items-center justify-between mb-3 gap-2">
              <div className="min-w-0">
                <div className={`text-[11px] font-medium ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} truncate`}>
                  {sourcesList.find((s) => s.id === audioSource)?.name}
                </div>
                <h2 className="text-lg font-bold truncate">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {isSmallViewport && (
                  <button
                    onClick={() => setIsDarkMode(!isDarkMode)}
                    className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                      isDarkMode
                        ? 'bg-slate-800 hover:bg-slate-700 text-amber-400'
                        : 'bg-white border border-slate-200 text-slate-700 shadow-xs'
                    }`}
                    title={isDarkMode ? '切换浅色系' : '切换深色系'}
                  >
                    {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                  </button>
                )}
                <button
                  onClick={() => setActiveTab('favorites')}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                    activeTab === 'favorites'
                      ? themeClasses.primary
                      : isDarkMode
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      : 'bg-white border border-slate-200 text-slate-700 shadow-xs'
                  }`}
                  title="我的收藏"
                >
                  <Heart className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setActiveTab('settings')}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors ${
                    activeTab === 'settings'
                      ? themeClasses.primary
                      : isDarkMode
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                      : 'bg-white border border-slate-200 text-slate-700 shadow-xs'
                  }`}
                  title="系统设置"
                >
                  <SettingsIcon className="w-4 h-4" />
                </button>
                <label
                  className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer ${
                    isDarkMode ? 'bg-slate-800 hover:bg-slate-700' : 'bg-white border border-slate-200 shadow-xs'
                  }`}
                  title="导入本地音频"
                >
                  <Upload className="w-4 h-4" />
                  <input type="file" accept="audio/*" multiple onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            </div>
            {renderAppContent()}
          </div>

          {renderMiniPlayer()}
          {renderBottomNav()}
          {/* 手机框模式下，点击正在播放直接在手机框内部匹配展开移动全屏布局 */}
          {isFullPlayerOpen && !isSmallViewport && deviceFrameMode && renderFullPlayer(true)}
          {!isSmallViewport && (
            <div className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-32 h-1 ${isDarkMode ? 'bg-slate-600' : 'bg-slate-400'} rounded-full z-50 pointer-events-none`} />
          )}
        </main>
      ) : (
        /* 大屏端可自由拖拽调节的三分栏车机/Hi-Fi 控制台 */
        <main
          ref={wideMainRef}
          className={`w-full max-w-[1440px] h-[820px] rounded-3xl border ${
            isDarkMode ? 'border-slate-800 bg-slate-950 text-slate-100' : 'border-slate-200 bg-white text-slate-900'
          } shadow-2xl overflow-hidden flex relative transition-colors ${resizingSide ? 'cursor-col-resize' : ''}`}
        >
          {/* 左栏：导航与当前播放速览（宽度可调） */}
          <aside
            style={{ width: `${leftPaneWidth}px` }}
            className={`no-scrollbar shrink-0 ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800/80 text-slate-100' : 'bg-slate-50/95 border-slate-200 text-slate-900'
            } border-r p-4 flex flex-col justify-between overflow-y-auto overflow-x-hidden transition-colors`}
          >
            <div>
              <div className="flex items-center justify-between mb-5 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-10 h-10 rounded-2xl ${themeClasses.primary} flex items-center justify-center shadow-md shrink-0`}>
                    <Headphones className="w-5 h-5 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold truncate">MelodyOS</h2>
                    <span className="text-[11px] text-purple-500 dark:text-purple-400 font-mono">
                      左栏 {leftPaneWidth}px
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                {navItems.map((tab) => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-xs font-semibold transition-all whitespace-nowrap ${
                        isActive
                          ? `${themeClasses.primary} shadow-md`
                          : isDarkMode
                          ? 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div
              onClick={() => setIsFullPlayerOpen(true)}
              className={`p-2.5 rounded-2xl ${
                isDarkMode ? 'bg-slate-950/80 border-slate-800/80' : 'bg-white border-slate-200 shadow-xs'
              } border cursor-pointer hover:border-purple-500/50 transition-all flex items-center gap-2.5`}
            >
              <img src={currentSong.coverUrl} alt={currentSong.title} className="w-10 h-10 rounded-xl object-cover shrink-0" referrerPolicy="no-referrer" />
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold truncate">{currentSong.title}</h4>
                <p className={`text-[10px] ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} truncate`}>
                  {currentSong.artist}
                </p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                className={`w-8 h-8 rounded-full shrink-0 ${isDarkMode ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-800'} flex items-center justify-center`}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
            </div>
          </aside>

          {/* 左侧拖拽调节手柄 */}
          <div
            onMouseDown={() => setResizingSide('left')}
            onDoubleClick={() => setLeftPaneWidth(240)}
            title="左右拖动调节左栏宽度（双击重置）"
            className={`w-1.5 shrink-0 cursor-col-resize transition-colors flex items-center justify-center group ${
              resizingSide === 'left'
                ? 'bg-purple-500'
                : isDarkMode
                ? 'bg-slate-900 hover:bg-purple-500/60'
                : 'bg-slate-200 hover:bg-purple-400'
            }`}
          >
            <div className="w-0.5 h-8 rounded-full bg-slate-500/40 group-hover:bg-white" />
          </div>

          {/* 中栏：主工作区（自动填满剩余宽度，动态拾取封面渐变色） */}
          <section
            className={`no-scrollbar flex-1 min-w-[360px] bg-gradient-to-b ${
              isDarkMode ? currentSong.themeGradient.dark : currentSong.themeGradient.light
            } p-5 overflow-y-auto overflow-x-hidden flex flex-col relative transition-all duration-700`}
          >
            <div className="flex items-center justify-between mb-4 gap-3">
              <div className="min-w-0">
                <span className={`text-[11px] font-medium ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  音源通道：{sourcesList.find((s) => s.id === audioSource)?.name}
                </span>
                <h2 className="text-xl font-bold mt-0.5 truncate">
                  {navItems.find((n) => n.id === activeTab)?.label}
                </h2>
              </div>

              <label
                className={`px-3.5 py-2 rounded-xl ${
                  isDarkMode
                    ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700'
                    : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-xs'
                } text-xs font-semibold cursor-pointer flex items-center gap-2 border transition-colors shrink-0`}
              >
                <Upload className="w-4 h-4 text-purple-500" />
                <span>导入本地音频</span>
                <input type="file" accept="audio/*" multiple onChange={handleFileUpload} className="hidden" />
              </label>
            </div>

            <div className="flex-1 flex flex-col gap-3">{renderAppContent()}</div>
          </section>

          {/* 右侧拖拽调节手柄 */}
          <div
            onMouseDown={() => setResizingSide('right')}
            onDoubleClick={() => setRightPaneWidth(290)}
            title="左右拖动调节右栏宽度（双击重置）"
            className={`w-1.5 shrink-0 cursor-col-resize transition-colors flex items-center justify-center group ${
              resizingSide === 'right'
                ? 'bg-purple-500'
                : isDarkMode
                ? 'bg-slate-900 hover:bg-purple-500/60'
                : 'bg-slate-200 hover:bg-purple-400'
            }`}
          >
            <div className="w-0.5 h-8 rounded-full bg-slate-500/40 group-hover:bg-white" />
          </div>

          {/* 右栏：与左栏完全统一的视觉框架（头部图标+卡片容器+场景网格） */}
          <aside
            style={{ width: `${rightPaneWidth}px` }}
            className={`no-scrollbar shrink-0 ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800/80 text-slate-100' : 'bg-slate-50/95 border-slate-200 text-slate-900'
            } border-l p-4 flex flex-col justify-between gap-3 overflow-y-auto overflow-x-hidden transition-colors`}
          >
            <div>
              {/* 顶部标识区：与左栏 MelodyOS 标识完全对称 */}
              <div className="flex items-center justify-between mb-4 px-1">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`w-10 h-10 rounded-2xl ${themeClasses.primary} flex items-center justify-center shadow-md shrink-0`}>
                    <Disc className={`w-5 h-5 text-white ${isPlaying ? 'animate-spin-slow' : ''}`} />
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold truncate">正在播放</h2>
                    <span className="text-[11px] text-purple-500 dark:text-purple-400 font-mono">
                      右栏 {rightPaneWidth}px
                    </span>
                  </div>
                </div>
              </div>

              {/* 黑胶播放主卡片：与左栏底部卡片一致的表面容器 */}
              <div
                className={`p-4 rounded-2xl border ${
                  isDarkMode ? 'bg-slate-950/80 border-slate-800/80' : 'bg-white border-slate-200 shadow-xs'
                } flex flex-col items-center text-center transition-colors`}
              >
                <div
                  onClick={() => setIsFullPlayerOpen(true)}
                  className={`relative w-36 h-36 rounded-full p-2 ${
                    isDarkMode
                      ? 'bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-950 border-slate-700/50'
                      : 'bg-gradient-to-tr from-slate-100 via-white to-slate-200 border-slate-300'
                  } shadow-xl border flex items-center justify-center cursor-pointer group`}
                >
                  <div className={`absolute inset-0 rounded-full border-2 border-dashed ${isDarkMode ? 'border-slate-700/40' : 'border-slate-300'} ${isPlaying ? 'animate-spin-slow' : ''}`} />
                  <div className={`w-full h-full rounded-full overflow-hidden shadow-lg relative ${isPlaying ? 'animate-spin-slow' : ''}`}>
                    <img src={currentSong.coverUrl} alt={currentSong.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className={`w-8 h-8 rounded-full ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'} border-4 flex items-center justify-center`}>
                        <div className="w-2 h-2 rounded-full bg-purple-500" />
                      </div>
                    </div>
                  </div>
                </div>

                <h3 className="text-sm font-bold mt-3.5 truncate w-full">{currentSong.title}</h3>
                <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} mt-0.5 truncate w-full`}>
                  {currentSong.artist}
                </p>

                {/* 进度条 */}
                <div className="w-full mt-3.5 flex flex-col gap-1">
                  <input
                    type="range"
                    min="0"
                    max={duration || 100}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full accent-purple-500 h-1.5 rounded-lg cursor-pointer"
                  />
                  <div className={`flex justify-between text-[11px] font-mono tabular-nums ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                    <span>{formatTime(currentTime)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 mt-3.5">
                  <button
                    onClick={handlePrev}
                    className={`w-9 h-9 rounded-full ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'} flex items-center justify-center transition-colors`}
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    onClick={togglePlay}
                    className={`w-12 h-12 rounded-full ${themeClasses.primary} flex items-center justify-center shadow-lg transition-transform active:scale-95`}
                  >
                    {isPlaying ? <Pause className="w-5 h-5 fill-white" /> : <Play className="w-5 h-5 fill-white ml-0.5" />}
                  </button>
                  <button
                    onClick={handleNext}
                    className={`w-9 h-9 rounded-full ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'} flex items-center justify-center transition-colors`}
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 底部声场卡片：与左栏底部卡片保持一致的圆角、边框与底色 */}
            <div
              className={`p-3 rounded-2xl border ${
                isDarkMode ? 'bg-slate-950/80 border-slate-800/80' : 'bg-white border-slate-200 shadow-xs'
              } transition-colors`}
            >
              <div className="flex items-center justify-between mb-2">
                <span className={`text-[11px] font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                  快速声场场景 (1–5)
                </span>
                <span className="text-[11px] font-medium text-purple-500 dark:text-purple-400">
                  {scenePresets[activeScene - 1]?.short}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {scenePresets.map((scene) => (
                  <button
                    key={scene.id}
                    onClick={() => {
                      setActiveScene(scene.id);
                      if (dspStore.connected) dspStore.switchScenario(scene.id);
                    }}
                    className={`py-2 rounded-xl flex flex-col items-center justify-center text-xs font-bold transition-all ${
                      activeScene === scene.id
                        ? `${themeClasses.primary} shadow-md`
                        : isDarkMode
                        ? 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                    title={scene.name}
                  >
                    <span>0{scene.id}</span>
                    <span className="text-[9px] font-normal opacity-80 mt-0.5">{scene.short}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </main>
      )}

      {/* 全屏正在播放页：大屏/真实手机使用视口全屏；桌面手机框模式已在上方嵌入手机框内部 */}
      {isFullPlayerOpen && (isSmallViewport || !deviceFrameMode) && renderFullPlayer(false)}

      {/* 新建歌单模态框 */}
      {showNewPlaylistModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div
            className={`w-full max-w-xs ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'
            } border rounded-3xl p-6 flex flex-col gap-4`}
          >
            <h3 className="text-base font-bold">创建新歌单</h3>
            <input
              type="text"
              placeholder="输入歌单名称..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              className={`w-full ${
                isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-100 border-slate-300 text-slate-900'
              } border rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-purple-500`}
            />
            <div className="flex gap-2 mt-2">
              <button
                onClick={() => setShowNewPlaylistModal(false)}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold ${isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}
              >
                取消
              </button>
              <button
                onClick={() => {
                  if (newPlaylistName.trim()) {
                    setPlaylists((prev) => [
                      ...prev,
                      { id: `p-${Date.now()}`, name: newPlaylistName.trim(), songIds: ['1'] },
                    ]);
                    setNewPlaylistName('');
                    setShowNewPlaylistModal(false);
                  }
                }}
                className={`flex-1 py-2 rounded-xl text-xs font-semibold ${themeClasses.primary}`}
              >
                确定
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  function renderAppContent() {
    switch (activeTab) {
      case 'library':
        return (
          <>
            <div className="mb-2">
              <div className="relative">
                <Search className={`absolute left-3.5 top-3 w-4 h-4 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`} />
                <input
                  type="text"
                  placeholder="搜索歌曲、歌手、风格..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={`w-full ${
                    isDarkMode ? 'bg-slate-900/90 border-slate-800 text-slate-200' : 'bg-white/90 border-slate-300 text-slate-900 shadow-xs'
                  } border rounded-2xl pl-10 pr-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:border-purple-500`}
                />
              </div>
            </div>

            <div className="mb-2">
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>精选歌单</span>
                <button
                  onClick={() => setShowNewPlaylistModal(true)}
                  className={`text-xs ${themeClasses.accentText} font-medium flex items-center gap-1 hover:underline`}
                >
                  <Plus className="w-3.5 h-3.5" /> 新建
                </button>
              </div>
              <div className="no-scrollbar flex gap-2.5 overflow-x-auto touch-pan-x pb-1">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    className={`min-w-[130px] p-3 rounded-2xl ${
                      isDarkMode ? 'bg-slate-900/80 border-slate-800 text-white' : 'bg-white/90 border-slate-200 text-slate-900 shadow-xs'
                    } border flex flex-col justify-between shrink-0`}
                  >
                    <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-500 flex items-center justify-center mb-2">
                      <ListMusic className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold truncate">{pl.name}</h4>
                      <span className={`text-[10px] ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                        {pl.songIds.length} 首歌曲
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between mt-1">
              <span className={`text-xs font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                全部曲目 ({filteredSongs.length})
              </span>
              <button
                onClick={() => {
                  setCurrentSongIndex(Math.floor(Math.random() * songs.length));
                  setIsPlaying(true);
                }}
                className={`text-xs font-medium px-3 py-1 rounded-lg ${themeClasses.accentBg} flex items-center gap-1`}
              >
                <Shuffle className="w-3 h-3" /> 随机播放
              </button>
            </div>

            <div className="flex flex-col gap-2 pb-24">
              {filteredSongs.map((song) => {
                const isCurrent = songs[currentSongIndex]?.id === song.id;
                return (
                  <div
                    key={song.id}
                    onClick={() => {
                      const originalIdx = songs.findIndex((s) => s.id === song.id);
                      setCurrentSongIndex(originalIdx);
                      setIsPlaying(true);
                    }}
                    className={`flex items-center justify-between p-2.5 rounded-2xl transition-all cursor-pointer ${
                      isCurrent
                        ? isDarkMode
                          ? 'bg-slate-800/90 border border-purple-500/40 shadow-lg'
                          : 'bg-white border border-purple-400 shadow-md'
                        : isDarkMode
                        ? 'bg-slate-900/40 hover:bg-slate-900 border border-transparent'
                        : 'bg-white/70 hover:bg-white border border-slate-200/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img src={song.coverUrl} alt={song.title} className="w-12 h-12 rounded-xl object-cover shrink-0 shadow-sm" referrerPolicy="no-referrer" />
                      <div className="min-w-0">
                        <h4 className={`text-sm font-semibold truncate ${isCurrent ? themeClasses.accentText : ''}`}>
                          {song.title}
                        </h4>
                        <p className={`text-xs truncate ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                          {song.artist} · {song.genre}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-xs font-mono tabular-nums ${isDarkMode ? 'text-slate-500' : 'text-slate-500'}`}>
                        {formatTime(song.duration)}
                      </span>
                      <button
                        onClick={(e) => toggleFavorite(song.id, e)}
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'}`}
                      >
                        <Heart className={`w-4 h-4 ${song.isFavorite ? 'text-rose-500 fill-rose-500' : isDarkMode ? 'text-slate-500' : 'text-slate-400'}`} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        );

      case 'cloud':
        return (
          <CloudWebDavView
            isDarkMode={isDarkMode}
            primaryBtnClass={themeClasses.primary}
            isCompact={isCompactView}
            currentAudioUrl={currentSong.audioUrl}
            onPlayCloudTrack={handlePlayCloudTrack}
          />
        );

      case 'source':
        return (
          <div className="flex flex-col gap-3 pb-24">
            <div className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              请选择硬件输入音源通道（高电平、低电平、U盘、蓝牙、光纤）：
            </div>
            <div className="grid grid-cols-1 gap-2.5">
              {sourcesList.map((src) => {
                const Icon = src.icon;
                const isSelected = audioSource === src.id;
                return (
                  <div
                    key={src.id}
                    onClick={() => {
                      setAudioSource(src.id as typeof audioSource);
                      dspStore.updateEnvLocal({}, src.dspCode);
                      showToast(`已切换音源至：${src.name}`);
                    }}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? isDarkMode
                          ? 'bg-purple-950/40 border-purple-500 shadow-md'
                          : 'bg-purple-50 border-purple-500 shadow-sm'
                        : isDarkMode
                        ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
                        : 'bg-white/85 border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                          isSelected ? themeClasses.primary : isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold">{src.name}</h4>
                        <p className={`text-xs mt-0.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{src.desc}</p>
                      </div>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full border flex items-center justify-center ${
                        isSelected ? 'border-purple-500 bg-purple-500 text-white' : isDarkMode ? 'border-slate-700' : 'border-slate-300'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'dsp':
        return (
          <div className={isCompactView ? 'pb-28' : 'pb-24'}>
            <DspTunerWorkspace
              store={dspStore}
              isDarkMode={isDarkMode}
              primaryBtnClass={themeClasses.primary}
              isCompact={isCompactView}
            />
          </div>
        );

      case 'scenes':
        return (
          <div className="flex flex-col gap-4 pb-24">
            <div className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              DSP 声学场景预设（场景 1 – 5）：点击精简图标一键切换。
            </div>
            <div className="grid grid-cols-5 gap-2.5">
              {scenePresets.map((scene) => {
                const isSelected = activeScene === scene.id;
                return (
                  <button
                    key={scene.id}
                    onClick={() => {
                      setActiveScene(scene.id);
                      if (dspStore.connected) dspStore.switchScenario(scene.id);
                    }}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all ${
                      isSelected
                        ? isDarkMode
                          ? 'bg-purple-950/60 border-purple-500 text-white shadow-md'
                          : 'bg-purple-100 border-purple-500 text-purple-900 font-bold'
                        : isDarkMode
                        ? 'bg-slate-900/80 border-slate-800 text-slate-300'
                        : 'bg-white/85 border-slate-200 text-slate-700'
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${
                        isSelected ? themeClasses.primary : isDarkMode ? 'bg-slate-800' : 'bg-slate-100'
                      }`}
                    >
                      0{scene.id}
                    </div>
                    <span className="text-xs font-bold">{scene.short}</span>
                  </button>
                );
              })}
            </div>

            <div
              className={`p-4 rounded-2xl border flex flex-col gap-2.5 ${
                isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-500" /> {scenePresets[activeScene - 1].name}
                </h4>
                <button
                  onClick={() => setActiveTab('dsp')}
                  className={`text-xs font-semibold ${themeClasses.accentText} hover:underline`}
                >
                  打开 DSP 31段精调 →
                </button>
              </div>
              <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                {scenePresets[activeScene - 1].desc}
              </p>
              <div className="flex items-center gap-6 text-xs pt-2 border-t border-slate-800/20 font-mono">
                <span>低音: +{scenePresets[activeScene - 1].bass} dB</span>
                <span>中频: +{scenePresets[activeScene - 1].mid} dB</span>
                <span>高音: +{scenePresets[activeScene - 1].treble} dB</span>
              </div>
            </div>

            <div
              className={`p-4 rounded-2xl border flex items-center justify-between text-xs ${
                isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/85 border-slate-200'
              }`}
            >
              <span>播放倍速</span>
              <div className="flex items-center gap-1.5">
                {[0.75, 1.0, 1.25, 1.5].map((speed) => (
                  <button
                    key={speed}
                    onClick={() => setPlaybackSpeed(speed)}
                    className={`px-2.5 py-1 rounded-lg text-xs ${
                      playbackSpeed === speed ? themeClasses.primary : isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {speed}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'favorites':
        return (
          <div className="flex flex-col gap-2.5 pb-24">
            {songs.filter((s) => s.isFavorite).length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <Heart className={`w-12 h-12 mb-3 ${isDarkMode ? 'text-slate-700' : 'text-slate-300'}`} />
                <h4 className="text-sm font-semibold">暂无收藏歌曲</h4>
                <p className={`text-xs mt-1 ${isDarkMode ? 'text-slate-500' : 'text-slate-500'}`}>
                  点击歌曲右侧心形图标即可收藏。
                </p>
              </div>
            ) : (
              songs
                .filter((s) => s.isFavorite)
                .map((song) => (
                  <div
                    key={song.id}
                    onClick={() => {
                      setCurrentSongIndex(songs.findIndex((s) => s.id === song.id));
                      setIsPlaying(true);
                    }}
                    className={`flex items-center justify-between p-2.5 rounded-2xl border cursor-pointer ${
                      isDarkMode ? 'bg-slate-900/60 border-slate-800' : 'bg-white/85 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <img src={song.coverUrl} alt={song.title} className="w-12 h-12 rounded-xl object-cover" referrerPolicy="no-referrer" />
                      <div>
                        <h4 className="text-sm font-semibold">{song.title}</h4>
                        <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{song.artist}</p>
                      </div>
                    </div>
                    <button onClick={(e) => toggleFavorite(song.id, e)} className="w-8 h-8 rounded-full flex items-center justify-center">
                      <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                    </button>
                  </div>
                ))
            )}
          </div>
        );

      case 'settings':
        return (
          <div className="flex flex-col gap-4 pb-24">
            {/* 联网激活功能 */}
            <div className={`p-4 rounded-2xl border flex flex-col gap-3 ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-xs'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Key className="w-4 h-4 text-purple-500" /> 联网激活功能
                </h3>
                <span className={`text-xs font-semibold ${isActivated ? 'text-emerald-500' : 'text-amber-500'}`}>
                  {isActivated ? '已激活认证' : '未激活'}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={activationCodeInput}
                  onChange={(e) => setActivationCodeInput(e.target.value)}
                  placeholder="输入激活码"
                  className={`flex-1 border rounded-xl px-3 py-2 text-xs font-mono outline-none ${
                    isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                />
                <button
                  onClick={() => {
                    if (activationCodeInput.trim()) {
                      setIsActivated(true);
                      showToast('设备联网激活成功');
                    }
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 ${themeClasses.primary}`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> 立即激活
                </button>
              </div>
            </div>

            {/* 自动获取网络 IP */}
            <div className={`p-4 rounded-2xl border flex flex-col gap-3 ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-xs'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-cyan-500" /> 自动获取网络 IP (DHCP)
                </h3>
              </div>
              <div className={`flex items-center justify-between p-3 rounded-xl border ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-50 border-slate-300'}`}>
                <div className="flex items-center gap-2.5">
                  <Wifi className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-mono font-bold">{isScanningIp ? '正在自动获取 IP…' : autoIp}</span>
                </div>
                <button
                  onClick={fetchDeviceIp}
                  disabled={isScanningIp}
                  className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                    isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-slate-300 text-slate-800'
                  }`}
                >
                  <RefreshCw className={`w-3 h-3 ${isScanningIp ? 'animate-spin' : ''}`} /> 重新扫描
                </button>
              </div>
            </div>

            {/* 歌词公开 API 接口支持 */}
            <div className={`p-4 rounded-2xl border flex flex-col gap-3 ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-xs'}`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-purple-500" /> 歌词公开 API 接口
                </h3>
                <span className="text-[11px] font-medium text-emerald-500">
                  已接入 {lyricProviders.length} 个公开源
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className={`text-[11px] font-medium ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                  默认歌词检索策略
                </label>
                <select
                  value={preferredLyricProvider}
                  onChange={(e) => {
                    const next = e.target.value as LyricProviderId;
                    setPreferredLyricProvider(next);
                    showToast('已更新默认歌词检索接口');
                  }}
                  className={`w-full border rounded-xl px-3 py-2 text-xs outline-none ${
                    isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="auto">自动优选串联（LRCLIB → 网易云公开 → Lyrics.ovh）</option>
                  {lyricProviders.map((p) => (
                    <option key={p.id} value={p.id}>
                      优先使用：{p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-2 text-xs">
                {lyricProviders.map((prov) => (
                  <div
                    key={prov.id}
                    className={`p-3 rounded-xl border flex flex-col gap-1.5 ${
                      isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate">{prov.name}</span>
                      <span className="text-[11px] font-medium text-emerald-500 shrink-0">
                        {prov.syncedSupport ? 'LRC 同步支持' : '纯文本生成轴'} · {prov.auth}
                      </span>
                    </div>
                    <div className={`text-[11px] font-mono truncate ${isDarkMode ? 'text-purple-400' : 'text-purple-700'}`}>
                      {prov.endpoint}
                    </div>
                    <div className={`text-[11px] ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                      {prov.features}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* DSP 设备连接信息 */}
            <div className={`p-4 rounded-2xl border flex flex-col gap-3 ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-xs'}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-purple-500" /> DSP 设备连接信息
                </h3>
                <span className="text-xs font-mono text-purple-500">
                  {dspStore.connected ? 'HID 已连接' : '待机就绪'}
                </span>
              </div>

              <div className="flex flex-col gap-2 text-xs">
                <div className={`flex items-center justify-between p-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span className={`flex items-center gap-1.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    <Signal className="w-3.5 h-3.5 text-emerald-500" /> 设备信号
                  </span>
                  <span className="text-emerald-500 font-mono font-semibold">-52 dBm (极佳 5G)</span>
                </div>
                <div className={`flex items-center justify-between p-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span className={`flex items-center gap-1.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    <Cpu className="w-3.5 h-3.5 text-purple-500" /> 设备名称
                  </span>
                  <span className="font-mono font-semibold">{dspStore.model.customerModel}</span>
                </div>
                <div className={`flex items-center justify-between p-2.5 rounded-xl border ${isDarkMode ? 'bg-slate-950/60 border-slate-800' : 'bg-slate-50 border-slate-200'}`}>
                  <span className={`flex items-center gap-1.5 ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                    <Key className="w-3.5 h-3.5 text-amber-500" /> 设备码 (SN)
                  </span>
                  <span className="font-mono">MOS-DSP-8839-2026-X9</span>
                </div>
              </div>
            </div>
          </div>
        );
    }
  }

  function renderMiniPlayer() {
    return (
      <div
        onClick={() => setIsFullPlayerOpen(true)}
        className={`absolute bottom-16 left-3 right-3 ${
          isDarkMode ? 'bg-slate-900/95 border-slate-800 text-white' : 'bg-white/95 border-slate-200 text-slate-900 shadow-xl'
        } backdrop-blur-xl border p-2.5 rounded-2xl flex items-center justify-between cursor-pointer z-30`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <img src={currentSong.coverUrl} alt={currentSong.title} className="w-10 h-10 rounded-xl object-cover shrink-0" referrerPolicy="no-referrer" />
          <div className="min-w-0">
            <h4 className="text-xs font-bold truncate">{currentSong.title}</h4>
            <p className={`text-[11px] truncate ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{currentSong.artist}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button onClick={togglePlay} className={`w-9 h-9 rounded-full ${themeClasses.primary} flex items-center justify-center`}>
            {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
          </button>
          <button onClick={handleNext} className="w-8 h-8 rounded-full flex items-center justify-center">
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  function renderBottomNav() {
    const mobileTabs = navItems.slice(0, 5);
    return (
      <nav
        className={`absolute bottom-0 left-0 right-0 h-16 ${
          isDarkMode ? 'bg-slate-950/95 border-slate-800/80 text-slate-400' : 'bg-white/95 border-slate-200 text-slate-600'
        } backdrop-blur-md border-t grid grid-cols-5 items-center z-30 px-1`}
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center h-full ${isActive ? themeClasses.accentText : ''}`}
            >
              <div className={`px-2.5 py-1 rounded-full ${isActive ? themeClasses.accentBg : ''}`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className="text-[10px] font-medium mt-0.5 truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    );
  }

  function renderFullPlayer(insidePhoneFrame: boolean) {
    const compactPlayer = insidePhoneFrame || isSmallViewport;
    return (
      <div
        className={`${
          insidePhoneFrame
            ? 'absolute inset-0 z-40 pt-10 pb-5 px-4'
            : 'fixed inset-0 z-50 p-4 sm:p-6'
        } flex flex-col justify-between overflow-hidden backdrop-blur-2xl bg-gradient-to-b ${
          isDarkMode ? currentSong.themeGradient.dark : currentSong.themeGradient.light
        } ${isDarkMode ? 'text-slate-100' : 'text-slate-900'} transition-all duration-500`}
      >
        {/* 顶栏：返回 + 黑胶/歌词切换 + 收藏 */}
        <div
          className={`flex items-center justify-between shrink-0 ${
            compactPlayer ? 'mb-2 w-full' : 'mb-4 max-w-4xl mx-auto w-full'
          }`}
        >
          <button
            onClick={() => setIsFullPlayerOpen(false)}
            className={`${compactPlayer ? 'w-9 h-9' : 'w-10 h-10'} rounded-full ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800 text-slate-200' : 'bg-white/90 border-slate-300 text-slate-800 shadow-sm'
            } border flex items-center justify-center shrink-0`}
            title="返回"
          >
            <ArrowLeft className={compactPlayer ? 'w-4 h-4' : 'w-5 h-5'} />
          </button>

          <div
            className={`flex items-center gap-1 p-1 rounded-full border ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-sm'
            }`}
          >
            <button
              onClick={() => setFullPlayerView('vinyl')}
              className={`${compactPlayer ? 'px-3 py-1 text-[11px]' : 'px-4 py-1.5 text-xs'} rounded-full font-semibold whitespace-nowrap ${
                fullPlayerView === 'vinyl' ? themeClasses.primary : isDarkMode ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              黑胶唱片
            </button>
            <button
              onClick={() => setFullPlayerView('lyrics')}
              className={`${compactPlayer ? 'px-3 py-1 text-[11px]' : 'px-4 py-1.5 text-xs'} rounded-full font-semibold whitespace-nowrap ${
                fullPlayerView === 'lyrics' ? themeClasses.primary : isDarkMode ? 'text-slate-400' : 'text-slate-600'
              }`}
            >
              滚动歌词
            </button>
          </div>

          <button
            onClick={(e) => toggleFavorite(currentSong.id, e)}
            className={`${compactPlayer ? 'w-9 h-9' : 'w-10 h-10'} rounded-full ${
              isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-300 shadow-sm'
            } border flex items-center justify-center shrink-0`}
            title="收藏歌曲"
          >
            <Heart
              className={`${compactPlayer ? 'w-4 h-4' : 'w-5 h-5'} ${
                currentSong.isFavorite ? 'text-rose-500 fill-rose-500' : isDarkMode ? 'text-slate-300' : 'text-slate-700'
              }`}
            />
          </button>
        </div>

        {/* 主体区域：黑胶封面 OR 可上下滑动调轴 + 联网抓词的歌词界面 */}
        {fullPlayerView === 'vinyl' ? (
          <div className="flex-1 min-h-0 flex flex-col items-center justify-center text-center px-2">
            <div
              className={`relative ${
                compactPlayer ? 'w-48 h-48 p-2.5' : 'w-64 h-64 md:w-80 md:h-80 p-3'
              } rounded-full ${
                isDarkMode
                  ? 'bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-950 border-slate-700/50'
                  : 'bg-gradient-to-tr from-slate-100 via-white to-slate-200 border-slate-300'
              } shadow-2xl border flex items-center justify-center`}
            >
              <div className={`w-full h-full rounded-full overflow-hidden shadow-2xl relative ${isPlaying ? 'animate-spin-slow' : ''}`}>
                <img src={currentSong.coverUrl} alt={currentSong.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <div
                    className={`${compactPlayer ? 'w-9 h-9 border-[3px]' : 'w-12 h-12 border-4'} rounded-full ${
                      isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'
                    } flex items-center justify-center`}
                  >
                    <div className="w-2.5 h-2.5 rounded-full bg-purple-500" />
                  </div>
                </div>
              </div>
            </div>

            <div className={`w-full ${compactPlayer ? 'mt-5 max-w-[320px]' : 'mt-8 max-w-lg'}`}>
              <h3 className={`${compactPlayer ? 'text-lg' : 'text-2xl'} font-bold truncate`}>{currentSong.title}</h3>
              <p className={`${compactPlayer ? 'text-xs mt-1' : 'text-base mt-1'} ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} truncate`}>
                {currentSong.artist} · {currentSong.album}
              </p>
              <div className={`text-[11px] mt-2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>
                {sourcesList.find((s) => s.id === audioSource)?.name} · 场景 0{activeScene} ({scenePresets[activeScene - 1]?.short})
              </div>
            </div>
          </div>
        ) : (
          <div className={`flex-1 min-h-0 flex flex-col ${compactPlayer ? 'w-full gap-2' : 'max-w-2xl mx-auto w-full gap-3'}`}>
            {/* 联网搜词条 */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="relative flex-1 min-w-0">
                <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`} />
                <input
                  type="text"
                  value={lyricKeywordInput}
                  onChange={(e) => setLyricKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') fetchOnlineLyrics();
                  }}
                  placeholder="输入歌名或 歌手 歌名 联网获取歌词..."
                  className={`w-full rounded-xl border pl-8 pr-2.5 py-1.5 text-xs outline-none ${
                    isDarkMode
                      ? 'bg-slate-900/80 border-slate-700/80 text-white placeholder-slate-400'
                      : 'bg-white/85 border-slate-300 text-slate-900 placeholder-slate-400'
                  }`}
                />
              </div>
              <button
                onClick={() => fetchOnlineLyrics()}
                disabled={isFetchingLyrics}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap ${themeClasses.primary}`}
              >
                <Globe className={`w-3.5 h-3.5 ${isFetchingLyrics ? 'animate-spin' : ''}`} />
                <span>{isFetchingLyrics ? '检索中' : '获取歌词'}</span>
              </button>
            </div>

            {/* 来源与提示文本 */}
            <div className="flex items-center justify-between text-[11px] shrink-0 px-0.5">
              <span className={`truncate ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                {lyricStatusMsg || (lyricSources[currentSong.id] ? `歌词来源：${lyricSources[currentSong.id]}` : '内置同步歌词')}
              </span>
              <span className={`font-mono font-semibold shrink-0 ml-2 ${currentLyricOffset === 0 ? (isDarkMode ? 'text-slate-400' : 'text-slate-600') : themeClasses.accentText}`}>
                {formatOffsetBadge(currentLyricOffset)}
              </span>
            </div>

            {/* 可上下滑动调整提前/延迟并自动保存的歌词视窗 */}
            <div
              ref={lyricScrollBoxRef}
              onPointerDown={(e) => {
                lyricDragStartYRef.current = e.clientY;
                lyricDragBaseOffsetRef.current = currentLyricOffset;
                lyricDragLatestOffsetRef.current = currentLyricOffset;
                setIsDraggingLyrics(true);
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
              }}
              onPointerMove={(e) => {
                if (!isDraggingLyrics) return;
                const dy = e.clientY - lyricDragStartYRef.current;
                // 上滑 dy<0 => +offset (提前); 下滑 dy>0 => -offset (延迟)
                const stepDelta = Math.round((-dy / 14) * 5) / 10;
                setSongLyricOffset(currentSong.id, lyricDragBaseOffsetRef.current + stepDelta);
              }}
              onPointerUp={(e) => {
                if (!isDraggingLyrics) return;
                setIsDraggingLyrics(false);
                try {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                  // ignore
                }
                const cur = lyricDragLatestOffsetRef.current;
                setLyricStatusMsg(`已自动保存歌词同步：${formatOffsetBadge(cur)}`);
              }}
              onPointerCancel={() => setIsDraggingLyrics(false)}
              className={`no-scrollbar flex-1 min-h-0 overflow-y-auto touch-none select-none cursor-ns-resize rounded-2xl border px-3 ${
                compactPlayer ? 'py-6' : 'py-10'
              } text-center relative transition-colors ${
                isDraggingLyrics
                  ? isDarkMode
                    ? 'bg-slate-900/75 border-purple-500/60'
                    : 'bg-white/85 border-purple-400'
                  : isDarkMode
                  ? 'bg-slate-950/35 border-slate-800/60'
                  : 'bg-white/45 border-slate-200/80'
              }`}
              title="上下拖动/滑动歌词即可调整提前或延迟，松手自动保存"
            >
              {isDraggingLyrics && (
                <div className="sticky top-0 z-20 mx-auto w-fit px-3 py-1 rounded-full bg-purple-600 text-white text-[11px] font-mono font-bold shadow-lg mb-2 flex items-center gap-1.5">
                  <ArrowUpDown className="w-3 h-3" />
                  <span>{formatOffsetBadge(currentLyricOffset)} · 松手自动保存</span>
                </div>
              )}

              <div className={compactPlayer ? 'space-y-4 w-full' : 'space-y-5 w-full'}>
                {parsedLyrics.map((item, idx) => {
                  const isActive = idx === activeLyricIdx;
                  return (
                    <p
                      key={`${idx}-${item.timeSec}`}
                      data-lyric-idx={idx}
                      className={`${compactPlayer ? 'text-sm leading-relaxed' : 'text-lg md:text-xl'} transition-all duration-200 ${
                        isActive
                          ? 'text-purple-600 dark:text-purple-400 font-bold scale-[1.04]'
                          : isDarkMode
                          ? 'text-slate-300/75'
                          : 'text-slate-700/80'
                      }`}
                    >
                      {item.text}
                    </p>
                  );
                })}
              </div>
            </div>

            {/* 歌词提前 / 延迟快捷微调与自动保存说明 */}
            <div
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl border shrink-0 text-[11px] ${
                isDarkMode ? 'bg-slate-900/75 border-slate-800 text-slate-300' : 'bg-white/80 border-slate-200 text-slate-700'
              }`}
            >
              <span className="truncate flex items-center gap-1 opacity-85">
                <ArrowUpDown className="w-3 h-3 text-purple-500 shrink-0" />
                <span className="truncate">{compactPlayer ? '上下滑调提前/延迟·自动存' : '上下滑动上方歌词可实时调整提前/延迟并自动保存'}</span>
              </span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => {
                    const saved = setSongLyricOffset(currentSong.id, currentLyricOffset - 0.5);
                    setLyricStatusMsg(`已自动保存：${formatOffsetBadge(saved)}`);
                  }}
                  className={`px-2 py-1 rounded-lg border font-mono ${
                    isDarkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                  }`}
                  title="延迟 0.5 秒"
                >
                  -0.5s
                </button>
                <button
                  onClick={() => {
                    setSongLyricOffset(currentSong.id, 0);
                    setLyricStatusMsg('已归零并自动保存');
                  }}
                  className={`px-2 py-1 rounded-lg border flex items-center gap-0.5 ${
                    isDarkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                  }`}
                  title="归零"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
                <button
                  onClick={() => {
                    const saved = setSongLyricOffset(currentSong.id, currentLyricOffset + 0.5);
                    setLyricStatusMsg(`已自动保存：${formatOffsetBadge(saved)}`);
                  }}
                  className={`px-2 py-1 rounded-lg border font-mono ${
                    isDarkMode ? 'bg-slate-800 border-slate-700 hover:bg-slate-700' : 'bg-slate-100 border-slate-300 hover:bg-slate-200'
                  }`}
                  title="提前 0.5 秒"
                >
                  +0.5s
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 底部播放进度条与传输控制 */}
        <div
          className={`shrink-0 flex flex-col ${
            compactPlayer ? 'gap-2.5 pt-2 pb-1 w-full' : 'gap-4 pt-4 pb-6 max-w-3xl mx-auto w-full'
          }`}
        >
          <div className="flex flex-col gap-1">
            <input
              type="range"
              min="0"
              max={duration || 100}
              value={currentTime}
              onChange={handleSeek}
              className="w-full accent-purple-500 h-2 rounded-lg cursor-pointer"
            />
            <div className={`flex justify-between text-xs font-mono tabular-nums ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              <span>{formatTime(currentTime)}</span>
              <span>{formatTime(duration)}</span>
            </div>
          </div>

          <div className={`flex items-center justify-between ${compactPlayer ? 'px-1' : 'px-4'}`}>
            <button onClick={() => setIsShuffle(!isShuffle)} className={`w-9 h-9 rounded-full flex items-center justify-center ${isShuffle ? themeClasses.accentText : ''}`}>
              <Shuffle className={compactPlayer ? 'w-4 h-4' : 'w-5 h-5'} />
            </button>
            <button
              onClick={handlePrev}
              className={`${compactPlayer ? 'w-11 h-11' : 'w-12 h-12'} rounded-full border flex items-center justify-center ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-800 shadow-sm'
              }`}
            >
              <SkipBack className={compactPlayer ? 'w-4 h-4' : 'w-5 h-5'} />
            </button>
            <button
              onClick={togglePlay}
              className={`${compactPlayer ? 'w-14 h-14' : 'w-16 h-16'} rounded-full ${themeClasses.primary} flex items-center justify-center shadow-xl`}
            >
              {isPlaying ? <Pause className={compactPlayer ? 'w-6 h-6 fill-white' : 'w-7 h-7 fill-white'} /> : <Play className={`${compactPlayer ? 'w-6 h-6' : 'w-7 h-7'} fill-white ml-0.5`} />}
            </button>
            <button
              onClick={handleNext}
              className={`${compactPlayer ? 'w-11 h-11' : 'w-12 h-12'} rounded-full border flex items-center justify-center ${
                isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-300 text-slate-800 shadow-sm'
              }`}
            >
              <SkipForward className={compactPlayer ? 'w-4 h-4' : 'w-5 h-5'} />
            </button>
            <button
              onClick={() => setRepeatMode(repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off')}
              className={`w-9 h-9 rounded-full flex items-center justify-center ${repeatMode !== 'off' ? themeClasses.accentText : ''}`}
            >
              <Repeat className={compactPlayer ? 'w-4 h-4' : 'w-5 h-5'} />
            </button>
          </div>
        </div>
      </div>
    );
  }
}
