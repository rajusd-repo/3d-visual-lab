/* PanelPDP — image functions (no UI). Exposes window.PDP.
 * v0.1 (2026-12-11): first version — straighten, colour fix, cut-out, texture tiling,
 * PR / HERO / DIM / LIFESTYLE renderers. Everything runs in the browser; nothing is uploaded.
 * v0.4 (2026-12-16): walls are LIT by code — flat material + flute shape (count, profile, depth) +
 *   room light; DIM gets a zoom circle with the profile. measureFlutes / flattenFlutes added.
 */
(function () {
  'use strict';
  const OUT = 2048;
  const PDP = { OUT };

  function canvas(w, h) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  PDP.canvas = canvas;
  const ctx2d = (c) => c.getContext('2d', { willReadFrequently: true });

  /* ---------- Geometry ---------- */
  // Homography mapping src[i] -> dst[i] (4 points each, {x,y}). Returns 3x3 as flat array of 9.
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const { x, y } = src[i], u = dst[i].x, v = dst[i].y;
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const n = 8;
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      const d = A[c][c] || 1e-12;
      for (let r = 0; r < n; r++) {
        if (r === c) continue;
        const f = A[r][c] / d;
        if (!f) continue;
        for (let k = c; k < n; k++) A[r][k] -= f * A[c][k];
        b[r] -= f * b[c];
      }
    }
    const h = b.map((v, i) => v / A[i][i]);
    return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
  }
  PDP.homography = homography;

  // Fill dst ImageData by sampling src ImageData through Hd2s (dst -> src). Bilinear; outside = transparent.
  function warpInto(src, dst, Hd2s) {
    const sw = src.width, sh = src.height, s = src.data, d = dst.data, dw = dst.width, dh = dst.height;
    const [a, b2, c, e, f, g, h, i2] = Hd2s;
    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const w = h * x + i2 * y + 1;
        const sx = (a * x + b2 * y + c) / w - 0.5, sy = (e * x + f * y + g) / w - 0.5;
        const o = (y * dw + x) * 4;
        if (sx < -0.5 || sy < -0.5 || sx > sw - 0.5 || sy > sh - 0.5) { d[o + 3] = 0; continue; }
        let x0 = Math.floor(sx), y0 = Math.floor(sy);
        const fx = sx - x0, fy = sy - y0;
        let x1 = x0 + 1, y1 = y0 + 1;
        if (x0 < 0) x0 = 0; if (y0 < 0) y0 = 0; if (x1 > sw - 1) x1 = sw - 1; if (y1 > sh - 1) y1 = sh - 1;
        const p00 = (y0 * sw + x0) * 4, p10 = (y0 * sw + x1) * 4, p01 = (y1 * sw + x0) * 4, p11 = (y1 * sw + x1) * 4;
        const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
        // premultiplied by alpha so transparent pixels do not bleed colour
        const a00 = s[p00 + 3] * w00, a10 = s[p10 + 3] * w10, a01 = s[p01 + 3] * w01, a11 = s[p11 + 3] * w11;
        const A = a00 + a10 + a01 + a11;
        if (A <= 0.001) { d[o + 3] = 0; continue; }
        d[o] = (s[p00] * a00 + s[p10] * a10 + s[p01] * a01 + s[p11] * a11) / A;
        d[o + 1] = (s[p00 + 1] * a00 + s[p10 + 1] * a10 + s[p01 + 1] * a01 + s[p11 + 1] * a11) / A;
        d[o + 2] = (s[p00 + 2] * a00 + s[p10 + 2] * a10 + s[p01 + 2] * a01 + s[p11 + 2] * a11) / A;
        d[o + 3] = A;
      }
    }
  }

  /* ---------- Photo analysis ---------- */
  function imageData(img, maxSide) {
    const sc = maxSide ? Math.min(1, maxSide / Math.max(img.width, img.height)) : 1;
    const c = canvas(img.width * sc, img.height * sc);
    ctx2d(c).drawImage(img, 0, 0, c.width, c.height);
    return { data: ctx2d(c).getImageData(0, 0, c.width, c.height), scale: sc };
  }
  const median = (arr) => { const a = arr.slice().sort((p, q) => p - q); return a[a.length >> 1] || 0; };

  // Guess the 4 corners of the sample: largest region that differs from the border colour.
  function cornersFrom(img, method) {
    const { data: id, scale } = imageData(img, 480);
    const w = id.width, h = id.height, d = id.data;
    // method 'palette': background = close to ANY colour seen along the photo border (uneven boards).
    // method 'median': background = close to the median border colour.
    const pal = [];
    const take = (x, y) => { const o = (y * w + x) * 4; pal.push([d[o], d[o + 1], d[o + 2]]); };
    for (let x = 0; x < w; x += 6) { take(x, 1); take(x, h - 2); }
    for (let y = 0; y < h; y += 6) { take(1, y); take(w - 2, y); }
    const fg = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) {
      const o = i * 4, r = d[o], g2 = d[o + 1], b2 = d[o + 2];
      let near = false;
      for (let k = 0; k < pal.length; k++) {
        const p = pal[k];
        if (Math.abs(r - p[0]) + Math.abs(g2 - p[1]) + Math.abs(b2 - p[2]) < 40) { near = true; break; }
      }
      fg[i] = near ? 0 : 1;
    }
    if (method === 'median') {
      const med = [0, 1, 2].map((k) => median(pal.map((p) => p[k])));
      for (let i = 0; i < w * h; i++) {
        const o = i * 4;
        fg[i] = (Math.abs(d[o] - med[0]) + Math.abs(d[o + 1] - med[1]) + Math.abs(d[o + 2] - med[2])) > 64 ? 1 : 0;
      }
    }
    // remove thin bits (sleeve edges, shadows, dust) touching the sample: opening with a 7×7 square
    const morph = (src, erode, r) => {
      const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let v = erode ? 1 : 0;
        for (let k = -r; k <= r; k++) { const xx = x + k; const p = xx < 0 || xx >= w ? (erode ? 0 : 0) : src[y * w + xx]; if (erode ? !p : p) { v = erode ? 0 : 1; break; } }
        tmp[y * w + x] = v;
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let v = erode ? 1 : 0;
        for (let k = -r; k <= r; k++) { const yy = y + k; const p = yy < 0 || yy >= h ? 0 : tmp[yy * w + x]; if (erode ? !p : p) { v = erode ? 0 : 1; break; } }
        out[y * w + x] = v;
      }
      return out;
    };
    fg.set(morph(morph(fg, true, 3), false, 3));
    // largest 4-connected component
    const lab = new Int32Array(w * h); let best = 0, bestN = 0, cur = 0; const q = new Int32Array(w * h);
    for (let i = 0; i < w * h; i++) {
      if (!fg[i] || lab[i]) continue;
      cur++; let qh = 0, qt = 0, n = 0; q[qt++] = i; lab[i] = cur;
      while (qh < qt) {
        const p = q[qh++]; n++;
        const x = p % w, y = (p / w) | 0;
        const nb = [x > 0 ? p - 1 : -1, x < w - 1 ? p + 1 : -1, y > 0 ? p - w : -1, y < h - 1 ? p + w : -1];
        for (const k of nb) if (k >= 0 && fg[k] && !lab[k]) { lab[k] = cur; q[qt++] = k; }
      }
      if (n > bestN) { bestN = n; best = cur; }
    }
    const W = img.width, H = img.height;
    if (bestN < w * h * 0.05) {
      return null;
    }
    // Smallest rotated rectangle around the region (search ±25°), corners in TL, TR, BR, BL order.
    const pts = [];
    for (let y = 0; y < h; y++) {
      let minX = -1, maxX = -1;
      for (let x = 0; x < w; x++) if (lab[y * w + x] === best) { if (minX < 0) minX = x; maxX = x; }
      if (minX >= 0) { pts.push([minX, y], [maxX + 1, y], [minX, y + 1], [maxX + 1, y + 1]); }
    }
    let bestA = 1e18, bestR = null;
    for (let deg = -25; deg <= 25; deg += 0.25) {
      const a = deg * Math.PI / 180, c = Math.cos(a), s2 = Math.sin(a);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of pts) {
        const u = x * c + y * s2, v = -x * s2 + y * c;
        if (u < x0) x0 = u; if (u > x1) x1 = u; if (v < y0) y0 = v; if (v > y1) y1 = v;
      }
      const A = (x1 - x0) * (y1 - y0);
      if (A < bestA) { bestA = A; bestR = { c, s: s2, x0, x1, y0, y1 }; }
    }
    const { c, s: sn, x0, x1, y0, y1 } = bestR, k = 1 / scale;
    const back = (u, v) => ({ x: (u * c - v * sn) * k, y: (u * sn + v * c) * k });
    return [back(x0, y0), back(x1, y0), back(x1, y1), back(x0, y1)];
  }
  PDP.detectCorners = function (img) {
    const area = (q) => { if (!q) return 0; let s = 0; for (let i = 0; i < 4; i++) { const p = q[i], n = q[(i + 1) % 4]; s += p.x * n.y - n.x * p.y; } return Math.abs(s) / 2; };
    const full = img.width * img.height;
    const ok = (q) => q && area(q) < full * 0.97 ? q : null;
    const med = ok(cornersFrom(img, 'median')), pal = ok(cornersFrom(img, 'palette'));
    // palette is tighter on uneven backgrounds; fall back to median when palette lost part of a pale sample
    if (pal && (!med || area(pal) >= area(med) * 0.75)) return pal;
    if (med) return med;
    if (pal) return pal;
    const W = img.width, H = img.height;
    return [{ x: W * 0.05, y: H * 0.05 }, { x: W * 0.95, y: H * 0.05 }, { x: W * 0.95, y: H * 0.95 }, { x: W * 0.05, y: H * 0.95 }];
  };

  // Background colour = median along a ring just outside the corners.
  PDP.backgroundColour = function (img, corners) {
    const { data: id, scale } = imageData(img, 800);
    const w = id.width, h = id.height, d = id.data;
    const cx = corners.reduce((a, p) => a + p.x, 0) / 4, cy = corners.reduce((a, p) => a + p.y, 0) / 4;
    const ring = corners.map((p) => ({ x: (cx + (p.x - cx) * 1.06) * scale, y: (cy + (p.y - cy) * 1.10) * scale }));
    const R = [], G = [], B = [];
    for (let k = 0; k < 4; k++) {
      const a = ring[k], b = ring[(k + 1) % 4];
      for (let t = 0; t < 1; t += 0.01) {
        const x = Math.round(a.x + (b.x - a.x) * t), y = Math.round(a.y + (b.y - a.y) * t);
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const o = (y * w + x) * 4; R.push(d[o]); G.push(d[o + 1]); B.push(d[o + 2]);
      }
    }
    if (R.length < 20) return [235, 235, 235];
    return [median(R), median(G), median(B)];
  };

  /* ---------- Sample preparation ---------- */
  // Straighten: map the 4 corners to a rectangle `outW` px wide. Returns canvas (opaque RGB).
  PDP.rectify = function (img, corners, outW) {
    const [tl, tr, br, bl] = corners;
    const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    const wAvg = (dist(tl, tr) + dist(bl, br)) / 2, hAvg = (dist(tl, bl) + dist(tr, br)) / 2;
    const outH = Math.round(outW * hAvg / wAvg);
    const src = imageData(img).data;
    const c = canvas(outW, outH), cx = ctx2d(c);
    const dst = cx.createImageData(c.width, c.height);
    const Hd2s = homography([{ x: 0, y: 0 }, { x: outW, y: 0 }, { x: outW, y: outH }, { x: 0, y: outH }], corners);
    warpInto(src, dst, Hd2s);
    cx.putImageData(dst, 0, 0);
    return c;
  };

  // Colour: white balance from background, then brightness / contrast / saturation. In place on a canvas.
  PDP.adjust = function (c, bg, o) {
    const cx = ctx2d(c), id = cx.getImageData(0, 0, c.width, c.height), d = id.data;
    let gains = [1, 1, 1];
    const mean = (bg[0] + bg[1] + bg[2]) / 3;
    const base = o.exposure ? Math.min(2.2, 244 / Math.max(20, mean)) : 1;   // brighten evenly
    const k = o.whiteBalance ? (o.wbStrength == null ? 1 : o.wbStrength) : 0; // 0 = keep photo colour, 1 = neutral background
    gains = bg.map((v) => base * Math.pow(mean / Math.max(20, v), k));
    const br = (o.brightness || 0) * 1.28, ct = 1 + (o.contrast || 0) / 100, sat = 1 + (o.saturation || 0) / 100;
    for (let i = 0; i < d.length; i += 4) {
      let r = d[i] * gains[0], g = d[i + 1] * gains[1], b = d[i + 2] * gains[2];
      r = (r - 128) * ct + 128 + br; g = (g - 128) * ct + 128 + br; b = (b - 128) * ct + 128 + br;
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      d[i] = l + (r - l) * sat; d[i + 1] = l + (g - l) * sat; d[i + 2] = l + (b - l) * sat;
    }
    cx.putImageData(id, 0, 0);
    return bg.map((v, k) => Math.min(255, Math.max(0, ((v * gains[k] - 128) * ct + 128 + br))));
  };

  // Unsharp mask (helps after upscaling small vendor photos).
  PDP.sharpen = function (c, amount) {
    if (!amount) return;
    const blur = canvas(c.width, c.height), bx = ctx2d(blur);
    bx.filter = 'blur(1.4px)';
    bx.drawImage(c, 0, 0);
    if (bx.filter !== 'blur(1.4px)') return; // browser without canvas filters: skip
    const cx = ctx2d(c), a = cx.getImageData(0, 0, c.width, c.height), b = bx.getImageData(0, 0, c.width, c.height);
    const d = a.data, e = b.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] += (d[i] - e[i]) * amount; d[i + 1] += (d[i + 1] - e[i + 1]) * amount; d[i + 2] += (d[i + 2] - e[i + 2]) * amount;
    }
    cx.putImageData(a, 0, 0);
  };

  // Remove background visible inside the straightened sample (e.g. above lower grooves):
  // flood fill from the edges through pixels close to the background colour.
  PDP.cutout = function (c, bg, tol) {
    const cx = ctx2d(c), id = cx.getImageData(0, 0, c.width, c.height), d = id.data, w = c.width, h = c.height;
    const near = (p) => { const o = p * 4; return d[o + 3] < 10 || (Math.abs(d[o] - bg[0]) + Math.abs(d[o + 1] - bg[1]) + Math.abs(d[o + 2] - bg[2])) < tol; };
    const seen = new Uint8Array(w * h), q = new Int32Array(w * h); let qh = 0, qt = 0;
    const push = (p) => { if (!seen[p] && near(p)) { seen[p] = 1; q[qt++] = p; } };
    for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    while (qh < qt) {
      const p = q[qh++], x = p % w, y = (p / w) | 0;
      if (x > 0) push(p - 1); if (x < w - 1) push(p + 1); if (y > 0) push(p - w); if (y < h - 1) push(p + w);
    }
    for (let p = 0; p < w * h; p++) {
      if (seen[p]) { d[p * 4 + 3] = 0; continue; }
      const x = p % w, y = (p / w) | 0;
      const edge = (x > 0 && seen[p - 1]) || (x < w - 1 && seen[p + 1]) || (y > 0 && seen[p - w]) || (y < h - 1 && seen[p + w]);
      if (edge) d[p * 4 + 3] = 140;
    }
    cx.putImageData(id, 0, 0);
  };

  // Crop the texture area (guides are fractions 0..1 of the sample) and the top "cap" above it.
  PDP.makeTile = function (sample, g) {
    const x0 = Math.round(g.l * sample.width), x1 = Math.round(g.r * sample.width);
    const y0 = Math.round(g.t * sample.height), y1 = Math.round(g.b * sample.height);
    const tile = canvas(x1 - x0, y1 - y0), tx = ctx2d(tile);
    tx.fillStyle = '#808080'; tx.fillRect(0, 0, tile.width, tile.height);
    tx.drawImage(sample, x0, y0, tile.width, tile.height, 0, 0, tile.width, tile.height);
    let cap = null;
    if (y0 > 2) {
      cap = canvas(x1 - x0, y0);
      ctx2d(cap).drawImage(sample, x0, 0, cap.width, y0, 0, 0, cap.width, y0);
    }
    return { tile, cap };
  };

  /* ---------- Texture extension ---------- */
  // A vertical strip `w` px wide and `h` px tall made by repeating the tile.
  // mode 'mirror': every other copy flipped (no hard seams). mode 'blend': copies cross-faded.
  PDP.column = function (tile, w, h, mode, stretch) {
    w = Math.round(w);
    const th = Math.max(4, Math.round(tile.height * (w / tile.width) * (stretch || 1)));
    const c = canvas(w, h), cx = ctx2d(c);
    cx.imageSmoothingQuality = 'high';
    if (mode === 'blend') {
      const ov = Math.max(2, Math.round(th * 0.18));
      const faded = canvas(w, th), fx = ctx2d(faded);
      fx.imageSmoothingQuality = 'high';
      fx.drawImage(tile, 0, 0, w, th);
      const mask = canvas(w, th), mx = ctx2d(mask);
      const gr = mx.createLinearGradient(0, 0, 0, ov);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)');
      mx.fillStyle = gr; mx.fillRect(0, 0, w, ov);
      mx.fillStyle = '#000'; mx.fillRect(0, ov, w, th - ov);
      fx.globalCompositeOperation = 'destination-in';
      fx.drawImage(mask, 0, 0);
      const step = th - ov;
      cx.drawImage(tile, 0, 0, w, th);
      for (let y = step; y < h; y += step) cx.drawImage(faded, 0, y, w, th);
    } else {
      let i = 0;
      for (let y = 0; y < h; y += th, i++) {
        if (i % 2) {
          cx.save(); cx.translate(0, y + th); cx.scale(1, -1);
          cx.drawImage(tile, 0, 0, w, th); cx.restore();
        } else cx.drawImage(tile, 0, y, w, th);
      }
    }
    return c;
  };

  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  function hashStr(t) { let h = 2166136261; for (const ch of String(t)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

  /* ---------- Lit panels (v0.4): material + flute shape + light, all by code ---------- */
  // Why: image AI cannot keep 12 px flutes at true scale (it redraws them 3–10× too wide), so the
  // panel's SHAPE is made here from numbers (flutes per panel, profile, depth) and lit like a 3D
  // surface; AI only supplies the flat MATERIAL (colour + grain), which has no geometry to get wrong.

  // How many flutes one panel has, measured from the straightened sample (column-brightness repeat).
  PDP.measureFlutes = function (tile) {
    const w = tile.width, h = tile.height; if (w < 24 || h < 8) return null;
    const d = ctx2d(tile).getImageData(0, 0, w, h).data, p = new Float64Array(w);
    for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = Math.floor(h * 0.1); y < h * 0.9; y++) { const o = (y * w + x) * 4; s += d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11; n++; } p[x] = n ? s / n : 0; }
    const r = Math.max(3, Math.floor(w / 6)), hp = new Float64Array(w);
    for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let k = -r; k <= r; k++) { s += p[Math.min(w - 1, Math.max(0, x + k))]; n++; } hp[x] = p[x] - s / n; }
    let m = 0; for (let x = 0; x < w; x++) m += hp[x]; m /= w; for (let x = 0; x < w; x++) hp[x] -= m;
    const ac = (l) => { let s = 0; for (let x = 0; x + l < w; x++) s += hp[x] * hp[x + l]; return s / (w - l); };
    const a0 = ac(0) || 1, A = []; for (let l = 0; l <= w / 2 + 1; l++) A.push(ac(l) / a0);
    const peaks = []; for (let l = 3; l < A.length - 1; l++) if (A[l] > A[l - 1] && A[l] >= A[l + 1] && A[l] > 0.1) peaks.push(l);
    if (!peaks.length) return null;
    const best = Math.max(...peaks.map((l) => A[l])), first = peaks.find((l) => A[l] >= 0.6 * best);
    return { count: Math.max(1, Math.round(w / first)), confidence: Math.round(A[first] * 100) / 100 };
  };

  // Turn a photo of the fluted face into flat material: remove the column-to-column brightness that
  // the flutes and the studio glare make (only at flute-sized scales, so broad grain stays).
  PDP.flattenFlutes = function (src, periodPx) {
    const w = src.width, h = src.height, c = canvas(w, h), cx = ctx2d(c); cx.drawImage(src, 0, 0);
    const id = cx.getImageData(0, 0, w, h), d = id.data, col = new Float64Array(w);
    for (let x = 0; x < w; x++) { let s = 0; for (let y = 0; y < h; y++) { const o = (y * w + x) * 4; s += d[o] * 0.3 + d[o + 1] * 0.59 + d[o + 2] * 0.11; } col[x] = s / h || 1; }
    const r = Math.max(3, Math.round((periodPx || w / 4) * 1.5));
    for (let x = 0; x < w; x++) {
      let s = 0, n = 0; for (let k = -r; k <= r; k++) { const i = x + k; if (i >= 0 && i < w) { s += col[i]; n++; } }
      const g = Math.min(1.6, Math.max(0.6, (s / n) / col[x]));
      for (let y = 0; y < h; y++) { const o = (y * w + x) * 4; d[o] *= g; d[o + 1] *= g; d[o + 2] *= g; d[o + 3] = 255; }
    }
    cx.putImageData(id, 0, 0); return c;
  };

  // Cross-section of one flute of width c (mm), front depth d (mm). Returns [z, slope dz/dx, zmax].
  function fluteZ(shape, x, c, d) {
    if (shape === 'round' || shape === 'cove') {
      const s = Math.max(0.2, Math.min(d, c * 0.5 - 0.05)), R = (c * c / 4 + s * s) / (2 * s), u = x - c / 2;
      const q = Math.sqrt(Math.max(1e-6, R * R - u * u)); let z = q - (R - s), sl = -u / q;
      if (shape === 'cove') { z = s - z; sl = -sl; }
      return [Math.max(0, z), sl, s];
    }
    if (shape === 'halfround') { const g = c * 0.16; if (x < g / 2 || x > c - g / 2) return [0, 0, d]; return fluteZ('round', x - g / 2, c - g, d); }
    const a = Math.min(x, c - x), side = x < c / 2 ? 1 : -1; // distance from the groove (grooves sit on the flute edges)
    if (shape === 'slat') { const g = Math.max(1.2, c * 0.16), b = 0.6; if (a < g / 2) return [0, 0, d]; if (a < g / 2 + b) return [d * (a - g / 2) / b, side * d / b, d]; return [d, 0, d]; }
    if (shape === 'vgroove') { const g = Math.max(1.5, c * 0.14); if (a < g / 2) return [d * a / (g / 2), side * d / (g / 2), d]; return [d, 0, d]; }
    return [d, 0, d]; // flat
  }

  // Light for each wall column: unit vector [x, z] pointing from the wall to the light.
  function lightFor(cfg, pxPerMm) {
    const f = (cfg && cfg.fill) || [-0.35, 0.94], lamp = cfg && cfg.lamp;
    return (xpx) => {
      let lx = f[0], lz = f[1];
      if (lamp) { const dx = lamp.xMm - xpx / pxPerMm, n = Math.hypot(dx, lamp.distMm); lx = lx * (1 - lamp.weight) + dx / n * lamp.weight; lz = lz * (1 - lamp.weight) + lamp.distMm / n * lamp.weight; }
      const n = Math.hypot(lx, lz); return [lx / n, lz / n];
    };
  }

  // Brightness multiplier S and added highlight P for every column (8 sub-samples per pixel = no stair-steps).
  function shadeColumns(n, startPx, s, look, lightAt) {
    const S = new Float32Array(n), P = new Float32Array(n), SUB = 8;
    const W = look.widthMm, N = look.flutes > 0 ? look.flutes : 0, c = N ? W / N : W, d = look.depthMm, joint = 0.9;
    const amb = 0.42, ao = 0.38, ks = 0.10, shin = 26;
    for (let x = 0; x < n; x++) {
      const [lx, lz] = lightAt(x + 0.5); const hl = Math.hypot(lx, lz + 1), hx = lx / hl, hz = (lz + 1) / hl, flatSpec = Math.pow(hz, shin);
      let ss = 0, pp = 0;
      for (let k = 0; k < SUB; k++) {
        const mm = (x + (k + 0.5) / SUB - startPx) / s, up = ((mm % W) + W) % W;
        if (up < joint / 2 || up > W - joint / 2) { ss += 0.32; continue; } // panel joint
        const [z, sl, zmax] = N ? fluteZ(look.shape, up - Math.floor(up / c) * c, c, d) : [d, 0, d];
        const len = Math.sqrt(1 + sl * sl), nl = (-sl * lx + lz) / len, nh = (-sl * hx + hz) / len;
        const occl = zmax > 0 ? 1 - ao * Math.pow(1 - z / zmax, 1.4) : 1;
        ss += (amb + (1 - amb) * Math.max(0, nl) / lz) * occl;
        pp += ks * Math.max(0, Math.pow(Math.max(0, nh), shin) - flatSpec) * occl;
      }
      S[x] = ss / SUB; P[x] = pp / SUB;
    }
    return { S, P };
  }

  // Flat wall (flatW x flatH px at s px/mm): panels every widthMm, each cut from a different part of the material.
  function litWall(look, flatW, flatH, s, startPx, lightAt, rand) {
    const c = canvas(flatW, flatH), cx = ctx2d(c); cx.imageSmoothingQuality = 'high';
    const m = look.mat, mpx = m.width / look.matMm, pw = look.widthMm * s;
    const cropW = Math.min(m.width, look.widthMm * mpx), tileH = Math.max(4, m.height / mpx * s * (look.stretch || 1));
    const tones = [];
    for (let i = 0; startPx + i * pw < flatW; i++) {
      const xa = startPx + i * pw, sx = rand() * (m.width - cropW), flip = rand() < 0.5, off = rand() * tileH * 2;
      cx.save(); cx.beginPath(); cx.rect(Math.floor(xa), 0, Math.ceil(pw) + 1, flatH); cx.clip();
      for (let y = -off, j = 0; y < flatH; y += tileH, j++) {
        if (y + tileH < 0) continue;
        cx.save(); cx.translate(xa + (flip ? pw : 0), y + (j % 2 ? tileH : 0)); cx.scale(flip ? -1 : 1, j % 2 ? -1 : 1);
        cx.drawImage(m, sx, 0, cropW, m.height, 0, 0, pw, tileH); cx.restore();
      }
      cx.restore();
      tones.push(1 + (rand() - 0.5) * 0.08); // ±4% per board, like real batches
    }
    const { S, P } = shadeColumns(flatW, startPx, s, look, lightAt);
    const mul = new Float32Array(flatW), add = new Float32Array(flatW);
    for (let x = 0; x < flatW; x++) { const t = tones[Math.min(tones.length - 1, Math.max(0, Math.floor((x + 0.5 - startPx) / pw)))] || 1; mul[x] = S[x] * t; add[x] = P[x] * 255; }
    const id = cx.getImageData(0, 0, flatW, flatH), dd = id.data;
    for (let y = 0; y < flatH; y++) for (let x = 0, o = y * flatW * 4; x < flatW; x++, o += 4) {
      dd[o] = dd[o] * mul[x] + add[x]; dd[o + 1] = dd[o + 1] * mul[x] + add[x]; dd[o + 2] = dd[o + 2] * mul[x] + add[x] * 0.97; dd[o + 3] = 255;
    }
    cx.putImageData(id, 0, 0);
    return c;
  }

  /* ---------- Room templates ---------- */
  // tpl = { base, mask, shade (Image), pxPerMm, floorY, width, height, light, plane? }
  // look = { mat (canvas), matMm (mm the material image is wide), stretch, widthMm, flutes, shape, depthMm, seed }
  PDP.renderWall = function (look, tpl) {
    const W = tpl.width, H = tpl.height;
    const rand = rng(hashStr(look.seed || 'x'));
    let wall;
    if (tpl.plane) {
      // Angled wall: build it flat in millimetres, then project it into the photo (perspective).
      const p = tpl.plane, s = p.pxPerMm;
      const Umm = Math.max(...p.mm.map((q) => q[0])), Hmm = Math.max(...p.mm.map((q) => q[1]));
      const flat = litWall(look, Math.ceil(Umm * s) + 2, Math.ceil(Hmm * s) + 2, s, 0, lightFor(tpl.light, s), rand);
      const src = ctx2d(flat).getImageData(0, 0, flat.width, flat.height);
      wall = canvas(W, H);
      const dst = ctx2d(wall).createImageData(W, H);
      const imgPts = p.img.map(([x, y]) => ({ x, y })), flatPts = p.mm.map(([u, v]) => ({ x: u * s, y: (Hmm - v) * s }));
      warpInto(src, dst, homography(imgPts, flatPts));
      ctx2d(wall).putImageData(dst, 0, 0);
    } else {
      wall = litWall(look, W, H, tpl.pxPerMm, -rand() * look.widthMm * tpl.pxPerMm, lightFor(tpl.light, tpl.pxPerMm), rand);
    }
    // Composite: out = base*(1-a) + panel*light*a
    const read = (im) => { const c = canvas(W, H); ctx2d(c).drawImage(im, 0, 0, W, H); return ctx2d(c).getImageData(0, 0, W, H).data; };
    const B = read(tpl.base), M = read(tpl.mask), S = read(tpl.shade);
    const out = ctx2d(wall).getImageData(0, 0, W, H), P = out.data;
    for (let i = 0; i < P.length; i += 4) {
      const a = M[i] / 255 * (P[i + 3] / 255);
      if (a <= 0) { P[i] = B[i]; P[i + 1] = B[i + 1]; P[i + 2] = B[i + 2]; P[i + 3] = 255; continue; }
      const r = P[i] * S[i] / 127.5, g = P[i + 1] * S[i + 1] / 127.5, b = P[i + 2] * S[i + 2] / 127.5;
      P[i] = B[i] + (Math.min(255, r) - B[i]) * a;
      P[i + 1] = B[i + 1] + (Math.min(255, g) - B[i + 1]) * a;
      P[i + 2] = B[i + 2] + (Math.min(255, b) - B[i + 2]) * a;
      P[i + 3] = 255;
    }
    ctx2d(wall).putImageData(out, 0, 0);
    return wall;
  };

  /* ---------- Outputs ---------- */
  PDP.renderPR = function (sample) {
    const c = canvas(OUT, OUT), cx = ctx2d(c);
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, OUT, OUT);
    const sc = Math.min(OUT * 0.9 / sample.width, OUT * 0.8 / sample.height);
    const w = sample.width * sc, h = sample.height * sc;
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(sample, (OUT - w) / 2, (OUT - h) / 2, w, h);
    return c;
  };

  // Draw `src` (canvas, a sub-rectangle) onto ImageData `dst` mapped to quad q (TL, TR, BR, BL).
  function drawQuad(dst, srcCanvas, sx, sy, sw, sh, q) {
    const part = ctx2d(srcCanvas).getImageData(sx, sy, Math.max(1, sw), Math.max(1, sh));
    const Hd2s = homography(q, [{ x: 0, y: 0 }, { x: sw, y: 0 }, { x: sw, y: sh }, { x: 0, y: sh }]);
    // only walk the quad's bounding box
    const xs = q.map((p) => p.x), ys = q.map((p) => p.y);
    const bx0 = Math.max(0, Math.floor(Math.min(...xs))), by0 = Math.max(0, Math.floor(Math.min(...ys)));
    const bx1 = Math.min(dst.width, Math.ceil(Math.max(...xs))), by1 = Math.min(dst.height, Math.ceil(Math.max(...ys)));
    const sub = new ImageData(bx1 - bx0, by1 - by0);
    const [a, b2, c, e, f, g, h, i2] = Hd2s;
    // shift: sub pixel (x,y) = dst pixel (x+bx0, y+by0)
    const shifted = [a, b2, c + a * bx0 + b2 * by0, e, f, g + e * bx0 + f * by0, h, i2, 1 + h * bx0 + i2 * by0].map((v, k, arr) => v / arr[8]);
    warpInto(part, sub, shifted);
    const D = dst.data, S = sub.data;
    for (let y = 0; y < sub.height; y++) for (let x = 0; x < sub.width; x++) {
      const so = (y * sub.width + x) * 4, al = S[so + 3] / 255;
      if (!al) continue;
      const o = ((y + by0) * dst.width + (x + bx0)) * 4, inv = 1 - al;
      D[o] = S[so] * al + D[o] * inv; D[o + 1] = S[so + 1] * al + D[o + 1] * inv; D[o + 2] = S[so + 2] * al + D[o + 2] * inv;
      D[o + 3] = Math.min(255, S[so + 3] + D[o + 3] * inv);
    }
  }

  // HERO: the sample lying on a table at an angle; its face is flat and the cut edge (below the
  // bottom guide) stands up at the front, so the thickness reads like a real 3D sample.
  PDP.renderHero = function (sample, guides, o) {
    o = o || {};
    const c = canvas(OUT, OUT), cx = ctx2d(c);
    const g = cx.createRadialGradient(OUT * 0.22, OUT * 0.12, 50, OUT * 0.45, OUT * 0.4, OUT * 1.15);
    g.addColorStop(0, '#f1efec'); g.addColorStop(0.55, '#d6d1cc'); g.addColorStop(1, '#b3aca5');
    cx.fillStyle = g; cx.fillRect(0, 0, OUT, OUT);
    const ang = (o.angle == null ? -12 : o.angle) * Math.PI / 180;
    const tilt = o.tilt == null ? 0.72 : o.tilt;     // how much of the face we see (camera height)
    const persp = o.persp == null ? 0.28 : o.persp;  // far edge smaller
    const cut = Math.round((guides && guides.b < 0.995 ? guides.b : 1) * sample.height);
    const faceH = cut, edgeH = sample.height - cut;
    const aspect = faceH / sample.width;
    let Wd = 1620, Hd = Wd * aspect;
    if (Hd * tilt > 1050) { Hd = 1050 / tilt; Wd = Hd / aspect; }
    const pxPerSample = Wd / sample.width;
    const proj = (x, y) => {
      const rx = x * Math.cos(ang) - y * Math.sin(ang), ry = x * Math.sin(ang) + y * Math.cos(ang);
      const s = 1 / (1 + persp * (-ry) / Math.max(Hd, 600));
      return { x: OUT / 2 + rx * s, y: OUT * 0.5 + ry * tilt * s, s };
    };
    const face = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => proj(u * Wd / 2, v * Hd / 2));
    // cut edge: hangs straight down from the front edge of the face
    const eh = edgeH * pxPerSample * Math.sqrt(1 - tilt * tilt) * 1.15;
    const edge = [face[3], face[2], { x: face[2].x, y: face[2].y + eh * face[2].s }, { x: face[3].x, y: face[3].y + eh * face[3].s }];
    const layer = canvas(OUT, OUT), lx = ctx2d(layer);
    const id = lx.createImageData(OUT, OUT);
    drawQuad(id, sample, 0, 0, sample.width, faceH, face);
    if (edgeH > 2) {
      // the cut edge faces the camera but gets a little less light than the top face
      const strip = canvas(sample.width, edgeH), sx2 = ctx2d(strip);
      sx2.drawImage(sample, 0, cut, sample.width, edgeH, 0, 0, sample.width, edgeH);
      sx2.globalCompositeOperation = 'source-atop'; sx2.fillStyle = 'rgba(40,30,20,0.12)'; sx2.fillRect(0, 0, strip.width, edgeH);
      drawQuad(id, strip, 0, 0, strip.width, edgeH, edge);
    }
    lx.putImageData(id, 0, 0);
    const sil = canvas(OUT, OUT), sx = ctx2d(sil);
    sx.drawImage(layer, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#2a211a'; sx.fillRect(0, 0, OUT, OUT);
    cx.save(); cx.globalAlpha = 0.30; cx.filter = 'blur(30px)'; cx.drawImage(sil, 22, 46); cx.restore();
    cx.save(); cx.globalAlpha = 0.50; cx.filter = 'blur(4px)'; cx.drawImage(sil, 2, 7); cx.restore();
    cx.drawImage(layer, 0, 0);
    return c;
  };

  function arrowHead(cx, x, y, dir, size) {
    // dir: 'up' | 'down' | 'left' | 'right'
    const s = size, a = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[dir];
    const px = -a[1], py = a[0];
    cx.beginPath();
    cx.moveTo(x, y);
    cx.lineTo(x - a[0] * s * 1.6 + px * s * 0.75, y - a[1] * s * 1.6 + py * s * 0.75);
    cx.lineTo(x - a[0] * s * 1.6 - px * s * 0.75, y - a[1] * s * 1.6 - py * s * 0.75);
    cx.closePath(); cx.fill();
  }

  // DIM: bedroom on the left; on the right one full panel at its TRUE width : height ratio with
  // code-drawn dimensions, plus a zoom circle that shows the real flute shape (too fine to see at full size).
  PDP.renderDim = function (look, tpl, dims) {
    const c = canvas(OUT, OUT), cx = ctx2d(c);
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, OUT, OUT);
    cx.drawImage(PDP.renderWall(look, tpl), 0, 0);
    const font = (px) => `500 ${px}px "Roboto Condensed", "Arial Narrow", Arial, sans-serif`;
    const W = Math.max(1, dims.width), Hmm = Math.max(1, dims.height);
    const ZR = 96;                                        // zoom circle radius
    const areaL = tpl.width + 150, areaR = OUT - 50 - 2 * ZR - 40;
    const areaT = 150, areaB = 1735;
    const s = Math.min((areaB - areaT) / Hmm, (areaR - areaL) / W);   // px per mm, same both ways
    const pw = Math.max(6, Math.round(W * s)), ph = Math.max(6, Math.round(Hmm * s));
    const midX = (areaL + areaR) / 2;
    const x0 = Math.round(midX - pw / 2), x1 = x0 + pw;
    const top = Math.round((areaT + areaB) / 2 - ph / 2), bottom = top + ph;
    const front = lightFor({ fill: [-0.4, 0.92] }, s), rand = rng(hashStr((look.seed || 'x') + 'dim'));
    cx.drawImage(litWall(look, pw, ph, s, 0, front, rand), x0, top);
    cx.strokeStyle = 'rgba(0,0,0,0.10)'; cx.lineWidth = 1.5; cx.strokeRect(x0 + 0.75, top + 0.75, pw - 1.5, ph - 1.5);
    // zoom circle: about three flutes across, with the cut edge (profile) along its bottom
    const N = look.flutes > 0 ? look.flutes : 0, fw = N ? W / N : W;
    const spanMm = Math.min(W, Math.max(fw * 3, 24)), zs = 2 * ZR / spanMm;
    const zx = OUT - 50 - ZR, zy = Math.round((top + bottom) / 2);
    const patch = canvas(2 * ZR, 2 * ZR), px = ctx2d(patch);
    const startPx = -((W - spanMm) / 2) * zs;           // centre of the panel
    px.drawImage(litWall(look, 2 * ZR, 2 * ZR, zs, startPx, front, rng(hashStr((look.seed || 'x') + 'zoom'))), 0, 0);
    // profile band: panel thickness seen from just above the cut, top edge follows the flute shape
    const T = Math.max(4, Math.min(dims.depth || 12, spanMm * 0.3)), base = 2 * ZR - 10, band = T * zs;
    px.beginPath(); px.moveTo(0, 2 * ZR);
    for (let x = 0; x <= 2 * ZR; x++) {
      const mm = (x - startPx) / zs, up = ((mm % W) + W) % W;
      const z = N ? fluteZ(look.shape, up - Math.floor(up / fw) * fw, fw, look.depthMm)[0] : look.depthMm;
      px.lineTo(x, base - band + (look.depthMm - z) * zs * 0.55);
    }
    px.lineTo(2 * ZR, 2 * ZR); px.closePath();
    px.fillStyle = look.edgeColour || '#cdbfa8'; px.fill();
    px.strokeStyle = 'rgba(0,0,0,0.35)'; px.lineWidth = 1.5; px.stroke();
    cx.save(); cx.beginPath(); cx.arc(zx, zy, ZR, 0, Math.PI * 2); cx.clip(); cx.drawImage(patch, zx - ZR, zy - ZR); cx.restore();
    cx.strokeStyle = '#111'; cx.lineWidth = 3; cx.beginPath(); cx.arc(zx, zy, ZR, 0, Math.PI * 2); cx.stroke();
    // leader: small ring on the panel → circle
    const ly = zy, lr = Math.max(8, Math.min(22, pw * 0.3));
    cx.lineWidth = 2.5; cx.beginPath(); cx.arc((x0 + x1) / 2, ly, lr, 0, Math.PI * 2); cx.stroke();
    cx.beginPath(); cx.moveTo((x0 + x1) / 2 + lr, ly); cx.lineTo(zx - ZR, ly); cx.stroke();
    // dimension lines
    const ink = '#111';
    cx.strokeStyle = ink; cx.fillStyle = ink; cx.lineWidth = 4; cx.lineCap = 'butt';
    const ah = Math.min(11, pw / 5, ph / 5);
    const yW = top - 50;
    cx.beginPath(); cx.moveTo(x0 + ah, yW); cx.lineTo(x1 - ah, yW); cx.stroke();
    arrowHead(cx, x0 + 2, yW, 'left', ah); arrowHead(cx, x1 - 2, yW, 'right', ah);
    cx.beginPath(); cx.moveTo(x0, yW - 22); cx.lineTo(x0, yW + 22); cx.moveTo(x1, yW - 22); cx.lineTo(x1, yW + 22); cx.stroke();
    cx.font = font(56); cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    cx.fillText(`${fmt(dims.width)} mm`, midX, yW - 30);
    const xH = x0 - 62;
    cx.beginPath(); cx.moveTo(xH, top + ah); cx.lineTo(xH, bottom - ah); cx.stroke();
    arrowHead(cx, xH, top + 2, 'up', ah); arrowHead(cx, xH, bottom - 2, 'down', ah);
    cx.beginPath(); cx.moveTo(xH - 24, top); cx.lineTo(xH + 24, top); cx.moveTo(xH - 24, bottom); cx.lineTo(xH + 24, bottom); cx.stroke();
    const hText = `${fmt(dims.height)} mm`;
    let fs = 56; cx.font = font(fs);
    while (fs > 36 && cx.measureText(hText).width + 20 > ph) { fs -= 2; cx.font = font(fs); }
    if (cx.measureText(hText).width + 20 <= ph) {
      cx.save(); cx.translate(xH - 26, (top + bottom) / 2); cx.rotate(-Math.PI / 2);
      cx.textAlign = 'center'; cx.fillText(hText, 0, 0); cx.restore();
    } else {
      cx.font = font(48); cx.textAlign = 'left'; cx.fillText(hText, xH - 24, bottom + 64);
    }
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.font = font(56);
    cx.fillText(`Depth: ${fmt(dims.depth)} mm`, (areaL + OUT - 50) / 2, Math.max(1885, bottom + 150));
    return c;
  };

  function fmt(v) { const n = Number(v); return Number.isFinite(n) ? String(Math.round(n * 10) / 10) : String(v); }

  PDP.renderLifestyle = function (look, tpl) {
    const room = PDP.renderWall(look, tpl);
    if (room.width === OUT && room.height === OUT) return room;
    const c = canvas(OUT, OUT); ctx2d(c).drawImage(room, 0, 0, OUT, OUT); return c;
  };

  // Average colour of the opaque pixels (used to compare outputs with the sample).
  PDP.averageColour = function (c) {
    const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data; let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < d.length; i += 16) { if (d[i + 3] < 200) continue; r += d[i]; g += d[i + 1]; b += d[i + 2]; n++; }
    return n ? [r / n, g / n, b / n].map(Math.round) : [0, 0, 0];
  };

  /* ---------- Checks: does the AI result still match the code version? ---------- */
  const readPx = (src, w, h) => { const c = canvas(w, h); ctx2d(c).drawImage(src, 0, 0, w, h); return ctx2d(c).getImageData(0, 0, w, h).data; };

  // Wall: same colour and same ridge SPACING (column brightness repeat) inside the wall mask.
  PDP.compareWall = function (codeC, aiC, tpl) {
    const W = tpl.width, H = tpl.height, S = 0.5; // work at half size
    const w = Math.round(W * S), h = Math.round(H * S);
    const M = readPx(tpl.mask, w, h);
    const crop = (src) => { const c = canvas(w, h); ctx2d(c).drawImage(src, 0, 0, W, H, 0, 0, w, h); return ctx2d(c).getImageData(0, 0, w, h).data; };
    const A = crop(codeC), B = crop(aiC);
    const colA = new Float64Array(w), colB = new Float64Array(w), n = new Float64Array(w);
    let sa = [0, 0, 0], sb = [0, 0, 0], N = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4; if (M[o] < 235) continue;
      const la = A[o] * 0.3 + A[o + 1] * 0.59 + A[o + 2] * 0.11, lb = B[o] * 0.3 + B[o + 1] * 0.59 + B[o + 2] * 0.11;
      colA[x] += la; colB[x] += lb; n[x]++;
      for (let k = 0; k < 3; k++) { sa[k] += A[o + k]; sb[k] += B[o + k]; } N++;
    }
    if (N < 1000) return null;
    sa = sa.map((v) => v / N); sb = sb.map((v) => v / N);
    const colourDiff = Math.hypot(sa[0] - sb[0], sa[1] - sb[1], sa[2] - sb[2]);
    // high-pass the column profiles so lighting changes do not count, only the ridge pattern
    const prof = (col) => {
      const p = Array.from(col, (v, i) => (n[i] > 20 ? v / n[i] : NaN));
      const out = new Float64Array(w).fill(NaN), r = Math.max(4, Math.round(tpl.pxPerMm * 60 * S));
      for (let i = 0; i < w; i++) {
        if (Number.isNaN(p[i])) continue;
        let s = 0, c = 0; for (let k = -r; k <= r; k++) { const v = p[i + k]; if (v === v && v !== undefined) { s += v; c++; } }
        out[i] = p[i] - s / c;
      }
      return out;
    };
    const pa = prof(colA), pb = prof(colB);
    // Compare the ridge SPACING (strongest repeat distance), not exact positions: AI never matches positions.
    const period = (pr) => {
      const v = Array.from(pr, (x) => (x === x ? x : 0));
      let best = 0, bestLag = 0; const maxLag = Math.min(Math.round(w / 3), 400);
      const ac = (lag) => { let s2 = 0, n2 = 0; for (let i = 0; i + lag < w; i++) { s2 += v[i] * v[i + lag]; n2++; } return n2 ? s2 / n2 : 0; };
      const a0 = ac(0) || 1;
      for (let lag = 3; lag < maxLag; lag++) { const c = ac(lag) / a0; if (c > best && c > ac(lag - 1) / a0 && c >= ac(lag + 1) / a0) { best = c; bestLag = lag; } }
      return bestLag;
    };
    const pA = period(pa), pB = period(pb);
    const best = pA && pB ? Math.min(pA, pB) / Math.max(pA, pB) : 0; // 1 = same spacing
    return { colourDiff: Math.round(colourDiff), ridgeMatch: Math.round(best * 100) / 100, codePeriod: pA, aiPeriod: pB, codeColour: sa.map(Math.round), aiColour: sb.map(Math.round) };
  };

  // Sample on white (PR). The AI re-frames the product, so compare its proportions (width:height of the
  // non-white area, shape = 1 when identical) and its average colour, not the exact outline.
  PDP.compareSample = function (codeC, aiC) {
    const w = 512, h = 512;
    const stats = (src) => {
      const d = readPx(src, w, h); let x0 = w, x1 = -1, y0 = h, y1 = -1, s = [0, 0, 0], n = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4; if (d[i] + d[i + 1] + d[i + 2] >= 720) continue;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++;
      }
      return n ? { ratio: (x1 - x0 + 1) / (y1 - y0 + 1), col: s.map((v) => v / n) } : null;
    };
    const A = stats(codeC), B = stats(aiC);
    if (!A || !B) return null;
    const shape = Math.round(Math.min(A.ratio, B.ratio) / Math.max(A.ratio, B.ratio) * 100) / 100;
    return { shape, colourDiff: Math.round(Math.hypot(A.col[0] - B.col[0], A.col[1] - B.col[1], A.col[2] - B.col[2])), codeColour: A.col.map(Math.round), aiColour: B.col.map(Math.round) };
  };

  // Cut the product out of an AI image on a white background (bounding box of non-white pixels).
  PDP.cropToProduct = function (src) {
    const w = src.width, h = src.height, d = ctx2d(src).getImageData(0, 0, w, h).data;
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4; if (d[i] + d[i + 1] + d[i + 2] >= 732) continue;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    if (x1 < 0) return src;
    const c = canvas(x1 - x0 + 2, y1 - y0 + 2); ctx2d(c).drawImage(src, x0, y0, c.width, c.height, 0, 0, c.width, c.height);
    return c;
  };

  window.PDP = PDP;
})();
