/* PanelPDP — image functions (no UI). Exposes window.PDP.
 * v0.1 (2026-12-11): first version — straighten, colour fix, cut-out, texture tiling,
 * PR / HERO / DIM / LIFESTYLE renderers. Everything runs in the browser; nothing is uploaded.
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

  /* ---------- Room templates ---------- */
  // tpl = { base, mask, shade (Image), pxPerMm, floorY, width, height }
  PDP.renderWall = function (tile, tpl, widthMm, mode, seedText, stretch) {
    const W = tpl.width, H = tpl.height;
    const rand = rng(hashStr(seedText || 'x'));
    // Lay panels side by side on a flat wall (canvas `flat`, px per mm = s, floor at y = floorPx).
    function layPanels(flatW, flatH, s, floorPx, randomStart) {
      const cw = widthMm * s, th = tile.height * (cw / tile.width) * (stretch || 1);
      const col = PDP.column(tile, Math.max(2, Math.round(cw)), Math.ceil(floorPx + th * 2 + 4), mode, stretch);
      const flat = canvas(flatW, flatH), fx = ctx2d(flat);
      fx.imageSmoothingQuality = 'high';
      const start = randomStart ? -rand() * cw : 0;
      for (let i = 0; start + i * cw < flatW; i++) {
        const xa = Math.round(start + i * cw), xb = Math.round(start + (i + 1) * cw);
        const off = Math.round(rand() * th * 2); // different vertical start per panel → less visible repetition
        fx.drawImage(col, 0, off, col.width, floorPx, xa, 0, xb - xa, floorPx);
      }
      return flat;
    }
    let wall;
    if (tpl.plane) {
      // Angled wall: build it flat in millimetres, then project it into the photo (perspective).
      const p = tpl.plane, s = p.pxPerMm;
      const Umm = Math.max(...p.mm.map((q) => q[0])), Hmm = Math.max(...p.mm.map((q) => q[1]));
      const flat = layPanels(Math.ceil(Umm * s) + 2, Math.ceil(Hmm * s) + 2, s, Math.ceil(Hmm * s) + 2, false);
      const src = ctx2d(flat).getImageData(0, 0, flat.width, flat.height);
      wall = canvas(W, H);
      const dst = ctx2d(wall).createImageData(W, H);
      const imgPts = p.img.map(([x, y]) => ({ x, y })), flatPts = p.mm.map(([u, v]) => ({ x: u * s, y: (Hmm - v) * s }));
      warpInto(src, dst, homography(imgPts, flatPts));
      ctx2d(wall).putImageData(dst, 0, 0);
    } else {
      wall = layPanels(W, H, tpl.pxPerMm, tpl.floorY, true);
    }
    const wx = ctx2d(wall);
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

  // DIM: bedroom on the left, one full panel with dimensions on the right.
  // panelImg (optional): AI-made full-height panel; drawn at the true width:height size instead of the tiled photo.
  PDP.renderDim = function (tile, cap, tpl, dims, mode, seedText, stretch, panelImg) {
    const c = canvas(OUT, OUT), cx = ctx2d(c);
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, OUT, OUT);
    const room = PDP.renderWall(tile, tpl, dims.width, mode, seedText, stretch);
    cx.drawImage(room, 0, 0);
    // Panel drawing at its TRUE width : height ratio, as large as the space allows.
    const font = (px) => `500 ${px}px "Roboto Condensed", "Arial Narrow", Arial, sans-serif`;
    const W = Math.max(1, dims.width), Hmm = Math.max(1, dims.height);
    const areaL = tpl.width + 150, areaR = OUT - 50;     // room for the height arrow + label on the left
    const areaT = 150, areaB = 1735;                      // room for the width label on top, depth text below
    const s = Math.min((areaB - areaT) / Hmm, (areaR - areaL) / W);   // px per mm, same both ways
    const pw = Math.max(6, Math.round(W * s)), ph = Math.max(6, Math.round(Hmm * s));
    const midX = (areaL + areaR) / 2;
    const x0 = Math.round(midX - pw / 2), x1 = x0 + pw;
    const top = Math.round((areaT + areaB) / 2 - ph / 2), bottom = top + ph;
    let capH = 0;
    cx.imageSmoothingQuality = 'high';
    if (panelImg) {
      cx.drawImage(panelImg, x0, top, pw, ph);
    } else {
      if (cap) capH = Math.min(Math.round(cap.height * pw / cap.width), Math.round(ph * 0.25));
      const body = PDP.column(tile, pw, Math.max(1, ph - capH), mode, stretch);
      if (cap) cx.drawImage(cap, x0, top, pw, capH);
      cx.drawImage(body, x0, top + capH);
    }
    // subtle edge so a light panel still reads on white
    cx.strokeStyle = 'rgba(0,0,0,0.10)'; cx.lineWidth = 1.5; cx.strokeRect(x0 + 0.75, top + capH + 0.75, pw - 1.5, ph - capH - 1.5);
    // dimension lines
    const ink = '#111';
    cx.strokeStyle = ink; cx.fillStyle = ink; cx.lineWidth = 4; cx.lineCap = 'butt';
    const ah = Math.min(11, pw / 5, ph / 5);
    // width (above the panel)
    const yW = top - 50;
    cx.beginPath(); cx.moveTo(x0 + ah, yW); cx.lineTo(x1 - ah, yW); cx.stroke();
    arrowHead(cx, x0 + 2, yW, 'left', ah); arrowHead(cx, x1 - 2, yW, 'right', ah);
    cx.beginPath(); cx.moveTo(x0, yW - 22); cx.lineTo(x0, yW + 22); cx.moveTo(x1, yW - 22); cx.lineTo(x1, yW + 22); cx.stroke();
    cx.font = font(56); cx.textAlign = 'center'; cx.textBaseline = 'alphabetic';
    cx.fillText(`${fmt(dims.width)} mm`, midX, yW - 30);
    // height (left of the panel)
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
    } else { // very short panel: write the height under its arrow instead
      cx.font = font(48); cx.textAlign = 'left'; cx.fillText(hText, xH - 24, bottom + 64);
    }
    cx.font = font(56);
    // depth
    cx.textAlign = 'center'; cx.textBaseline = 'alphabetic'; cx.font = font(56);
    cx.fillText(`Depth: ${fmt(dims.depth)} mm`, midX, Math.max(1885, bottom + 150));
    return c;
  };

  function fmt(v) { const n = Number(v); return Number.isFinite(n) ? String(Math.round(n * 10) / 10) : String(v); }

  PDP.renderLifestyle = function (tile, tpl, dims, mode, seedText, stretch) {
    const room = PDP.renderWall(tile, tpl, dims.width, mode, seedText, stretch);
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

  // Guess how many raised sections one panel has: find how often the brightness pattern repeats across the
  // texture area (smoothed so grain does not count), then sections = width / repeat distance.
  PDP.countSections = function (tile) {
    const w = 600, h = Math.max(8, Math.round(tile.height * w / tile.width));
    const d = readPx(tile, w, h), col = new Float64Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; col[x] += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; }
    const box = (arr, r) => Float64Array.from(arr, (_, x) => { let s2 = 0, n = 0; for (let k = -r; k <= r; k++) { const v = arr[x + k]; if (v !== undefined) { s2 += v; n++; } } return s2 / n; });
    const sm = box(col, 4), trend = box(sm, 60);
    const v = Float64Array.from(sm, (x, i) => x - trend[i]);
    const lo = Math.round(w * 0.04), hi = w - lo;          // skip the outer lips
    const ac = (lag) => { let s2 = 0, a2 = 0, b2 = 0; for (let i = lo; i + lag < hi; i++) { s2 += v[i] * v[i + lag]; a2 += v[i] * v[i]; b2 += v[i + lag] * v[i + lag]; } return s2 / Math.sqrt(a2 * b2 || 1); };
    let best = -1, bestLag = 0;
    for (let lag = Math.round(w / 16); lag <= Math.round(w / 1.6); lag++) {
      const c = ac(lag); if (c > best + 0.02 || (c > best && lag < bestLag)) { best = c; bestLag = lag; }
    }
    if (!bestLag || best < 0.15) return 1;
    return Math.max(1, Math.min(30, Math.round(w / bestLag)));
  };

  window.PDP = PDP;
})();
