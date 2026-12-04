#!/usr/bin/env node
// FLAT HOUSE STYLE (default): lays out a street section from zones and values copied verbatim from a supplied drawing.
// Nothing on the drawing is corrected: supplied labels and values are printed as written.
// The coloured ground, bottom rows, bars, carriageway widths and overall width are built in, so they
// cannot go missing. A job can override any of them, or switch one off with an empty list or false.
// Usage: node tools/present-section.mjs input/<job>.json [--colour]
// --colour (or "style": "colour" in the job) gives the earlier saturated photographic style on the same layout.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
import { fileURLToPath } from 'url'; import { createRequire } from 'module';
const sharp = process.env.SHARP_DIR ? createRequire(process.env.SHARP_DIR + '/')('sharp') : (await import('sharp')).default;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fail = m => { console.error('RENDER FAILED: ' + m); process.exit(1); };

const jobPath = process.argv[2]; if (!jobPath) fail('give a job file: node tools/present-section.mjs input/<job>.json');
const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'entourage/manifest.json'), 'utf8'));
const colourFlag = process.argv.some(a => a === '--colour' || a === '--color');
const flat = !(colourFlag || job.style === 'colour');
const outDir = path.resolve(root, (job.output || path.join('rendered', path.basename(jobPath, '.json'))) + (colourFlag ? '-colour' : ''));
if (!Array.isArray(job.zones) || !job.zones.length) fail('zones[] is required (left to right, as drawn)');

const FILL = { buffer: '#b9c99a', footpath: '#dccfb8', verge: '#9b7552', planting: '#9b7552', traffic: '#4f5256', bus: '#9a463d', cycle: '#3b7a58', parking: '#6a6d72', median: '#b9b5aa', other: '#c9cbce' };
const CATEGORY = { PEDESTRIAN: '#f6c18a', VEHICULAR: '#e5574c' };
const FLAT_CATEGORY = { PEDESTRIAN: '#7d93c6', VEHICULAR: '#b4b7bb' };
const NAME = { buffer: '', footpath: 'PATH', verge: 'VERGE', planting: 'PLANTING', traffic: 'LANE', bus: 'BUS LANE', cycle: 'CYCLE LANE', parking: 'PARKING', median: 'MEDIAN', other: '' };
const NOTES = { footpath: ['paved', 'footpath'], verge: ['planted', 'verge'], planting: ['planting'], traffic: ['general traffic'], bus: ['dedicated bus lane'], cycle: ['cycle track'], parking: ['parking'], median: ['median'] };
const FLAT_FILL = { buffer: '#6d86bd', footpath: '#4562a6', verge: '#7fcab0', planting: '#8fd1ba', traffic: '#d4d5d7', bus: '#c8982f', cycle: '#a29e99', parking: '#bcbec1', median: '#a29e99', other: '#c9cbce' };
const INK = flat ? '#4a4f55' : '#23272c', MUTE = flat ? '#8a9097' : '#6f767d';
// flat style: recolour a cut-out without moving or reshaping it
const repaint = async (buf, category, small) => {
  // vehicles and people: smooth the photo detail, then compress into a pale range
  const soft = category === 'vegetation' ? sharp(buf) : sharp(buf).median(5);
  const { data, info } = await soft.ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i], g = data[i + 1], b = data[i + 2], l = .3 * r + .6 * g + .1 * b; let c;
    if (category === 'vegetation' && !small) c = r > g * 1.04 && g >= b && l > 35 && l < 175 ? (l < 105 ? [196, 170, 124] : [218, 197, 152]) : l < 65 ? [128, 198, 174] : l < 120 ? [153, 213, 191] : [192, 231, 217];
    else if (category === 'vegetation') c = [r, g, b].map(v => Math.min(255, Math.round((l + (v - l) * .8) / 36) * 36 * .9 + 25));
    else { const car = category === 'vehicle', tone = (car ? 128 : 92) + Math.round(l / 52) * 52 * (car ? .37 : .5), keep = car ? .04 : .35, tint = car ? [-3, 0, 3] : [0, 0, 0];
      c = [r, g, b].map((v, k) => Math.max(0, Math.min(255, Math.round(tone + (v - l) * keep + tint[k])))); }
    data[i] = c[0]; data[i + 1] = c[1]; data[i + 2] = c[2];
    if (category === 'vegetation' && !small) data[i + 3] = Math.round(data[i + 3] * .88);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
};

let x = 0;
const zones = job.zones.map((z, i) => {
  if (!(z.width_m > 0)) fail(`zone ${i + 1}: width_m must be a positive number`);
  if (!FILL[z.type]) fail(`zone ${i + 1}: type must be one of ${Object.keys(FILL).join(', ')}`);
  const out = { ...z, a: x, b: x + z.width_m, ya: z.level_left_m ?? 0, yb: z.level_right_m ?? 0 }; x = out.b; return out;
});
const total = x;
const defaulted = [];
const comma = zones.some(z => String(z.value ?? '').includes(','));
const fmt = v => { const t = String(+v.toFixed(2)); return comma ? t.replace('.', ',') : t; };
const central = i => ['cycle', 'median'].includes(zones[i]?.type);
zones.forEach((z, i) => {
  if (z.name === undefined) z.name = NAME[z.type];
  if (z.value === undefined) { z.value = fmt(z.width_m); defaulted.push('value of zone ' + (i + 1) + ' taken from width_m'); }
  if (z.notes === undefined) z.notes = NOTES[z.type] || [];
  if (z.category === undefined) {
    if (['traffic', 'bus', 'parking'].includes(z.type)) z.category = 'VEHICULAR';
    else if (z.type === 'median' || (z.type === 'planting' && (central(i - 1) || central(i + 1)))) z.category = 'CYCLE + MEDIAN';
    else if (z.type === 'cycle') z.category = central(i - 1) || central(i + 1) || zones[i - 1]?.type === 'planting' || zones[i + 1]?.type === 'planting' ? 'CYCLE + MEDIAN' : 'CYCLE';
    else if (['footpath', 'verge', 'buffer', 'planting'].includes(z.type)) z.category = 'PEDESTRIAN';
  }
});
if (job.bars === false) zones.forEach(z => { z.category = null; });
if (job.groups === undefined) {
  job.groups = []; let from = null;
  [...zones, {}].forEach((z, i) => { const road = ['traffic', 'bus', 'parking'].includes(z.type);
    if (road && from === null) from = i;
    if (!road && from !== null) { if (i - from > 1) job.groups.push({ label: 'CARRIAGEWAY WIDTH', value: fmt(zones.slice(from, i).reduce((t, q) => t + q.width_m, 0)), from_zone: from + 1, to_zone: i }); from = null; } });
  if (job.groups.length) defaulted.push('carriageway widths added up from the zone widths');
}
if (job.overall === undefined) { job.overall = { value: fmt(total) + ' m', caption: 'OVERALL WIDTH' }; defaulted.push('overall width added up from the zone widths'); }
job.extras = job.extras || {};
// no streetlight is ever added by default: only what the drawing shows (traced as outlines) or the job lists
const CW = job.canvas_width || (job.extras?.buildings?.length ? 3400 : 2700), S = Math.min(88, 2000 / total), BAND = 1.5 * 60, GY = 900;
const px = m => (CW - total * S) / 2 + m * S, py = h => GY - h * S, f = n => +n.toFixed(1);
const surface = m => { const z = zones.find(z => m >= z.a && m <= z.b); if (!z) return 0; /* beyond the section: outer ground level */ return z.ya + (z.yb - z.ya) * (m - z.a) / z.width_m; };
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const wrap = (t, width, size) => { const max = Math.max(6, Math.floor(width / (size * 0.68))); const lines = ['']; for (const w of String(t).split(/\s+/)) { const c = (lines.at(-1) + ' ' + w).trim(); if (c.length <= max || !lines.at(-1)) lines[lines.length - 1] = c; else lines.push(w); } return lines; };

const body = []; const E = s => body.push(s);
const text = (tx, ty, t, size, extra = '') => E(`<text x="${f(tx)}" y="${f(ty)}" font-size="${size}" text-anchor="middle" fill="${INK}" ${extra}>${esc(t)}</text>`);
const dim = (x0, x1, y) => E(`<line x1="${f(x0 + 2)}" y1="${f(y)}" x2="${f(x1 - 2)}" y2="${f(y)}" stroke="${INK}" stroke-width="1.4" marker-start="url(#ar)" marker-end="url(#ar)"/>`);

// ---- sky and ground lines ----
E(`<rect x="70" y="190" width="${CW - 140}" height="${GY - 190}" fill="url(#sky)"/>`);
if (!flat) E(`<line x1="70" y1="${GY}" x2="${f(px(0))}" y2="${GY}" stroke="#7f9a5c" stroke-width="3"/><line x1="${f(px(total))}" y1="${GY}" x2="${CW - 70}" y2="${GY}" stroke="#7f9a5c" stroke-width="3"/>`);
// ---- buildings: only outlines traced from the source drawing, points as [metres from left edge, metres above ground] ----
const buildings = job.extras?.buildings || [];
for (const [i, b] of buildings.entries()) {
  if (!Array.isArray(b.outline) || b.outline.length < 2) fail('building ' + (i + 1) + ': needs "outline": [[x_m, height_m], ...] traced from the drawing');
  const pts = b.outline.map(p => f(px(p[0])) + ',' + f(py(p[1]))).join(' ');
  if (flat) { E(`<${b.open ? 'polyline' : 'polygon'} points="${pts}" fill="${b.open ? 'none' : b.fill || (b.hatch ? '#dfe2e4' : '#eef0f1')}" stroke="#2f3336" stroke-width="${b.line ?? 2.4}" stroke-linejoin="round"${b.dashed ? ' stroke-dasharray="9 6"' : ''}/>`);
    if (b.hatch) E(`<polygon points="${pts}" fill="url(#hatch)" opacity=".3"/>`); continue; }
  if (b.open) E('<polyline points="' + pts + '" fill="none" stroke="#46535a" stroke-width="2.6" stroke-linejoin="round"/>');
  else { E('<polygon points="' + pts + '" fill="' + (b.colour || '#d5dee0') + '" stroke="#46535a" stroke-width="2.6" stroke-linejoin="round"/>');
    if (b.hatch) E('<polygon points="' + pts + '" fill="url(#hatch)"/>'); }
}
// ---- lettering that is written on the drawing, e.g. shop signs ----
for (const l of job.extras?.labels || []) E(`<text x="${f(px(l.at_m))}" y="${f(py(l.height_m))}" font-size="${l.size || 12}" text-anchor="middle" fill="#2f3336">${esc(l.text)}</text>`);
// ---- coloured ground band with icons ----
const bottom = GY + BAND;
if (flat) for (const [x0, x1] of [[70, px(0) - 1.5], [px(total) + 1.5, CW - 70]]) E(`<rect x="${f(x0)}" y="${GY}" width="${f(x1 - x0)}" height="${BAND}" fill="#7a9fb5"/>`);
for (const z of zones) {
  const x0 = px(z.a) + 1.5, x1 = px(z.b) - 1.5, cx = (x0 + x1) / 2, cy = GY + BAND * .45;
  E(`<polygon points="${f(x0)},${f(py(z.ya))} ${f(x1)},${f(py(z.yb))} ${f(x1)},${bottom} ${f(x0)},${bottom}" fill="${z.colour || (flat ? FLAT_FILL : FILL)[z.type]}"/>`);
  if (flat) { if (z.direction === 'up' || z.direction === 'down') E(`<path transform="translate(${f(cx)},${f(cy)}) scale(1,${z.direction === 'down' ? 1 : -1})" d="M-16 -11 H16 L0 13 Z" fill="#fff"/>`); continue; }
  if (z.type === 'bus') E(`<g transform="translate(${f(cx)},${f(cy)})" fill="#fff"><rect x="-22" y="-22" width="44" height="40" rx="7"/><rect x="-16" y="-15" width="32" height="14" rx="2" fill="${FILL.bus}"/><circle cx="-12" cy="9" r="3.4" fill="${FILL.bus}"/><circle cx="12" cy="9" r="3.4" fill="${FILL.bus}"/><rect x="-18" y="19" width="8" height="7"/><rect x="10" y="19" width="8" height="7"/></g>`);
  if (z.type === 'cycle') E(`<g transform="translate(${f(cx)},${f(cy)})" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round"><circle cx="-17" cy="12" r="12"/><circle cx="17" cy="12" r="12"/><path d="M-17 12 L-6 -8 H12 L17 12 M-6 -8 L2 12 H-17 M12 -8 L9 -16 H17 M-8 -12 H-2"/></g>`);
  if (z.type === 'parking') text(cx, cy + 16, 'P', 44, 'font-weight="700" style="fill:#fff"');
  if ((z.direction === 'up' || z.direction === 'down') && z.type !== 'bus' && z.type !== 'cycle') E(`<g transform="translate(${f(cx)},${f(cy)}) scale(1,${z.direction === 'down' ? 1 : -1})" fill="#fff"><rect x="-6" y="-26" width="12" height="36"/><path d="M-20 6 H20 L0 38 Z"/></g>`);
}
if (flat) E(`<polyline points="70,${GY} ${zones.map(z => `${f(px(z.a))},${f(py(z.ya))} ${f(px(z.b))},${f(py(z.yb))}`).join(' ')} ${f(px(total))},${GY} ${CW - 70},${GY}" fill="none" stroke="#17191b" stroke-width="4.5"/>`);
else E(`<line x1="${f(px(0))}" y1="${bottom}" x2="${f(px(total))}" y2="${bottom}" stroke="#2c3034" stroke-width="2"/>`);
for (const k of flat ? [] : job.kerbs || []) E(`<rect x="${f(px(k.at_m) - 6)}" y="${f(py(k.top_m ?? .15))}" width="12" height="${f((k.top_m ?? .15) * S + 16)}" fill="#fff" stroke="${INK}" stroke-width="1.6"/>`);
// ---- below-ground features named on the drawing (drain, culvert, utility) ----
for (const u of job.underground || []) { E(`<rect x="${f(px(u.from_m))}" y="${f(GY - (u.top_m) * S)}" width="${f((u.to_m - u.from_m) * S)}" height="${f((u.top_m - u.bottom_m) * S)}" fill="#1c2024" stroke="#cfd3d7" stroke-width="2"/>`); text(px((u.from_m + u.to_m) / 2), GY - (u.top_m + u.bottom_m) / 2 * S + 6, u.label, 17, 'font-weight="700" style="fill:#e9ecef"'); }
// ---- boundaries ----
for (const [side, label] of (job.boundaries || []).entries()) { if (!label) continue; const bx = px(side ? total : 0);
  E(`<line x1="${f(bx)}" y1="170" x2="${f(bx)}" y2="${flat ? bottom : bottom + 200}" stroke="${INK}" stroke-width="1.8" ${flat ? 'stroke-dasharray="16 7 3 7"' : ''}/>`);
  E(`<text transform="translate(${f(bx + (side ? 30 : -16))},360) rotate(-90)" font-size="14" letter-spacing="1.4" fill="${INK}" stroke="#fff" stroke-width="5" paint-order="stroke" text-anchor="middle">${esc(label)}</text>`); }
// ---- streetlights ----
for (const l of job.extras?.streetlights || []) { const bx = px(l.at_m), by = py(surface(l.at_m)), H = (l.height_m || 9) * S, ty = by - H, d = l.arm === 'left' ? -1 : 1, ex = bx + d * (l.reach_m || 3) * S, ey = ty - 26;
  if (flat) { const lamp = (lx, y0, w) => E(`<path d="M${f(lx - 9)} ${f(y0 + 18)} L${f(lx + 9)} ${f(y0 + 18)} L${f(lx + w)} ${f(by)} L${f(lx - w)} ${f(by)} Z" fill="url(#glow)"/><path d="M${f(lx - 5)} ${f(y0)} H${f(lx + 5)} L${f(lx + 13)} ${f(y0 + 19)} H${f(lx - 13)} Z" fill="#33383d"/>`);
    lamp(ex, ty + 4, 95); lamp(bx - d * 26, by - H * .42, 48);
    E(`<path d="M${f(bx)} ${f(by)} V${f(ty - 22)} M${f(bx)} ${f(ty)} Q${f(bx + d * 20)} ${f(ty - 24)} ${f(ex)} ${f(ty - 8)} V${f(ty + 4)} M${f(bx)} ${f(by - H * .42)} H${f(bx - d * 26)}" fill="none" stroke="#33383d" stroke-width="5"/>`); continue; }
  E(`<path d="M${f(bx - 5.5)} ${f(by)} L${f(bx - 3.2)} ${f(ty)} L${f(bx + 3.2)} ${f(ty)} L${f(bx + 5.5)} ${f(by)} Z" fill="#7b8189" stroke="#3a3f45" stroke-width="1.4"/><path d="M${f(bx)} ${f(ty)} Q${f(bx + d * 12)} ${f(ty - 40)} ${f(bx + d * 70)} ${f(ty - 34)} L${f(ex)} ${f(ey)}" fill="none" stroke="#6a7077" stroke-width="6" stroke-linecap="round"/><ellipse cx="${f(ex)}" cy="${f(ey)}" rx="28" ry="7" fill="#8b9198" stroke="#3a3f45" stroke-width="1.6"/>`); }
// ---- illustrations, in the order listed ----
for (const [i, it] of (job.items || []).entries()) {
  const a = manifest[it.asset]; if (!a) fail(`item ${i + 1}: unknown asset "${it.asset}"`);
  if (a.legacy && !job.allow_legacy) fail(`item ${i + 1}: "${it.asset}" is a legacy-style asset; set "allow_legacy": true to use it`);
  const h = (it.height_m || a.height_m) * S;
  const { data, info } = await sharp(path.join(root, 'entourage', a.file)).resize(it.width_m ? { height: Math.round(h), width: Math.round(it.width_m * S), fit: 'fill' } : { height: Math.round(h) }).png().toBuffer({ resolveWithObject: true });
  let img = sharp(data); if (it.flip) img = img.flop();
  let png = await img.png().toBuffer();
  if (flat) png = await repaint(png, a.category, h / S <= 1.5 && a.category === 'vegetation');
  const uri = 'data:image/png;base64,' + png.toString('base64');
  const cx = px(it.at_m), gy = py(surface(it.at_m));
  if (!flat) E(`<ellipse cx="${f(cx)}" cy="${f(gy + 2)}" rx="${f(info.width * (a.category === 'vegetation' ? .15 : .42))}" ry="5" fill="#000" opacity=".18"/>`);
  E(`<image href="${uri}" x="${f(cx - info.width / 2)}" y="${f(gy - info.height + 2)}" width="${info.width}" height="${info.height}"/>`);
}
// ---- callouts ----
for (const c of job.callouts || []) { const x1 = px(c.at_m), y1 = py(c.height_m), yt = py(c.label_height_m), d = c.side === 'left' ? -1 : 1, xt = x1 + d * (c.run_m ?? 1) * S;
  E(`<polyline points="${f(x1)},${f(y1)} ${f(x1)},${f(yt)} ${f(xt)},${f(yt)}" fill="none" stroke="${INK}" stroke-width="1.6"/><circle cx="${f(x1)}" cy="${f(y1)}" r="4" fill="${INK}"/>`);
  [].concat(c.text).forEach((t, i) => E(`<text x="${f(xt + d * 12)}" y="${f(yt + 5 + i * 20)}" font-size="15" letter-spacing="1" fill="${INK}" text-anchor="${d > 0 ? 'start' : 'end'}">${esc(t)}</text>`)); }

// ---- name / value / note rows ----
let y = bottom + 46;
const named = zones.map(z => z.name ? wrap(z.name, z.width_m * S, 15) : []);
const nameRows = Math.max(1, ...named.map(n => n.length));
zones.forEach((z, i) => named[i].forEach((l, k) => text(px((z.a + z.b) / 2), y + k * 18, l, 15, 'letter-spacing=".6"')));
const arrowY = y + (nameRows - 1) * 18 + 24;
const notes = zones.map(z => [].concat(z.notes || []).flatMap(n => wrap(n, z.width_m * S, 13)));
for (const [i, z] of zones.entries()) { const m = px((z.a + z.b) / 2), narrow = z.width_m * S < 45;
  if (flat) for (const edge of [z.a, z.b]) E(`<line x1="${f(px(edge))}" y1="${bottom}" x2="${f(px(edge))}" y2="${f(arrowY + 44)}" stroke="#d3d6d9" stroke-width="1.4"/>`);
  else dim(px(z.a), px(z.b), arrowY); text(m, arrowY + 34, z.value ?? '', narrow ? 18 : 26);
  notes[i].forEach((l, k) => text(m, arrowY + 62 + k * 17, l, 13, `style="fill:${MUTE}"`)); }
y = arrowY + 62 + Math.max(0, ...notes.map(n => n.length)) * 17 + 20;
// ---- grouped widths ----
if (job.groups?.length) { for (const g of job.groups) { const a = zones[g.from_zone - 1], b = zones[g.to_zone - 1]; if (!a || !b) fail('groups: from_zone / to_zone are 1-based zone numbers');
    text((px(a.a) + px(b.b)) / 2, y + 4, g.label, 14, 'letter-spacing="1"'); dim(px(a.a), px(b.b), y + 14); text((px(a.a) + px(b.b)) / 2, y + 44, g.value, 26); } y += 76; }
// ---- category bars ----
if (zones.some(z => z.category)) { const runs = []; for (const z of zones) { const r = runs.at(-1); if (r && r.cat === z.category) r.b = z.b; else runs.push({ cat: z.category, a: z.a, b: z.b }); }
  for (const r of runs) if (r.cat) { E(`<rect x="${f(px(r.a))}" y="${f(y)}" width="${f((r.b - r.a) * S)}" height="36" fill="${flat ? FLAT_CATEGORY[r.cat] || '#85bfab' : CATEGORY[r.cat] || '#c8955f'}"/>`); text((px(r.a) + px(r.b)) / 2, y + 24, r.cat, 15, 'letter-spacing="1.6" font-weight="700" style="fill:#fff"'); } y += 76; }
// ---- overall dimension ----
if (job.overall) { dim(px(0), px(total), y); text(px(total / 2), y + 38, job.overall.value, 32); if (job.overall.caption) text(px(total / 2), y + 64, job.overall.caption, 13, `letter-spacing="1.2" style="fill:${MUTE}"`); y += 90; }
const foot = [].concat(job.footnotes || []);
foot.forEach((t, i) => E(`<text x="100" y="${f(y + 20 + i * 18)}" font-size="13" fill="${MUTE}">${esc(t)}</text>`));
const CH = Math.round(y + 80 + foot.length * 18);

const svg = [`<svg xmlns="http://www.w3.org/2000/svg" width="${CW}" height="${CH}" viewBox="0 0 ${CW} ${CH}" font-family="Arial, Helvetica, sans-serif">`,
  `<defs><pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="12" stroke="#46535a" stroke-width="2.4"/></pattern><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".25" stop-color="${flat ? '#f1f7fb' : '#e9f3f1'}"/><stop offset="1" stop-color="${flat ? '#d9eaf5' : '#e6f0e9'}"/></linearGradient><linearGradient id="glow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4ee9c" stop-opacity=".6"/><stop offset="1" stop-color="#e4ee9c" stop-opacity="0"/></linearGradient><marker id="ar" markerWidth="9" markerHeight="8" refX="8" refY="4" orient="auto-start-reverse"><path d="M0,0 L9,4 L0,8 z" fill="${INK}"/></marker></defs>`,
  flat ? `<rect width="${CW}" height="${CH}" fill="#fbfbfb"/>` : `<rect width="${CW}" height="${CH}" fill="#f2f3f4"/><rect x="40" y="30" width="${CW - 80}" height="${CH - 60}" rx="26" fill="#ffffff" stroke="#e1e4e7" stroke-width="2"/>`,
  ...body,
  job.title ? `<text x="100" y="100" font-size="34" font-weight="700" fill="${INK}" letter-spacing="2">${esc(job.title)}</text>` : '',
  job.subtitle ? `<text x="100" y="130" font-size="16" letter-spacing="1.6" fill="${MUTE}">${esc(job.subtitle)}</text>` : '',
  '</svg>'].join('\n');

const src = job.drawing ? path.resolve(root, job.drawing) : null;
const hash = () => src && fs.existsSync(src) ? crypto.createHash('sha256').update(fs.readFileSync(src)).digest('hex') : null;
const before = hash();
fs.mkdirSync(outDir, { recursive: true });
const svgPath = path.join(outDir, 'presentation.svg'), pngPath = path.join(outDir, 'presentation.png');
if (src && [svgPath, pngPath].some(p => p.toLowerCase() === src.toLowerCase())) fail('output would overwrite the source drawing');
fs.writeFileSync(svgPath, svg);
await sharp(Buffer.from(svg), { unlimited: true, density: 144 }).png().toFile(pngPath);
if (hash() !== before) fail('source drawing file changed during the render');

const observations = [...(job.observations || [])];
if (job.overall?.metres && Math.abs(job.overall.metres - total) > 0.05) observations.push(`Zone widths add up to ${total.toFixed(2)} m but the overall dimension given is ${job.overall.metres} m. Printed as written; not adjusted.`);
fs.writeFileSync(path.join(outDir, 'report.md'), ['# Presentation render report', '',
  'This is a re-drawn presentation of the section in the house style. It is not the source drawing.', '',
  '## Filled in by the house style', ...(defaulted.length ? defaulted.map(d => '- ' + d) : ['- nothing']), '',
  ...((job.items || []).length ? [] : ['WARNING: no trees, vehicles or people were listed, so the section has none. Add "items" from the base drawing.', '']),
  `- Source drawing: ${job.drawing || 'not stated'}`, `- Zones: ${zones.length}, total of widths ${total.toFixed(2)} m`,
  `- Levels: ${zones.some(z => z.ya || z.yb) ? 'as given per zone' : 'none given, ground drawn flat'}`,
  `- Streetlights added: ${(job.extras?.streetlights || []).length}`, `- Outline shapes traced from the drawing: ${buildings.length}`, `- Illustrations: ${(job.items || []).map(i => i.asset).join(', ') || 'none'}`, '',
  '## Assumptions', ...((job.assumptions || []).length ? job.assumptions.map(a => `- ${a}`) : ['- none recorded']), '',
  '## Possible drawing issues (reported, not corrected)', ...(observations.length ? observations.map(o => `- ${o}`) : ['- none recorded']), ''].join('\n'));
if (!(job.items || []).length) console.warn('WARNING: no "items" listed - add the trees, vehicles and people shown on the base drawing.');
console.log('OK: rendered to', path.relative(root, outDir));
