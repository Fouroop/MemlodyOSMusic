/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ui/cloud/CloudWebDavView.tsx — 主流网盘（阿里云盘 / 百度网盘 / 115网盘 / 夸克 / OpenList / WebDAV）多方式挂载视图
 */

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Cookie,
  Eye,
  EyeOff,
  Folder,
  HardDrive,
  KeyRound,
  Lock,
  Music,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Server,
  Settings2,
  Trash2,
} from 'lucide-react';

export type CloudProviderId =
  | 'aliyun'
  | 'baidu'
  | '115'
  | 'quark'
  | 'openlist'
  | 'onedrive'
  | 'googledrive'
  | 'webdav';

export type MountMode = 'qr' | 'openlist' | 'webdav' | 'token' | 'cookie';

export interface CloudMount {
  id: string;
  provider: CloudProviderId;
  mountMode: MountMode;
  name: string;
  serverUrl: string;
  username: string;
  password: string;
  basePath: string;
  authId?: string;
  accountLabel?: string;
  token?: string;
  cookie?: string;
  driveSpace?: 'resource' | 'backup';
  uaPreset?: 'web' | 'desktop' | 'tv';
}

export interface CloudAudioItem {
  name: string;
  path: string;
  fileId: string;
  isDir: boolean;
  size: number;
  ext: string;
  audioUrl?: string;
  artist?: string;
}

interface CrumbNode {
  id: string;
  label: string;
}

interface ProviderMeta {
  id: CloudProviderId;
  name: string;
  shortDesc: string;
  supportedModes: MountMode[];
  defaultMode: MountMode;
  defaultBaseByMode: Partial<Record<MountMode, string>>;
  placeholderUrl: string;
  modeHints: Partial<Record<MountMode, string>>;
}

const MOUNT_MODE_LABELS: Record<MountMode, string> = {
  qr: '扫码免密获取',
  openlist: '账号密码取Token',
  webdav: 'WebDAV 网关',
  token: '手动填 Token',
  cookie: '手动填 Cookie',
};

const PROVIDERS: ProviderMeta[] = [
  {
    id: 'aliyun',
    name: '阿里云盘',
    shortDesc: '支持官方 App 扫码自动取 Token / 手动 Token / WebDAV',
    supportedModes: ['qr', 'token', 'webdav'],
    defaultMode: 'qr',
    defaultBaseByMode: { qr: 'root', token: 'root', webdav: '/dav/aliyun' },
    placeholderUrl: 'https://your-alist-host.com/dav/aliyun',
    modeHints: {
      qr: '无需查找 Token！使用手机「阿里云盘 App」扫码确认，服务端自动安全换取授权凭证（官方限制不支持网页直接传明文密码）。',
      token: '手动粘贴阿里云盘 OpenAPI Access Token，支持切换「资源库」与「备份盘」直连。',
      webdav: '通过 OpenList / AList / aliyundrive-webdav 暴露的 WebDAV 地址挂载。',
    },
  },
  {
    id: 'baidu',
    name: '百度网盘',
    shortDesc: '支持百度 App 扫码自动取凭证 / 手动 Token / WebDAV',
    supportedModes: ['qr', 'token', 'cookie', 'webdav'],
    defaultMode: 'qr',
    defaultBaseByMode: { qr: '/我的音乐', token: '/我的音乐', cookie: '/我的音乐', webdav: '/dav/baidu' },
    placeholderUrl: 'https://your-alist-host.com/dav/baidu',
    modeHints: {
      qr: '无需找 Token！使用手机「百度网盘 App」扫码确认后，自动获取网盘会话凭证浏览曲库（百度网页禁止直接传明文密码登录）。',
      token: '手动填入百度网盘开放平台 Access Token，直连并支持无损音轨代理播放。',
      cookie: '手动填入浏览器 BDUSS/STOKEN Cookie 浏览目录。',
      webdav: '通过 OpenList / AList / CloudDrive2 转换的标准 WebDAV 地址挂载。',
    },
  },
  {
    id: '115',
    name: '115网盘',
    shortDesc: '支持 115 App 扫码自动取凭证 / 手动 Cookie / Token / WebDAV',
    supportedModes: ['qr', 'cookie', 'token', 'webdav'],
    defaultMode: 'qr',
    defaultBaseByMode: { qr: '0', cookie: '0', token: '0', webdav: '/dav/115' },
    placeholderUrl: 'https://your-clouddrive-host.com/dav/115',
    modeHints: {
      qr: '无需找 Cookie！打开手机「115 App」扫一扫确认登录，服务端自动提取会话凭证并防风控挂载（根目录 CID 为 0）。',
      cookie: '手动填入 115 Cookie（含 UID、CID、SEID），根目录 CID 为 0。',
      token: '手动填入 115 Open 开放平台 Access Token。',
      webdav: '通过 CloudDrive2 / OpenList / AList 暴露的 WebDAV 地址接入。',
    },
  },
  {
    id: 'quark',
    name: '夸克网盘',
    shortDesc: '支持夸克 App 扫码自动取凭证 / 手动 Cookie / WebDAV',
    supportedModes: ['qr', 'cookie', 'webdav'],
    defaultMode: 'qr',
    defaultBaseByMode: { qr: '0', cookie: '0', webdav: '/dav/quark' },
    placeholderUrl: 'https://your-alist-host.com/dav/quark',
    modeHints: {
      qr: '无需抓包！打开手机「夸克 App」扫码确认，自动获取网盘凭证直连播放（根目录 FID 为 0）。',
      cookie: '手动填入 pan.quark.cn 完整 Cookie 直连。',
      webdav: '通过 OpenList / AList 的 /dav/quark 网关挂载。',
    },
  },
  {
    id: 'openlist',
    name: 'OpenList / AList',
    shortDesc: '输入网关账号与密码，验证后自动获取 Token 并发现网盘',
    supportedModes: ['openlist', 'webdav'],
    defaultMode: 'openlist',
    defaultBaseByMode: { openlist: '/', webdav: '/dav' },
    placeholderUrl: 'https://your-openlist-host.com',
    modeHints: {
      openlist: '直接输入您的 OpenList / AList 登录账号和密码，点击验证后自动向服务器换取 JWT Token 并列出内部已挂载的阿里云盘/百度/115 等目录！',
      webdav: '使用 OpenList / AList 的 /dav 标准 WebDAV 地址与账号密码直接挂载。',
    },
  },
  {
    id: 'onedrive',
    name: 'OneDrive',
    shortDesc: 'Microsoft Graph Token 或 WebDAV 网关',
    supportedModes: ['token', 'webdav'],
    defaultMode: 'token',
    defaultBaseByMode: { token: 'root', webdav: '/dav/onedrive' },
    placeholderUrl: 'https://your-alist-host.com/dav/onedrive',
    modeHints: {
      token: '填入 Microsoft Graph OAuth Access Token，直接浏览 OneDrive 曲库。',
      webdav: '通过 OpenList / AList 的 OneDrive WebDAV 地址挂载。',
    },
  },
  {
    id: 'googledrive',
    name: 'Google Drive',
    shortDesc: 'Drive v3 Access Token 或 WebDAV 网关',
    supportedModes: ['token', 'webdav'],
    defaultMode: 'token',
    defaultBaseByMode: { token: 'root', webdav: '/dav/gdrive' },
    placeholderUrl: 'https://your-alist-host.com/dav/gdrive',
    modeHints: {
      token: '填入 Google Drive v3 OAuth Access Token，根目录 ID 默认为 root。',
      webdav: '通过 OpenList / AList 的 Google Drive WebDAV 网关挂载。',
    },
  },
  {
    id: 'webdav',
    name: '通用 WebDAV',
    shortDesc: '群晖 NAS / 坚果云 / Nextcloud / CloudDrive2 账号密码直连',
    supportedModes: ['webdav'],
    defaultMode: 'webdav',
    defaultBaseByMode: { webdav: '/' },
    placeholderUrl: 'https://dav.example.com/music',
    modeHints: {
      webdav: '直接输入 WebDAV 地址、用户名与密码即可直连流媒体（无需额外寻找 Token）。',
    },
  },
];

const STORAGE_KEY = 'melodyos_cloud_mounts_v3';

const DEFAULT_MOUNTS: CloudMount[] = [
  {
    id: 'm-aliyun-sample',
    provider: 'aliyun',
    mountMode: 'qr',
    name: '阿里云盘 · 车载母带库',
    serverUrl: '',
    username: '',
    password: '',
    basePath: 'root',
    driveSpace: 'resource',
  },
  {
    id: 'm-baidu-sample',
    provider: 'baidu',
    mountMode: 'qr',
    name: '百度网盘 · 无损曲库',
    serverUrl: '',
    username: '',
    password: '',
    basePath: '/我的音乐',
  },
  {
    id: 'm-115-sample',
    provider: '115',
    mountMode: 'qr',
    name: '115网盘 · 原盘音乐仓',
    serverUrl: '',
    username: '',
    password: '',
    basePath: '0',
    uaPreset: 'desktop',
  },
  {
    id: 'm-openlist-sample',
    provider: 'openlist',
    mountMode: 'openlist',
    name: 'OpenList / AList 聚合网关',
    serverUrl: '',
    username: '',
    password: '',
    basePath: '/',
  },
];

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isMountConfigured(m: CloudMount): boolean {
  if (m.authId) return true;
  if (m.mountMode === 'webdav') return Boolean(m.serverUrl.trim());
  if (m.mountMode === 'cookie') return Boolean(m.cookie?.trim());
  if (m.mountMode === 'token') return Boolean(m.token?.trim());
  return false;
}

interface CloudWebDavViewProps {
  isDarkMode: boolean;
  primaryBtnClass: string;
  isCompact?: boolean;
  currentAudioUrl?: string;
  onPlayCloudTrack: (track: {
    title: string;
    artist: string;
    album: string;
    audioUrl: string;
    genre: string;
  }) => void;
}

export const CloudWebDavView: React.FC<CloudWebDavViewProps> = ({
  isDarkMode,
  primaryBtnClass,
  isCompact = false,
  currentAudioUrl,
  onPlayCloudTrack,
}) => {
  const [mounts, setMounts] = useState<CloudMount[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CloudMount[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_MOUNTS;
  });

  const [activeMountId, setActiveMountId] = useState<string>(mounts[0]?.id ?? '');
  const [breadcrumbs, setBreadcrumbs] = useState<CrumbNode[]>([]);
  const [items, setItems] = useState<CloudAudioItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingMountId, setEditingMountId] = useState<string | null>(null);
  const [showSecret, setShowSecret] = useState<boolean>(false);

  // 表单状态
  const [formProvider, setFormProvider] = useState<CloudProviderId>('aliyun');
  const [formMode, setFormMode] = useState<MountMode>('qr');
  const [formName, setFormName] = useState<string>('');
  const [formUrl, setFormUrl] = useState<string>('');
  const [formUser, setFormUser] = useState<string>('');
  const [formPass, setFormPass] = useState<string>('');
  const [formBasePath, setFormBasePath] = useState<string>('root');
  const [formToken, setFormToken] = useState<string>('');
  const [formCookie, setFormCookie] = useState<string>('');
  const [formAuthId, setFormAuthId] = useState<string>('');
  const [formAccountLabel, setFormAccountLabel] = useState<string>('');
  const [formDriveSpace, setFormDriveSpace] = useState<'resource' | 'backup'>('resource');
  const [formUaPreset, setFormUaPreset] = useState<'web' | 'desktop' | 'tv'>('desktop');

  // 扫码登录自动获取凭证状态
  const [qrId, setQrId] = useState<string>('');
  const [qrImg, setQrImg] = useState<string>('');
  const [qrTip, setQrTip] = useState<string>('');
  const [qrStatus, setQrStatus] = useState<'idle' | 'loading' | 'waiting' | 'scanned' | 'confirmed' | 'expired' | 'error'>('idle');
  const [qrError, setQrError] = useState<string>('');

  // OpenList 账号密码登录自动换 Token 状态
  const [openlistLoggingIn, setOpenlistLoggingIn] = useState<boolean>(false);
  const [openlistLoginErr, setOpenlistLoginErr] = useState<string>('');
  const [openlistStorages, setOpenlistStorages] = useState<string[]>([]);

  // 持久化挂载配置元信息（不将密码/Token/Cookie/临时 authId 明文写入 localStorage）
  useEffect(() => {
    try {
      const sanitized = mounts.map(
        ({ password: _p, token: _t, cookie: _c, authId: _a, accountLabel: _l, ...meta }) => ({
          ...meta,
          password: '',
        })
      );
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
    } catch {
      // ignore
    }
  }, [mounts]);

  const activeMount = mounts.find((m) => m.id === activeMountId) ?? null;
  const currentCrumb = breadcrumbs[breadcrumbs.length - 1];

  // 轮询二维码扫码状态
  useEffect(() => {
    if (!showModal || formMode !== 'qr' || !qrId) return;
    if (qrStatus !== 'waiting' && qrStatus !== 'scanned') return;

    const timer = setInterval(async () => {
      try {
        const resp = await fetch(`/api/cloud/qr/status?qid=${encodeURIComponent(qrId)}`);
        const json = await resp.json();
        if (json.status === 'scanned') {
          setQrStatus('scanned');
        } else if (json.status === 'confirmed' && json.authId) {
          setQrStatus('confirmed');
          setFormAuthId(json.authId);
          setFormAccountLabel(json.accountLabel || '扫码已授权');
          clearInterval(timer);
        } else if (json.status === 'expired') {
          setQrStatus('expired');
          clearInterval(timer);
        } else if (json.status === 'error') {
          setQrStatus('error');
          setQrError(json.error || '扫码验证失败');
          clearInterval(timer);
        }
      } catch {
        // ignore transient poll error
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [showModal, formMode, qrId, qrStatus]);

  const startQrLogin = async (providerId: CloudProviderId) => {
    setQrStatus('loading');
    setQrError('');
    setQrImg('');
    setQrId('');
    try {
      const resp = await fetch('/api/cloud/qr/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ provider: providerId }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.qid || !json.qrImageUrl) {
        throw new Error(json.error || '生成登录二维码失败');
      }
      setQrId(json.qid);
      setQrImg(json.qrImageUrl);
      setQrTip(json.tip || '请打开手机端网盘 App 扫码确认');
      setQrStatus('waiting');
    } catch (err) {
      setQrStatus('error');
      setQrError(err instanceof Error ? err.message : '请求扫码接口失败');
    }
  };

  const handleOpenlistLogin = async () => {
    setOpenlistLoginErr('');
    setOpenlistLoggingIn(true);
    try {
      const resp = await fetch('/api/cloud/openlist/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: formUrl, username: formUser, password: formPass }),
      });
      const json = await resp.json();
      if (!resp.ok || !json.authId) {
        throw new Error(json.error || '账号或密码验证失败');
      }
      setFormAuthId(json.authId);
      setFormAccountLabel(json.accountLabel || `${formUser} · Token已就绪`);
      if (Array.isArray(json.storages)) {
        setOpenlistStorages(json.storages);
      }
    } catch (err) {
      setOpenlistLoginErr(err instanceof Error ? err.message : '登录网关失败');
    } finally {
      setOpenlistLoggingIn(false);
    }
  };

  const browseMount = async (mount: CloudMount, targetId?: string, nextTrail?: CrumbNode[]) => {
    setErrorMsg(null);
    const rootId =
      mount.basePath ||
      (mount.mountMode === 'webdav' || mount.mountMode === 'openlist'
        ? '/'
        : mount.provider === '115' || mount.provider === 'quark'
        ? '0'
        : mount.provider === 'baidu'
        ? '/'
        : 'root');
    const dirToLoad = targetId ?? rootId;

    if (nextTrail) {
      setBreadcrumbs(nextTrail);
    } else {
      setBreadcrumbs([
        { id: rootId, label: mount.provider === 'baidu' || mount.mountMode === 'webdav' || mount.mountMode === 'openlist' ? rootId : '根目录' },
      ]);
    }

    if (!isMountConfigured(mount)) {
      setItems([]);
      const hint =
        mount.mountMode === 'qr'
          ? '扫码验证'
          : mount.mountMode === 'openlist'
          ? '账号密码验证取 Token'
          : mount.mountMode === 'webdav'
          ? '填写 WebDAV 地址'
          : '填写凭证';
      setErrorMsg(`「${mount.name}」尚未完成授权。点击「立即授权/配置」通过${hint}即可免手动找 Token 直连曲库。`);
      return;
    }

    setLoading(true);
    try {
      if (mount.mountMode === 'webdav') {
        const resp = await fetch('/api/webdav/propfind', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            url: mount.serverUrl,
            subPath: dirToLoad,
            username: mount.username,
            password: mount.password,
          }),
        });
        const json = await resp.json();
        if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
        const list: CloudAudioItem[] = (json.items || []).map((it: any) => ({
          name: it.name,
          path: it.path,
          fileId: it.path,
          isDir: Boolean(it.isDir),
          size: Number(it.size || 0),
          ext: it.ext || 'AUDIO',
          audioUrl: it.isDir
            ? undefined
            : `/api/webdav/stream?sid=${encodeURIComponent(json.sessionId)}&path=${encodeURIComponent(it.path)}`,
          artist: mount.name,
        }));
        setItems(list);
      } else {
        const resp = await fetch('/api/cloud/browse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: mount.provider,
            mountMode: mount.mountMode,
            authId: mount.authId || '',
            dirId: dirToLoad,
            token: mount.token || '',
            cookie: mount.cookie || '',
            driveSpace: mount.driveSpace || 'resource',
            uaPreset: mount.uaPreset || 'desktop',
          }),
        });
        const json = await resp.json();
        if (!resp.ok) throw new Error(json.error || `HTTP ${resp.status}`);
        const list: CloudAudioItem[] = (json.items || []).map((it: any) => ({
          name: it.name,
          path: it.path,
          fileId: it.fileId,
          isDir: Boolean(it.isDir),
          size: Number(it.size || 0),
          ext: it.ext || 'AUDIO',
          audioUrl: it.isDir
            ? undefined
            : `/api/cloud/stream?sid=${encodeURIComponent(json.sessionId)}&fid=${encodeURIComponent(it.fileId)}`,
          artist: mount.name,
        }));
        setItems(list);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '连接网盘/WebDAV 失败');
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (activeMount) {
      browseMount(activeMount);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMountId]);

  const resetModalAuthState = () => {
    setQrId('');
    setQrImg('');
    setQrTip('');
    setQrStatus('idle');
    setQrError('');
    setOpenlistLoginErr('');
    setOpenlistStorages([]);
  };

  const openAddModal = () => {
    const meta = PROVIDERS[0];
    setEditingMountId(null);
    setShowSecret(false);
    resetModalAuthState();
    setFormProvider(meta.id);
    setFormMode(meta.defaultMode);
    setFormName('');
    setFormUrl('');
    setFormUser('');
    setFormPass('');
    setFormBasePath(meta.defaultBaseByMode[meta.defaultMode] ?? '/');
    setFormToken('');
    setFormCookie('');
    setFormAuthId('');
    setFormAccountLabel('');
    setFormDriveSpace('resource');
    setFormUaPreset('desktop');
    setShowModal(true);
    if (meta.defaultMode === 'qr') {
      startQrLogin(meta.id);
    }
  };

  const openEditModal = () => {
    if (!activeMount) return;
    setEditingMountId(activeMount.id);
    setShowSecret(false);
    resetModalAuthState();
    setFormProvider(activeMount.provider);
    setFormMode(activeMount.mountMode);
    setFormName(activeMount.name);
    setFormUrl(activeMount.serverUrl);
    setFormUser(activeMount.username);
    setFormPass(activeMount.password);
    setFormBasePath(activeMount.basePath);
    setFormToken(activeMount.token || '');
    setFormCookie(activeMount.cookie || '');
    setFormAuthId(activeMount.authId || '');
    setFormAccountLabel(activeMount.accountLabel || '');
    setFormDriveSpace(activeMount.driveSpace || 'resource');
    setFormUaPreset(activeMount.uaPreset || 'desktop');
    setShowModal(true);
    if (activeMount.mountMode === 'qr' && !activeMount.authId) {
      startQrLogin(activeMount.provider);
    }
  };

  const handleSelectProviderInModal = (pid: CloudProviderId) => {
    const meta = PROVIDERS.find((p) => p.id === pid)!;
    const nextMode = meta.supportedModes.includes(formMode) ? formMode : meta.defaultMode;
    setFormProvider(pid);
    setFormMode(nextMode);
    setFormBasePath(meta.defaultBaseByMode[nextMode] ?? '/');
    setFormAuthId('');
    setFormAccountLabel('');
    resetModalAuthState();
    if (nextMode === 'qr') {
      startQrLogin(pid);
    }
  };

  const handleSelectModeInModal = (mode: MountMode) => {
    const meta = PROVIDERS.find((p) => p.id === formProvider)!;
    setFormMode(mode);
    setFormBasePath(meta.defaultBaseByMode[mode] ?? '/');
    setFormAuthId('');
    setFormAccountLabel('');
    resetModalAuthState();
    if (mode === 'qr') {
      startQrLogin(formProvider);
    }
  };

  const handleSaveMount = (e: React.FormEvent) => {
    e.preventDefault();
    const providerInfo = PROVIDERS.find((p) => p.id === formProvider)!;
    const savedItem: CloudMount = {
      id: editingMountId ?? `m-${Date.now()}`,
      provider: formProvider,
      mountMode: formMode,
      name: formName.trim() || `${providerInfo.name} · ${MOUNT_MODE_LABELS[formMode]}`,
      serverUrl: formMode === 'webdav' || formMode === 'openlist' ? formUrl.trim() : '',
      username: formMode === 'webdav' || formMode === 'openlist' ? formUser.trim() : '',
      password: formMode === 'webdav' ? formPass : '',
      basePath: formBasePath.trim() || providerInfo.defaultBaseByMode[formMode] || '/',
      authId: formMode === 'qr' || formMode === 'openlist' ? formAuthId : undefined,
      accountLabel: formMode === 'qr' || formMode === 'openlist' ? formAccountLabel : undefined,
      token: formMode === 'token' ? formToken.trim() : undefined,
      cookie: formMode === 'cookie' ? formCookie.trim() : undefined,
      driveSpace: formProvider === 'aliyun' && (formMode === 'token' || formMode === 'qr') ? formDriveSpace : undefined,
      uaPreset: formProvider === '115' && (formMode === 'cookie' || formMode === 'qr') ? formUaPreset : undefined,
    };

    if (editingMountId) {
      setMounts((prev) => prev.map((m) => (m.id === editingMountId ? savedItem : m)));
      setShowModal(false);
      browseMount(savedItem);
    } else {
      setMounts((prev) => [...prev, savedItem]);
      setActiveMountId(savedItem.id);
      setShowModal(false);
    }
  };

  const handleDeleteMount = (id: string) => {
    setMounts((prev) => {
      const next = prev.filter((m) => m.id !== id);
      if (activeMountId === id) {
        setActiveMountId(next[0]?.id ?? '');
      }
      return next;
    });
  };

  const surfaceCls = isDarkMode
    ? 'bg-slate-900/90 border-slate-800 text-slate-100'
    : 'bg-white/95 border-slate-200 text-slate-900 shadow-xs';
  const subSurfaceCls = isDarkMode
    ? 'bg-slate-950/70 border-slate-800 text-slate-200'
    : 'bg-slate-50 border-slate-200 text-slate-800';
  const mutedText = isDarkMode ? 'text-slate-400' : 'text-slate-500';
  const secBtnCls = isDarkMode
    ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
    : 'bg-slate-100 hover:bg-slate-200 border-slate-300 text-slate-800';
  const inputCls = isDarkMode
    ? 'bg-slate-950 border-slate-700 text-slate-100 placeholder-slate-500 focus:border-purple-500'
    : 'bg-white border-slate-300 text-slate-900 placeholder-slate-400 focus:border-purple-500';

  const modalProviderMeta = PROVIDERS.find((p) => p.id === formProvider)!;

  return (
    <div className={`@container flex flex-col ${isCompact ? 'gap-3 pb-28' : 'gap-3.5 pb-24'}`}>
      {/* 顶部统一控制台卡片 */}
      <div className={`${isCompact ? 'p-3' : 'p-4'} rounded-2xl border ${surfaceCls} flex flex-col gap-2.5`}>
        <div className={`flex ${isCompact ? 'flex-col items-stretch gap-2.5' : 'flex-wrap items-center justify-between gap-3'}`}>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-purple-500 shrink-0" />
              <span className="truncate">网盘免密扫码 & 账号密码自动取 Token 挂载</span>
            </div>
            <p className={`text-[11px] mt-0.5 leading-relaxed ${mutedText}`}>
              不会找 Token？支持阿里云盘/百度/115/夸克扫码自动授权，或输入 OpenList/WebDAV 账号密码自动换取凭证
            </p>
          </div>

          <div className={isCompact ? 'grid grid-cols-2 gap-2' : 'flex items-center gap-2 shrink-0'}>
            {activeMount && (
              <button
                onClick={openEditModal}
                className={`px-3 py-2 rounded-xl border text-xs font-medium flex items-center justify-center gap-1.5 whitespace-nowrap ${secBtnCls}`}
              >
                <Settings2 className="w-3.5 h-3.5 shrink-0" />
                <span>配置 / 扫码授权</span>
              </button>
            )}
            <button
              onClick={openAddModal}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${primaryBtnClass} ${!activeMount && isCompact ? 'col-span-2' : ''}`}
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>添加网盘挂载</span>
            </button>
          </div>
        </div>
      </div>

      {/* 已挂载网盘列表 */}
      <div
        className={
          isCompact
            ? 'no-scrollbar flex items-stretch gap-2 overflow-x-auto touch-pan-x pb-1 snap-x snap-mandatory'
            : 'grid grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-4 gap-2.5'
        }
      >
        {mounts.map((m) => {
          const isSelected = m.id === activeMountId;
          const pMeta = PROVIDERS.find((p) => p.id === m.provider);
          const configured = isMountConfigured(m);
          return (
            <div
              key={m.id}
              onClick={() => setActiveMountId(m.id)}
              className={`${isCompact ? 'min-w-[232px] max-w-[250px] snap-start shrink-0 p-2.5' : 'p-3'} rounded-2xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                isSelected
                  ? isDarkMode
                    ? 'bg-purple-950/40 border-purple-500 shadow-md'
                    : 'bg-purple-50 border-purple-500 shadow-sm'
                  : surfaceCls
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isSelected
                      ? primaryBtnClass
                      : isDarkMode
                      ? 'bg-slate-800 text-slate-300'
                      : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  {m.mountMode === 'qr' ? (
                    <QrCode className="w-4 h-4" />
                  ) : m.mountMode === 'openlist' ? (
                    <Lock className="w-4 h-4" />
                  ) : m.mountMode === 'webdav' ? (
                    <Server className="w-4 h-4" />
                  ) : m.mountMode === 'cookie' ? (
                    <Cookie className="w-4 h-4" />
                  ) : (
                    <KeyRound className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{m.name}</div>
                  <div className={`text-[11px] truncate ${mutedText}`}>
                    {pMeta?.name} · {MOUNT_MODE_LABELS[m.mountMode]}
                  </div>
                  <div className={`text-[10px] font-medium truncate ${configured ? 'text-emerald-500' : 'text-amber-500'}`}>
                    {configured ? m.accountLabel || '已授权就绪' : '待扫码 / 待验证'}
                  </div>
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDeleteMount(m.id);
                }}
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  isDarkMode ? 'hover:bg-slate-800 text-slate-500 hover:text-rose-400' : 'hover:bg-slate-200 text-slate-400 hover:text-rose-600'
                }`}
                title="移除挂载"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* 文件浏览工作区 */}
      {activeMount && (
        <div className={`${isCompact ? 'p-3' : 'p-4'} rounded-2xl border ${surfaceCls} flex flex-col gap-3`}>
          <div className="flex items-center justify-between gap-2 border-b pb-2.5 border-slate-800/20">
            <div className="flex items-center gap-1.5 min-w-0 flex-1">
              {breadcrumbs.length > 1 && (
                <button
                  onClick={() => {
                    const nextTrail = breadcrumbs.slice(0, -1);
                    const prevNode = nextTrail[nextTrail.length - 1];
                    browseMount(activeMount, prevNode.id, nextTrail);
                  }}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${secBtnCls} border`}
                  title="返回上级目录"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <HardDrive className="w-4 h-4 text-purple-500 shrink-0" />
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto text-xs font-mono min-w-0">
                {breadcrumbs.map((crumb, idx) => (
                  <React.Fragment key={`${crumb.id}-${idx}`}>
                    {idx > 0 && <ChevronRight className="w-3.5 h-3.5 opacity-40 shrink-0" />}
                    <button
                      onClick={() => {
                        if (idx === breadcrumbs.length - 1) return;
                        const nextTrail = breadcrumbs.slice(0, idx + 1);
                        browseMount(activeMount, crumb.id, nextTrail);
                      }}
                      className={`truncate max-w-[140px] ${
                        idx === breadcrumbs.length - 1
                          ? 'font-bold text-purple-500 dark:text-purple-400'
                          : `${mutedText} hover:underline`
                      }`}
                    >
                      {crumb.label}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!isCompact && (
                <span className={`text-[11px] font-medium ${mutedText}`}>
                  {MOUNT_MODE_LABELS[activeMount.mountMode]}
                </span>
              )}
              <button
                onClick={() => browseMount(activeMount, currentCrumb?.id, breadcrumbs)}
                disabled={loading}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border shrink-0 whitespace-nowrap ${secBtnCls}`}
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>{isCompact ? '刷新' : '刷新目录'}</span>
              </button>
            </div>
          </div>

          {errorMsg && (
            <div
              className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                isDarkMode ? 'bg-amber-950/30 border-amber-500/30 text-amber-200' : 'bg-amber-50 border-amber-300 text-amber-900'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
              <button
                onClick={openEditModal}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold shrink-0 self-end sm:self-center ${primaryBtnClass}`}
              >
                {activeMount.mountMode === 'qr' ? '立即扫码授权' : '立即登录/配置'}
              </button>
            </div>
          )}

          {loading ? (
            <div className={`py-10 text-center text-xs ${mutedText}`}>
              正在通过 {MOUNT_MODE_LABELS[activeMount.mountMode]} 读取目录…
            </div>
          ) : items.length === 0 ? (
            <div className={`py-8 text-center text-xs ${mutedText}`}>
              当前目录暂无音频文件或尚未完成授权挂载
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              {items.map((item, idx) => {
                const isPlayingTrack = Boolean(currentAudioUrl && item.audioUrl && currentAudioUrl === item.audioUrl);
                return (
                  <div
                    key={`${item.fileId}-${idx}`}
                    onClick={() => {
                      if (item.isDir) {
                        const nextTrail = [...breadcrumbs, { id: item.path, label: item.name }];
                        browseMount(activeMount, item.path, nextTrail);
                      } else if (item.audioUrl) {
                        onPlayCloudTrack({
                          title: item.name.replace(/\.[^/.]+$/, ''),
                          artist: activeMount.name,
                          album: `${PROVIDERS.find((p) => p.id === activeMount.provider)?.name ?? '云端曲库'} · ${MOUNT_MODE_LABELS[activeMount.mountMode]}`,
                          audioUrl: item.audioUrl,
                          genre: item.ext || '无损云盘',
                        });
                      }
                    }}
                    className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-all ${
                      isPlayingTrack
                        ? isDarkMode
                          ? 'bg-slate-800/90 border-purple-500/50 shadow-sm'
                          : 'bg-purple-50/90 border-purple-400 shadow-xs'
                        : isDarkMode
                        ? 'border-transparent hover:bg-slate-800/70'
                        : 'border-transparent hover:bg-slate-100'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          item.isDir
                            ? 'bg-amber-500/15 text-amber-500'
                            : isPlayingTrack
                            ? primaryBtnClass
                            : 'bg-purple-500/15 text-purple-500'
                        }`}
                      >
                        {item.isDir ? <Folder className="w-4 h-4" /> : <Music className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className={`text-xs font-semibold truncate ${isPlayingTrack ? 'text-purple-500 dark:text-purple-400' : ''}`}>
                          {item.name}
                        </div>
                        <div className={`text-[11px] ${mutedText}`}>
                          {item.isDir ? '文件夹' : `${item.ext} · ${formatBytes(item.size)}`}
                        </div>
                      </div>
                    </div>
                    {!item.isDir && (
                      <span
                        className={`text-xs font-medium ${isCompact ? 'w-9 h-9 justify-center' : 'px-2.5 py-1'} rounded-lg ${primaryBtnClass} flex items-center gap-1 shrink-0`}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        {!isCompact && <span>{isPlayingTrack ? '播放中' : '播放'}</span>}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 添加 / 配置网盘挂载弹窗 */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleSaveMount}
            className={`no-scrollbar w-full max-w-lg max-h-[90dvh] overflow-y-auto rounded-3xl border p-4 sm:p-6 shadow-2xl flex flex-col gap-3.5 ${
              isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-900'
            }`}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingMountId ? '网盘授权与挂载配置' : '添加网盘 / WebDAV 挂载'}
              </h3>
              <span className={`text-[11px] ${mutedText}`}>{modalProviderMeta.name}</span>
            </div>

            {/* 1. 选择网盘类型 */}
            <div>
              <label className={`text-xs font-medium block mb-1.5 ${mutedText}`}>1. 选择网盘或网关</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {PROVIDERS.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    onClick={() => handleSelectProviderInModal(p.id)}
                    className={`px-2 py-2 rounded-xl text-xs font-semibold border transition-colors truncate ${
                      formProvider === p.id
                        ? primaryBtnClass + ' border-transparent'
                        : isDarkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. 选择挂载方式 */}
            <div>
              <label className={`text-xs font-medium block mb-1.5 ${mutedText}`}>2. 授权与挂载方式</label>
              <div className="flex flex-wrap gap-1.5">
                {modalProviderMeta.supportedModes.map((mode) => (
                  <button
                    type="button"
                    key={mode}
                    onClick={() => handleSelectModeInModal(mode)}
                    className={`flex-1 min-w-[115px] px-2.5 py-2 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition-colors ${
                      formMode === mode
                        ? primaryBtnClass + ' border-transparent'
                        : isDarkMode
                        ? 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    {mode === 'qr' ? (
                      <QrCode className="w-3.5 h-3.5 shrink-0" />
                    ) : mode === 'openlist' ? (
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                    ) : mode === 'webdav' ? (
                      <Server className="w-3.5 h-3.5 shrink-0" />
                    ) : mode === 'cookie' ? (
                      <Cookie className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{MOUNT_MODE_LABELS[mode]}</span>
                  </button>
                ))}
              </div>
              <div className={`mt-2 p-2.5 rounded-xl border text-[11px] leading-relaxed ${subSurfaceCls}`}>
                {modalProviderMeta.modeHints[formMode]}
              </div>
            </div>

            {/* 3A. 扫码免密自动获取 Token / Cookie 面板 */}
            {formMode === 'qr' && (
              <div className={`p-3.5 rounded-2xl border flex flex-col items-center gap-2.5 text-center ${subSurfaceCls}`}>
                {formAuthId && qrStatus === 'confirmed' ? (
                  <div className="py-3 flex flex-col items-center gap-2">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                    <div className="text-xs font-bold text-emerald-500">
                      验证成功！已自动获取授权凭证 ({formAccountLabel})
                    </div>
                    <button
                      type="button"
                      onClick={() => startQrLogin(formProvider)}
                      className={`text-[11px] px-3 py-1 rounded-lg border ${secBtnCls}`}
                    >
                      重新扫码切换账号
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="w-40 h-40 rounded-2xl bg-white p-2 flex items-center justify-center border border-slate-200 shadow-xs overflow-hidden">
                      {qrStatus === 'loading' ? (
                        <RefreshCw className="w-6 h-6 text-purple-500 animate-spin" />
                      ) : qrImg ? (
                        <img src={qrImg} alt="网盘扫码登录二维码" className="w-full h-full object-contain" />
                      ) : (
                        <QrCode className="w-10 h-10 text-slate-400" />
                      )}
                    </div>

                    <div className="text-xs font-medium">
                      {qrStatus === 'waiting' && (qrTip || '请打开手机端 App 扫码确认')}
                      {qrStatus === 'scanned' && <span className="text-purple-500 font-bold">已扫码！请在手机上点击「确认登录」…</span>}
                      {qrStatus === 'expired' && <span className="text-amber-500 font-bold">二维码已过期，请点击下方刷新</span>}
                      {qrStatus === 'error' && <span className="text-rose-500">{qrError || '获取二维码失败'}</span>}
                    </div>

                    <button
                      type="button"
                      onClick={() => startQrLogin(formProvider)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 ${secBtnCls}`}
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> 刷新二维码
                    </button>
                  </>
                )}

                {formProvider === 'aliyun' && (
                  <div className="w-full text-left pt-1">
                    <label className={`text-[11px] font-medium block mb-1 ${mutedText}`}>阿里云盘空间</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'resource', label: '资源库 (Resource)' },
                        { id: 'backup', label: '备份盘 (Backup)' },
                      ].map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setFormDriveSpace(sp.id as 'resource' | 'backup')}
                          className={`py-1.5 px-2.5 rounded-xl border text-xs font-semibold ${
                            formDriveSpace === sp.id ? primaryBtnClass + ' border-transparent' : secBtnCls
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3B. OpenList / AList 账号密码自动获取 Token */}
            {formMode === 'openlist' && (
              <div className={`p-3.5 rounded-2xl border flex flex-col gap-2.5 ${subSurfaceCls}`}>
                <div>
                  <label className={`text-xs font-medium block mb-1 ${mutedText}`}>OpenList / AList 地址</label>
                  <input
                    type="url"
                    required
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder="https://your-openlist-host.com"
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none ${inputCls}`}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className={`text-xs font-medium block mb-1 ${mutedText}`}>登录账号</label>
                    <input
                      type="text"
                      required
                      value={formUser}
                      onChange={(e) => setFormUser(e.target.value)}
                      placeholder="admin"
                      className={`w-full border rounded-xl px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`text-xs font-medium block mb-1 ${mutedText}`}>登录密码</label>
                    <input
                      type="password"
                      required
                      value={formPass}
                      onChange={(e) => setFormPass(e.target.value)}
                      placeholder="输入账号密码"
                      className={`w-full border rounded-xl px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleOpenlistLogin}
                    disabled={openlistLoggingIn || !formUrl.trim() || !formUser.trim() || !formPass}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 ${primaryBtnClass}`}
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>{openlistLoggingIn ? '正在验证并获取 Token…' : '验证账号密码并自动获取 Token'}</span>
                  </button>
                  {formAuthId && (
                    <span className="text-xs font-semibold text-emerald-500 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {formAccountLabel || '已获取 Token'}
                    </span>
                  )}
                </div>

                {openlistLoginErr && <div className="text-xs text-rose-500">{openlistLoginErr}</div>}

                {openlistStorages.length > 0 && (
                  <div>
                    <div className={`text-[11px] mb-1 ${mutedText}`}>已自动发现以下网盘目录（点击设为主目录）：</div>
                    <div className="flex flex-wrap gap-1.5">
                      {openlistStorages.map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setFormBasePath(st)}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-mono ${
                            formBasePath === st ? primaryBtnClass + ' border-transparent' : secBtnCls
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 3C. 标准 WebDAV */}
            {formMode === 'webdav' && (
              <>
                <div>
                  <label className={`text-xs font-medium block mb-1 ${mutedText}`}>WebDAV 地址 (HTTPS/HTTP)</label>
                  <input
                    type="url"
                    required
                    value={formUrl}
                    onChange={(e) => setFormUrl(e.target.value)}
                    placeholder={modalProviderMeta.placeholderUrl}
                    className={`w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none ${inputCls}`}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className={`text-xs font-medium block mb-1 ${mutedText}`}>用户名</label>
                    <input
                      type="text"
                      value={formUser}
                      onChange={(e) => setFormUser(e.target.value)}
                      placeholder="admin"
                      className={`w-full border rounded-xl px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                  </div>
                  <div>
                    <label className={`text-xs font-medium block mb-1 ${mutedText}`}>密码 / 应用授权码</label>
                    <input
                      type="password"
                      value={formPass}
                      onChange={(e) => setFormPass(e.target.value)}
                      placeholder="••••••••"
                      className={`w-full border rounded-xl px-3 py-2 text-xs outline-none ${inputCls}`}
                    />
                  </div>
                </div>
              </>
            )}

            {/* 3D. 手动 Token / Cookie */}
            {formMode === 'token' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={`text-xs font-medium ${mutedText}`}>Access Token</label>
                  <button type="button" onClick={() => setShowSecret((v) => !v)} className={`text-[11px] flex items-center gap-1 ${mutedText}`}>
                    {showSecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showSecret ? '隐藏' : '显示'}</span>
                  </button>
                </div>
                <input
                  type={showSecret ? 'text' : 'password'}
                  required
                  value={formToken}
                  onChange={(e) => setFormToken(e.target.value)}
                  placeholder="粘贴 Bearer / Access Token"
                  className={`w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>
            )}

            {formMode === 'cookie' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className={`text-xs font-medium ${mutedText}`}>网盘 Cookie</label>
                  <button type="button" onClick={() => setShowSecret((v) => !v)} className={`text-[11px] flex items-center gap-1 ${mutedText}`}>
                    {showSecret ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                    <span>{showSecret ? '隐藏' : '显示'}</span>
                  </button>
                </div>
                <input
                  type={showSecret ? 'text' : 'password'}
                  required
                  value={formCookie}
                  onChange={(e) => setFormCookie(e.target.value)}
                  placeholder={formProvider === '115' ? 'UID=xxxx; CID=xxxx; SEID=xxxx' : 'BDUSS=xxxx; ...'}
                  className={`w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>
            )}

            {/* 挂载名称 & 起始目录 */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className={`text-xs font-medium block mb-1 ${mutedText}`}>挂载名称</label>
                <input
                  type="text"
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder={`${modalProviderMeta.name} · ${MOUNT_MODE_LABELS[formMode]}`}
                  className={`w-full border rounded-xl px-3 py-2 text-xs outline-none ${inputCls}`}
                />
              </div>
              <div>
                <label className={`text-xs font-medium block mb-1 ${mutedText}`}>
                  {formProvider === '115' || formProvider === 'quark'
                    ? '起始文件夹 ID (默认 0)'
                    : formProvider === 'aliyun' || formProvider === 'onedrive' || formProvider === 'googledrive'
                    ? formMode === 'webdav'
                      ? '起始目录路径'
                      : '起始文件夹 ID (默认 root)'
                    : '起始目录路径'}
                </label>
                <input
                  type="text"
                  value={formBasePath}
                  onChange={(e) => setFormBasePath(e.target.value)}
                  placeholder={modalProviderMeta.defaultBaseByMode[formMode] || '/'}
                  className={`w-full border rounded-xl px-3 py-2 text-xs font-mono outline-none ${inputCls}`}
                />
              </div>
            </div>

            <div className={`text-[11px] ${mutedText}`}>
              安全说明：扫码或账号验证换取的凭证仅保存在服务端会话内存中，不写入浏览器本地缓存。
            </div>

            <div className="flex gap-2 mt-1">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className={`flex-1 py-2.5 rounded-xl text-xs font-semibold ${isDarkMode ? 'bg-slate-800 text-slate-300' : 'bg-slate-200 text-slate-700'}`}
              >
                取消
              </button>
              <button
                type="submit"
                disabled={(formMode === 'qr' || formMode === 'openlist') && !formAuthId}
                className={`flex-1 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-45 ${primaryBtnClass}`}
              >
                <Check className="w-3.5 h-3.5" /> {editingMountId ? '保存并连接' : '添加并连接'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
