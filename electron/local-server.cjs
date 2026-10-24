// Electron 内置本地服务：
// 1) 静态托管打包后的 dist/ 目录，让渲染进程通过 http://127.0.0.1:<port> 加载页面（同源、无 CORS）；
//    服务监听 0.0.0.0，同一局域网设备（手机浏览器等）也可通过 http://<本机IP>:<port> 访问
// 2) 转发 /api/weixin、/api/weixin-long、/api/hortor、/api/hortor-ucenter 到目标域，等效于根目录 worker.js 与 vite proxy 的能力
// 3) 通用 /api/proxy?url=xxx 兜底转发
// 仅使用 Node 内置模块，不引入额外依赖
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.cjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
};

// 与 worker.js / vite.config.js proxy 保持一致
const PROXIES = [
  {
    prefix: '/api/weixin-long',
    target: 'https://long.open.weixin.qq.com',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 7.0; Mi-4c Build/NRD90M; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/53.0.2785.49 Mobile MQQBrowser/6.2 TBS/043632 Safari/537.36 MicroMessenger/6.6.1.1220(0x26060135) NetType/WIFI Language/zh_CN',
      Accept: '*/*',
      Referer: 'https://open.weixin.qq.com/',
    },
  },
  {
    prefix: '/api/weixin',
    target: 'https://open.weixin.qq.com',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 7.0; Mi-4c Build/NRD90M; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/53.0.2785.49 Mobile MQQBrowser/6.2 TBS/043632 Safari/537.36 MicroMessenger/6.6.1.1220(0x26060135) NetType/WIFI Language/zh_CN',
      Accept:
        'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      Referer: 'https://open.weixin.qq.com/',
    },
  },
  {
    prefix: '/api/hortor',
    target: 'https://comb-platform.hortorgames.com',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Linux; Android 12; 23117RK66C Build/V417IR; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/95.0.4638.74 Mobile Safari/537.36',
      Accept: '*/*',
      Host: 'comb-platform.hortorgames.com',
      Connection: 'keep-alive',
      'Content-Type': 'text/plain; charset=utf-8',
      Origin: 'https://open.weixin.qq.com',
      Referer: 'https://open.weixin.qq.com/',
    },
  },
  {
    prefix: '/api/hortor-ucenter',
    target: 'https://comb-platform.hortorgames.com',
    pathPrefix: '/ucenter',
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/133.0.0.0 Safari/537.36 MicroMessenger/7.0.20.1781(0x6700143B) NetType/WIFI MiniProgramEnv/Windows WindowsWechat/WMPF WindowsWechat(0x63090a13) UnifiedPCWindowsWechat(0xf2541a1e) UOS/11.1/FromLBWK',
      Accept: '*/*',
      Host: 'ucenter-app-server.hortorgames.com',
      Origin: 'https://sxyzw.hortornet.com',
      Referer: 'https://sxyzw.hortornet.com/',
      'Content-Type': 'application/json',
    },
  },
].sort((a, b) => b.prefix.length - a.prefix.length);

// 需要屏蔽的上游响应头（避免浏览器策略干扰本地页面）
const HOP_BY_HOP = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-security-policy',
  'content-security-policy-report-only',
  'x-frame-options',
  'strict-transport-security',
]);

function forward(targetUrlStr, clientReq, overrideHeaders) {
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrlStr);
    const lib = u.protocol === 'https:' ? https : http;

    const headers = { ...overrideHeaders };
    // 保留客户端已发的 content-type / content-length（若代理配置未强制指定）
    const lowerMap = new Map(
      Object.keys(headers).map((k) => [k.toLowerCase(), k]),
    );
    if (clientReq.headers['content-type'] && !lowerMap.has('content-type')) {
      headers['Content-Type'] = clientReq.headers['content-type'];
    }
    if (clientReq.headers['content-length'] && !lowerMap.has('content-length')) {
      headers['Content-Length'] = clientReq.headers['content-length'];
    }
    if (clientReq.headers['accept'] && !lowerMap.has('accept')) {
      headers['Accept'] = clientReq.headers['accept'];
    }

    const opts = {
      method: clientReq.method,
      hostname: u.hostname,
      port: u.port || (u.protocol === 'https:' ? 443 : 80),
      path: (u.pathname || '/') + (u.search || ''),
      headers,
    };

    const upstream = lib.request(opts, (upRes) => resolve(upRes));
    upstream.on('error', reject);
    upstream.setTimeout(30000, () => {
      upstream.destroy(new Error('upstream timeout'));
    });
    clientReq.pipe(upstream);
  });
}

function pipeUpstream(upRes, res) {
  const headers = {};
  for (const [k, v] of Object.entries(upRes.headers)) {
    if (!HOP_BY_HOP.has(k.toLowerCase())) headers[k] = v;
  }
  headers['Access-Control-Allow-Origin'] = '*';
  res.writeHead(upRes.statusCode || 200, headers);
  upRes.pipe(res);
}

function sendJson(res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Access-Control-Allow-Origin': '*',
  });
  res.end(body);
}

function serveStatic(res, distDir, urlPathname) {
  let pathname;
  try {
    pathname = decodeURIComponent(urlPathname);
  } catch {
    pathname = urlPathname;
  }
  if (pathname === '/' || pathname === '') pathname = '/index.html';

  // 规范化并防止目录穿越
  const normalized = path.posix.normalize(pathname).replace(/^\/+/, '');
  const filePath = path.join(distDir, normalized);
  if (!filePath.startsWith(distDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  const sendFile = (fp) => {
    const ext = path.extname(fp).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'no-cache');
    fs.createReadStream(fp)
      .on('error', () => {
        if (!res.headersSent) res.writeHead(404);
        res.end('Not Found');
      })
      .pipe(res);
  };

  fs.stat(filePath, (err, stat) => {
    if (!err && stat.isFile()) {
      sendFile(filePath);
      return;
    }
    // SPA fallback：找不到的路径都返回 index.html，让前端路由处理
    const indexPath = path.join(distDir, 'index.html');
    fs.stat(indexPath, (err2, stat2) => {
      if (!err2 && stat2.isFile()) {
        sendFile(indexPath);
      } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('dist/index.html not found. Run `pnpm run electron:build` first.');
      }
    });
  });
}

/**
 * 启动本地 HTTP 服务
 * @param {string} distDir 打包产物目录绝对路径
 * @param {{preferredPorts?: number[]}} [options]
 *   preferredPorts: 按顺序尝试的固定端口列表。必须固定端口，否则
 *   origin 变化会导致 localStorage / IndexedDB 数据丢失。
 *   缺省使用端口 0（系统分配），仅用于开发调试。
 * @returns {Promise<{port:number, close:()=>Promise<void>}>}
 */
function startLocalServer(distDir, options = {}) {
  const { preferredPorts = [0] } = options;

  if (!fs.existsSync(distDir)) {
    return Promise.reject(new Error(`dist directory not found: ${distDir}`));
  }

  const server = http.createServer(createRequestHandler(distDir));

  // 按顺序尝试候选端口；端口被占用（EADDRINUSE）则试下一个，
  // 全部占用则报错退出（main.cjs 现仅固定 34567，不会静默换端口）
  const tryListen = (index) =>
    new Promise((resolve, reject) => {
      if (index >= preferredPorts.length) {
        reject(
          new Error(
            `端口 ${preferredPorts.join(', ')} 被其他程序占用，无法启动本地服务。` +
              `请关闭占用进程后重新启动（可用命令查看：netstat -ano | findstr :${preferredPorts[0]}）。`,
          ),
        );
        return;
      }
      const port = preferredPorts[index];
      const onError = (err) => {
        server.removeListener('error', onError);
        if (err && err.code === 'EADDRINUSE') {
          resolve(tryListen(index + 1));
        } else {
          reject(err);
        }
      };
      server.once('error', onError);
      // 监听 0.0.0.0：除本机 127.0.0.1 外，同一局域网的设备（如手机浏览器）
      // 也可通过 http://<本机IP>:<port> 访问；桌面窗口仍使用 127.0.0.1 加载。
      server.listen(port, '0.0.0.0', () => {
        server.removeListener('error', onError);
        resolve(server.address().port);
      });
    });

  return tryListen(0).then((actualPort) => ({
    port: actualPort,
    close: () =>
      new Promise((r) => {
        server.closeAllConnections?.();
        server.close(() => r());
      }),
  }));
}

function createRequestHandler(distDir) {
  return async function handle(req, res) {
      try {
        const parsed = new URL(req.url, 'http://127.0.0.1');
        const pathname = parsed.pathname;

        // CORS 预检
        if (req.method === 'OPTIONS') {
          res.writeHead(204, {
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
            'Access-Control-Allow-Headers': '*',
            'Access-Control-Max-Age': '86400',
          });
          res.end();
          return;
        }

        // 通用代理：/api/proxy?url=<encoded>
        if (pathname === '/api/proxy') {
          const target = parsed.searchParams.get('url');
          if (!target) {
            sendJson(res, 400, { error: 'missing url query' });
            return;
          }
          if (!/^https?:\/\//i.test(target)) {
            sendJson(res, 400, { error: 'url must be http(s)' });
            return;
          }
          try {
            const upRes = await forward(target, req, {
              'User-Agent':
                req.headers['user-agent'] ||
                'Mozilla/5.0 (XYZW-Web-Helper-Electron)',
            });
            pipeUpstream(upRes, res);
          } catch (e) {
            sendJson(res, 502, { error: e.message });
          }
          return;
        }

        // 前缀代理
        const proxy = PROXIES.find((p) => pathname.startsWith(p.prefix));
        if (proxy) {
          const target = new URL(proxy.target);
          const rest = pathname.slice(proxy.prefix.length);
          // pathPrefix：需要像 vite rewrite 那样为重写后的路径补前缀（如 /api/hortor-ucenter → /ucenter/...）
          target.pathname = (proxy.pathPrefix || '') + (rest || '/');
          target.search = parsed.search;
          try {
            const upRes = await forward(target.toString(), req, proxy.headers);
            pipeUpstream(upRes, res);
          } catch (e) {
            sendJson(res, 502, { error: e.message });
          }
          return;
        }

        // 健康检查（便于调试）
        if (pathname === '/__electron_health') {
          sendJson(res, 200, { ok: true, ts: Date.now() });
          return;
        }

        // 静态资源
        serveStatic(res, distDir, pathname);
      } catch (err) {
        if (!res.headersSent) {
          sendJson(res, 500, { error: err.message });
        } else {
          try {
            res.end();
          } catch {}
        }
      }
  };
}

module.exports = { startLocalServer };
