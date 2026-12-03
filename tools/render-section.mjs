#!/usr/bin/env node
// Render-only: places illustration cut-outs on a supplied technical section.
// The drawing is the base layer and is never redrawn, corrected or re-dimensioned.
// Usage: node tools/render-section.mjs input/<job>.json
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const sharp = process.env.SHARP_DIR ? createRequire(process.env.SHARP_DIR + '/')('sharp') : (await import('sharp')).default;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = m => { console.error('RENDER FAILED: ' + m); process.exit(1); };

const jobPath = process.argv[2]; if (!jobPath) fail('give a job file: node tools/render-section.mjs input/<job>.json');
const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'entourage/manifest.json'), 'utf8'));
const src = path.resolve(root, job.drawing);
const outDir = path.resolve(root, job.output || path.join('rendered', path.basename(jobPath, '.json')));
const hash = () => crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex');
const before = hash();

const sc = job.scale;
if (!sc || !(sc.metres > 0) || sc.x1 === sc.x2 || !sc.dimension_label) fail('scale needs x1, x2, metres and dimension_label, taken from a dimension written on the drawing');
const up = job.upscale || 1;
const meta = await sharp(src).metadata();
const W = Math.round(meta.width * up), H = Math.round(meta.height * up);
const base = await sharp(src).flatten({ background: '#ffffff' }).resize(W, H, { fit: 'fill', kernel: 'lanczos3' }).toColourspace('srgb').ensureAlpha().raw().toBuffer();
const ppm = Math.abs(sc.x2 - sc.x1) / sc.metres * up;   // output pixels per metre

// Optional colour washes (only when the job lists them). They are multiplied onto the drawing, so no line or label can disappear.
const fills = job.fills || [];
let paper = null, washed = base;
if (fills.length) {
  const defs = [], shapes = [];
  fills.forEach((q, i) => {
    if (!Array.isArray(q.polygon) || q.polygon.length < 3 || !q.colour) fail('fill ' + (i + 1) + ': needs polygon (3 or more points) and colour');
    let paint = q.colour;
    if (q.colour_bottom) { defs.push('<linearGradient id="g' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + q.colour + '"/><stop offset="1" stop-color="' + q.colour_bottom + '"/></linearGradient>'); paint = 'url(#g' + i + ')'; }
    const pts = q.polygon.map(p => (p[0] * up) + ',' + (p[1] * up)).join(' ');
    shapes.push('<polygon points="' + pts + '" fill="' + paint + '"/>');
    if (q.texture === 'brick' || q.texture === 'tiles') { const w = (q.texture === 'brick' ? 5 : 3) * up, h = (q.texture === 'brick' ? 2.4 : 2) * up;
      defs.push('<pattern id="t' + i + '" width="' + w + '" height="' + (2 * h) + '" patternUnits="userSpaceOnUse"><path d="M0 0H' + w + 'M0 ' + h + 'H' + w + 'M0 0V' + h + 'M' + (w / 2) + ' ' + h + 'V' + (2 * h) + '" stroke="#000" stroke-opacity=".22" stroke-width="' + (0.35 * up) + '" fill="none"/></pattern>');
      shapes.push('<polygon points="' + pts + '" fill="url(#t' + i + ')"/>'); }
  });
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '"><defs>' + defs.join('') + '</defs><rect width="' + W + '" height="' + H + '" fill="#fff"/>' + shapes.join('') + '</svg>';
  paper = await sharp(Buffer.from(svg), { unlimited: true }).resize(W, H).ensureAlpha().raw().toBuffer();
  washed = Buffer.from(base);
  for (let i = 0; i < washed.length; i += 4) for (let c = 0; c < 3; c++) washed[i + c] = Math.round(base[i + c] * paper[i + c] / 255);
}

const overlay = Buffer.alloc(W * H * 4);
const exclude = (job.exclude || []).map(b => [...b.slice(0, 4).map(v => Math.round(v * up)), b[4] || job.ink_threshold || 200]);
// Protected areas: inside each "exclude" box the drawing's ink (plus a thin halo) always stays on top.
const lum = i => 0.299 * base[i * 4] + 0.587 * base[i * 4 + 1] + 0.114 * base[i * 4 + 2];
const keep = new Uint8Array(W * H), halo = Math.max(1, Math.round(up * (job.halo_px ?? 0.7)));
for (const [x0, y0, x1, y1, thr] of exclude) for (let y = Math.max(0, y0); y < Math.min(H, y1); y++) for (let x = Math.max(0, x0); x < Math.min(W, x1); x++) {
  if (lum(y * W + x) >= thr) continue;
  for (let dy = -halo; dy <= halo; dy++) for (let dx = -halo; dx <= halo; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H) keep[yy * W + xx] = 1; }
}
function paint(x, y, r, g, b, a, who) {
  if (x < 0 || y < 0 || x >= W || y >= H || a === 0) return;
  if (keep[y * W + x]) return;
  const i = (y * W + x) * 4, sa = a / 255, da = overlay[i + 3] / 255, oa = sa + da * (1 - sa);
  [r, g, b].forEach((v, c) => { overlay[i + c] = Math.round((v * sa + overlay[i + c] * da * (1 - sa)) / oa); });
  overlay[i + 3] = Math.round(oa * 255);
}

// 1. optional white patches that hide sketched entourage already on the drawing
const hidden = [];
for (const [n, it] of (job.items || []).entries()) for (const box of it.hide_sketch || []) {
  const [x0, y0, x1, y1] = box.map(v => Math.round(v * up));
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) paint(x, y, paper ? paper[(y * W + x) * 4] : 255, paper ? paper[(y * W + x) * 4 + 1] : 255, paper ? paper[(y * W + x) * 4 + 2] : 255, 255, `hide_sketch of item ${n + 1} (${it.asset})`);
  hidden.push({ item: n + 1, asset: it.asset, box });
}
// 2. cut-outs, in the order listed
const placed = [];
for (const [n, it] of (job.items || []).entries()) {
  const a = manifest[it.asset]; if (!a) fail(`unknown asset "${it.asset}" (see entourage/manifest.json)`);
  if (a.legacy && !job.allow_legacy) fail(`"${it.asset}" is a legacy-style asset; set "allow_legacy": true to use it`);
  const hm = it.height_m || a.height_m, h = Math.max(1, Math.round(hm * ppm));
  let img = sharp(path.join(root, 'entourage', a.file)).resize({ height: h });
  if (it.flip) img = img.flop();
  const { data, info } = await img.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const left = Math.round(it.x * up - info.width / 2), top = Math.round(it.ground_y * up - info.height);
  for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
    const i = (y * info.width + x) * 4;
    paint(left + x, top + y, data[i], data[i + 1], data[i + 2], Math.round(data[i + 3] * (it.opacity ?? 1)), `item ${n + 1} (${it.asset})`);
  }
  placed.push({ n: n + 1, asset: it.asset, x: it.x, ground_y: it.ground_y, height_m: hm, flip: !!it.flip });
}
// 3. composite
const out = Buffer.from(washed);
let changed = 0;
for (let i = 0; i < out.length; i += 4) { const a = overlay[i + 3] / 255; if (!a) continue; changed++; for (let c = 0; c < 3; c++) out[i + c] = Math.round(overlay[i + c] * a + washed[i + c] * (1 - a)); }

// 4. "no changes to the drawing" checks
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
  const i = (y * W + x) * 4, same = out[i] === washed[i] && out[i + 1] === washed[i + 1] && out[i + 2] === washed[i + 2];
  if (!same && (overlay[i + 3] === 0 || keep[y * W + x])) fail(`drawing pixel changed outside the illustrations, or protected line work covered, at (${x}, ${y})`);
}
const targets = ['composite.png', 'overlay.png', 'report.md'].map(f => path.join(outDir, f));
if (targets.some(t => path.resolve(t).toLowerCase() === src.toLowerCase())) fail('output would overwrite the source drawing');
fs.mkdirSync(outDir, { recursive: true });
const raw = { raw: { width: W, height: H, channels: 4 } };
await sharp(out, raw).png().toFile(targets[0]);
await sharp(overlay, raw).png().toFile(targets[1]);
if (hash() !== before) fail('source drawing file changed during the render');
fs.writeFileSync(targets[2], [`# Render report`, ``,
  `- Source: ${job.drawing} (sha256 unchanged: ${before.slice(0, 16)}…)`,
  `- Scale taken from the drawing: "${sc.dimension_label}" = ${sc.metres} m over ${Math.abs(sc.x2 - sc.x1)} px`,
  `- Resampling: ${up === 1 ? 'none' : `drawing enlarged ${up}x (resolution only)`}`,
  `- Share of image covered by illustrations: ${(100 * changed / (W * H)).toFixed(1)} %`,
  `- Protected annotation areas: ${exclude.length}`,
  `- Colour washes multiplied onto the drawing: ${fills.length}`,
  ``, `## Illustrations added`, ...placed.map(p => `${p.n}. ${p.asset}, x ${p.x}, ground ${p.ground_y}, ${p.height_m} m${p.flip ? ', flipped' : ''}`),
  ``, `## Sketch areas hidden`, ...(hidden.length ? hidden.map(h => `- item ${h.item} (${h.asset}): [${h.box.join(', ')}]`) : ['- none (illustrations only overlap existing line work)']),
  ``, `## Possible drawing issues (reported, not corrected)`, ...((job.observations || []).length ? job.observations.map(o => `- ${o}`) : ['- none recorded']), ''].join('\n'));
console.log('OK: source unchanged; rendered to', path.relative(root, outDir));
