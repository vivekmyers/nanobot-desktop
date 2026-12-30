'use strict';
// Runs the packaged app with disposable browser profiles. No provider account required.
const { spawn, execFileSync } = require('node:child_process');
const { createServer } = require('node:http');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(fn, label, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { const value = await fn(); if (value) return value; } catch {}
    await sleep(200);
  }
  throw new Error(`Timed out: ${label}`);
}
async function probe(executable, profile, check) {
  const child = spawn(executable, [`--user-data-dir=${profile}`, '--remote-debugging-port=0'],
    { stdio: ['ignore', 'ignore', 'pipe'] });
  let port, socket;
  const closed = new Promise((resolve) => { child.once('exit', resolve); child.once('error', resolve); });
  child.stderr.on('data', (data) => { port ||= data.toString().match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1]; });
  try {
    const devPort = await until(() => port, 'packaged Electron DevTools');
    const target = await until(async () => (await (await fetch(`http://127.0.0.1:${devPort}/json/list`)).json())
      .find((entry) => entry.type === 'page' && entry.url.endsWith('/launcher.html')), 'the gateway chooser');
    socket = new WebSocket(target.webSocketDebuggerUrl);
    await until(() => socket.readyState === WebSocket.OPEN, 'test socket');
    let id = 0;
    const pending = new Map();
    socket.onmessage = ({ data }) => {
      const msg = JSON.parse(data);
      if (pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    };
    function send(method, params) {
      return new Promise((resolve, reject) => {
        const key = ++id;
        const timer = setTimeout(() => { pending.delete(key); reject(new Error('DevTools response timeout')); }, 2000);
        pending.set(key, (message) => { clearTimeout(timer); message.error ? reject(new Error(method)) : resolve(message.result); });
        socket.send(JSON.stringify({ id: key, method, params }));
      });
    }
    async function evaluate(expression) {
      return (await send('Runtime.evaluate', { expression, returnByValue: true })).result.value;
    }
    await until(() => evaluate('typeof desktop === "object" && typeof document.querySelector("#local")?.onclick === "function"'), 'private launcher bridge and click handlers');
    await check(evaluate, send);
    void send('Browser.close').catch(() => {});
    await until(() => child.exitCode !== null || child.signalCode, 'clean app exit', 15000);
    assert.equal(child.exitCode, 0);
  } finally {
    socket?.close();
    if (child.exitCode === null && !child.signalCode) child.kill('SIGKILL');
    await closed;
  }
}
async function main() {
  const temp = mkdtempSync(path.join(tmpdir(), 'nanobot-desktop-smoke-'));
  const server = createServer((_req, res) => res.end('<title>Existing gateway fixture</title>'));
  try {
    let executable = process.argv[2];
    if (executable.endsWith('.zip')) {
      execFileSync('ditto', ['-x', '-k', executable, temp]);
      executable = path.join(temp, 'Nanobot Desktop.app', 'Contents', 'MacOS', 'Nanobot Desktop');
    }
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const url = `http://127.0.0.1:${server.address().port}/`;
    await probe(executable, path.join(temp, 'remote-profile'), async (evaluate) => {
      await evaluate(`document.querySelector('#url').value=${JSON.stringify(url)}; document.querySelector('#connect').requestSubmit();`);
      await until(() => evaluate('document.title === "Existing gateway fixture" && typeof desktop === "undefined"'), 'existing gateway navigation without desktop APIs');
    });
    assert.equal((await fetch(url)).status, 200);
    console.log('PASS: connects to an existing WebUI endpoint without granting desktop APIs or stopping the endpoint');
    let origin;
    await probe(executable, path.join(temp, 'local-profile'), async (evaluate) => {
      await evaluate("document.querySelector('#local').click()");
      try {
        origin = await until(() => evaluate('location.origin.startsWith("http://127.0.0.1:") && location.origin'), 'bundled Nanobot WebUI', 50000);
      } catch (error) {
        throw new Error(`${error.message}; chooser status: ${(await evaluate('document.querySelector("#status")?.textContent')) || '(empty)'}`);
      }
      await until(() => evaluate('!location.hash.includes("bootstrapSecret") && !!document.querySelector("[data-workspace-topbar]")'), 'authenticated WebUI');
    });
    await until(async () => { try { await fetch(origin); return false; } catch { return true; } }, 'bundled gateway shutdown', 15000);
    console.log('PASS: extracted app starts its bundled gateway, signs in, and releases it on quit');
  } finally {
    server.close();
    rmSync(temp, { recursive: true, force: true });
  }
}
main().catch((error) => { console.error(error.message); process.exitCode = 1; });
