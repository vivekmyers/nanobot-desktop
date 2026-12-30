'use strict';
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { createInterface } = require('node:readline');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { gatewayURL, bundledURL, originMatches } = require('./connection');

app.setName('Nanobot Desktop');
process.umask(0o077);
const launcher = pathToFileURL(path.join(__dirname, 'launcher.html')).href;
let win, activeOrigin, local, quitting, navigating;

function showLauncher() {
  activeOrigin = null;
  if (win && !win.isDestroyed()) return win.loadURL(launcher);
}

async function openGateway(url) {
  if (navigating || !win || win.isDestroyed()) return { error: 'The window is not available.' };
  navigating = true;
  try {
    activeOrigin = url.origin;
    await win.loadURL(url.href);
    return {};
  } catch {
    try { await showLauncher(); } catch {}
    const error = 'Could not load the gateway. Check its URL, TLS certificate, and network connection, then try again.';
    if (win && !win.isDestroyed()) {
      await win.webContents.executeJavaScript(`document.querySelector('#status').textContent = ${JSON.stringify(error)}`).catch(() => {});
    }
    return { error };
  } finally { navigating = false; }
}

function launchBundled() {
  if (local) return local.ready;
  const runtime = app.isPackaged ? path.join(process.resourcesPath, 'gateway') : path.join(__dirname, 'build', 'gateway');
  const home = path.join(app.getPath('userData'), 'gateway');
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const env = { HOME: app.getPath('home'), PATH: '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin',
    LANG: 'en_US.UTF-8', NO_COLOR: '1', TERM: 'dumb' };
  const child = spawn(path.join(runtime, 'python', 'bin', 'python3.14'),
    ['-I', '-m', 'nanobot', '--home', home, 'webui', '--yes', '--no-open', '--no-dock'],
    { cwd: home, env, stdio: ['ignore', 'pipe', 'ignore'] });
  const attempt = { child };
  local = attempt;
  attempt.ready = new Promise((resolve, reject) => {
    let settled = false;
    const lines = createInterface({ input: child.stdout });
    const timer = setTimeout(() => {
      fail('The bundled gateway did not become ready in time.');
      child.kill('SIGINT');
    }, 45000);
    function fail(message) {
      clearTimeout(timer);
      if (!settled) { settled = true; reject(new Error(message)); }
    }
    child.once('error', (error) => {
      if (local === attempt) local = null;
      const code = /^[A-Z0-9_]+$/.test(error.code) ? ` (${error.code})` : '';
      fail(`The bundled runtime could not start${code}. Reinstall the app or rebuild the gateway.`);
    });
    child.once('exit', () => {
      if (local === attempt) local = null;
      fail('The bundled gateway exited before it was ready. Check the logs in Nanobot Desktop’s application data.');
    });
    lines.on('line', (line) => {
      if (settled) return;
      const url = bundledURL(line);
      if (!url) return;
      clearTimeout(timer);
      settled = true;
      resolve(url);
    });
  });
  return attempt.ready;
}

function fromLauncher(event) {
  return win && !win.isDestroyed() && event.sender === win.webContents &&
    event.senderFrame === event.sender.mainFrame && event.senderFrame.url === launcher && !activeOrigin;
}
ipcMain.handle('desktop:connect', async (event, value) => {
  if (!fromLauncher(event) || typeof value !== 'string' || value.length > 8192) return { error: 'Invalid request.' };
  try { return await openGateway(gatewayURL(value)); }
  catch (error) { return { error: error.message }; }
});
ipcMain.handle('desktop:local', async (event) => {
  if (!fromLauncher(event)) return { error: 'Invalid request.' };
  try {
    const url = await launchBundled();
    if (!fromLauncher(event) || quitting) return {};
    return await openGateway(url);
  } catch (error) {
    return { error: /^The bundled /.test(error.message) ? error.message :
      'Could not start the bundled gateway. Check the Nanobot Desktop application data folder.' };
  }
});

function createWindow() {
  win = new BrowserWindow({ width: 1160, height: 810, minWidth: 490, minHeight: 550,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true,
      contextIsolation: true, nodeIntegration: false, webviewTag: false } });
  const contents = win.webContents;
  contents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  contents.session.setPermissionCheckHandler(() => false);
  const guard = (event, details) => {
    const url = typeof details === 'string' ? details : details.url;
    if (!originMatches(url, activeOrigin)) event.preventDefault();
  };
  contents.on('will-navigate', guard);
  contents.on('will-redirect', guard);
  contents.setWindowOpenHandler(({ url }) => {
    try {
      const target = new URL(url);
      if ((target.protocol === 'https:' || target.protocol === 'http:') && !target.username && !target.password) {
        void shell.openExternal(target.href).catch(() => {});
      }
    } catch {}
    return { action: 'deny' };
  });
  win.once('closed', () => { win = null; });
  void showLauncher().catch(() => {});
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (win) { win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' },
      { label: 'File', submenu: [
        { label: 'New Session', accelerator: 'CmdOrCtrl+N', click: () => {
          if (!win?.isFocused() || !originMatches(win.webContents.getURL(), activeOrigin)) return;
          void win.webContents.executeJavaScript("window.dispatchEvent(new KeyboardEvent('keydown', {key:'O',code:'KeyO',shiftKey:true,metaKey:true,bubbles:true,cancelable:true}))").catch(() => {});
        } },
        { label: 'Gateway Chooser', accelerator: 'CmdOrCtrl+Shift+G', click: () => { void showLauncher()?.catch(() => {}); } },
        { type: 'separator' }, { role: 'close' },
      ] },
      { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
    ]));
    createWindow();
  });
  app.on('window-all-closed', () => app.quit());
  app.on('before-quit', (event) => {
    if (quitting || !local?.child.pid) return;
    event.preventDefault();
    quitting = true;
    const child = local.child;
    const deadline = setTimeout(() => { child.kill('SIGTERM'); app.quit(); }, 5500);
    child.once('exit', () => { clearTimeout(deadline); app.quit(); });
    child.kill('SIGINT');
  });
}
