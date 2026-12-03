import sharp from 'sharp'; import path from 'path';
const [src, outDir, prefix, nStr] = process.argv.slice(2), N = +nStr;
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height;
const occ = new Float64Array(W); for (let x = 0; x < W; x++) { let c = 0; for (let y = 0; y < H; y++) if (data[(y * W + x) * 4 + 3] > 150) c++; occ[x] = c; }
const sm = i => { let s = 0, n = 0; for (let d = -3; d <= 3; d++) { const j = i + d; if (j >= 0 && j < W) { s += occ[j]; n++; } } return s / n; };
const cuts = [0]; for (let i = 1; i < N; i++) { const ctr = i * W / N, win = W / N * 0.42; let best = Math.round(ctr), bv = 1e9; for (let x = Math.round(ctr - win); x <= Math.round(ctr + win); x++) { const v = sm(x); if (v < bv) { bv = v; best = x; } } cuts.push(best); } cuts.push(W);
for (let i = 0; i < N; i++) { const x0 = cuts[i], x1 = cuts[i + 1]; let y0 = H, y1 = 0, xa = W, xb = 0;
  for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) if (data[(y * W + x) * 4 + 3] > 150) { if (y < y0) y0 = y; if (y > y1) y1 = y; if (x < xa) xa = x; if (x > xb) xb = x; }
  const f = path.join(outDir, `${prefix}${i + 1}.png`); { const left = Math.max(x0, xa - 3), right = Math.min(x1, xb + 4), top = Math.max(0, y0 - 3), bot = Math.min(H, y1 + 4); await sharp(src).extract({ left, top, width: right - left, height: bot - top }).png().toFile(f); } console.log(path.basename(f), xb - xa, y1 - y0); }
