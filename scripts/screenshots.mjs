// Takes the README screenshots by driving a real (headless) Chrome against the
// production build, and verifies on the way that every tool works:
//   - real sample files are generated locally (nothing is downloaded),
//   - each tool is used like a person would use it,
//   - downloaded results are checked (valid PDF / image signatures),
//   - all network requests and console errors are recorded.
//
// Usage:  npm run build && npm run screenshots
// Chrome: set CHROME_PATH if Chrome is not in the default macOS location.
//
// Everything stays inside the project: samples, downloads and the temporary
// Chrome profile live in .screenshots-tmp/ (git-ignored).

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = join(root, '.screenshots-tmp');
const samples = join(tmp, 'samples');
const downloads = join(tmp, 'downloads');
const profile = join(tmp, 'chrome-profile');
const outDir = join(root, 'docs', 'screenshots');
const PORT = 4180;
const DEBUG_PORT = 9333;
const ORIGIN = `http://127.0.0.1:${PORT}`;
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ------------------------------------------------------------------ */
/* Sample files                                                        */
/* ------------------------------------------------------------------ */

function encodePng(width, height, pixel) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const row = y * (width * 4 + 1);
    raw[row] = 0;
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = pixel(x, y);
      raw.set([r, g, b, a], row + 1 + x * 4);
    }
  }
  const chunk = (type, data) => {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body));
    return Buffer.concat([length, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const clamp = (v) => Math.max(0, Math.min(255, Math.round(v)));
let seed = 7;
const noise = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return (seed / 0x7fffffff - 0.5) * 18;
};

/** A photo-like landscape (with grain, so lossy compression shows real savings). */
function landscape(width, height) {
  return encodePng(width, height, (x, y) => {
    const t = y / height;
    let r = 255 - 90 * t;
    let g = 200 - 40 * t;
    let b = 150 + 60 * t;
    const sun = Math.hypot(x - width * 0.72, y - height * 0.32);
    if (sun < height * 0.13) [r, g, b] = [255, 214, 120];
    const hill1 = height * (0.62 + 0.06 * Math.sin(x / 90));
    const hill2 = height * (0.75 + 0.05 * Math.sin(x / 55 + 1));
    if (y > hill1) [r, g, b] = [120 - 30 * t, 190 - 40 * t, 160 - 30 * t];
    if (y > hill2) [r, g, b] = [70, 130 - 30 * t, 110 - 20 * t];
    const n = noise();
    return [clamp(r + n), clamp(g + n), clamp(b + n), 255];
  });
}

/** A round sticker with a transparent background. */
function sticker(size) {
  return encodePng(size, size, (x, y) => {
    const d = Math.hypot(x - size / 2, y - size / 2) / (size / 2);
    if (d > 0.92) return [0, 0, 0, 0];
    if (d > 0.84) return [31, 31, 31, 255];
    const stripe = Math.floor((x + y) / (size / 8)) % 2 === 0;
    return stripe ? [255, 143, 163, 255] : [255, 214, 165, 255];
  });
}

async function makePdf(title, pages, { size = [595, 842], rotateLast = false, image } = {}) {
  const doc = await PDFDocument.create();
  doc.setTitle(title);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const embedded = image ? await doc.embedPng(image) : null;
  const colors = [rgb(0.72, 0.88, 0.82), rgb(1, 0.84, 0.65), rgb(1, 0.56, 0.64)];
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage(size);
    const [w, h] = size;
    page.drawRectangle({ x: 40, y: h - 140, width: w - 80, height: 90, color: colors[i % 3], borderColor: rgb(0.12, 0.12, 0.12), borderWidth: 2 });
    page.drawText(`${title}`, { x: 60, y: h - 95, size: 26, font: bold, color: rgb(0.12, 0.12, 0.12) });
    page.drawText(`Page ${i + 1} of ${pages}`, { x: 60, y: h - 125, size: 13, font });
    if (embedded) {
      page.drawImage(embedded, { x: 40, y: 120, width: w - 80, height: (w - 80) * (embedded.height / embedded.width) });
    } else {
      for (let line = 0; line < 22; line++) {
        page.drawText('Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.', { x: 60, y: h - 190 - line * 22, size: 11, font, color: rgb(0.3, 0.3, 0.3) });
      }
    }
    if (rotateLast && i === pages - 1) page.setRotation(degrees(90));
  }
  return Buffer.from(await doc.save());
}

async function createSamples() {
  mkdirSync(samples, { recursive: true });
  const photo = landscape(1600, 1000);
  writeFileSync(join(samples, 'holiday-photo.png'), photo);
  writeFileSync(join(samples, 'sticker.png'), sticker(700));
  writeFileSync(join(samples, 'annual-report.pdf'), await makePdf('Annual Report 2026', 5));
  writeFileSync(join(samples, 'invoice.pdf'), await makePdf('Invoice #1042', 1));
  writeFileSync(join(samples, 'contract.pdf'), await makePdf('Service Contract', 3, { rotateLast: true }));
  writeFileSync(join(samples, 'scanned-brochure.pdf'), await makePdf('Scanned Brochure', 3, { image: photo }));
  writeFileSync(join(samples, 'not-really.pdf'), 'This is a text file pretending to be a PDF.');
}

/* ------------------------------------------------------------------ */
/* Minimal Chrome DevTools Protocol client                             */
/* ------------------------------------------------------------------ */

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(`${message.error.message}`));
      else resolve(message.result);
    } else if (message.method) {
      for (const listener of listeners) listener(message);
    }
  };
  return {
    send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const messageId = ++id;
        pending.set(messageId, { resolve, reject });
        ws.send(JSON.stringify({ id: messageId, method, params }));
      });
    },
    on(listener) {
      listeners.push(listener);
    },
    close() {
      ws.close();
    },
  };
}

async function waitForHttp(url, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const response = await fetch(url);
      if (response.ok) return response;
    } catch {
      // not up yet
    }
    await sleep(200);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */

const report = { checks: [], externalRequests: [], nonGetRequests: [], consoleErrors: [] };
const check = (name, ok, detail = '') => {
  report.checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

async function main() {
  if (!existsSync(join(root, 'dist', 'index.html'))) throw new Error('Run "npm run build" first.');
  if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}. Set CHROME_PATH.`);
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(downloads, { recursive: true });
  mkdirSync(outDir, { recursive: true });
  await createSamples();

  const children = [];
  const vite = join(root, 'node_modules', 'vite', 'bin', 'vite.js');
  children.push(spawn(process.execPath, [vite, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], { cwd: root, stdio: 'ignore' }));
  try {
    await waitForHttp(`${ORIGIN}/`);
    children.push(
      spawn(CHROME, [
        '--headless=new',
        `--remote-debugging-port=${DEBUG_PORT}`,
        `--user-data-dir=${profile}`,
        '--no-first-run',
        '--no-default-browser-check',
        '--disable-extensions',
        '--disable-sync',
        '--disable-background-networking',
        '--disable-component-update',
        '--hide-scrollbars',
        '--force-color-profile=srgb',
        'about:blank',
      ], { stdio: 'ignore' }),
    );
    await waitForHttp(`http://127.0.0.1:${DEBUG_PORT}/json/version`);
    const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json/list`)).json();
    const page = targets.find((target) => target.type === 'page');
    const cdp = await connect(page.webSocketDebuggerUrl);
    await run(cdp);
    cdp.close();
  } finally {
    for (const child of children.reverse()) child.kill();
  }

  writeFileSync(join(tmp, 'report.json'), JSON.stringify(report, null, 2));
  const failed = report.checks.filter((c) => !c.ok).length;
  console.log(`\n${report.checks.length - failed}/${report.checks.length} checks passed.`);
  console.log(`External requests: ${report.externalRequests.length}. Non-GET requests: ${report.nonGetRequests.length}. Console errors: ${report.consoleErrors.length}.`);
  for (const error of report.consoleErrors) console.log(`  console: ${error}`);
  for (const request of [...report.externalRequests, ...report.nonGetRequests]) console.log(`  request: ${request}`);
  if (failed || report.externalRequests.length || report.nonGetRequests.length) process.exitCode = 1;
}

async function run(cdp) {
  const { send } = cdp;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Log.enable');
  await send('DOM.enable');
  await send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });

  cdp.on((message) => {
    if (message.method === 'Network.requestWillBeSent') {
      const { url, method } = message.params.request;
      if (!/^(blob:|data:)/.test(url) && !url.startsWith(ORIGIN)) report.externalRequests.push(`${method} ${url}`);
      if (method !== 'GET') report.nonGetRequests.push(`${method} ${url}`);
    }
    if (message.method === 'Runtime.exceptionThrown') {
      report.consoleErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      report.consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(' '));
    }
    if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      report.consoleErrors.push(`${message.params.entry.source}: ${message.params.entry.text}`);
    }
  });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? 'Evaluation failed');
    return result.result.value;
  };
  const waitFor = async (expression, label, timeout = 30000) => {
    const start = Date.now();
    while (Date.now() - start < timeout) {
      if (await evaluate(`Boolean(${expression})`)) return true;
      await sleep(150);
    }
    throw new Error(`Timed out: ${label}`);
  };
  const viewport = (width, height, mobile = false) =>
    send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile });
  const go = async (hash) => {
    await evaluate(`location.hash = ${JSON.stringify(hash)}; true`);
    await sleep(150);
    await waitFor(`document.querySelector('main h1') && !document.querySelector('main .loading')`, `route ${hash}`);
  };
  const clearToasts = () => evaluate(`document.querySelectorAll('.toast').forEach((t) => t.remove()); true`);
  const shot = async (name, maxHeight = 2400) => {
    await clearToasts();
    await evaluate('window.scrollTo(0, 0); document.activeElement?.blur?.(); true');
    // Off-screen images must be decoded before a full-page capture.
    await evaluate(`Promise.all([...document.images].map((img) => img.decode().catch(() => undefined))).then(() => true)`);
    // Park the mouse in the empty left margin so nothing shows a hover state.
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 4, y: 790 });
    await sleep(250);
    const { cssContentSize, cssLayoutViewport } = await send('Page.getLayoutMetrics');
    const height = Math.min(Math.ceil(cssContentSize.height), maxHeight);
    const { data } = await send('Page.captureScreenshot', {
      format: 'png',
      captureBeyondViewport: true,
      clip: { x: 0, y: 0, width: cssLayoutViewport.clientWidth, height, scale: 1 },
    });
    writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
    console.log(`      saved docs/screenshots/${name}.png`);
  };
  const setFiles = async (names, selector = 'input[type=file]') => {
    const { root: doc } = await send('DOM.getDocument', { depth: -1, pierce: true });
    const { nodeId } = await send('DOM.querySelector', { nodeId: doc.nodeId, selector });
    if (!nodeId) throw new Error(`No file input for ${selector}`);
    await send('DOM.setFileInputFiles', { nodeId, files: names.map((name) => join(samples, name)) });
  };
  const clickButton = (text) =>
    evaluate(`(() => {
      const button = [...document.querySelectorAll('button')].find((b) => b.textContent.trim().startsWith(${JSON.stringify(text)}) && !b.disabled);
      if (!button) throw new Error('Button not found: ' + ${JSON.stringify(text)});
      button.click();
      return true;
    })()`);
  const downloaded = async (pattern, label) => {
    const start = Date.now();
    while (Date.now() - start < 20000) {
      const file = readdirSync(downloads).find((name) => pattern.test(name) && !name.endsWith('.crdownload'));
      if (file) return readFileSync(join(downloads, file));
      await sleep(200);
    }
    throw new Error(`No download for ${label}`);
  };
  const pageCount = async (bytes) => (await PDFDocument.load(bytes)).getPageCount();
  const step = async (name, body) => {
    try {
      await body();
    } catch (error) {
      check(name, false, error.message);
    }
  };

  await viewport(1280, 800);
  await send('Page.navigate', { url: `${ORIGIN}/` });
  await waitFor(`document.querySelector('main h1')`, 'home');

  await step('Home page renders', async () => {
    await shot('home', 1600);
    check('Home page renders', true);
  });

  await step('Section pages render', async () => {
    await go('#/pdf');
    await shot('pdf-tools');
    await go('#/image');
    await shot('image-tools');
    await go('#/privacy');
    await shot('privacy', 2000);
    check('Section pages render', true);
  });

  await step('Merge PDF', async () => {
    await go('#/pdf/merge');
    await setFiles(['not-really.pdf']);
    await waitFor(`[...document.querySelectorAll('.toast--error')].some((t) => t.textContent.includes('not-really.pdf'))`, 'fake PDF rejected');
    check('Fake PDF (wrong content) is rejected', true);
    await clearToasts();
    await setFiles(['annual-report.pdf', 'invoice.pdf', 'contract.pdf']);
    await waitFor(`document.querySelectorAll('.file-row').length === 3`, 'files listed');
    await evaluate(`document.querySelector('[aria-label="Move invoice.pdf up"]').click(); true`);
    await clickButton('Merge 3 PDFs');
    await waitFor(`document.querySelector('.result')`, 'merge result');
    await shot('merge-pdf');
    await clickButton('Download merged PDF');
    const pages = await pageCount(await downloaded(/merged\.pdf$/, 'merge'));
    check('Merge PDF produces a valid PDF', pages === 9, `${pages} pages`);
  });

  await step('Split PDF', async () => {
    await go('#/pdf/split');
    await setFiles(['annual-report.pdf']);
    await waitFor(`document.querySelectorAll('.page-thumb').length === 5`, 'thumbnails');
    await waitFor(`document.querySelectorAll('.page-thumb__canvas.is-rendered').length === 5`, 'thumbnails rendered');
    await evaluate(`{ const input = document.querySelector('.input'); input.value = '1-2, 4'; input.dispatchEvent(new Event('input')); } true`);
    await waitFor(`document.querySelectorAll('.page-thumb[aria-pressed="true"]').length === 3`, 'range selection');
    await clickButton('Extract 3 pages');
    await waitFor(`document.querySelector('.result')`, 'split result');
    await shot('split-pdf');
    await clickButton('Download PDF');
    const pages = await pageCount(await downloaded(/extracted\.pdf$/, 'split'));
    check('Split PDF extracts the selected pages', pages === 3, `${pages} pages`);
    await clickButton('Split every page');
    await waitFor(`document.querySelector('.result h2')?.textContent.includes('5 PDFs')`, 'split all');
    await clickButton('Download ZIP');
    const zip = await downloaded(/pages\.zip$/, 'split zip');
    check('Split every page creates a ZIP', zip.readUInt32LE(0) === 0x04034b50, `${zip.length} bytes`);
  });

  await step('Sign PDF', async () => {
    await go('#/pdf/sign');
    await setFiles(['contract.pdf']);
    await waitFor(`document.querySelector('.signature-pad__canvas')`, 'sign workspace');
    await sleep(600);
    const rect = await evaluate(`(() => { const c = document.querySelector('.signature-pad__canvas'); c.scrollIntoView({ block: 'center' }); const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
    const mouse = (type, x, y) => send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const strokes = [
      (t) => [0.1 + 0.3 * t, 0.62 - 0.35 * Math.sin(t * Math.PI) + 0.08 * Math.sin(t * 18)],
      (t) => [0.38 + 0.42 * t, 0.55 + 0.12 * Math.sin(t * 16) - 0.1 * t],
      (t) => [0.2 + 0.65 * t, 0.78 - 0.03 * t],
    ];
    for (const stroke of strokes) {
      const [sx, sy] = stroke(0);
      await mouse('mousePressed', rect.x + sx * rect.w, rect.y + sy * rect.h);
      for (let i = 1; i <= 40; i++) {
        const [x, y] = stroke(i / 40);
        await mouse('mouseMoved', rect.x + x * rect.w, rect.y + y * rect.h);
      }
      const [ex, ey] = stroke(1);
      await mouse('mouseReleased', rect.x + ex * rect.w, rect.y + ey * rect.h);
    }
    await waitFor(`[...document.querySelectorAll('button')].some((b) => b.textContent.startsWith('Place signature') && !b.disabled)`, 'signature exported');
    await clickButton('Place signature on this page');
    await waitFor(`!document.querySelector('.sig-overlay').hidden`, 'overlay visible');
    await clickButton('Sign and create PDF');
    await waitFor(`document.querySelector('.result')`, 'sign result');
    // Regression check: the result must survive the delayed signature export.
    await sleep(800);
    await waitFor(`document.querySelector('.result')`, 'sign result still visible', 2000);
    await shot('sign-pdf', 2600);
    await clickButton('Download signed PDF');
    const bytes = await downloaded(/signed\.pdf$/, 'sign');
    const pages = await pageCount(bytes);
    check('Sign PDF embeds the signature', pages === 3 && bytes.includes(Buffer.from('/Image')), `${pages} pages, ${bytes.length} bytes`);
  });

  await step('Compress PDF', async () => {
    await go('#/pdf/compress');
    await setFiles(['scanned-brochure.pdf']);
    await waitFor(`document.querySelector('input[type=radio][value=raster]')`, 'compress workspace');
    await evaluate(`document.querySelector('input[type=radio][value=raster]').click(); true`);
    const blocked = await evaluate(`[...document.querySelectorAll('button')].find((b) => b.textContent === 'Compress PDF').disabled`);
    check('Raster compression requires consent', blocked === true);
    await evaluate(`document.querySelector('input[type=checkbox]').click(); true`);
    await clickButton('Compress PDF');
    await waitFor(`document.querySelector('.result')`, 'compress result', 60000);
    await shot('compress-pdf', 2400);
    const original = readFileSync(join(samples, 'scanned-brochure.pdf')).length;
    await clickButton('Download');
    const bytes = await downloaded(/compressed\.pdf$/, 'compress');
    check('Compress PDF output is valid and smaller', (await pageCount(bytes)) === 3 && bytes.length < original, `${original} -> ${bytes.length} bytes`);
  });

  await step('Compress Image', async () => {
    await go('#/image/compress');
    await evaluate(`{ const s = document.querySelector('select.select:not(.select--small)'); s.value = 'image/webp'; s.dispatchEvent(new Event('change')); } true`);
    await setFiles(['holiday-photo.png', 'sticker.png']);
    await waitFor(`document.querySelectorAll('.image-row').length === 2 && [...document.querySelectorAll('.image-row__size')].every((s) => s.textContent.includes('%') || s.textContent.includes('No change'))`, 'image results', 60000);
    await sleep(400);
    await shot('compress-image', 2600);
    await evaluate(`document.querySelector('[aria-label="Download result for holiday-photo.png"]').click(); true`);
    const bytes = await downloaded(/holiday-photo-compressed\.webp$/, 'image compress');
    const original = readFileSync(join(samples, 'holiday-photo.png')).length;
    check('Compress Image creates a smaller WebP', bytes.subarray(8, 12).toString() === 'WEBP' && bytes.length < original, `${original} -> ${bytes.length} bytes`);
  });

  await step('Image Converter', async () => {
    await go('#/image/convert');
    await evaluate(`document.querySelector('input[type=radio][value="image/jpeg"]').click(); true`);
    await setFiles(['sticker.png']);
    await waitFor(`document.querySelector('.image-row__size')?.textContent.includes('%') || document.querySelector('.image-row__size')?.textContent.includes('No change')`, 'convert result', 60000);
    await sleep(400);
    await shot('convert-image', 2600);
    await evaluate(`document.querySelector('[aria-label="Download result for sticker.png"]').click(); true`);
    const bytes = await downloaded(/sticker\.jpg$/, 'convert');
    const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
    // JPEG SOF0/SOF2 marker holds the dimensions; check they are unchanged (700x700).
    let size = '';
    for (let i = 2; i < bytes.length - 9; i++) {
      if (bytes[i] === 0xff && (bytes[i + 1] === 0xc0 || bytes[i + 1] === 0xc2)) {
        size = `${bytes.readUInt16BE(i + 7)}x${bytes.readUInt16BE(i + 5)}`;
        break;
      }
    }
    check('Image Converter creates a JPG with the same dimensions', isJpeg && size === '700x700', size);
  });

  await step('Dark theme and mobile layout', async () => {
    await go('#/');
    await evaluate(`{ const s = document.querySelector('.select--small'); s.value = 'midnight'; s.dispatchEvent(new Event('change')); } true`);
    await shot('home-dark', 900);
    const stored = await evaluate(`JSON.stringify(Object.keys(localStorage))`);
    check('Only the theme name is stored in localStorage', stored === '["anykit.theme"]', stored);
    await evaluate(`{ const s = document.querySelector('.select--small'); s.value = 'paper'; s.dispatchEvent(new Event('change')); } true`);
    await viewport(390, 844, true);
    await sleep(300);
    await shot('home-mobile', 1500);
    await viewport(1280, 800);
    check('Dark theme and mobile layout', true);
  });

  const session = await evaluate(`sessionStorage.length`);
  check('sessionStorage is empty', session === 0);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
