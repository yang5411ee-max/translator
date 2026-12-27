// Text recognition for 擴視機, run off the main thread so the page stays responsive.
// Everything happens on the device: PP-OCR models (det.onnx, rec.onnx) through onnxruntime-web (WebAssembly),
// driven by esearch-ocr. Nothing is sent anywhere.
import * as ort from './ort.js';
import * as ocr from './esearch-ocr.js';

const here = name => new URL(name, import.meta.url).href;
ort.env.wasm.wasmPaths = { mjs: here('ort-wasm.js'), wasm: here('ort-wasm.wasm') };
ort.env.wasm.numThreads = 1;                       // more needs cross-origin isolation, which plain static hosting cannot give

// approximate sizes, for the progress figure while the files come down the first time
const FILES = [['ort-wasm.wasm', 14848852], ['det.onnx', 1780590], ['rec.onnx', 16517247], ['dict.txt', 74012]];
const TOTAL = FILES.reduce((a, f) => a + f[1], 0);

let engine = null, loading = null, job = 0;
const say = m => self.postMessage(m);

async function download() {
  let done = 0, last = 0; const out = {};
  for (const [name] of FILES) {
    const res = await fetch(here(name));
    if (!res.ok) throw new Error('download ' + name + ' ' + res.status);
    if (!res.body) { out[name] = new Uint8Array(await res.arrayBuffer()); done += out[name].length; continue; }
    const parts = []; const reader = res.body.getReader();
    for (;;) {
      const { done: end, value } = await reader.read(); if (end) break;
      parts.push(value); done += value.length;
      const now = Date.now(); if (now - last > 120) { last = now; say({ type: 'download', loaded: Math.min(done, TOTAL), total: TOTAL }); }
    }
    const buf = new Uint8Array(parts.reduce((a, p) => a + p.length, 0)); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; }
    out[name] = buf;
  }
  say({ type: 'download', loaded: TOTAL, total: TOTAL });
  return out;
}

function load() {
  if (engine) return Promise.resolve(engine);
  if (!loading) loading = (async () => {
    const f = await download();
    ort.env.wasm.wasmBinary = f['ort-wasm.wasm'];    // already in memory: do not fetch it a second time
    say({ type: 'starting' });
    engine = await ocr.init({
      ort,
      det: { input: f['det.onnx'].buffer },        // plain ArrayBuffers: the library trips over typed arrays where SharedArrayBuffer does not exist
      rec: {
        input: f['rec.onnx'].buffer, decodeDic: new TextDecoder().decode(f['dict.txt']), optimize: { space: false },
        on: (i, r, total) => say({ type: 'line', job, done: i + 1, total }),
      },
    });
    return engine;
  })().catch(e => { loading = null; throw e; });
  return loading;
}

const len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
function tidy(src) {
  // one entry per recognised line: text, confidence, centre and size of its box
  return src.map(x => {
    const b = x.box, w = len(b[0], b[1]), h = len(b[0], b[3]);
    return { t: (x.text || '').trim(), m: Number.isFinite(x.mean) ? x.mean : 0, cx: (b[0][0] + b[2][0]) / 2, cy: (b[0][1] + b[2][1]) / 2, w, h };
  }).filter(x => x.t);
}
const quality = lines => lines.reduce((a, l) => a + l.m * l.t.length, 0) / Math.max(1, lines.reduce((a, l) => a + l.t.length, 0));

function inOrder(lines) {
  // Reading order. Tall boxes mean vertical writing (or a page turned on its side): columns right to left, top to bottom.
  // Otherwise rows top to bottom, and left to right inside a row.
  if (!lines.length) return { vertical: false, rows: [] };
  const tall = lines.filter(l => l.h > l.w * 1.5).length;
  const vertical = tall > lines.length / 2;
  const rows = [];
  if (vertical) {
    const s = lines.slice().sort((a, b) => b.cx - a.cx);
    for (const l of s) {
      const r = rows[rows.length - 1];
      if (r && Math.abs(r.c - l.cx) < Math.min(r.s, l.w) * 0.6) r.items.push(l); else rows.push({ c: l.cx, s: l.w, items: [l] });
    }
    rows.forEach(r => r.items.sort((a, b) => a.cy - b.cy));
  } else {
    const s = lines.slice().sort((a, b) => a.cy - b.cy);
    for (const l of s) {
      const r = rows[rows.length - 1];
      if (r && Math.abs(r.c - l.cy) < Math.min(r.s, l.h) * 0.5) r.items.push(l); else rows.push({ c: l.cy, s: l.h, items: [l] });
    }
    rows.forEach(r => r.items.sort((a, b) => a.cx - b.cx));
  }
  return { vertical, rows: rows.map(r => ({ t: r.items.map(i => i.t).join(vertical ? '' : '　'), m: Math.min(...r.items.map(i => i.m)) })) };
}

function upsideDown(img) {
  const s = new Uint32Array(img.data.buffer, img.data.byteOffset, img.data.length / 4), d = new Uint32Array(s.length);
  for (let i = 0, j = s.length - 1; i < s.length; i++, j--) d[i] = s[j];
  return new ImageData(new Uint8ClampedArray(d.buffer), img.width, img.height);
}

async function read(id, img) {
  const e = await load();
  job = id; say({ type: 'reading', job: id });
  let lines = tidy((await e.ocr(img)).src), q = quality(lines), turned = false;
  if (q < 0.8) {
    // probably held the other way up: look again turned half round and keep whichever reads better
    say({ type: 'retry', job: id });
    const l2 = tidy((await e.ocr(upsideDown(img))).src), q2 = quality(l2);
    if (q2 > q + 0.05) { lines = l2; q = q2; turned = true; }
  }
  const o = inOrder(lines);
  say({ type: 'result', job: id, rows: o.rows, vertical: o.vertical, quality: q, turned });
}

self.onmessage = async ev => {
  const m = ev.data;
  try {
    if (m.type === 'load') { await load(); say({ type: 'ready' }); }
    else if (m.type === 'read') await read(m.job, new ImageData(new Uint8ClampedArray(m.buffer), m.width, m.height));
  } catch (e) {
    say({ type: 'error', job: m.job, message: String((e && e.message) || e) });
  }
};
