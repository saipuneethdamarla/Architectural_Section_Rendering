import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
const [src, outDir, prefix, mode] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const W = info.width, H = info.height, N = W * H;
const px = i => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
let yCut = H;
if (mode === 'people') yCut = 1066;           // below feet, above concrete block face
if (mode === 'cars') yCut = 0;                // computed below
// candidate background = near white
const T = 236; const cand = new Uint8Array(N);
for (let i = 0; i < N; i++) { const [r, g, b] = px(i); if (Math.min(r, g, b) >= T) cand[i] = 1; }
// people: treat grey concrete block (low saturation, mid brightness) below y=1040 as background-candidate
if (mode === 'people') for (let y = 1040; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; const [r, g, b] = px(i); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 28 && mx > 85 && mx < 215) cand[i] = 1; }
if (mode === 'cars') { // remove ground line: find the long dark horizontal line row
  let best = -1, bi = 0; for (let y = 0; y < H; y++) { let c = 0; for (let x = 0; x < W; x++) { const [r, g, b] = px(y * W + x); if (r < 60 && g < 60 && b < 60) c++; } if (c > best) { best = c; bi = y; } }
  yCut = bi - 7; console.log('ground line row', bi);
}
const bg = new Uint8Array(N); const q = [];
const push = i => { if (cand[i] && !bg[i]) { bg[i] = 1; q.push(i); } };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 12 || y < 12 || x >= W - 12 || y >= H - 12) push(y * W + x);
while (q.length) { const i = q.pop(); const x = i % W, y = (i / W) | 0; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (y > 0) push(i - W); if (y < H - 1) push(i + W); }
// people: concrete enclosed between legs might stay; also flood candidates connected from bottom-edge is fine. Alpha
const out = Buffer.alloc(N * 4);
for (let i = 0; i < N; i++) { const y = (i / W) | 0; let a = bg[i] ? 0 : 255; if (mode === 'trees' && Math.min(data[i*4],data[i*4+1],data[i*4+2]) >= 247) a = 0; if (y > yCut) a = 0;
  if (a) { // soften pixels bordering bg
    const x = i % W; let nb = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && bg[j]) nb++;
    if (nb) { const [r, g, b] = px(i); const mn = Math.min(r, g, b); a = Math.max(60, Math.min(255, Math.round((255 - mn) * 255 / 70))); } }
  out[i * 4] = data[i * 4]; out[i * 4 + 1] = data[i * 4 + 1]; out[i * 4 + 2] = data[i * 4 + 2]; out[i * 4 + 3] = a; }
// split into items by column occupancy
const colOcc = new Uint32Array(W); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out[(y * W + x) * 4 + 3] > 200) colOcc[x]++;
const GAP = mode === 'trees' ? 6 : 10, MINC = +(process.env.MINC || 3); const groups = []; let s = -1, last = -1;
for (let x = 0; x < W; x++) { if (colOcc[x] >= MINC) { if (s < 0) s = x; last = x; } else if (s >= 0 && x - last > GAP) { groups.push([s, last]); s = -1; } } if (s >= 0) groups.push([s, last]);
if (process.env.SLICES) { groups.length = 0; const N = +process.env.SLICES; for (let i = 0; i < N; i++) groups.push([Math.floor(i * W / N), Math.floor((i + 1) * W / N) - 1]); }
let k = 0; for (const [x0, x1] of groups) { if (x1 - x0 < 40) continue; let y0 = H, y1 = 0; for (let y = 0; y < H; y++) for (let x = x0; x <= x1; x++) if (out[(y * W + x) * 4 + 3] > 200) { if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (y1 - y0 < 60) continue; k++; const pad = 4; const bx = Math.max(0, x0 - pad), by = Math.max(0, y0 - pad), bw = Math.min(W, x1 + pad + 1) - bx, bh = Math.min(H, y1 + pad + 1) - by;
  const file = path.join(outDir, `${prefix}${k}.png`);
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).extract({ left: bx, top: by, width: bw, height: bh }).png().toFile(file); console.log(file, bw, bh); }
