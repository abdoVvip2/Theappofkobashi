/* qr.js — مولّد رموز QR مدمج دون أي مكتبة خارجية (نمط البايتات، تصحيح M، الإصدارات 1–10)
   الاستعمال: KQR.make("نص") → { size, get(x,y) } ؛ KQR.toSVG(text) ؛ KQR.draw(ctx, x, y, px, text) */
(function () {
  const ECC = [-1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];   // بايتات التصحيح لكل كتلة (المستوى M)
  const BLK = [-1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5];             // عدد الكتل
  const bit = (x, i) => ((x >>> i) & 1) !== 0;

  const rawModules = v => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const dataCw = v => Math.floor(rawModules(v) / 8) - ECC[v] * BLK[v];

  function rsMul(x, y) { let z = 0; for (let i = 7; i >= 0; i--) { z = (z << 1) ^ ((z >>> 7) * 0x11D); z ^= ((y >>> i) & 1) * x; } return z; }
  function rsDiv(deg) { const r = []; for (let i = 0; i < deg - 1; i++) r.push(0); r.push(1); let root = 1;
    for (let i = 0; i < deg; i++) { for (let j = 0; j < r.length; j++) { r[j] = rsMul(r[j], root); if (j + 1 < r.length) r[j] ^= r[j + 1]; } root = rsMul(root, 2); } return r; }
  function rsRem(data, div) { const r = div.map(() => 0); for (const b of data) { const f = b ^ r.shift(); r.push(0); div.forEach((c, i) => r[i] ^= rsMul(c, f)); } return r; }

  function utf8(str) { return Array.from(new TextEncoder().encode(str)); }

  function encode(text) {
    const bytes = utf8(text);
    let ver = 1;
    for (; ver <= 10; ver++) { const cc = ver <= 9 ? 8 : 16; if (4 + cc + bytes.length * 8 <= dataCw(ver) * 8) break; }
    if (ver > 10) throw new Error("QR: النص طويل جدًا");
    const bits = []; const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
    put(4, 4); put(bytes.length, ver <= 9 ? 8 : 16); bytes.forEach(b => put(b, 8));
    const cap = dataCw(ver) * 8;
    put(0, Math.min(4, cap - bits.length)); put(0, (8 - bits.length % 8) % 8);
    for (let pad = 0xEC; bits.length < cap; pad ^= 0xEC ^ 0x11) put(pad, 8);
    const data = []; for (let i = 0; i < bits.length; i += 8) { let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
    return { ver, data };
  }

  function interleave(ver, data) {
    const nb = BLK[ver], el = ECC[ver], raw = Math.floor(rawModules(ver) / 8), ns = nb - raw % nb, sl = Math.floor(raw / nb);
    const blocks = [], div = rsDiv(el);
    for (let i = 0, k = 0; i < nb; i++) {
      const dat = data.slice(k, k + sl - el + (i < ns ? 0 : 1)); k += dat.length;
      const ecc = rsRem(dat, div); if (i < ns) dat.push(0); blocks.push(dat.concat(ecc));
    }
    const out = [];
    for (let i = 0; i < blocks[0].length; i++) blocks.forEach((b, j) => { if (i !== sl - el || j >= ns) out.push(b[i]); });
    return out;
  }

  function build(text) {
    const { ver, data } = encode(text);
    const size = ver * 4 + 17;
    const mod = Array.from({ length: size }, () => Array(size).fill(false));
    const fn = Array.from({ length: size }, () => Array(size).fill(false));
    const setF = (x, y, d) => { mod[y][x] = d; fn[y][x] = true; };

    for (let i = 0; i < size; i++) { setF(6, i, i % 2 === 0); setF(i, 6, i % 2 === 0); }
    const finder = (cx, cy) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy)), x = cx + dx, y = cy + dy;
      if (x >= 0 && x < size && y >= 0 && y < size) setF(x, y, d !== 2 && d !== 4); } };
    finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
    const pos = (() => { if (ver === 1) return []; const n = Math.floor(ver / 7) + 2; const step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
      const r = [6]; for (let p = size - 7; r.length < n; p -= step) r.splice(1, 0, p); return r; })();
    const n = pos.length;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if ((i === 0 && j === 0) || (i === 0 && j === n - 1) || (i === n - 1 && j === 0)) continue;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) setF(pos[i] + dx, pos[j] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    const drawFormat = mask => {
      const d = (0 << 3) | mask; let rem = d; for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
      const bits = ((d << 10) | rem) ^ 0x5412;
      for (let i = 0; i <= 5; i++) setF(8, i, bit(bits, i)); setF(8, 7, bit(bits, 6)); setF(8, 8, bit(bits, 7)); setF(7, 8, bit(bits, 8));
      for (let i = 9; i < 15; i++) setF(14 - i, 8, bit(bits, i));
      for (let i = 0; i < 8; i++) setF(size - 1 - i, 8, bit(bits, i));
      for (let i = 8; i < 15; i++) setF(8, size - 15 + i, bit(bits, i));
      setF(8, size - 8, true);
    };
    drawFormat(0);
    if (ver >= 7) { let rem = ver; for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1F25);
      const bits = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) { const c = bit(bits, i), a = size - 11 + i % 3, b = Math.floor(i / 3); setF(a, b, c); setF(b, a, c); } }

    const cw = interleave(ver, data);
    let i = 0;
    for (let right = size - 1; right >= 1; right -= 2) { if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - vert : vert;
        if (!fn[y][x] && i < cw.length * 8) { mod[y][x] = bit(cw[i >>> 3], 7 - (i & 7)); i++; } } }

    const applyMask = m => { for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let inv; switch (m) { case 0: inv = (x + y) % 2 === 0; break; case 1: inv = y % 2 === 0; break; case 2: inv = x % 3 === 0; break; case 3: inv = (x + y) % 3 === 0; break;
        case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break; case 5: inv = x * y % 2 + x * y % 3 === 0; break;
        case 6: inv = (x * y % 2 + x * y % 3) % 2 === 0; break; default: inv = ((x + y) % 2 + x * y % 3) % 2 === 0; }
      if (!fn[y][x] && inv) mod[y][x] = !mod[y][x]; } };

    const penalty = () => {
      let r = 0;
      const line = get => { let run = 1; for (let k = 1; k < size; k++) { if (get(k) === get(k - 1)) { run++; if (run === 5) r += 3; else if (run > 5) r++; } else run = 1; } };
      for (let y = 0; y < size; y++) line(k => mod[y][k]);
      for (let x = 0; x < size; x++) line(k => mod[k][x]);
      for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) { const c = mod[y][x]; if (c === mod[y][x + 1] && c === mod[y + 1][x] && c === mod[y + 1][x + 1]) r += 3; }
      const pat = [1, 0, 1, 1, 1, 0, 1];
      const scan = get => { for (let k = 0; k <= size - 7; k++) { let ok = true; for (let t = 0; t < 7; t++) if ((get(k + t) ? 1 : 0) !== pat[t]) { ok = false; break; }
        if (!ok) continue; const w = (a, b) => { for (let t = a; t < b; t++) if (t >= 0 && t < size && get(t)) return false; return true; };
        if (w(k - 4, k) || w(k + 7, k + 11)) r += 40; } };
      for (let y = 0; y < size; y++) scan(k => mod[y][k]);
      for (let x = 0; x < size; x++) scan(k => mod[k][x]);
      let dark = 0; mod.forEach(row => row.forEach(c => { if (c) dark++; }));
      r += Math.floor(Math.abs(dark * 20 - size * size * 10) / (size * size)) * 10;   // N4 تقريبي
      return r;
    };
    let best = 0, bestP = Infinity;
    for (let m = 0; m < 8; m++) { applyMask(m); drawFormat(m); const p = penalty(); if (p < bestP) { bestP = p; best = m; } applyMask(m); }
    applyMask(best); drawFormat(best);
    return { size, get: (x, y) => x >= 0 && y >= 0 && x < size && y < size && mod[y][x] };
  }

  function toSVG(text, o = {}) {
    const q = build(text), b = o.border == null ? 4 : o.border, dark = o.dark || "#000", light = o.light || "#fff";
    let d = ""; for (let y = 0; y < q.size; y++) for (let x = 0; x < q.size; x++) if (q.get(x, y)) d += `M${x + b},${y + b}h1v1h-1z`;
    const n = q.size + b * 2;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="${light}"/><path d="${d}" fill="${dark}"/></svg>`;
  }
  function draw(ctx, x, y, px, text, o = {}) {
    const q = build(text), b = o.border == null ? 4 : o.border, n = q.size + b * 2;
    const u = Math.max(1, Math.floor(px / n)), off = Math.floor((px - u * n) / 2);   // وحدة صحيحة لتفادي الخطوط الفاصلة
    ctx.fillStyle = o.light || "#fff"; ctx.fillRect(x, y, px, px); ctx.fillStyle = o.dark || "#000";
    for (let j = 0; j < q.size; j++) for (let i = 0; i < q.size; i++) if (q.get(i, j)) ctx.fillRect(x + off + (i + b) * u, y + off + (j + b) * u, u, u);
  }
  window.KQR = { make: build, toSVG, draw };
})();
