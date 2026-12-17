/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, SkipBack, SkipForward, Shuffle, Repeat, Volume2, VolumeX, 
  Heart, Music, ListMusic, Sliders, Search, Plus, Trash2, Upload, 
  Smartphone, Monitor, Sparkles, Clock, Folder, Disc, Mic, MoreVertical, 
  Share2, ArrowLeft, Check, Radio, Flame, Compass, Settings as SettingsIcon,
  Sun, Moon, Shield, RefreshCw, Cpu, Bluetooth, Usb, Zap, Wifi, Globe, Key, Signal, CheckCircle2,
  Layers, Volume1, Activity, Headphones
} from 'lucide-react';

interface Song {
  id: string;
  title: string;
  artist: string;
  album: string;
  duration: number; // in seconds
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
      '[00:46] 永夜无法阻挡'
    ],
    themeGradient: {
      dark: 'from-purple-950/80 via-slate-950 to-slate-950',
      light: 'from-purple-100/90 via-slate-50 to-white',
      accent: 'text-purple-500'
    }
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
      '[00:45] 深呼吸，释放所有疲惫'
    ],
    themeGradient: {
      dark: 'from-amber-950/70 via-slate-950 to-slate-950',
      light: 'from-amber-100/90 via-slate-50 to-white',
      accent: 'text-amber-500'
    }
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
      '[00:36] 拥抱大自然的纯粹自由'
    ],
    themeGradient: {
      dark: 'from-emerald-950/70 via-slate-950 to-slate-950',
      light: 'from-emerald-100/90 via-slate-50 to-white',
      accent: 'text-emerald-500'
    }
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
      '[00:35] 潜入声学核心'
    ],
    themeGradient: {
      dark: 'from-blue-950/80 via-slate-950 to-slate-950',
      light: 'from-blue-100/90 via-slate-50 to-white',
      accent: 'text-blue-500'
    }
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
      '[00:40] 永远迷失在1984'
    ],
    themeGradient: {
      dark: 'from-orange-950/80 via-slate-950 to-slate-950',
      light: 'from-orange-100/90 via-slate-50 to-white',
      accent: 'text-orange-500'
    }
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
      '[00:48] 这一刻时间静止'
    ],
    themeGradient: {
      dark: 'from-indigo-950/80 via-slate-950 to-slate-950',
      light: 'from-indigo-100/90 via-slate-50 to-white',
      accent: 'text-indigo-500'
    }
  }
];

export default function App() {
  const [songs, setSongs] = useState<Song[]>(DEFAULT_SONGS);
  const [currentSongIndex, setCurrentSongIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(DEFAULT_SONGS[0].duration);
  const [volume, setVolume] = useState<number>(0.8);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [isShuffle, setIsShuffle] = useState<boolean>(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('off');
  
  // UI 导航 & 标签页
  const [activeTab, setActiveTab] = useState<'library' | 'source' | 'favorites' | 'scenes' | 'settings'>('library');
  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState<boolean>(false);
  const [fullPlayerView, setFullPlayerView] = useState<'vinyl' | 'lyrics'>('vinyl');
  const [deviceFrameMode, setDeviceFrameMode] = useState<boolean>(false); // 大屏端默认分栏视图
  const [isDarkMode, setIsDarkMode] = useState<boolean>(true); // 浅色系与深色系切换
  const [accentTheme, setAccentTheme] = useState<'purple' | 'emerald' | 'sunset' | 'cyber'>('purple');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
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
  const [dspInfo, setDspInfo] = useState({
    signalStrength: '-52 dBm (极佳 5G)',
    deviceName: 'MelodyOS-DSP-Pro900',
    deviceCode: 'MOS-DSP-8839-2026-X9',
    connectionStatus: '已连接 (在线)'
  });

  const fetchDeviceIp = () => {
    setIsScanningIp(true);
    setTimeout(() => {
      const randomSubnet = Math.floor(Math.random() * 50) + 100;
      setAutoIp(`192.168.1.${randomSubnet}`);
      setIsScanningIp(false);
    }, 600);
  };

  useEffect(() => {
    fetchDeviceIp();
  }, []);

  const [playlists, setPlaylists] = useState<{ id: string; name: string; songIds: string[] }[]>([
    { id: 'p1', name: '深夜发烧精选', songIds: ['1', '2', '6'] },
    { id: 'p2', name: '车载狂飙重低音', songIds: ['4', '5'] }
  ]);
  const [newPlaylistName, setNewPlaylistName] = useState<string>('');
  const [showNewPlaylistModal, setShowNewPlaylistModal] = useState<boolean>(false);

  // 音频元素引用
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const currentSong = songs[currentSongIndex] || songs[0];

  // 系统时钟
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

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().then(() => {
        setIsPlaying(true);
      }).catch(err => {
        console.error("播放错误:", err);
        setIsPlaying(true);
      });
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
      const nextIdx = Math.floor(Math.random() * songs.length);
      setCurrentSongIndex(nextIdx);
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
    setSongs(prev => prev.map(s => s.id === songId ? { ...s, isFavorite: !s.isFavorite } : s));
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
        accent: 'text-purple-500'
      }
    }));
    setSongs(prev => [...newSongs, ...prev]);
    setCurrentSongIndex(0);
    setIsPlaying(true);
  };

  // 主题配色
  const themeClasses = {
    purple: {
      primary: 'bg-purple-600 hover:bg-purple-500 text-white',
      accentText: 'text-purple-500 dark:text-purple-400',
      accentBg: 'bg-purple-500/15 text-purple-600 dark:text-purple-300',
      border: 'border-purple-500/30',
    },
    emerald: {
      primary: 'bg-emerald-600 hover:bg-emerald-500 text-white',
      accentText: 'text-emerald-500 dark:text-emerald-400',
      accentBg: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300',
      border: 'border-emerald-500/30',
    },
    sunset: {
      primary: 'bg-orange-600 hover:bg-orange-500 text-white',
      accentText: 'text-orange-500 dark:text-orange-400',
      accentBg: 'bg-orange-500/15 text-orange-600 dark:text-orange-300',
      border: 'border-orange-500/30',
    },
    cyber: {
      primary: 'bg-cyan-600 hover:bg-cyan-500 text-white',
      accentText: 'text-cyan-500 dark:text-cyan-400',
      accentBg: 'bg-cyan-500/15 text-cyan-600 dark:text-cyan-300',
      border: 'border-cyan-500/30',
    }
  }[accentTheme];

  const formatTime = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const remainSecs = Math.floor(secs % 60);
    return `${mins}:${remainSecs < 10 ? '0' : ''}${remainSecs}`;
  };

  const filteredSongs = songs.filter(s => 
    s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.artist.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.genre.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const sourcesList = [
    { id: 'usb', name: 'U盘播放', icon: Usb, desc: '支持 FLAC / WAV / MP3' },
    { id: 'bluetooth', name: '蓝牙音频', icon: Bluetooth, desc: 'LDAC / aptX HD 高清连接' },
    { id: 'optical', name: '光纤输入', icon: Zap, desc: 'Digital Optical 24bit/96kHz' },
    { id: 'high_level', name: '高电平输入', icon: Radio, desc: '车载功放高电平接入' },
    { id: 'low_level', name: '低电平输入', icon: Disc, desc: 'RCA 线路前级输入' },
  ];

  return (
    <div className={`min-h-screen ${isDarkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'} flex flex-col items-center justify-center p-0 md:p-6 select-none font-sans transition-colors duration-300 relative`}>
      
      {/* 隐藏的 HTML5 音频元素 */}
      <audio 
        ref={audioRef}
        src={currentSong.audioUrl}
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleSongEnded}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {/* 顶栏控制（桌面端） */}
      <header className={`w-full max-w-7xl hidden md:flex items-center justify-between px-6 py-3 mb-4 ${isDarkMode ? 'bg-slate-900/80 border-slate-800' : 'bg-white/80 border-slate-200'} backdrop-blur-xl border rounded-2xl shadow-2xl transition-colors`}>
        <div className="flex items-center gap-3">
          <div className={`w-10 h-10 rounded-xl ${themeClasses.primary} flex items-center justify-center shadow-lg`}>
            <Music className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-tight flex items-center gap-2">
              MelodyOS 车载与 Hi-Fi 原生控制台 <span className={`text-[10px] px-2 py-0.5 rounded-full ${isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-600'} font-normal`}>v15.2 M3 Pro</span>
            </h1>
            <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>当前音源: <span className="text-purple-500 dark:text-purple-400 font-semibold">{sourcesList.find(s => s.id === audioSource)?.name}</span></p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <div className={`flex items-center gap-1 ${isDarkMode ? 'bg-slate-800/60 border-slate-700/50' : 'bg-slate-100 border-slate-200'} p-1 rounded-xl border`}>
            <button onClick={() => setAccentTheme('purple')} className={`w-6 h-6 rounded-full bg-purple-600 ${accentTheme === 'purple' ? 'ring-2 ring-white' : 'opacity-60'}`} title="紫罗兰" />
            <button onClick={() => setAccentTheme('emerald')} className={`w-6 h-6 rounded-full bg-emerald-600 ${accentTheme === 'emerald' ? 'ring-2 ring-white' : 'opacity-60'}`} title="翡翠绿" />
            <button onClick={() => setAccentTheme('sunset')} className={`w-6 h-6 rounded-full bg-orange-600 ${accentTheme === 'sunset' ? 'ring-2 ring-white' : 'opacity-60'}`} title="落日橙" />
            <button onClick={() => setAccentTheme('cyber')} className={`w-6 h-6 rounded-full bg-cyan-600 ${accentTheme === 'cyber' ? 'ring-2 ring-white' : 'opacity-60'}`} title="赛博青" />
          </div>

          <button 
            onClick={() => setIsDarkMode(!isDarkMode)}
            className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded-xl ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-400' : 'bg-slate-200 hover:bg-slate-300 border-slate-350 text-slate-800'} border transition-colors`}
            title="切换深色/浅色系主题"
          >
            {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            <span>{isDarkMode ? '深色模式' : '浅色模式'}</span>
          </button>

          <button 
            onClick={() => setDeviceFrameMode(!deviceFrameMode)}
            className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-xl ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200' : 'bg-slate-200 hover:bg-slate-300 border-slate-300 text-slate-800'} border transition-colors`}
          >
            {deviceFrameMode ? <Smartphone className="w-4 h-4 text-slate-400" /> : <Monitor className="w-4 h-4 text-slate-400" />}
            <span>{deviceFrameMode ? '切换车机大屏分栏视图' : '切换手机仿真框'}</span>
          </button>
        </div>
      </header>

      {/* 主容器 */}
      {deviceFrameMode ? (
        <main className={`w-full max-w-[412px] h-[860px] rounded-[48px] border-[12px] ${isDarkMode ? 'border-slate-900 bg-slate-950 text-slate-100' : 'border-slate-300 bg-slate-50 text-slate-900'} shadow-[0_25px_60px_-15px_rgba(0,0,0,0.3)] overflow-hidden relative flex flex-col transition-colors`}>
          <div className={`w-full ${isDarkMode ? 'bg-slate-950 text-slate-300' : 'bg-slate-100 text-slate-700'} px-6 py-2.5 flex items-center justify-between text-xs font-semibold tracking-wide shrink-0 z-50 select-none`}>
            <span>{systemTime}</span>
            <div className={`w-24 h-4 ${isDarkMode ? 'bg-slate-900' : 'bg-slate-200'} rounded-full mx-auto flex items-center justify-center`}>
              <div className={`w-3 h-3 rounded-full ${isDarkMode ? 'bg-black' : 'bg-white'}`}></div>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span>Hi-Fi</span>
              <div className={`w-5 h-2.5 border ${isDarkMode ? 'border-slate-400 bg-slate-200' : 'border-slate-600 bg-slate-800'} rounded-sm p-0.5 flex items-center`}></div>
            </div>
          </div>

          <div className={`flex-1 overflow-y-auto relative flex flex-col bg-gradient-to-b ${isDarkMode ? currentSong.themeGradient.dark : currentSong.themeGradient.light} transition-all duration-700`}>
            {renderAppContent()}
          </div>

          {renderMiniPlayer()}
          {renderBottomNav()}
          <div className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-32 h-1 ${isDarkMode ? 'bg-slate-600' : 'bg-slate-400'} rounded-full z-50 pointer-events-none`}></div>
        </main>
      ) : (
        <main className={`w-full max-w-7xl h-[820px] rounded-3xl border ${isDarkMode ? 'border-slate-800 bg-slate-950 text-slate-100' : 'border-slate-200 bg-white text-slate-900'} shadow-2xl overflow-hidden grid grid-cols-12 relative transition-colors`}>
          
          {/* 左侧导航侧边栏 (Col 3) */}
          <div className={`col-span-3 ${isDarkMode ? 'bg-slate-900/90 border-slate-800/80 text-slate-100' : 'bg-slate-50/90 border-slate-200 text-slate-900'} border-r p-5 flex flex-col justify-between transition-colors`}>
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className={`w-11 h-11 rounded-2xl ${themeClasses.primary} flex items-center justify-center shadow-lg`}>
                  <Headphones className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">MelodyOS</h2>
                  <span className="text-[10px] text-purple-500 dark:text-purple-400 font-mono">DSP Hi-Fi Cockpit</span>
                </div>
              </div>

              <div className="space-y-1.5">
                {[
                  { id: 'library', label: '音乐库与曲目', icon: Music },
                  { id: 'source', label: '音源通道选择', icon: Radio },
                  { id: 'favorites', label: '我喜欢的音乐', icon: Heart },
                  { id: 'scenes', label: 'DSP 声场场景', icon: Sliders },
                  { id: 'settings', label: '系统与DSP设置', icon: SettingsIcon },
                ].map(tab => {
                  const Icon = tab.icon;
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-xs font-semibold transition-all ${isActive ? `${themeClasses.primary} shadow-md` : isDarkMode ? 'text-slate-400 hover:text-white hover:bg-slate-800/60' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'}`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 底部当前播放简要卡片 */}
            <div 
              onClick={() => setIsFullPlayerOpen(true)}
              className={`p-3 rounded-2xl ${isDarkMode ? 'bg-slate-950/80 border-slate-800/80' : 'bg-white border-slate-200 shadow-sm'} border cursor-pointer hover:border-purple-500/50 transition-all flex items-center gap-3`}
            >
              <img src={currentSong.coverUrl} alt={currentSong.title} className="w-10 h-10 rounded-xl object-cover" referrerPolicy="no-referrer" />
              <div className="min-w-0 flex-1">
                <h4 className="text-xs font-bold truncate">{currentSong.title}</h4>
                <p className={`text-[10px] ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} truncate`}>{currentSong.artist}</p>
              </div>
              <button onClick={(e) => { e.stopPropagation(); togglePlay(); }} className={`w-8 h-8 rounded-full ${isDarkMode ? 'bg-slate-800 text-white' : 'bg-slate-200 text-slate-800'} flex items-center justify-center`}>
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
            </div>
          </div>

          {/* 中间主要内容视窗 (Col 6) */}
          <div className={`col-span-6 bg-gradient-to-b ${isDarkMode ? currentSong.themeGradient.dark : currentSong.themeGradient.light} p-6 overflow-y-auto flex flex-col relative transition-all duration-700`}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <span className={`text-[11px] font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-wider`}>
                  当前音源通道: <span className="text-purple-600 dark:text-purple-400 font-bold">{sourcesList.find(s => s.id === audioSource)?.name}</span>
                </span>
                <h2 className="text-2xl font-bold mt-0.5">
                  {activeTab === 'library' && '音乐库管理'}
                  {activeTab === 'source' && '硬件音源通道选择'}
                  {activeTab === 'favorites' && '收藏夹曲目'}
                  {activeTab === 'scenes' && 'DSP 场景预设 (1-5)'}
                  {activeTab === 'settings' && '系统与网络设置'}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <label className={`px-3.5 py-2 rounded-xl ${isDarkMode ? 'bg-slate-800/80 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-sm'} text-xs font-semibold cursor-pointer flex items-center gap-2 border transition-colors`}>
                  <Upload className="w-4 h-4 text-purple-500" />
                  <span>导入本地曲目</span>
                  <input type="file" accept="audio/*" multiple onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-3">
              {renderAppContent()}
            </div>
          </div>

          {/* 右侧边栏 (Col 3) */}
          <div className={`col-span-3 ${isDarkMode ? 'bg-slate-900/90 border-slate-800/80 text-slate-100' : 'bg-slate-50/90 border-slate-200 text-slate-900'} border-l p-5 flex flex-col justify-between transition-colors`}>
            <div className="flex flex-col items-center text-center">
              <span className={`text-[11px] font-bold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-wider mb-3`}>当前播放视窗</span>
              <div 
                onClick={() => setIsFullPlayerOpen(true)}
                className={`relative w-48 h-48 rounded-full p-2.5 ${isDarkMode ? 'bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-950 border-slate-700/50' : 'bg-gradient-to-tr from-slate-100 via-white to-slate-200 border-slate-300 shadow-xl'} shadow-2xl border flex items-center justify-center cursor-pointer group`}
              >
                <div className={`absolute inset-0 rounded-full border-2 border-dashed ${isDarkMode ? 'border-slate-700/40' : 'border-slate-300'} ${isPlaying ? 'animate-spin-slow' : ''}`}></div>
                <div className={`w-full h-full rounded-full overflow-hidden shadow-2xl relative ${isPlaying ? 'animate-spin-slow' : ''}`}>
                  <img src={currentSong.coverUrl} alt={currentSong.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className={`w-10 h-10 rounded-full ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'} border-4 flex items-center justify-center`}>
                      <div className="w-2.5 h-2.5 rounded-full bg-purple-500"></div>
                    </div>
                  </div>
                </div>
              </div>

              <h3 className="text-base font-bold mt-4 truncate w-full">{currentSong.title}</h3>
              <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} mt-0.5 truncate w-full`}>{currentSong.artist}</p>

              <div className="flex items-center gap-4 mt-6">
                <button onClick={handlePrev} className={`w-10 h-10 rounded-full ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'} flex items-center justify-center transition-colors`}>
                  <SkipBack className="w-4 h-4" />
                </button>
                <button onClick={togglePlay} className={`w-14 h-14 rounded-full ${themeClasses.primary} flex items-center justify-center shadow-lg transition-transform active:scale-95`}>
                  {isPlaying ? <Pause className="w-6 h-6 fill-white" /> : <Play className="w-6 h-6 fill-white ml-0.5" />}
                </button>
                <button onClick={handleNext} className={`w-10 h-10 rounded-full ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'} flex items-center justify-center transition-colors`}>
                  <SkipForward className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* 声场场景快速切换 */}
            <div className={`mt-4 pt-4 border-t ${isDarkMode ? 'border-slate-800' : 'border-slate-200'}`}>
              <span className={`text-[11px] font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-500'} uppercase tracking-wider block mb-2`}>快速声场场景 (1-5)</span>
              <div className="grid grid-cols-5 gap-1.5">
                {scenePresets.map(scene => (
                  <button
                    key={scene.id}
                    onClick={() => setActiveScene(scene.id)}
                    className={`py-2 rounded-xl flex flex-col items-center justify-center text-xs font-bold transition-all ${activeScene === scene.id ? `${themeClasses.primary} shadow-md` : isDarkMode ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                    title={scene.name}
                  >
                    <span>0{scene.id}</span>
                    <span className="text-[9px] font-normal opacity-80 mt-0.5">{scene.short}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* 全屏沉浸播放模态框 (放在最外层根级别，确保绝对不会被裁剪或错位) */}
      {isFullPlayerOpen && (
        <div className={`fixed inset-0 ${isDarkMode ? 'bg-slate-950/98 text-slate-100' : 'bg-white/98 text-slate-900'} z-50 flex flex-col p-6 animate-in slide-in-from-bottom duration-300 backdrop-blur-2xl`}>
          <div className="flex items-center justify-between mb-4 max-w-4xl mx-auto w-full">
            <button 
              onClick={() => setIsFullPlayerOpen(false)}
              className={`w-10 h-10 rounded-full ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:bg-slate-800 text-slate-300' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 text-slate-700 shadow-sm'} border flex items-center justify-center transition-colors`}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            
            <div className={`flex items-center gap-1 ${isDarkMode ? 'bg-slate-900 border-slate-800' : 'bg-slate-100 border-slate-200 shadow-sm'} p-1 rounded-full border`}>
              <button 
                onClick={() => setFullPlayerView('vinyl')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${fullPlayerView === 'vinyl' ? themeClasses.primary : isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}
              >
                黑胶唱片
              </button>
              <button 
                onClick={() => setFullPlayerView('lyrics')}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${fullPlayerView === 'lyrics' ? themeClasses.primary : isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}
              >
                滚动歌词
              </button>
            </div>

            <button 
              onClick={(e) => toggleFavorite(currentSong.id, e)}
              className={`w-10 h-10 rounded-full ${isDarkMode ? 'bg-slate-900 border-slate-800 hover:bg-slate-800' : 'bg-slate-100 border-slate-300 hover:bg-slate-200 shadow-sm'} border flex items-center justify-center transition-colors`}
            >
              <Heart className={`w-5 h-5 ${currentSong.isFavorite ? 'text-rose-500 fill-rose-500' : isDarkMode ? 'text-slate-300' : 'text-slate-700'}`} />
            </button>
          </div>

          {fullPlayerView === 'vinyl' ? (
            <div className="flex-1 flex flex-col items-center justify-center">
              <div className={`relative w-64 h-64 md:w-80 md:h-80 rounded-full p-3 ${isDarkMode ? 'bg-gradient-to-tr from-slate-900 via-slate-800 to-slate-950 border-slate-700/50' : 'bg-gradient-to-tr from-slate-100 via-white to-slate-200 border-slate-300 shadow-2xl'} shadow-[0_20px_50px_rgba(0,0,0,0.3)] border flex items-center justify-center`}>
                <div className={`absolute inset-0 rounded-full border-2 border-dashed ${isDarkMode ? 'border-slate-700/40' : 'border-slate-300'} ${isPlaying ? 'animate-spin-slow' : ''}`}></div>
                <div className={`w-full h-full rounded-full overflow-hidden shadow-2xl relative ${isPlaying ? 'animate-spin-slow' : ''}`}>
                  <img src={currentSong.coverUrl} alt={currentSong.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  <div className="absolute inset-0 bg-black/10"></div>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className={`w-12 h-12 rounded-full ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'} border-4 flex items-center justify-center shadow-inner`}>
                      <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-center mt-8">
                <h3 className="text-2xl font-bold">{currentSong.title}</h3>
                <p className={`text-base ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} mt-1`}>{currentSong.artist} · <span className="opacity-75">{currentSong.album}</span></p>
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center overflow-y-auto px-4 py-8 max-w-xl mx-auto">
              <div className="space-y-8 w-full">
                {currentSong.lyrics.map((line, idx) => (
                  <p key={idx} className={`text-lg md:text-xl transition-all ${idx === 1 ? 'text-purple-500 dark:text-purple-400 font-bold scale-105' : isDarkMode ? 'text-slate-400 opacity-80' : 'text-slate-600 opacity-80'}`}>
                    {line.replace(/\[\d+:\d+\]\s*/, '')}
                  </p>
                ))}
              </div>
            </div>
          )}

          <div className="mt-auto pt-4 pb-6 flex flex-col gap-4 max-w-3xl mx-auto w-full">
            <div className="flex flex-col gap-1.5">
              <input 
                type="range"
                min="0"
                max={duration || 100}
                value={currentTime}
                onChange={handleSeek}
                className="w-full accent-purple-500 bg-slate-800 rounded-lg h-2 cursor-pointer"
              />
              <div className={`flex justify-between text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} font-mono`}>
                <span>{formatTime(currentTime)}</span>
                <span>{formatTime(duration)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between px-4">
              <button onClick={() => setIsShuffle(!isShuffle)} className={`w-10 h-10 rounded-full flex items-center justify-center ${isShuffle ? themeClasses.accentText : isDarkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>
                <Shuffle className="w-5 h-5" />
              </button>
              <button onClick={handlePrev} className={`w-12 h-12 rounded-full ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 shadow-sm'} border flex items-center justify-center transition-colors`}>
                <SkipBack className="w-5 h-5" />
              </button>
              <button onClick={togglePlay} className={`w-16 h-16 rounded-full ${themeClasses.primary} flex items-center justify-center shadow-xl transition-transform active:scale-95`}>
                {isPlaying ? <Pause className="w-7 h-7 fill-white" /> : <Play className="w-7 h-7 fill-white ml-0.5" />}
              </button>
              <button onClick={handleNext} className={`w-12 h-12 rounded-full ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white hover:bg-slate-800' : 'bg-slate-100 border-slate-300 text-slate-800 hover:bg-slate-200 shadow-sm'} border flex items-center justify-center transition-colors`}>
                <SkipForward className="w-5 h-5" />
              </button>
              <button onClick={() => setRepeatMode(repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off')} className={`w-10 h-10 rounded-full flex items-center justify-center ${repeatMode !== 'off' ? themeClasses.accentText : isDarkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-600 hover:text-slate-900'}`}>
                <Repeat className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 新建歌单模态框 */}
      {showNewPlaylistModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-6">
          <div className={`w-full max-w-xs ${isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900 shadow-2xl'} border rounded-3xl p-6 flex flex-col gap-4`}>
            <h3 className="text-base font-bold">创建新歌单</h3>
            <input 
              type="text"
              placeholder="输入歌单名称..."
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              className={`w-full ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-100 border-slate-300 text-slate-900'} border rounded-xl px-3 py-2 text-sm placeholder-slate-500 focus:outline-none focus:border-purple-500`}
            />
            <div className="flex gap-2 mt-2">
              <button onClick={() => setShowNewPlaylistModal(false)} className={`flex-1 py-2 rounded-xl ${isDarkMode ? 'bg-slate-800 text-slate-300 hover:bg-slate-700' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'} text-xs font-semibold`}>取消</button>
              <button onClick={() => {
                if (newPlaylistName.trim()) {
                  setPlaylists(prev => [...prev, { id: `p-${Date.now()}`, name: newPlaylistName.trim(), songIds: ['1'] }]);
                  setNewPlaylistName('');
                  setShowNewPlaylistModal(false);
                }
              }} className={`flex-1 py-2 rounded-xl text-xs font-semibold ${themeClasses.primary}`}>确定</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );

  // 渲染各个 Tab 的具体内容视图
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
                  className={`w-full ${isDarkMode ? 'bg-slate-900/90 border-slate-800 text-slate-200' : 'bg-white/90 border-slate-300 text-slate-900 shadow-sm'} border rounded-2xl pl-10 pr-4 py-2.5 text-sm placeholder-slate-400 focus:outline-none focus:border-purple-500 transition-colors`}
                />
              </div>
            </div>

            <div className="mb-2">
              <div className="flex items-center justify-between mb-2">
                <span className={`text-xs font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>精选歌单</span>
                <button onClick={() => setShowNewPlaylistModal(true)} className={`text-xs ${themeClasses.accentText} font-medium flex items-center gap-1 hover:underline`}>
                  <Plus className="w-3.5 h-3.5" /> 新建
                </button>
              </div>
              <div className="flex gap-2.5 overflow-x-auto pb-1 scrollbar-none">
                {playlists.map(pl => (
                  <div key={pl.id} className={`min-w-[130px] p-3 rounded-2xl ${isDarkMode ? 'bg-slate-900/80 border-slate-800 text-white' : 'bg-white/90 border-slate-200 text-slate-900 shadow-sm'} border flex flex-col justify-between shrink-0 hover:border-purple-500/50 transition-colors cursor-pointer`}>
                    <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-500 dark:text-purple-400 flex items-center justify-center mb-3">
                      <ListMusic className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="text-xs font-semibold truncate">{pl.name}</h4>
                      <span className={`text-[10px] ${isDarkMode ? 'text-slate-400' : 'text-slate-500'}`}>{pl.songIds.length} 首歌曲</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between mt-2">
              <span className={`text-xs font-semibold ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} uppercase tracking-wider`}>全部曲目 ({filteredSongs.length})</span>
              <button 
                onClick={() => {
                  const idx = Math.floor(Math.random() * songs.length);
                  setCurrentSongIndex(idx);
                  setIsPlaying(true);
                }}
                className={`text-xs font-medium px-3 py-1 rounded-full ${themeClasses.accentBg} flex items-center gap-1`}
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
                      const originalIdx = songs.findIndex(s => s.id === song.id);
                      setCurrentSongIndex(originalIdx);
                      setIsPlaying(true);
                    }}
                    className={`group flex items-center justify-between p-2.5 rounded-2xl transition-all cursor-pointer ${isCurrent ? isDarkMode ? 'bg-slate-800/90 border border-purple-500/40 shadow-lg' : 'bg-white border border-purple-400 shadow-md' : isDarkMode ? 'bg-slate-900/40 hover:bg-slate-900 border border-transparent' : 'bg-white/60 hover:bg-white border border-slate-200/60 shadow-xs'}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 shadow-md">
                        <img src={song.coverUrl} alt={song.title} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        {isCurrent && isPlaying && (
                          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center">
                            <div className="flex items-end gap-0.5 h-4">
                              <span className="w-1 bg-purple-400 animate-bounce h-full"></span>
                              <span className="w-1 bg-purple-400 animate-bounce h-2/3" style={{ animationDelay: '150ms' }}></span>
                              <span className="w-1 bg-purple-400 animate-bounce h-5/6" style={{ animationDelay: '300ms' }}></span>
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h4 className={`text-sm font-semibold truncate ${isCurrent ? themeClasses.accentText : isDarkMode ? 'text-white' : 'text-slate-900'}`}>{song.title}</h4>
                        <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} truncate`}>{song.artist} · <span className="text-[11px] opacity-75">{song.genre}</span></p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-xs ${isDarkMode ? 'text-slate-500' : 'text-slate-500'} font-mono`}>{formatTime(song.duration)}</span>
                      <button 
                        onClick={(e) => toggleFavorite(song.id, e)}
                        className={`w-8 h-8 rounded-full ${isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'} flex items-center justify-center transition-colors`}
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

      case 'source':
        return (
          <div className="flex flex-col gap-3 pb-24">
            <div className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} mb-1`}>
              请选择当前硬件输入音源通道。切换音源将自动重置DSP音频链路：
            </div>
            <div className="grid grid-cols-1 gap-3">
              {sourcesList.map((src) => {
                const Icon = src.icon;
                const isSelected = audioSource === src.id;
                return (
                  <div 
                    key={src.id}
                    onClick={() => setAudioSource(src.id as any)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-center justify-between ${isSelected ? isDarkMode ? 'bg-purple-950/40 border-purple-500 shadow-lg shadow-purple-950/50' : 'bg-purple-50 border-purple-500 shadow-md' : isDarkMode ? 'bg-slate-900/80 border-slate-800 hover:border-slate-700' : 'bg-white/80 border-slate-200 hover:border-slate-300 shadow-xs'}`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isSelected ? themeClasses.primary : isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className={`text-sm font-bold ${isSelected ? (isDarkMode ? 'text-white' : 'text-slate-900') : isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{src.name}</h4>
                        <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} mt-0.5`}>{src.desc}</p>
                      </div>
                    </div>
                    <div className={`w-6 h-6 rounded-full border flex items-center justify-center ${isSelected ? 'border-purple-500 bg-purple-500 text-white' : isDarkMode ? 'border-slate-700' : 'border-slate-300'}`}>
                      {isSelected && <Check className="w-3.5 h-3.5" />}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );

      case 'favorites':
        return (
          <div className="flex flex-col gap-3 pb-24">
            {songs.filter(s => s.isFavorite).length === 0 ? (
              <div className="flex flex-col items-center justify-center h-64 text-center">
                <Heart className={`w-12 h-12 ${isDarkMode ? 'text-slate-700' : 'text-slate-300'} mb-3`} />
                <h4 className={`text-sm font-semibold ${isDarkMode ? 'text-slate-300' : 'text-slate-700'}`}>暂无收藏歌曲</h4>
                <p className={`text-xs ${isDarkMode ? 'text-slate-500' : 'text-slate-500'} mt-1`}>点击任意歌曲右侧的心形图标即可收藏。</p>
              </div>
            ) : (
              songs.filter(s => s.isFavorite).map((song) => (
                <div 
                  key={song.id}
                  onClick={() => {
                    const originalIdx = songs.findIndex(s => s.id === song.id);
                    setCurrentSongIndex(originalIdx);
                    setIsPlaying(true);
                  }}
                  className={`flex items-center justify-between p-2.5 rounded-2xl ${isDarkMode ? 'bg-slate-900/60 hover:bg-slate-900 border-slate-800' : 'bg-white/80 hover:bg-white border-slate-200 shadow-xs'} border transition-all cursor-pointer`}
                >
                  <div className="flex items-center gap-3">
                    <img src={song.coverUrl} alt={song.title} className="w-12 h-12 rounded-xl object-cover shadow-sm" referrerPolicy="no-referrer" />
                    <div>
                      <h4 className="text-sm font-semibold">{song.title}</h4>
                      <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{song.artist}</p>
                    </div>
                  </div>
                  <button 
                    onClick={(e) => toggleFavorite(song.id, e)}
                    className={`w-8 h-8 rounded-full ${isDarkMode ? 'hover:bg-slate-800' : 'hover:bg-slate-100'} flex items-center justify-center`}
                  >
                    <Heart className="w-4 h-4 text-rose-500 fill-rose-500" />
                  </button>
                </div>
              ))
            )}
          </div>
        );

      case 'scenes':
        return (
          <div className="flex flex-col gap-4 pb-24">
            <div className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
              DSP 声学场景预设（场景 1 - 5）：点击下方精简图标卡片即可一键切换声场。
            </div>

            <div className="grid grid-cols-5 gap-2.5">
              {scenePresets.map((scene) => {
                const isSelected = activeScene === scene.id;
                return (
                  <button
                    key={scene.id}
                    onClick={() => setActiveScene(scene.id)}
                    className={`p-3 rounded-2xl border flex flex-col items-center justify-center gap-1.5 transition-all ${isSelected ? isDarkMode ? 'bg-purple-950/60 border-purple-500 shadow-lg shadow-purple-950/40 text-white' : 'bg-purple-100 border-purple-500 shadow-md text-purple-900 font-bold' : isDarkMode ? 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-700' : 'bg-white/80 border-slate-200 text-slate-700 hover:border-slate-300 shadow-xs'}`}
                  >
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${isSelected ? themeClasses.primary : isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
                      0{scene.id}
                    </div>
                    <span className="text-xs font-bold">{scene.short}</span>
                  </button>
                );
              })}
            </div>

            <div className={`p-4 rounded-3xl ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-sm'} border flex flex-col gap-3`}>
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-purple-500" /> {scenePresets[activeScene - 1].name} 调音参数
                </h4>
                <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-500 dark:text-purple-300 font-mono">DSP Active</span>
              </div>
              <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>{scenePresets[activeScene - 1].desc}</p>

              <div className={`flex items-center gap-6 text-xs ${isDarkMode ? 'text-slate-300 border-slate-800/80' : 'text-slate-700 border-slate-200'} pt-2 border-t font-mono`}>
                <span>低音增益: +{scenePresets[activeScene - 1].bass}dB</span>
                <span>中频增益: +{scenePresets[activeScene - 1].mid}dB</span>
                <span>高音增益: +{scenePresets[activeScene - 1].treble}dB</span>
              </div>
            </div>

            <div className={`p-4 rounded-2xl ${isDarkMode ? 'bg-slate-900/80 border-slate-800 text-slate-300' : 'bg-white/80 border-slate-200 text-slate-800 shadow-xs'} border flex items-center justify-between text-xs`}>
              <span>播放采样倍速</span>
              <div className="flex items-center gap-2">
                {[0.75, 1.0, 1.25, 1.5].map(speed => (
                  <button 
                    key={speed}
                    onClick={() => setPlaybackSpeed(speed)}
                    className={`px-2.5 py-1 rounded-lg text-xs ${playbackSpeed === speed ? themeClasses.primary : isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}
                  >
                    {speed}x
                  </button>
                ))}
              </div>
            </div>
          </div>
        );

      case 'settings':
        return (
          <div className="flex flex-col gap-4 pb-24">
            
            <div className={`p-4 rounded-3xl ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-sm'} border flex flex-col gap-3`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Key className="w-4 h-4 text-purple-500" /> 联网激活功能
                </h3>
                <span className={`text-[10px] px-2.5 py-0.5 rounded-full font-semibold ${isActivated ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'}`}>
                  {isActivated ? '已激活认证' : '未激活'}
                </span>
              </div>
              <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                输入车机/DSP云端授权激活码，以解锁全景声效与在线OTA升级服务。
              </p>
              <div className="flex gap-2 mt-1">
                <input 
                  type="text" 
                  value={activationCodeInput} 
                  onChange={(e) => setActivationCodeInput(e.target.value)}
                  placeholder="输入激活码 (例: MOS-XXXX)"
                  className={`flex-1 ${isDarkMode ? 'bg-slate-950 border-slate-800 text-white' : 'bg-slate-100 border-slate-300 text-slate-900'} border rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-purple-500`}
                />
                <button 
                  onClick={() => {
                    if (activationCodeInput.trim()) {
                      setIsActivated(true);
                      alert("设备联网激活成功！DSP全景声效已全部解锁。");
                    }
                  }}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold ${themeClasses.primary} flex items-center gap-1 shrink-0`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> 立即激活
                </button>
              </div>
            </div>

            <div className={`p-4 rounded-3xl ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-sm'} border flex flex-col gap-3`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Globe className="w-4 h-4 text-cyan-500" /> 自动获取局域网 IP
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-600 dark:text-cyan-300 font-mono">DHCP Auto</span>
              </div>
              <p className={`text-xs ${isDarkMode ? 'text-slate-400' : 'text-slate-600'}`}>
                系统通过 DHCP 自动侦测并分配车机网络 IP 地址，无需手动配置。
              </p>
              <div className={`flex items-center justify-between p-3 rounded-2xl ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-slate-100 border-slate-300'} border`}>
                <div className="flex items-center gap-2.5">
                  <Wifi className="w-4 h-4 text-emerald-500" />
                  <span className="text-xs font-mono font-bold">{isScanningIp ? '正在自动获取IP...' : autoIp}</span>
                </div>
                <button 
                  onClick={fetchDeviceIp}
                  disabled={isScanningIp}
                  className={`px-3 py-1.5 rounded-xl ${isDarkMode ? 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700' : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 shadow-xs'} text-xs font-semibold border flex items-center gap-1.5 transition-colors`}
                >
                  <RefreshCw className={`w-3 h-3 ${isScanningIp ? 'animate-spin' : ''}`} /> 重新扫描
                </button>
              </div>
            </div>

            <div className={`p-4 rounded-3xl ${isDarkMode ? 'bg-slate-900/90 border-slate-800' : 'bg-white/90 border-slate-200 shadow-sm'} border flex flex-col gap-3`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-purple-500" /> DSP设备连接信息
                </h3>
                <span className="text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-500 dark:text-purple-300 font-mono">
                  {dspInfo.connectionStatus}
                </span>
              </div>

              <div className="flex flex-col gap-2.5 text-xs pt-1">
                <div className={`flex items-center justify-between p-2.5 rounded-xl ${isDarkMode ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50 border-slate-200'} border`}>
                  <span className={`${isDarkMode ? 'text-slate-400' : 'text-slate-600'} flex items-center gap-1.5`}><Signal className="w-3.5 h-3.5 text-emerald-500" /> 设备信号</span>
                  <span className="text-emerald-600 dark:text-emerald-400 font-mono font-semibold">{dspInfo.signalStrength}</span>
                </div>

                <div className={`flex items-center justify-between p-2.5 rounded-xl ${isDarkMode ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50 border-slate-200'} border`}>
                  <span className={`${isDarkMode ? 'text-slate-400' : 'text-slate-600'} flex items-center gap-1.5`}><Cpu className="w-3.5 h-3.5 text-purple-500" /> 设备名称</span>
                  <span className="font-mono font-semibold">{dspInfo.deviceName}</span>
                </div>

                <div className={`flex items-center justify-between p-2.5 rounded-xl ${isDarkMode ? 'bg-slate-950/60 border-slate-800/80' : 'bg-slate-50 border-slate-200'} border`}>
                  <span className={`${isDarkMode ? 'text-slate-400' : 'text-slate-600'} flex items-center gap-1.5`}><Key className="w-3.5 h-3.5 text-amber-500" /> 设备码 (SN)</span>
                  <span className={`font-mono ${isDarkMode ? 'text-slate-200' : 'text-slate-800'}`}>{dspInfo.deviceCode}</span>
                </div>
              </div>
            </div>

          </div>
        );
      default:
        return null;
    }
  }

  function renderMiniPlayer() {
    return (
      <div 
        onClick={() => setIsFullPlayerOpen(true)}
        className={`absolute bottom-16 left-3 right-3 ${isDarkMode ? 'bg-slate-900/95 border-slate-800 text-white' : 'bg-white/95 border-slate-200 text-slate-900 shadow-xl'} backdrop-blur-xl border p-2.5 rounded-2xl flex items-center justify-between cursor-pointer z-40 transition-transform active:scale-[0.99]`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 shadow-md">
            <img src={currentSong.coverUrl} alt={currentSong.title} className="w-full h-full object-cover animate-spin-slow" referrerPolicy="no-referrer" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs font-bold truncate">{currentSong.title}</h4>
            <p className={`text-[11px] ${isDarkMode ? 'text-slate-400' : 'text-slate-600'} truncate`}>{currentSong.artist}</p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
          <button onClick={togglePlay} className={`w-10 h-10 rounded-full ${themeClasses.primary} flex items-center justify-center shadow-md`}>
            {isPlaying ? <Pause className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white ml-0.5" />}
          </button>
          <button onClick={handleNext} className={`w-8 h-8 rounded-full ${isDarkMode ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-slate-100 text-slate-700'} flex items-center justify-center`}>
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    );
  }

  function renderBottomNav() {
    return (
      <nav className={`absolute bottom-0 left-0 right-0 h-16 ${isDarkMode ? 'bg-slate-950/95 border-slate-800/80 text-slate-400' : 'bg-white/95 border-slate-200 text-slate-600'} backdrop-blur-md border-t grid grid-cols-5 items-center z-40 px-2 select-none`}>
        {[
          { id: 'library', label: '音乐库', icon: Music },
          { id: 'source', label: '音源', icon: Radio },
          { id: 'favorites', label: '收藏', icon: Heart },
          { id: 'scenes', label: '声场场景', icon: Sliders },
          { id: 'settings', label: '设置', icon: SettingsIcon },
        ].map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex flex-col items-center justify-center h-full transition-colors ${isActive ? themeClasses.accentText : isDarkMode ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-900'}`}
            >
              <div className={`px-3 py-1 rounded-full transition-all ${isActive ? themeClasses.accentBg : ''}`}>
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-[10px] font-medium tracking-tight mt-0.5">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    );
  }
}
