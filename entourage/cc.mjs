// connected-component cut-out: node cc.mjs src outDir prefix [dilate] [minArea]
import sharp from 'sharp'; import fs from 'fs'; import path from 'path';
const [src, outDir, prefix, dil = '5', minA = '4000'] = process.argv.slice(2); fs.mkdirSync(outDir, { recursive: true });
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); const W = info.width, H = info.height, N = W * H;
const mn = i => Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
const cand = new Uint8Array(N); for (let i = 0; i < N; i++) if (mn(i) >= 236) cand[i] = 1;
const bg = new Uint8Array(N), q = []; const push = i => { if (cand[i] && !bg[i]) { bg[i] = 1; q.push(i); } };
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (x < 12 || y < 12 || x >= W - 12 || y >= H - 12) push(y * W + x);
while (q.length) { const i = q.pop(), x = i % W, y = (i / W) | 0; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (y > 0) push(i - W); if (y < H - 1) push(i + W); }
const alpha = new Uint8Array(N); for (let i = 0; i < N; i++) { let a = bg[i] ? 0 : 255; alpha[i] = a; }
// enclosed gaps: only perfectly flat paper-white regions (not textured white paint or cloth)
{ const seen = new Uint8Array(N); for (let s0 = 0; s0 < N; s0++) { if (seen[s0] || bg[s0] || mn(s0) < 249) continue; const st = [s0], reg = []; seen[s0] = 1; while (st.length) { const i = st.pop(); reg.push(i); const x = i % W; for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (j >= 0 && j < N && !seen[j] && !bg[j] && mn(j) >= 249) { seen[j] = 1; st.push(j); } }
  if (reg.length < 25) continue; let sum = 0, sq = 0; for (const i of reg) { const v = mn(i); sum += v; sq += v * v; } const mean = sum / reg.length, sd = Math.sqrt(Math.max(0, sq / reg.length - mean * mean)); if (mean >= 252.6 && sd < 1.3) for (const i of reg) alpha[i] = 0; } }
// soften edge
for (let i = 0; i < N; i++) if (alpha[i]) { let nb = 0; for (const j of [i - 1, i + 1, i - W, i + W]) if (j >= 0 && j < N && !alpha[j]) nb++; if (nb) alpha[i] = Math.max(70, Math.min(255, Math.round((255 - mn(i)) * 255 / 70))); }
// dilate mask for connectivity
const r = +dil; let m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = alpha[i] > 200 ? 1 : 0;
const hz = new Uint8Array(N); for (let y = 0; y < H; y++) { let last = -1e9; for (let x = 0; x < W; x++) { if (m[y * W + x]) last = x; hz[y * W + x] = x - last <= r ? 1 : 0; } let nxt = 1e9; for (let x = W - 1; x >= 0; x--) { if (m[y * W + x]) nxt = x; if (nxt - x <= r) hz[y * W + x] = 1; } }
const dm = new Uint8Array(N); for (let x = 0; x < W; x++) { let last = -1e9; for (let y = 0; y < H; y++) { if (hz[y * W + x]) last = y; dm[y * W + x] = y - last <= r ? 1 : 0; } let nxt = 1e9; for (let y = H - 1; y >= 0; y--) { if (hz[y * W + x]) nxt = y; if (nxt - y <= r) dm[y * W + x] = 1; } }
const lab = new Int32Array(N); let L = 0; const comps = [];
for (let s0 = 0; s0 < N; s0++) { if (!dm[s0] || lab[s0]) continue; L++; let area = 0, x0 = W, x1 = 0, y0 = H, y1 = 0; const st = [s0]; lab[s0] = L;
  while (st.length) { const i = st.pop(); const x = i % W, y = (i / W) | 0; area += m[i]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    for (const j of [i - 1, i + 1, i - W, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1]) if (j >= 0 && j < N && dm[j] && !lab[j]) { const xx = j % W; if (Math.abs(xx - x) > 1) continue; lab[j] = L; st.push(j); } }
  comps.push({ L, area, x0, x1, y0, y1 }); }
const big = comps.filter(c => c.area > +minA).sort((a, b) => a.x0 - b.x0); let k = 0;
for (const c of big) { k++; const out = Buffer.alloc(N * 4); for (let i = 0; i < N; i++) { out[i * 4] = data[i * 4]; out[i * 4 + 1] = data[i * 4 + 1]; out[i * 4 + 2] = data[i * 4 + 2]; out[i * 4 + 3] = lab[i] === c.L ? alpha[i] : 0; }
  const pad = 4, bx = Math.max(0, c.x0 - pad), by = Math.max(0, c.y0 - pad), bw = Math.min(W, c.x1 + pad + 1) - bx, bh = Math.min(H, c.y1 + pad + 1) - by;
  const f = path.join(outDir, `${prefix}${k}.png`); await sharp(out, { raw: { width: W, height: H, channels: 4 } }).extract({ left: bx, top: by, width: bw, height: bh }).png().toFile(f); console.log(path.basename(f), bw, bh, c.area); }
