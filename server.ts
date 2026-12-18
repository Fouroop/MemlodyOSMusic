/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * server.ts — Express + Vite dev/prod server with WebDAV PROPFIND & Range Streaming proxy
 */

import express from 'express';
import path from 'path';
import QRCode from 'qrcode';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT || 3000);
const AUDIO_EXTS = new Set(['.mp3', '.flac', '.wav', '.aac', '.m4a', '.ogg', '.opus', '.ape', '.alac', '.dsf']);

interface WebDavSession {
  baseUrl: string;
  username: string;
  password: string;
  createdAt: number;
}

interface CloudSession {
  provider: 'baidu' | 'aliyun' | '115' | 'quark' | 'onedrive' | 'googledrive' | 'openlist';
  mountMode: 'token' | 'cookie' | 'openlist';
  apiKind?: 'openapi' | 'web';
  token: string;
  cookie: string;
  openlistOrigin?: string;
  driveSpace: 'resource' | 'backup';
  uaPreset: 'web' | 'desktop' | 'tv';
  createdAt: number;
}

interface CloudAuthRecord {
  provider: 'baidu' | 'aliyun' | '115' | 'quark' | 'openlist';
  mountMode: 'token' | 'cookie' | 'openlist';
  apiKind?: 'openapi' | 'web';
  token: string;
  refreshToken?: string;
  cookie: string;
  openlistOrigin?: string;
  accountLabel: string;
  createdAt: number;
}

interface QrSession {
  qid: string;
  provider: 'aliyun' | '115' | 'baidu' | 'quark';
  payload: Record<string, string | number>;
  status: 'waiting' | 'scanned' | 'confirmed' | 'expired' | 'error';
  authId?: string;
  accountLabel?: string;
  errorMsg?: string;
  createdAt: number;
}

const sessions = new Map<string, WebDavSession>();
const cloudSessions = new Map<string, CloudSession>();
const cloudAuthStore = new Map<string, CloudAuthRecord>();
const qrSessions = new Map<string, QrSession>();

const UA_MAP: Record<'web' | 'desktop' | 'tv', string> = {
  web: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  desktop: 'Mozilla/5.0 115Browser/27.0.5.3',
  tv: 'Mozilla/5.0 (Linux; Android 11; 115TV) AppleWebKit/537.36',
};

function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local')) return true;
  if (h.startsWith('127.') || h.startsWith('10.') || h.startsWith('169.254.')) return true;
  if (/^192\.168\./.test(h)) return true;
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function validateExternalHttpUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('仅支持 http 或 https 协议地址');
  }
  if (isBlockedHost(parsed.hostname)) {
    throw new Error('出于安全限制，不允许代理访问本地回环或内网保留地址');
  }
  return parsed;
}

function buildAuthHeader(username?: string, password?: string): Record<string, string> {
  if (!username && !password) return {};
  const token = Buffer.from(`${username ?? ''}:${password ?? ''}`).toString('base64');
  return { Authorization: `Basic ${token}` };
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

interface DavItem {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  mimeType: string;
  ext: string;
}

function parsePropfindXml(xmlText: string, requestUrl: URL): DavItem[] {
  const items: DavItem[] = [];
  const responseRegex = /<(?:[a-zA-Z0-9_-]+:)?response\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?response>/gi;
  const basePath = requestUrl.pathname.replace(/\/+$/, '');

  let match: RegExpExecArray | null;
  while ((match = responseRegex.exec(xmlText)) !== null) {
    const block = match[1];
    const hrefMatch = block.match(/<(?:[a-zA-Z0-9_-]+:)?href\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?href>/i);
    if (!hrefMatch) continue;

    const rawHref = decodeXmlEntities(hrefMatch[1].trim());
    let itemPath = rawHref;
    try {
      itemPath = new URL(rawHref, requestUrl).pathname;
    } catch {
      // keep rawHref
    }

    const normalizedItemPath = itemPath.replace(/\/+$/, '');
    if (normalizedItemPath === basePath) continue; // skip current directory itself

    const isCollection = /<(?:[a-zA-Z0-9_-]+:)?collection\b[^>]*\/?>/i.test(block);
    const sizeMatch = block.match(/<(?:[a-zA-Z0-9_-]+:)?getcontentlength\b[^>]*>(\d+)<\/(?:[a-zA-Z0-9_-]+:)?getcontentlength>/i);
    const mimeMatch = block.match(/<(?:[a-zA-Z0-9_-]+:)?getcontenttype\b[^>]*>([\s\S]*?)<\/(?:[a-zA-Z0-9_-]+:)?getcontenttype>/i);

    let decodedName = normalizedItemPath.split('/').pop() || rawHref;
    try {
      decodedName = decodeURIComponent(decodedName);
    } catch {
      // ignore
    }

    const ext = path.extname(decodedName).toLowerCase();
    if (!isCollection && !AUDIO_EXTS.has(ext)) {
      continue;
    }

    items.push({
      name: decodedName,
      path: itemPath,
      isDir: isCollection,
      size: sizeMatch ? Number(sizeMatch[1]) : 0,
      mimeType: mimeMatch ? mimeMatch[1].trim() : isCollection ? 'inode/directory' : 'audio/mpeg',
      ext: ext.replace('.', '').toUpperCase(),
    });
  }

  return items.sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/webdav/propfind', async (req, res) => {
    try {
      const { url, subPath = '/', username = '', password = '' } = req.body ?? {};
      if (!url || typeof url !== 'string') {
        res.status(400).json({ error: '请提供有效的 WebDAV 服务器 URL' });
        return;
      }

      const base = validateExternalHttpUrl(url.trim());
      const cleanSub = typeof subPath === 'string' ? subPath : '/';
      const targetUrl = new URL(cleanSub.startsWith('/') ? cleanSub.slice(1) : cleanSub, base.href.endsWith('/') ? base.href : `${base.href}/`);
      validateExternalHttpUrl(targetUrl.href);

      const propfindBody = `<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:">
  <D:prop>
    <D:displayname/>
    <D:getcontentlength/>
    <D:getcontenttype/>
    <D:resourcetype/>
  </D:prop>
</D:propfind>`;

      const upstream = await fetch(targetUrl.href, {
        method: 'PROPFIND',
        headers: {
          Depth: '1',
          'Content-Type': 'application/xml; charset=utf-8',
          ...buildAuthHeader(username, password),
        },
        body: propfindBody,
      });

      if (!upstream.ok && upstream.status !== 207) {
        res.status(upstream.status).json({ error: `WebDAV 服务器返回 HTTP ${upstream.status}` });
        return;
      }

      const xml = await upstream.text();
      const items = parsePropfindXml(xml, targetUrl);
      const sessionId = `dav_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      sessions.set(sessionId, {
        baseUrl: base.origin,
        username: String(username ?? ''),
        password: String(password ?? ''),
        createdAt: Date.now(),
      });

      // 清理超过 6 小时的旧会话
      const cutoff = Date.now() - 6 * 3600 * 1000;
      for (const [k, v] of sessions.entries()) {
        if (v.createdAt < cutoff) sessions.delete(k);
      }

      res.json({ sessionId, currentPath: targetUrl.pathname, items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'WebDAV 请求失败' });
    }
  });

  app.get('/api/webdav/stream', async (req, res) => {
    try {
      const sessionId = String(req.query.sid ?? '');
      const filePath = String(req.query.path ?? '');
      const session = sessions.get(sessionId);
      if (!session || !filePath) {
        res.status(401).json({ error: 'WebDAV 会话无效或已过期，请重新刷新目录' });
        return;
      }

      const targetUrl = new URL(filePath, session.baseUrl);
      validateExternalHttpUrl(targetUrl.href);

      const headers: Record<string, string> = {
        ...buildAuthHeader(session.username, session.password),
      };
      if (req.headers.range) {
        headers.Range = String(req.headers.range);
      }

      const upstream = await fetch(targetUrl.href, { headers });
      res.status(upstream.status);
      for (const hdr of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const val = upstream.headers.get(hdr);
        if (val) res.setHeader(hdr, val);
      }

      if (!upstream.body) {
        res.end();
        return;
      }
      const reader = upstream.body.getReader();
      req.on('close', () => {
        reader.cancel().catch(() => {});
      });
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({ error: err instanceof Error ? err.message : '音频流代理失败' });
      }
    }
  });

  // ---------------- 主流网盘直连挂载代理 (百度网盘 / 阿里云盘 / 115网盘 / 夸克 / OneDrive / GDrive / OpenList) ----------------
  function pruneExpiredCloudSessions() {
    const cutoff = Date.now() - 6 * 3600 * 1000;
    for (const [k, v] of cloudSessions.entries()) {
      if (v.createdAt < cutoff) cloudSessions.delete(k);
    }
    const authCutoff = Date.now() - 12 * 3600 * 1000;
    for (const [k, v] of cloudAuthStore.entries()) {
      if (v.createdAt < authCutoff) cloudAuthStore.delete(k);
    }
    const qrCutoff = Date.now() - 5 * 60 * 1000;
    for (const [k, v] of qrSessions.entries()) {
      if (v.createdAt < qrCutoff) qrSessions.delete(k);
    }
  }

  function extractCookiePairs(headers: Headers): string {
    const getSetCookie = (headers as unknown as { getSetCookie?: () => string[] }).getSetCookie;
    const rawList = typeof getSetCookie === 'function' ? getSetCookie.call(headers) : [];
    const fallback = headers.get('set-cookie');
    const all = rawList.length > 0 ? rawList : fallback ? fallback.split(/,(?=[^;,\s]+=)/) : [];
    const pairs: string[] = [];
    for (const c of all) {
      const pair = c.split(';')[0]?.trim();
      if (pair && pair.includes('=')) pairs.push(pair);
    }
    return pairs.join('; ');
  }

  function isSupportedAudioFile(filename: string): { ok: boolean; ext: string } {
    const ext = path.extname(filename).toLowerCase();
    return { ok: AUDIO_EXTS.has(ext), ext: ext.replace('.', '').toUpperCase() || 'AUDIO' };
  }

  // 1) 扫码验证自动获取 Token / Cookie（免手动找凭证）
  app.post('/api/cloud/qr/start', async (req, res) => {
    try {
      pruneExpiredCloudSessions();
      const provider = String(req.body?.provider ?? '');
      if (provider !== '115' && provider !== 'aliyun' && provider !== 'baidu' && provider !== 'quark') {
        res.status(400).json({ error: '该网盘暂不支持免密扫码登录' });
        return;
      }

      const qid = `qr_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      let qrImageUrl = '';
      let tip = '';
      let payload: Record<string, string | number> = {};

      if (provider === '115') {
        const r = await fetch('https://qrcodeapi.115.com/api/1.0/web/1.0/token', {
          signal: AbortSignal.timeout(6000),
        });
        const json = (await r.json()) as {
          state?: number;
          data?: { uid?: string; time?: number; sign?: string; qrcode?: string };
        };
        if (!r.ok || !json?.data?.uid || !json?.data?.qrcode) {
          throw new Error('获取 115 登录二维码失败');
        }
        payload = {
          uid: json.data.uid,
          time: Number(json.data.time || 0),
          sign: String(json.data.sign || ''),
        };
        qrImageUrl = await QRCode.toDataURL(json.data.qrcode, { width: 220, margin: 1 });
        tip = '请打开手机 115 App「扫一扫」确认登录，验证后自动获取凭证';
      } else if (provider === 'aliyun') {
        const r = await fetch(
          'https://passport.aliyundrive.com/newlogin/qrcode/generate.do?appName=aliyun_drive&fromSite=52&appEntrance=web',
          { signal: AbortSignal.timeout(6000) }
        );
        const json = (await r.json()) as {
          content?: { data?: { t?: number; ck?: string; codeContent?: string } };
        };
        const d = json?.content?.data;
        if (!r.ok || !d?.ck || !d?.codeContent) {
          throw new Error('获取阿里云盘登录二维码失败');
        }
        payload = { t: Number(d.t || 0), ck: d.ck };
        qrImageUrl = await QRCode.toDataURL(d.codeContent, { width: 220, margin: 1 });
        tip = '请打开手机「阿里云盘 App」扫码确认，验证后自动获取 Token';
      } else if (provider === 'baidu') {
        const r = await fetch('https://passport.baidu.com/v2/api/getqrcode?lp=pc', {
          signal: AbortSignal.timeout(6000),
        });
        const json = (await r.json()) as { errno?: number; sign?: string; imgurl?: string };
        if (!r.ok || !json?.sign || !json?.imgurl) {
          throw new Error('获取百度网盘登录二维码失败');
        }
        const imgUrl = json.imgurl.startsWith('http') ? json.imgurl : `https://${json.imgurl}`;
        const imgResp = await fetch(imgUrl, { signal: AbortSignal.timeout(6000) });
        const buf = Buffer.from(await imgResp.arrayBuffer());
        qrImageUrl = `data:image/png;base64,${buf.toString('base64')}`;
        payload = { sign: json.sign };
        tip = '请打开手机「百度网盘 App」或百度 App 扫码确认登录';
      } else if (provider === 'quark') {
        const r = await fetch(
          'https://uop.quark.cn/cas/ajax/getTokenForQrcodeLogin?client_id=532&v=1.2',
          { signal: AbortSignal.timeout(6000) }
        );
        const json = (await r.json()) as {
          status?: number;
          data?: { members?: { token?: string } };
        };
        const tk = json?.data?.members?.token;
        if (!r.ok || !tk) {
          throw new Error('获取夸克网盘登录二维码失败');
        }
        const qrContent = `https://su.quark.cn/4_eMHBJ?token=${encodeURIComponent(tk)}&client_id=532&ssb=weblogin&uc_param_str=&uc_biz_str=S%3Acustom%7CC%3Atitlebar_fix`;
        qrImageUrl = await QRCode.toDataURL(qrContent, { width: 220, margin: 1 });
        payload = { token: tk };
        tip = '请打开手机「夸克 App」扫码确认，验证后自动获取登录凭证';
      }

      qrSessions.set(qid, {
        qid,
        provider,
        payload,
        status: 'waiting',
        createdAt: Date.now(),
      });

      res.json({ qid, qrImageUrl, tip });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '生成扫码登录失败' });
    }
  });

  app.get('/api/cloud/qr/status', async (req, res) => {
    try {
      const qid = String(req.query.qid ?? '');
      const q = qrSessions.get(qid);
      if (!q) {
        res.status(404).json({ status: 'expired', error: '二维码已失效，请重新生成' });
        return;
      }
      if (q.status === 'confirmed' && q.authId) {
        res.json({ status: 'confirmed', authId: q.authId, accountLabel: q.accountLabel });
        return;
      }

      if (q.provider === '115') {
        const { uid, time, sign } = q.payload;
        const r = await fetch(
          `https://qrcodeapi.115.com/get/status/?uid=${encodeURIComponent(String(uid))}&time=${encodeURIComponent(String(time))}&sign=${encodeURIComponent(String(sign))}`,
          { signal: AbortSignal.timeout(6000) }
        );
        const json = (await r.json()) as { data?: { status?: number } };
        const st = json?.data?.status;
        if (st === 1) {
          q.status = 'scanned';
          res.json({ status: 'scanned' });
          return;
        }
        if (st === 2) {
          const loginResp = await fetch('https://passportapi.115.com/app/1.0/web/1.0/login/qrcode', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: `account=${encodeURIComponent(String(uid))}&app=web`,
            signal: AbortSignal.timeout(6000),
          });
          const loginJson = (await loginResp.json()) as {
            state?: number;
            data?: { cookie?: Record<string, string>; user_name?: string };
          };
          const cObj = loginJson?.data?.cookie;
          if (!cObj?.UID || !cObj?.CID || !cObj?.SEID) {
            throw new Error('115 登录确认后未返回有效 Cookie');
          }
          const cookieStr = Object.entries(cObj)
            .map(([k, v]) => `${k}=${v}`)
            .join('; ');
          const authId = `auth_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          const label = loginJson?.data?.user_name || '115账号已授权';
          cloudAuthStore.set(authId, {
            provider: '115',
            mountMode: 'cookie',
            token: '',
            cookie: cookieStr,
            accountLabel: label,
            createdAt: Date.now(),
          });
          q.status = 'confirmed';
          q.authId = authId;
          q.accountLabel = label;
          res.json({ status: 'confirmed', authId, accountLabel: label });
          return;
        }
        if (st === -1 || st === -2) {
          q.status = 'expired';
          res.json({ status: 'expired' });
          return;
        }
      } else if (q.provider === 'aliyun') {
        const { t, ck } = q.payload;
        const body = new URLSearchParams({
          t: String(t),
          ck: String(ck),
          appName: 'aliyun_drive',
          appEntrance: 'web',
          isMobile: 'false',
          lang: 'zh_CN',
          returnUrl: '',
          fromSite: '52',
          bizParams: '',
          navlanguage: 'zh-CN',
          navPlatform: 'MacIntel',
        });
        const r = await fetch(
          'https://passport.aliyundrive.com/newlogin/qrcode/query.do?appName=aliyun_drive&fromSite=52',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: body.toString(),
            signal: AbortSignal.timeout(6000),
          }
        );
        const json = (await r.json()) as {
          content?: { data?: { qrCodeStatus?: string; bizExt?: string } };
        };
        const d = json?.content?.data;
        if (d?.qrCodeStatus === 'SCANED') {
          q.status = 'scanned';
          res.json({ status: 'scanned' });
          return;
        }
        if (d?.qrCodeStatus === 'CONFIRMED' && d.bizExt) {
          const decoded = JSON.parse(Buffer.from(d.bizExt, 'base64').toString('utf8')) as {
            pds_login_result?: {
              refreshToken?: string;
              accessToken?: string;
              nickName?: string;
              userName?: string;
            };
          };
          const pds = decoded?.pds_login_result;
          if (!pds?.refreshToken && !pds?.accessToken) {
            throw new Error('阿里云盘确认后未返回 Token');
          }
          const authId = `auth_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          const label = pds.nickName || pds.userName || '阿里云盘已授权';
          cloudAuthStore.set(authId, {
            provider: 'aliyun',
            mountMode: 'token',
            apiKind: 'web',
            token: pds.accessToken || '',
            refreshToken: pds.refreshToken || '',
            cookie: '',
            accountLabel: label,
            createdAt: Date.now(),
          });
          q.status = 'confirmed';
          q.authId = authId;
          q.accountLabel = label;
          res.json({ status: 'confirmed', authId, accountLabel: label });
          return;
        }
        if (d?.qrCodeStatus === 'EXPIRED' || d?.qrCodeStatus === 'CANCELED') {
          q.status = 'expired';
          res.json({ status: 'expired' });
          return;
        }
      } else if (q.provider === 'baidu') {
        const sign = String(q.payload.sign);
        const r = await fetch(
          `https://passport.baidu.com/channel/unicast?channel_id=${encodeURIComponent(sign)}&tpl=netdisk&apiver=v3`,
          { signal: AbortSignal.timeout(6000) }
        );
        const json = (await r.json()) as { errno?: number; channel_v?: string };
        if (json?.channel_v) {
          const ch = JSON.parse(json.channel_v) as { status?: number; v?: string };
          if (ch.status === 1) {
            q.status = 'scanned';
            res.json({ status: 'scanned' });
            return;
          }
          if (ch.status === 0 && ch.v) {
            const loginResp = await fetch(
              `https://passport.baidu.com/v3/login/main/qrbdusslogin?bduss=${encodeURIComponent(ch.v)}&u=${encodeURIComponent('https://pan.baidu.com/disk/main')}`,
              { redirect: 'manual', signal: AbortSignal.timeout(6000) }
            );
            const cookieStr = extractCookiePairs(loginResp.headers);
            const finalCookie = cookieStr.includes('BDUSS=')
              ? cookieStr
              : `BDUSS=${ch.v}${cookieStr ? `; ${cookieStr}` : ''}`;
            const authId = `auth_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            const label = '百度网盘已授权';
            cloudAuthStore.set(authId, {
              provider: 'baidu',
              mountMode: 'cookie',
              token: '',
              cookie: finalCookie,
              accountLabel: label,
              createdAt: Date.now(),
            });
            q.status = 'confirmed';
            q.authId = authId;
            q.accountLabel = label;
            res.json({ status: 'confirmed', authId, accountLabel: label });
            return;
          }
        }
      } else if (q.provider === 'quark') {
        const tk = String(q.payload.token);
        const r = await fetch(
          `https://uop.quark.cn/cas/ajax/getServiceTicketByQrcodeToken?client_id=532&v=1.2&token=${encodeURIComponent(tk)}`,
          { signal: AbortSignal.timeout(6000) }
        );
        const json = (await r.json()) as {
          status?: number;
          data?: { members?: { service_ticket?: string } };
        };
        if (json?.status === 2000000 && json?.data?.members?.service_ticket) {
          const st = json.data.members.service_ticket;
          const infoResp = await fetch(
            `https://pan.quark.cn/account/info?st=${encodeURIComponent(st)}&fr=pc&platform=pc`,
            {
              headers: { 'User-Agent': UA_MAP.web, Referer: 'https://pan.quark.cn/' },
              signal: AbortSignal.timeout(6000),
            }
          );
          const cookieStr = extractCookiePairs(infoResp.headers);
          if (!cookieStr) {
            throw new Error('夸克登录确认后未获取到会话 Cookie');
          }
          const authId = `auth_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
          const label = '夸克网盘已授权';
          cloudAuthStore.set(authId, {
            provider: 'quark',
            mountMode: 'cookie',
            token: '',
            cookie: cookieStr,
            accountLabel: label,
            createdAt: Date.now(),
          });
          q.status = 'confirmed';
          q.authId = authId;
          q.accountLabel = label;
          res.json({ status: 'confirmed', authId, accountLabel: label });
          return;
        }
        if (json?.status === 50004002) {
          q.status = 'expired';
          res.json({ status: 'expired' });
          return;
        }
      }

      res.json({ status: q.status });
    } catch (err) {
      res.status(500).json({ status: 'error', error: err instanceof Error ? err.message : '轮询扫码状态失败' });
    }
  });

  // 2) OpenList / AList 账号密码登录验证并自动获取 Token
  app.post('/api/cloud/openlist/login', async (req, res) => {
    try {
      const { url, username = '', password = '' } = req.body ?? {};
      if (!url || typeof url !== 'string') {
        res.status(400).json({ error: '请输入 OpenList / AList 服务器地址' });
        return;
      }
      if (!String(username).trim() || !String(password)) {
        res.status(400).json({ error: '请输入网关账号和密码' });
        return;
      }

      const parsed = validateExternalHttpUrl(url.trim());
      const loginResp = await fetch(`${parsed.origin}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: String(username).trim(), password: String(password) }),
        signal: AbortSignal.timeout(8000),
      });
      const loginJson = (await loginResp.json()) as {
        code?: number;
        message?: string;
        data?: { token?: string };
      };
      if (!loginResp.ok || loginJson?.code !== 200 || !loginJson?.data?.token) {
        throw new Error(loginJson?.message || `账号或密码验证失败 (HTTP ${loginResp.status})`);
      }

      const token = loginJson.data.token;
      const authId = `auth_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      cloudAuthStore.set(authId, {
        provider: 'openlist',
        mountMode: 'openlist',
        token,
        cookie: '',
        openlistOrigin: parsed.origin,
        accountLabel: String(username).trim(),
        createdAt: Date.now(),
      });
      pruneExpiredCloudSessions();

      // 探测根目录已挂载的网盘文件夹
      let storages: string[] = [];
      try {
        const fsResp = await fetch(`${parsed.origin}/api/fs/list`, {
          method: 'POST',
          headers: { Authorization: token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ path: '/', page: 1, per_page: 50, refresh: false }),
          signal: AbortSignal.timeout(6000),
        });
        const fsJson = (await fsResp.json()) as {
          code?: number;
          data?: { content?: Array<{ name: string; is_dir?: boolean }> };
        };
        if (fsJson?.code === 200 && Array.isArray(fsJson?.data?.content)) {
          storages = fsJson.data.content.filter((x) => x.is_dir).map((x) => `/${x.name}`);
        }
      } catch {
        // ignore storage probe failure
      }

      res.json({
        ok: true,
        authId,
        accountLabel: `${String(username).trim()} · 已自动获取 Token`,
        origin: parsed.origin,
        storages,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '账号密码验证获取 Token 失败' });
    }
  });

  app.post('/api/cloud/browse', async (req, res) => {
    try {
      const {
        provider,
        mountMode,
        authId = '',
        dirId = '',
        token = '',
        cookie = '',
        driveSpace = 'resource',
        uaPreset = 'web',
      } = req.body ?? {};

      const validProviders = new Set(['baidu', 'aliyun', '115', 'quark', 'onedrive', 'googledrive', 'openlist']);
      if (!validProviders.has(provider)) {
        res.status(400).json({ error: '不支持的网盘直连类型' });
        return;
      }

      const authRecord = authId ? cloudAuthStore.get(String(authId)) : undefined;
      const effectiveMode: 'token' | 'cookie' | 'openlist' = authRecord?.mountMode ?? mountMode;
      if (effectiveMode !== 'token' && effectiveMode !== 'cookie' && effectiveMode !== 'openlist') {
        res.status(400).json({ error: '无效的挂载认证模式' });
        return;
      }

      let cleanToken = String(authRecord?.token || token || '').trim();
      const cleanRefresh = String(authRecord?.refreshToken || '').trim();
      const cleanCookie = String(authRecord?.cookie || cookie || '').trim();
      const apiKind: 'openapi' | 'web' = authRecord?.apiKind ?? 'openapi';
      const openlistOrigin = authRecord?.openlistOrigin || '';
      const cleanUa: 'web' | 'desktop' | 'tv' =
        uaPreset === 'desktop' || uaPreset === 'tv' ? uaPreset : 'web';
      const cleanSpace: 'resource' | 'backup' = driveSpace === 'backup' ? 'backup' : 'resource';

      if (effectiveMode === 'token' && !cleanToken && !cleanRefresh) {
        res.status(400).json({ error: '请先扫码验证或填写 Access Token 后再连接' });
        return;
      }
      if (effectiveMode === 'cookie' && !cleanCookie) {
        res.status(400).json({ error: '请先扫码验证或填写网盘 Cookie 后再连接' });
        return;
      }
      if (effectiveMode === 'openlist' && (!cleanToken || !openlistOrigin)) {
        res.status(400).json({ error: '请先通过账号密码登录 OpenList / AList 自动获取 Token' });
        return;
      }

      const items: Array<{
        name: string;
        path: string;
        fileId: string;
        isDir: boolean;
        size: number;
        ext: string;
      }> = [];
      let resolvedDir = String(dirId || '');

      if (provider === 'openlist' || effectiveMode === 'openlist') {
        const dirPath = String(dirId || '/').startsWith('/') ? String(dirId || '/') : `/${dirId}`;
        resolvedDir = dirPath;
        const r = await fetch(`${openlistOrigin}/api/fs/list`, {
          method: 'POST',
          headers: {
            Authorization: cleanToken,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ path: dirPath, page: 1, per_page: 100, refresh: false }),
          signal: AbortSignal.timeout(8000),
        });
        const json = (await r.json()) as {
          code?: number;
          message?: string;
          data?: { content?: Array<{ name: string; size?: number; is_dir?: boolean }> };
        };
        if (!r.ok || json?.code !== 200) {
          throw new Error(json?.message || `OpenList 列目录失败 (HTTP ${r.status})`);
        }
        for (const entry of json?.data?.content ?? []) {
          const fullPath = `${dirPath.replace(/\/+$/, '')}/${entry.name}`;
          if (entry.is_dir) {
            items.push({
              name: entry.name,
              path: fullPath,
              fileId: fullPath,
              isDir: true,
              size: 0,
              ext: 'DIR',
            });
          } else {
            const check = isSupportedAudioFile(entry.name);
            if (!check.ok) continue;
            items.push({
              name: entry.name,
              path: fullPath,
              fileId: fullPath,
              isDir: false,
              size: Number(entry.size || 0),
              ext: check.ext,
            });
          }
        }
      } else if (provider === '115') {
        const cid = String(dirId || '0').replace(/^\/+/, '') || '0';
        resolvedDir = cid;
        if (effectiveMode === 'cookie') {
          const url = `https://webapi.115.com/files?aid=1&cid=${encodeURIComponent(cid)}&o=file_name&asc=1&offset=0&limit=100&show_dir=1&format=json`;
          const r = await fetch(url, {
            headers: {
              Cookie: cleanCookie,
              'User-Agent': UA_MAP[cleanUa],
              Referer: 'https://115.com/',
            },
            signal: AbortSignal.timeout(8000),
          });
          const data = (await r.json()) as {
            state?: boolean;
            error?: string;
            errNo?: number;
            data?: Array<{ fid?: string; cid?: string; n?: string; s?: number; pc?: string }>;
          };
          if (!r.ok || data?.state === false) {
            throw new Error(data?.error || `115网盘 Cookie 鉴权失败 (errNo=${data?.errNo ?? r.status})`);
          }
          for (const entry of data?.data ?? []) {
            const name = entry.n || '';
            const isDir = !entry.fid;
            if (isDir) {
              items.push({
                name,
                path: String(entry.cid || '0'),
                fileId: String(entry.cid || '0'),
                isDir: true,
                size: 0,
                ext: 'DIR',
              });
            } else {
              const check = isSupportedAudioFile(name);
              if (!check.ok) continue;
              items.push({
                name,
                path: String(entry.pc || entry.fid || ''),
                fileId: String(entry.pc || entry.fid || ''),
                isDir: false,
                size: Number(entry.s || 0),
                ext: check.ext,
              });
            }
          }
        } else {
          const url = `https://proapi.115.com/open/ufile/files?cid=${encodeURIComponent(cid)}&limit=100&show_dir=1`;
          const r = await fetch(url, {
            headers: { Authorization: `Bearer ${cleanToken}` },
            signal: AbortSignal.timeout(8000),
          });
          const data = (await r.json()) as {
            state?: boolean;
            message?: string;
            data?: Array<{ fid?: string; cid?: string; fn?: string; fs?: number; pc?: string; fc?: string }>;
          };
          if (!r.ok || data?.state === false) {
            throw new Error(data?.message || `115 OpenAPI 返回异常 (${r.status})`);
          }
          for (const entry of data?.data ?? []) {
            const name = entry.fn || '';
            const isDir = entry.fc === '0' || !entry.fid;
            if (isDir) {
              items.push({
                name,
                path: String(entry.cid || '0'),
                fileId: String(entry.cid || '0'),
                isDir: true,
                size: 0,
                ext: 'DIR',
              });
            } else {
              const check = isSupportedAudioFile(name);
              if (!check.ok) continue;
              items.push({
                name,
                path: String(entry.pc || entry.fid || ''),
                fileId: String(entry.pc || entry.fid || ''),
                isDir: false,
                size: Number(entry.fs || 0),
                ext: check.ext,
              });
            }
          }
        }
      } else if (provider === 'aliyun') {
        if (apiKind === 'web') {
          let defaultDrive = '';
          let resourceDrive = '';
          if (cleanRefresh) {
            const tkResp = await fetch('https://auth.aliyundrive.com/v2/account/token', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: cleanRefresh }),
              signal: AbortSignal.timeout(8000),
            });
            const tkJson = (await tkResp.json()) as {
              access_token?: string;
              default_drive_id?: string;
              resource_drive_id?: string;
              message?: string;
            };
            if (!tkResp.ok || !tkJson.access_token) {
              throw new Error(tkJson?.message || `阿里云盘刷新 Token 失败 (${tkResp.status})`);
            }
            cleanToken = tkJson.access_token;
            defaultDrive = tkJson.default_drive_id || '';
            resourceDrive = tkJson.resource_drive_id || '';
            if (authRecord) authRecord.token = cleanToken;
          } else {
            const driveResp = await fetch('https://user.aliyundrive.com/v2/user/get', {
              method: 'POST',
              headers: { Authorization: `Bearer ${cleanToken}`, 'Content-Type': 'application/json' },
              body: '{}',
              signal: AbortSignal.timeout(8000),
            });
            const driveInfo = (await driveResp.json()) as { default_drive_id?: string; resource_drive_id?: string };
            defaultDrive = driveInfo.default_drive_id || '';
            resourceDrive = driveInfo.resource_drive_id || '';
          }

          const driveId =
            cleanSpace === 'resource' ? resourceDrive || defaultDrive : defaultDrive || resourceDrive;
          if (!driveId) {
            throw new Error('未能获取阿里云盘 Drive ID，请重新扫码验证');
          }
          const parentFileId = !dirId || dirId === '/' ? 'root' : String(dirId);
          resolvedDir = parentFileId;

          const listResp = await fetch('https://api.aliyundrive.com/adrive/v3/file/list', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cleanToken}`,
              'Content-Type': 'application/json',
              Referer: 'https://www.aliyundrive.com/',
            },
            body: JSON.stringify({
              drive_id: driveId,
              parent_file_id: parentFileId,
              limit: 100,
              order_by: 'name',
              order_direction: 'ASC',
            }),
            signal: AbortSignal.timeout(8000),
          });
          const listJson = (await listResp.json()) as {
            items?: Array<{ file_id: string; name: string; type: 'folder' | 'file'; size?: number }>;
            message?: string;
          };
          if (!listResp.ok) {
            throw new Error(listJson?.message || `阿里云盘列目录失败 (${listResp.status})`);
          }
          for (const entry of listJson.items ?? []) {
            if (entry.type === 'folder') {
              items.push({
                name: entry.name,
                path: entry.file_id,
                fileId: `${driveId}::${entry.file_id}`,
                isDir: true,
                size: 0,
                ext: 'DIR',
              });
            } else {
              const check = isSupportedAudioFile(entry.name);
              if (!check.ok) continue;
              items.push({
                name: entry.name,
                path: `${driveId}::${entry.file_id}`,
                fileId: `${driveId}::${entry.file_id}`,
                isDir: false,
                size: Number(entry.size || 0),
                ext: check.ext,
              });
            }
          }
        } else {
          const driveResp = await fetch('https://openapi.alipan.com/adrive/v1.0/user/getDriveInfo', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cleanToken}`,
              'Content-Type': 'application/json',
            },
            body: '{}',
            signal: AbortSignal.timeout(8000),
          });
          const driveInfo = (await driveResp.json()) as {
            default_drive_id?: string;
            resource_drive_id?: string;
            message?: string;
            code?: string;
          };
          if (!driveResp.ok || (!driveInfo.default_drive_id && !driveInfo.resource_drive_id)) {
            throw new Error(driveInfo?.message || `阿里云盘 Token 无效或已过期 (${driveInfo?.code || driveResp.status})`);
          }
          const driveId =
            cleanSpace === 'resource'
              ? driveInfo.resource_drive_id || driveInfo.default_drive_id!
              : driveInfo.default_drive_id || driveInfo.resource_drive_id!;
          const parentFileId = !dirId || dirId === '/' ? 'root' : String(dirId);
          resolvedDir = parentFileId;

          const listResp = await fetch('https://openapi.alipan.com/adrive/v1.0/openFile/list', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cleanToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              drive_id: driveId,
              parent_file_id: parentFileId,
              limit: 100,
              order_by: 'name',
              order_direction: 'ASC',
            }),
            signal: AbortSignal.timeout(8000),
          });
          const listJson = (await listResp.json()) as {
            items?: Array<{ file_id: string; name: string; type: 'folder' | 'file'; size?: number }>;
            message?: string;
          };
          if (!listResp.ok) {
            throw new Error(listJson?.message || `阿里云盘列目录失败 (${listResp.status})`);
          }
          for (const entry of listJson.items ?? []) {
            if (entry.type === 'folder') {
              items.push({
                name: entry.name,
                path: entry.file_id,
                fileId: `${driveId}::${entry.file_id}`,
                isDir: true,
                size: 0,
                ext: 'DIR',
              });
            } else {
              const check = isSupportedAudioFile(entry.name);
              if (!check.ok) continue;
              items.push({
                name: entry.name,
                path: `${driveId}::${entry.file_id}`,
                fileId: `${driveId}::${entry.file_id}`,
                isDir: false,
                size: Number(entry.size || 0),
                ext: check.ext,
              });
            }
          }
        }
      } else if (provider === 'baidu') {
        const dirPath = String(dirId || '/').startsWith('/') ? String(dirId || '/') : `/${dirId}`;
        resolvedDir = dirPath;
        if (effectiveMode === 'token') {
          const url = `https://pan.baidu.com/rest/2.0/xpan/file?method=list&dir=${encodeURIComponent(dirPath)}&order=name&limit=100&access_token=${encodeURIComponent(cleanToken)}`;
          const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
          const data = (await r.json()) as {
            errno?: number;
            errmsg?: string;
            list?: Array<{ fs_id: number; path: string; server_filename: string; isdir: number; size: number }>;
          };
          if (!r.ok || (data?.errno && data.errno !== 0)) {
            throw new Error(data?.errmsg || `百度网盘 OpenAPI 错误 (errno=${data?.errno ?? r.status})`);
          }
          for (const entry of data?.list ?? []) {
            if (entry.isdir === 1) {
              items.push({
                name: entry.server_filename,
                path: entry.path,
                fileId: String(entry.fs_id),
                isDir: true,
                size: 0,
                ext: 'DIR',
              });
            } else {
              const check = isSupportedAudioFile(entry.server_filename);
              if (!check.ok) continue;
              items.push({
                name: entry.server_filename,
                path: entry.path,
                fileId: String(entry.fs_id),
                isDir: false,
                size: Number(entry.size || 0),
                ext: check.ext,
              });
            }
          }
        } else {
          const url = `https://pan.baidu.com/api/list?dir=${encodeURIComponent(dirPath)}&order=name&num=100&web=1`;
          const r = await fetch(url, {
            headers: {
              Cookie: cleanCookie,
              Referer: 'https://pan.baidu.com/disk/main',
              'User-Agent': UA_MAP[cleanUa],
            },
            signal: AbortSignal.timeout(8000),
          });
          const data = (await r.json()) as {
            errno?: number;
            list?: Array<{ fs_id: number; path: string; server_filename: string; isdir: number; size: number }>;
          };
          if (!r.ok || (data?.errno && data.errno !== 0)) {
            throw new Error(`百度网盘 Cookie 鉴权失败 (errno=${data?.errno ?? r.status})，建议使用 OpenAPI Token 或 WebDAV 网关`);
          }
          for (const entry of data?.list ?? []) {
            if (entry.isdir === 1) {
              items.push({
                name: entry.server_filename,
                path: entry.path,
                fileId: String(entry.fs_id),
                isDir: true,
                size: 0,
                ext: 'DIR',
              });
            } else {
              const check = isSupportedAudioFile(entry.server_filename);
              if (!check.ok) continue;
              items.push({
                name: entry.server_filename,
                path: entry.path,
                fileId: String(entry.fs_id),
                isDir: false,
                size: Number(entry.size || 0),
                ext: check.ext,
              });
            }
          }
        }
      } else if (provider === 'quark') {
        const pdir = !dirId || dirId === '/' ? '0' : String(dirId);
        resolvedDir = pdir;
        const url = `https://drive-pc.quark.cn/1/clouddrive/file/sort?pr=ucpro&fr=pc&pdir_fid=${encodeURIComponent(pdir)}&_page=1&_size=100&_sort=file_type:asc,file_name:asc`;
        const r = await fetch(url, {
          headers: {
            Cookie: cleanCookie,
            Referer: 'https://pan.quark.cn/',
            'User-Agent': UA_MAP[cleanUa],
          },
          signal: AbortSignal.timeout(8000),
        });
        const data = (await r.json()) as {
          status?: number;
          message?: string;
          data?: { list?: Array<{ fid: string; file_name: string; dir?: boolean; file?: boolean; size?: number }> };
        };
        if (!r.ok || (data?.status && data.status >= 400)) {
          throw new Error(data?.message || `夸克网盘 Cookie 鉴权失败 (${r.status})`);
        }
        for (const entry of data?.data?.list ?? []) {
          const isDir = Boolean(entry.dir || entry.file === false);
          if (isDir) {
            items.push({
              name: entry.file_name,
              path: entry.fid,
              fileId: entry.fid,
              isDir: true,
              size: 0,
              ext: 'DIR',
            });
          } else {
            const check = isSupportedAudioFile(entry.file_name);
            if (!check.ok) continue;
            items.push({
              name: entry.file_name,
              path: entry.fid,
              fileId: entry.fid,
              isDir: false,
              size: Number(entry.size || 0),
              ext: check.ext,
            });
          }
        }
      } else if (provider === 'onedrive') {
        const target = !dirId || dirId === '/' || dirId === 'root' ? 'root/children' : `items/${encodeURIComponent(String(dirId))}/children`;
        resolvedDir = !dirId || dirId === '/' ? 'root' : String(dirId);
        const url = `https://graph.microsoft.com/v1.0/me/drive/${target}?$top=100`;
        const r = await fetch(url, {
          headers: { Authorization: `Bearer ${cleanToken}` },
          signal: AbortSignal.timeout(8000),
        });
        const data = (await r.json()) as {
          error?: { message?: string };
          value?: Array<{ id: string; name: string; size?: number; folder?: unknown }>;
        };
        if (!r.ok || data?.error) {
          throw new Error(data?.error?.message || `OneDrive Token 鉴权失败 (${r.status})`);
        }
        for (const entry of data?.value ?? []) {
          if (entry.folder) {
            items.push({
              name: entry.name,
              path: entry.id,
              fileId: entry.id,
              isDir: true,
              size: 0,
              ext: 'DIR',
            });
          } else {
            const check = isSupportedAudioFile(entry.name);
            if (!check.ok) continue;
            items.push({
              name: entry.name,
              path: entry.id,
              fileId: entry.id,
              isDir: false,
              size: Number(entry.size || 0),
              ext: check.ext,
            });
          }
        }
      } else if (provider === 'googledrive') {
        const parent = !dirId || dirId === '/' ? 'root' : String(dirId);
        resolvedDir = parent;
        const safeParent = parent.replace(/['\\]/g, '');
        const q = `'${safeParent}' in parents and trashed = false`;
        const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name,mimeType,size)&pageSize=100`;
        const r = await fetch(url, {
          headers: { Authorization: `Bearer ${cleanToken}` },
          signal: AbortSignal.timeout(8000),
        });
        const data = (await r.json()) as {
          error?: { message?: string };
          files?: Array<{ id: string; name: string; mimeType: string; size?: string }>;
        };
        if (!r.ok || data?.error) {
          throw new Error(data?.error?.message || `Google Drive Token 鉴权失败 (${r.status})`);
        }
        for (const entry of data?.files ?? []) {
          const isDir = entry.mimeType === 'application/vnd.google-apps.folder';
          if (isDir) {
            items.push({
              name: entry.name,
              path: entry.id,
              fileId: entry.id,
              isDir: true,
              size: 0,
              ext: 'DIR',
            });
          } else {
            const check = isSupportedAudioFile(entry.name);
            if (!check.ok) continue;
            items.push({
              name: entry.name,
              path: entry.id,
              fileId: entry.id,
              isDir: false,
              size: Number(entry.size || 0),
              ext: check.ext,
            });
          }
        }
      }

      const sessionId = `cld_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      cloudSessions.set(sessionId, {
        provider,
        mountMode: effectiveMode,
        apiKind,
        token: cleanToken,
        cookie: cleanCookie,
        openlistOrigin,
        driveSpace: cleanSpace,
        uaPreset: cleanUa,
        createdAt: Date.now(),
      });
      pruneExpiredCloudSessions();

      items.sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
      res.json({ sessionId, currentPath: resolvedDir, items });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : '网盘直连挂载失败' });
    }
  });

  app.get('/api/cloud/stream', async (req, res) => {
    try {
      const sid = String(req.query.sid ?? '');
      const fileId = String(req.query.fid ?? '');
      const session = cloudSessions.get(sid);
      if (!session || !fileId) {
        res.status(401).json({ error: '网盘会话已失效，请重新刷新目录' });
        return;
      }

      let downloadUrl = '';
      const extraHeaders: Record<string, string> = {};
      if (req.headers.range) {
        extraHeaders.Range = String(req.headers.range);
      }

      if (session.provider === 'openlist' || session.mountMode === 'openlist') {
        const dlResp = await fetch(`${session.openlistOrigin}/api/fs/get`, {
          method: 'POST',
          headers: {
            Authorization: session.token,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ path: fileId }),
          signal: AbortSignal.timeout(8000),
        });
        const dlJson = (await dlResp.json()) as { code?: number; message?: string; data?: { raw_url?: string } };
        downloadUrl = dlJson?.data?.raw_url || '';
        if (!downloadUrl) throw new Error(dlJson?.message || '获取 OpenList 音频直链失败');
      } else if (session.provider === '115') {
        if (session.mountMode === 'cookie') {
          const dlResp = await fetch(`https://webapi.115.com/files/download?pickcode=${encodeURIComponent(fileId)}`, {
            headers: {
              Cookie: session.cookie,
              'User-Agent': UA_MAP[session.uaPreset],
              Referer: 'https://115.com/',
            },
            signal: AbortSignal.timeout(8000),
          });
          const dlJson = (await dlResp.json()) as { file_url?: string; msg?: string };
          if (!dlJson?.file_url) {
            throw new Error(dlJson?.msg || '获取 115 网盘直链失败，请检查 Cookie 是否具备下载权限');
          }
          downloadUrl = dlJson.file_url;
          extraHeaders.Cookie = session.cookie;
          extraHeaders['User-Agent'] = UA_MAP[session.uaPreset];
        } else {
          const dlResp = await fetch('https://proapi.115.com/open/ufile/downurl', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.token}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: `pick_code=${encodeURIComponent(fileId)}`,
            signal: AbortSignal.timeout(8000),
          });
          const dlJson = (await dlResp.json()) as { data?: Record<string, { url?: { url?: string } }>; message?: string };
          const first = dlJson?.data ? Object.values(dlJson.data)[0] : undefined;
          downloadUrl = first?.url?.url || '';
          if (!downloadUrl) throw new Error(dlJson?.message || '获取 115 OpenAPI 下载地址失败');
        }
      } else if (session.provider === 'aliyun') {
        const [driveId, rawFid] = fileId.split('::');
        if (!driveId || !rawFid) throw new Error('无效的阿里云盘文件标识');
        if (session.apiKind === 'web') {
          const dlResp = await fetch('https://api.aliyundrive.com/v2/file/get_download_url', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.token}`,
              'Content-Type': 'application/json',
              Referer: 'https://www.aliyundrive.com/',
            },
            body: JSON.stringify({ drive_id: driveId, file_id: rawFid }),
            signal: AbortSignal.timeout(8000),
          });
          const dlJson = (await dlResp.json()) as { url?: string; message?: string };
          if (!dlJson?.url) throw new Error(dlJson?.message || '获取阿里云盘下载直链失败');
          downloadUrl = dlJson.url;
          extraHeaders.Referer = 'https://www.aliyundrive.com/';
        } else {
          const dlResp = await fetch('https://openapi.alipan.com/adrive/v1.0/openFile/getDownloadUrl', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${session.token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ drive_id: driveId, file_id: rawFid }),
            signal: AbortSignal.timeout(8000),
          });
          const dlJson = (await dlResp.json()) as { url?: string; message?: string };
          if (!dlJson?.url) throw new Error(dlJson?.message || '获取阿里云盘下载直链失败');
          downloadUrl = dlJson.url;
        }
      } else if (session.provider === 'baidu') {
        if (session.mountMode !== 'token') {
          throw new Error('百度网盘 Cookie 模式暂不支持直链取流，请切换 OpenAPI Token 或 WebDAV 网关');
        }
        const metaUrl = `https://pan.baidu.com/rest/2.0/xpan/file?method=filemetas&fsids=${encodeURIComponent(`[${fileId}]`)}&dlink=1&access_token=${encodeURIComponent(session.token)}`;
        const metaResp = await fetch(metaUrl, { signal: AbortSignal.timeout(8000) });
        const metaJson = (await metaResp.json()) as { list?: Array<{ dlink?: string }>; errmsg?: string };
        const dlink = metaJson?.list?.[0]?.dlink;
        if (!dlink) throw new Error(metaJson?.errmsg || '获取百度网盘 dlink 失败');
        downloadUrl = `${dlink}&access_token=${encodeURIComponent(session.token)}`;
        extraHeaders['User-Agent'] = 'pan.baidu.com';
      } else if (session.provider === 'quark') {
        const dlResp = await fetch('https://drive-pc.quark.cn/1/clouddrive/file/download?pr=ucpro&fr=pc', {
          method: 'POST',
          headers: {
            Cookie: session.cookie,
            Referer: 'https://pan.quark.cn/',
            'User-Agent': UA_MAP[session.uaPreset],
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ fids: [fileId] }),
          signal: AbortSignal.timeout(8000),
        });
        const dlJson = (await dlResp.json()) as { data?: Array<{ download_url?: string }>; message?: string };
        downloadUrl = dlJson?.data?.[0]?.download_url || '';
        if (!downloadUrl) throw new Error(dlJson?.message || '获取夸克网盘下载链接失败');
        extraHeaders.Cookie = session.cookie;
        extraHeaders.Referer = 'https://pan.quark.cn/';
        extraHeaders['User-Agent'] = UA_MAP[session.uaPreset];
      } else if (session.provider === 'onedrive') {
        const dlResp = await fetch(
          `https://graph.microsoft.com/v1.0/me/drive/items/${encodeURIComponent(fileId)}?select=@microsoft.graph.downloadUrl`,
          { headers: { Authorization: `Bearer ${session.token}` }, signal: AbortSignal.timeout(8000) }
        );
        const dlJson = (await dlResp.json()) as { '@microsoft.graph.downloadUrl'?: string; error?: { message?: string } };
        downloadUrl = dlJson?.['@microsoft.graph.downloadUrl'] || '';
        if (!downloadUrl) throw new Error(dlJson?.error?.message || '获取 OneDrive 下载链接失败');
      } else if (session.provider === 'googledrive') {
        downloadUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
        extraHeaders.Authorization = `Bearer ${session.token}`;
      }

      const validated = validateExternalHttpUrl(downloadUrl);
      const upstream = await fetch(validated.href, { headers: extraHeaders });
      res.status(upstream.status);
      for (const hdr of ['content-type', 'content-length', 'content-range', 'accept-ranges']) {
        const val = upstream.headers.get(hdr);
        if (val) res.setHeader(hdr, val);
      }

      if (!upstream.body) {
        res.end();
        return;
      }
      const reader = upstream.body.getReader();
      req.on('close', () => {
        reader.cancel().catch(() => {});
      });
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        res.write(Buffer.from(value));
      }
      res.end();
    } catch (err) {
      if (!res.headersSent) {
        res.status(500).json({ error: err instanceof Error ? err.message : '网盘音频流代理失败' });
      }
    }
  });

  // ---------------- 公开歌词 API 集成 (LRCLIB / 网易云公开接口 / Lyrics.ovh) ----------------
  const LYRIC_PROVIDERS = [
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

  function toTimedLrcLines(rawText: string): { synced: boolean; lines: string[] } {
    const rawLines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const hasTimestamps = rawLines.some((l) => /^\[\d{1,2}:\d{2}/.test(l));
    if (hasTimestamps) {
      return {
        synced: true,
        lines: rawLines.filter((l) => /^\[\d{1,2}:\d{2}/.test(l)),
      };
    }
    // 纯文本按每 4 秒估算生成可读 LRC 行，方便用户继续上下滑动微调
    return {
      synced: false,
      lines: rawLines.slice(0, 80).map((text, idx) => {
        const t = idx * 4 + 2;
        const mm = String(Math.floor(t / 60)).padStart(2, '0');
        const ss = String(t % 60).padStart(2, '0');
        return `[${mm}:${ss}] ${text}`;
      }),
    };
  }

  function cleanTrackTerm(text: string): string {
    return text
      .replace(/\s*\([^)]*\)\s*/g, ' ')
      .replace(/\s*\[[^\]]*\]\s*/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  async function queryLrclib(title: string, artist: string) {
    const q = [title, artist].filter(Boolean).join(' ').trim();
    const url = `https://lrclib.net/api/search?q=${encodeURIComponent(q)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!r.ok) return null;
    const arr = (await r.json()) as Array<{
      trackName?: string;
      artistName?: string;
      syncedLyrics?: string;
      plainLyrics?: string;
    }>;
    if (!Array.isArray(arr) || arr.length === 0) return null;
    const best = arr.find((item) => item.syncedLyrics) ?? arr.find((item) => item.plainLyrics);
    if (!best) return null;
    const body = best.syncedLyrics || best.plainLyrics || '';
    if (!body.trim()) return null;
    const parsed = toTimedLrcLines(body);
    return {
      provider: 'lrclib',
      providerName: 'LRCLIB 开源同步歌词库',
      matchedTitle: best.trackName || title,
      matchedArtist: best.artistName || artist,
      ...parsed,
    };
  }

  async function queryNetease(title: string, artist: string) {
    const keyword = [title, artist].filter(Boolean).join(' ').trim();
    const searchUrl = `https://music.163.com/api/search/get?s=${encodeURIComponent(keyword)}&type=1&limit=3`;
    const sr = await fetch(searchUrl, {
      headers: {
        Referer: 'https://music.163.com/',
        'User-Agent': 'Mozilla/5.0',
      },
      signal: AbortSignal.timeout(4500),
    });
    if (!sr.ok) return null;
    const sJson = (await sr.json()) as {
      result?: { songs?: Array<{ id: number; name?: string; artists?: Array<{ name?: string }> }> };
    };
    const songs = sJson?.result?.songs ?? [];
    for (const song of songs) {
      const lyrUrl = `https://music.163.com/api/song/lyric?id=${song.id}&lv=1&tv=1`;
      const lr = await fetch(lyrUrl, {
        headers: { Referer: 'https://music.163.com/', 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(4500),
      });
      if (!lr.ok) continue;
      const lJson = (await lr.json()) as { lrc?: { lyric?: string } };
      const lrc = lJson?.lrc?.lyric;
      if (lrc && lrc.trim()) {
        const parsed = toTimedLrcLines(lrc);
        if (parsed.lines.length > 0) {
          return {
            provider: 'netease',
            providerName: '网易云音乐公开歌词接口',
            matchedTitle: song.name || title,
            matchedArtist: song.artists?.[0]?.name || artist,
            ...parsed,
          };
        }
      }
    }
    return null;
  }

  async function queryLyricsOvh(title: string, artist: string) {
    const cleanArtist = cleanTrackTerm(artist) || 'Various';
    const cleanTitle = cleanTrackTerm(title);
    if (!cleanTitle) return null;
    const url = `https://api.lyrics.ovh/v1/${encodeURIComponent(cleanArtist)}/${encodeURIComponent(cleanTitle)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(4500) });
    if (!r.ok) return null;
    const json = (await r.json()) as { lyrics?: string };
    if (!json?.lyrics || !json.lyrics.trim()) return null;
    const parsed = toTimedLrcLines(json.lyrics);
    return {
      provider: 'lyricsovh',
      providerName: 'Lyrics.ovh 公共歌词接口',
      matchedTitle: cleanTitle,
      matchedArtist: cleanArtist,
      ...parsed,
    };
  }

  app.get('/api/lyrics/providers', (_req, res) => {
    res.json({ providers: LYRIC_PROVIDERS });
  });

  app.get('/api/lyrics/search', async (req, res) => {
    const rawTitle = String(req.query.title ?? '').trim();
    const rawArtist = String(req.query.artist ?? '').trim();
    const provider = String(req.query.provider ?? 'auto').trim();

    if (!rawTitle) {
      res.status(400).json({ found: false, error: '请提供歌曲名称进行歌词匹配' });
      return;
    }

    const order =
      provider === 'auto'
        ? ['lrclib', 'netease', 'lyricsovh']
        : [provider, ...['lrclib', 'netease', 'lyricsovh'].filter((p) => p !== provider)];

    const tried: string[] = [];
    const titleVariants = Array.from(new Set([rawTitle, cleanTrackTerm(rawTitle)].filter(Boolean)));
    const artistVariants = Array.from(new Set([rawArtist, cleanTrackTerm(rawArtist)].filter(Boolean)));

    for (const pId of order) {
      tried.push(pId);
      try {
        for (const t of titleVariants) {
          const a = artistVariants[0] ?? '';
          let result = null;
          if (pId === 'lrclib') result = await queryLrclib(t, a);
          else if (pId === 'netease') result = await queryNetease(t, a);
          else if (pId === 'lyricsovh') result = await queryLyricsOvh(t, a);
          if (result && result.lines.length > 0) {
            res.json({ found: true, tried, ...result });
            return;
          }
        }
      } catch {
        // 单个公开源超时或网络波动时继续尝试下一公开接口
      }
    }

    res.json({
      found: false,
      tried,
      error: `未在公开歌词库中匹配到「${rawTitle}」，可尝试修改关键词（如：歌手 歌名）`,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MelodyOS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
