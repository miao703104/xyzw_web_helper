// Electron 主进程入口（CommonJS，避免与 package.json "type": "module" 冲突）
const path = require('node:path');
const fs = require('node:fs');
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');
const { startLocalServer } = require('./local-server.cjs');

// ============ 便携化：将 userData 重定向到 exe 所在目录 ============
// 默认情况下 Electron 将 localStorage / IndexedDB / Cookies 写入 %APPDATA%\<appName>，
// 不便于“U 盘拷走即用”。重定向后数据会存在 exe 旁边的 xyzw-data 目录。
//
// 坑：electron-builder 的 portable target 双击后会自解压到 %TEMP%\<随机>\ 再运行，
// 此时 process.execPath 指向临时目录里的 electron.exe，退出后会被清理。
// 必须优先用 electron-builder 注入的 PORTABLE_EXECUTABLE_DIR（用户双击的原始 exe 所在目录）。
//
// 调用时机：必须在 app.whenReady() 之前，否则 Chromium 已按默认路径初始化。
if (app.isPackaged) {
  const portableDir = process.env.PORTABLE_EXECUTABLE_DIR;
  const baseDir = portableDir || path.dirname(process.execPath);
  const userDataDir = path.join(baseDir, 'xyzw-data');
  try {
    if (!fs.existsSync(userDataDir)) fs.mkdirSync(userDataDir, { recursive: true });
    app.setPath('userData', userDataDir);
    console.log('[main] userData redirected to:', userDataDir);
  } catch (e) {
    // exe 放在只读目录（如 C:\Program Files）时 mkdir 会失败，回退到默认 userData
    console.warn('[main] redirect userData failed, fallback to default:', e?.message);
  }
}
// ================================================================

// 开发模式：由 electron:dev 脚本设置 ELECTRON_DEV=1 + VITE_DEV_SERVER_URL
const isDev = process.env.ELECTRON_DEV === '1' && !app.isPackaged;
const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:3000';

// 固定端口候选列表：必须固定，否则每次启动 origin 变化会导致
// localStorage / IndexedDB 数据丢失（token、自定义任务等无法持久化）。
// 首选 34567，如果被其他程序占用则递增尝试。
const PREFERRED_PORTS = [34567, 34568, 34569, 34570, 34571, 34572, 34573, 34574, 34575, 34576];

let localServer = null;
let mainWindow = null;
let isCleaning = false;

// 单实例锁：避免多开时后启动的实例抢不到固定端口而 fallback 到另一个端口，
// 造成同一台机器上数据分裂。后启动的实例直接退出并聚焦已有窗口。
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function createMainWindow(loadUrl) {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    autoHideMenuBar: true,
    backgroundColor: '#1e1e2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      // 显式指定持久化分区，确保 localStorage/IndexedDB/Cookies 写入 userData
      partition: 'persist:xyzw-web-helper',
    },
  });

  // 外部链接用系统浏览器打开；本地服务链接允许应用内打开
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (
      url.startsWith('http://127.0.0.1:') ||
      url.startsWith('http://localhost:')
    ) {
      return { action: 'allow' };
    }
    if (url.startsWith('http:') || url.startsWith('https:')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });

  win.loadURL(loadUrl);
  if (isDev) win.webContents.openDevTools({ mode: 'detach' });
  mainWindow = win;
  win.on('closed', () => {
    if (mainWindow === win) mainWindow = null;
  });
  return win;
}

async function bootstrap() {
  // 未拿到单实例锁时，app.quit() 已发出；避免在退出过程中又启一个本地服务。
  if (!gotSingleInstanceLock) return;

  Menu.setApplicationMenu(null);

  let loadUrl;
  if (isDev) {
    loadUrl = devServerUrl;
  } else {
    const distDir = path.join(__dirname, '..', 'dist');
    localServer = await startLocalServer(distDir, {
      preferredPorts: PREFERRED_PORTS,
    });
    loadUrl = `http://127.0.0.1:${localServer.port}/`;
    console.log(`[main] local server listening on ${loadUrl}`);
  }

  createMainWindow(loadUrl);
}

app.whenReady().then(() => {
  bootstrap().catch(async (err) => {
    console.error('[main] bootstrap failed:', err);
    dialog.showErrorBox(
      'XYZW Web Helper 启动失败',
      String(err?.stack || err?.message || err),
    );
    await cleanup();
    app.exit(1);
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      if (localServer) {
        createMainWindow(`http://127.0.0.1:${localServer.port}/`);
      } else if (isDev) {
        createMainWindow(devServerUrl);
      }
    }
  });
});

async function cleanup() {
  if (isCleaning) return;
  isCleaning = true;
  if (localServer) {
    try {
      await localServer.close();
    } catch (e) {
      console.warn('[main] local server close error:', e?.message);
    }
    localServer = null;
  }
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', (e) => {
  if (localServer && !isCleaning) {
    e.preventDefault();
    cleanup().finally(() => app.quit());
  }
});
