// Renders the animation frame by frame in headless Chromium and encodes it with ffmpeg.
// Usage:
//   node render.mjs stills 0.5,3,7.5          -> preview PNG/JPGs in previews/ (half res)
//   node render.mjs video [--scale 1] [--fps 30] [--from 0] [--to END]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const mode = args[0];
const opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.mp3': 'audio/mpeg' };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(res);
});
await new Promise(r => server.listen(0, r));
const port = server.address().port;

const scale = parseFloat(opt('scale', mode === 'stills' ? '0.5' : '1'));
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 400, height: 400 } });
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
const lang = opt('lang', 'en'); const timesFile = opt('times', null);
const extra = timesFile ? `&ruTimes=${encodeURIComponent(fs.readFileSync(path.join(ROOT, timesFile), 'utf8'))}` : '';
await page.goto(`http://localhost:${port}/index.html?scale=${scale}&lang=${lang}${extra}`);
await page.waitForFunction(() => window.__ready !== undefined, null, { timeout: 120000 });
await page.evaluate(() => window.__ready);
const END = await page.evaluate(() => window.END);

const grab = async (t) => {
  const url = await page.evaluate((t) => window.renderFrame(t), t);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
};

if (mode === 'stills') {
  fs.mkdirSync(path.join(ROOT, 'previews'), { recursive: true });
  for (const t of args[1].split(',').map(Number)) {
    const t0 = Date.now(); const buf = await grab(t);
    const f = path.join(ROOT, 'previews', `t${t.toFixed(2).padStart(6, '0')}.jpg`);
    fs.writeFileSync(f, buf); console.log(f, Date.now() - t0, 'ms');
  }
} else {
  const fps = parseInt(opt('fps', '30'));
  const from = parseFloat(opt('from', '0')), to = parseFloat(opt('to', String(END)));
  const outFile = path.join(ROOT, opt('out', 'build/video_noaudio.mp4'));
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile], { stdio: ['pipe', 'inherit', 'inherit'] });
  const n = Math.round((to - from) * fps); const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const buf = await grab(from + i / fps);
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if (i % 60 === 0) { const el = (Date.now() - t0) / 1000; console.log(`frame ${i}/${n}  ${el.toFixed(0)}s elapsed  eta ${(el / (i + 1) * (n - i - 1)).toFixed(0)}s`); }
  }
  ff.stdin.end(); await new Promise(r => ff.on('close', r));
  console.log('wrote', outFile);
}
await browser.close(); server.close();
