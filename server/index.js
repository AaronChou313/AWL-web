#!/usr/bin/env node
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { StudyStore, TOTAL_WORDS, APP_VERSION } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';

const store = new StudyStore({
  wordsFile: path.join(DATA, 'words.json'),
  progressFile: path.join(DATA, 'progress.json'),
});

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

function securityHeaders(extra = {}) {
  return {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'SAMEORIGIN',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Content-Security-Policy': [
      "default-src 'self'",
      "img-src 'self' data: blob:",
      "style-src 'self' 'unsafe-inline'",
      "script-src 'self'",
      "connect-src 'self'",
      "font-src 'self' data:",
      "media-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "frame-ancestors 'self'",
    ].join('; '),
    ...extra,
  };
}

function sendJson(res, status, payload, { gzip = true, head = false } = {}) {
  const body = Buffer.from(JSON.stringify(payload));
  const headers = {
    ...securityHeaders(),
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, max-age=0',
  };
  const accept = String(res.req?.headers['accept-encoding'] || '');
  if (gzip && body.length > 1200 && /\bgzip\b/.test(accept)) {
    const zipped = zlib.gzipSync(body, { level: 6 });
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = zipped.length;
    headers.Vary = 'Accept-Encoding';
    res.writeHead(status, headers);
    if (!head) res.end(zipped);
    else res.end();
    return;
  }
  headers['Content-Length'] = body.length;
  headers.Vary = 'Accept-Encoding';
  res.writeHead(status, headers);
  if (!head) res.end(body);
  else res.end();
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('请求体过大'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('JSON 格式错误'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function apiError(res, err) {
  const status = err.status || 500;
  if (status >= 500) console.error('[api]', err);
  const payload = { error: err.message || '服务器错误' };
  if (err.expectedWordId != null) payload.expectedWordId = err.expectedWordId;
  sendJson(res, status, payload);
}

function networkInfo(req) {
  const port = PORT;
  const out = [];
  for (const [name, addrs] of Object.entries(os.networkInterfaces())) {
    for (const a of addrs || []) {
      if (a.family !== 'IPv4' || a.internal) continue;
      if (a.address.startsWith('169.254.') || a.address.startsWith('198.18.')) continue;
      if (/^(bridge|vmnet|docker|veth)/i.test(name)) continue;
      if (/^utun/i.test(name) && !a.address.startsWith('100.')) continue;
      out.push({
        name,
        address: a.address,
        url: `http://${a.address}:${port}`,
        kind: a.address.startsWith('100.') ? 'tailscale' : a.address.startsWith('192.168.') || a.address.startsWith('10.') || /^172\.(1[6-9]|2\d|3[01])\./.test(a.address) ? 'lan' : 'other',
      });
    }
  }
  const seen = new Set();
  const addresses = out.filter((x) => {
    if (seen.has(x.address)) return false;
    seen.add(x.address);
    return true;
  });
  addresses.sort((a, b) => (a.kind === 'lan' ? -1 : b.kind === 'lan' ? 1 : 0));
  const host = String(req.headers.host || '').split(':')[0];
  return {
    port,
    hostname: os.hostname().replace(/\.local$/i, ''),
    lan: addresses.filter((x) => x.kind === 'lan'),
    tailscale: addresses.filter((x) => x.kind === 'tailscale'),
    addresses,
    current: host ? `http://${host}:${port}` : null,
  };
}

function stateResponse(result = {}) {
  return {
    ...result,
    serverTime: Date.now(),
  };
}

const server = http.createServer(async (req, res) => {
  const started = Date.now();
  const method = req.method || 'GET';
  let url;
  try {
    url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  } catch {
    return sendJson(res, 400, { error: '无效的 URL' });
  }
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return sendJson(res, 400, { error: '无效的路径' });
  }

  if (method === 'OPTIONS') {
    res.writeHead(204, securityHeaders({ Allow: 'GET,POST,HEAD,OPTIONS' }));
    return res.end();
  }

  if (pathname.startsWith('/api/')) {
    try {
      if (method === 'GET' && pathname === '/api/health') {
        return sendJson(res, 200, {
          ok: true,
          app: 'AWL 570',
          version: APP_VERSION,
          words: store.wordCount,
          uptime: Math.round(process.uptime()),
          time: new Date().toISOString(),
        });
      }
      if (method === 'GET' && pathname === '/api/bootstrap') {
        return sendJson(res, 200, {
          ...store.bootstrap(),
          network: networkInfo(req),
          totalWords: TOTAL_WORDS,
        });
      }
      if (method === 'GET' && pathname === '/api/network') {
        return sendJson(res, 200, networkInfo(req));
      }
      if (method === 'GET' && pathname === '/api/next') {
        return sendJson(res, 200, {
          next: store.getNext(),
          stats: store.stats(),
          serverTime: Date.now(),
        });
      }
      if (method === 'GET' && pathname === '/api/export') {
        const payload = store.exportData();
        const body = Buffer.from(JSON.stringify(payload, null, 2));
        res.writeHead(200, securityHeaders({
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="awl-570-progress-${new Date().toISOString().slice(0, 10)}.json"`,
          'Content-Length': body.length,
          'Cache-Control': 'no-store',
        }));
        return res.end(body);
      }

      if (method === 'POST' && pathname === '/api/sieve/decide') {
        const body = await readBody(req);
        const result = store.decide(body.wordId, Boolean(body.known), {
          revealed: Boolean(body.revealed),
        });
        return sendJson(res, 200, stateResponse(result));
      }

      if (method === 'POST' && pathname === '/api/sieve/next-round') {
        const result = store.startNextRound();
        return sendJson(res, 200, stateResponse(result));
      }

      if (method === 'POST' && pathname === '/api/sieve/undo') {
        const result = store.undoLast();
        return sendJson(res, 200, stateResponse(result));
      }

      if (method === 'POST' && pathname === '/api/sieve/restart') {
        const result = store.restartCycle();
        return sendJson(res, 200, stateResponse(result));
      }

      if (method === 'POST' && pathname === '/api/favorite') {
        const body = await readBody(req);
        const wordMeta = store.setFavorite(body.wordId, body.favorite);
        return sendJson(res, 200, { wordMeta, stats: store.stats(), serverTime: Date.now() });
      }

      if (method === 'POST' && pathname === '/api/settings') {
        const body = await readBody(req);
        const settings = store.setSettings(body);
        return sendJson(res, 200, { settings, stats: store.stats(), serverTime: Date.now() });
      }

      if (method === 'POST' && pathname === '/api/reset') {
        const body = await readBody(req);
        const scope = ['all', 'progress', 'word'].includes(body.scope) ? body.scope : 'progress';
        const result = store.reset(scope, body.wordId);
        return sendJson(res, 200, stateResponse(result));
      }

      return sendJson(res, 404, { error: 'API 不存在' });
    } catch (err) {
      return apiError(res, err);
    }
  }

  if (method !== 'GET' && method !== 'HEAD') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  let filePath = path.join(PUBLIC, pathname === '/' ? 'index.html' : pathname);
  const resolved = path.resolve(filePath);
  if (!(resolved === PUBLIC || resolved.startsWith(PUBLIC + path.sep))) {
    return sendJson(res, 403, { error: 'Forbidden' });
  }

  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    stat = null;
  }

  // SPA fallback for app routes such as /study or /browse.
  if (!stat || !stat.isFile()) {
    if (path.extname(pathname)) return sendJson(res, 404, { error: 'Not found' });
    filePath = path.join(PUBLIC, 'index.html');
    try {
      stat = fs.statSync(filePath);
    } catch {
      return sendJson(res, 503, { error: '前端尚未构建，请先运行 npm run data' });
    }
  }

  const ext = path.extname(filePath).toLowerCase();
  const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, securityHeaders({ ETag: etag, 'Cache-Control': 'no-cache' }));
    return res.end();
  }

  const isHtml = ext === '.html';
  const headers = securityHeaders({
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
    ETag: etag,
    'Last-Modified': stat.mtime.toUTCString(),
  });

  res.writeHead(200, headers);
  if (method === 'HEAD') return res.end();
  const stream = fs.createReadStream(filePath);
  stream.on('error', () => res.destroy());
  stream.pipe(res);
  if (Date.now() - started > 2000) console.warn(`[slow] ${pathname}`);
});

server.keepAliveTimeout = 65000;
server.headersTimeout = 70000;

server.listen(PORT, HOST, () => {
  const nets = networkInfo({ headers: {} });
  console.log(`AWL 570 running at http://localhost:${PORT}`);
  for (const a of nets.addresses) console.log(`  ${a.kind.padEnd(9)} ${a.url}`);
  console.log(`  data: ${path.join(DATA, 'progress.json')}`);
});

let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[server] ${signal}, saving progress…`);
  try {
    store.saveNow();
  } catch (err) {
    console.error('[server] save on shutdown failed:', err.message);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  console.error('[server] uncaught exception:', err);
  try {
    store.saveNow();
  } catch {}
  server.close(() => process.exit(1));
  setTimeout(() => process.exit(1), 1500).unref();
});
process.on('unhandledRejection', (err) => console.error('[server] unhandled rejection:', err));
