// A minimal Chrome DevTools driver on Node's built-in WebSocket:
// launch the headless shell, talk to one page, evaluate JS, click,
// press keys, grab screenshots, and hear about console errors.
// No dependencies, no playwright: the shell is already on disk.

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

export const CHROME =
  process.env.CHROME_BIN ||
  `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`;

export function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getJson(url) {
  for (let i = 0; i < 50; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // Not up yet.
    }
    await sleep(200);
  }
  throw new Error(`DevTools did not answer at ${url}`);
}

export async function launchChrome(port, url = 'about:blank') {
  if (!existsSync(CHROME)) throw new Error(`Chrome headless shell not found at ${CHROME}`);
  const child = spawn(
    CHROME,
    [
      '--headless',
      '--disable-gpu',
      '--no-sandbox',
      `--remote-debugging-port=${port}`,
      '--window-size=1280,480',
      '--hide-scrollbars',
      url,
    ],
    { stdio: 'ignore' },
  );
  const version = await getJson(`http://127.0.0.1:${port}/json/version`);
  return { child, version };
}

export async function connectPage(port, url) {
  const targets = await getJson(`http://127.0.0.1:${port}/json/list`);
  let page = targets.find((t) => t.type === 'page');
  if (!page) throw new Error('no page target');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  const client = {
    ws,
    send(method, params = {}) {
      const mid = ++id;
      return new Promise((resolve, reject) => {
        pending.set(mid, { resolve, reject });
        ws.send(JSON.stringify({ id: mid, method, params }));
      });
    },
    on(fn) {
      listeners.push(fn);
    },
    async close() {
      ws.close();
    },
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const fn of listeners) fn(msg);
    }
  };
  await client.send('Runtime.enable');
  await client.send('Page.enable');
  await client.send('Log.enable');
  if (url) {
    await client.send('Page.navigate', { url });
    await sleep(800);
  }
  return client;
}

export async function evaluate(client, expression) {
  const res = await client.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.exceptionDetails) {
    throw new Error(`evaluate failed: ${res.exceptionDetails.text} ${res.exceptionDetails.exception?.description || ''}`);
  }
  return res.result.value;
}

export async function click(client, x, y) {
  await client.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await client.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}

const KEY_CODES = {
  '1': 'Digit1', '2': 'Digit2', '3': 'Digit3', '4': 'Digit4', '5': 'Digit5',
  b: 'KeyB', B: 'KeyB', h: 'KeyH', H: 'KeyH', u: 'KeyU', U: 'KeyU',
  m: 'KeyM', M: 'KeyM', r: 'KeyR', R: 'KeyR', ' ': 'Space',
  ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', Escape: 'Escape',
};

export async function pressKey(client, key) {
  const code = KEY_CODES[key] || key;
  const params = { type: 'keyDown', key, code, windowsVirtualKeyCode: key === ' ' ? 32 : 0 };
  await client.send('Input.dispatchKeyEvent', params);
  await client.send('Input.dispatchKeyEvent', { ...params, type: 'keyUp' });
  await sleep(120);
}

export async function screenshot(client, path) {
  const { data } = await client.send('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
  const { writeFileSync } = await import('node:fs');
  writeFileSync(path, Buffer.from(data, 'base64'));
}

export async function waitFor(client, predicate, timeoutMs = 30000, pollMs = 250) {
  const deadline = Date.now() + timeoutMs;
  let last;
  while (Date.now() < deadline) {
    last = await evaluate(client, `(${predicate})()`);
    if (last) return last;
    await sleep(pollMs);
  }
  throw new Error(`waitFor timed out after ${timeoutMs}ms; last value: ${JSON.stringify(last)}`);
}
