/* PanelPDP — page logic.
 * v0.1 (2026-12-11): first version. Product details + vendor photo → HERO, PR, DIM, LIFESTYLE (2048 px JPG) → zip.
 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const PDP = window.PDP;

  // Room templates (made from the approved Fiora 04 images). pxPerMm = real scale on the wall plane.
  const TEMPLATES = {
    bedroom: { name: 'bedroom', width: 1444, height: 2048, floorY: 1700, pxPerMm: 0.67 },
    living: { name: 'living', width: 2048, height: 2048, floorY: 1614, pxPerMm: 0.44 },
  };
  const JPG_QUALITY = 0.93;

  const state = {
    img: null, corners: null, sample: null, guides: { l: 0, r: 1, t: 0.06, b: 0.86 },
    outputs: {}, templatesReady: null,
  };

  /* ---------- helpers ---------- */
  const tick = () => new Promise((r) => setTimeout(r, 0));
  function setStatus(text, isError) { const s = $('status'); s.textContent = text || ''; s.classList.toggle('error', !!isError); }
  function loadImage(src) {
    return new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('Could not load ' + src)); im.src = src; });
  }
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  // File names: letters, digits, spaces, . _ - only
  const safeName = (t) => String(t || 'panel').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim() || 'panel';
  function dims() {
    return { sku: $('f-sku').value.trim(), width: parseFloat($('f-width').value), height: parseFloat($('f-height').value), depth: parseFloat($('f-depth').value) };
  }
  function canMake() {
    const d = dims();
    return !!(state.sample && d.sku && d.width > 0 && d.height > 0 && d.depth > 0);
  }
  function refreshButtons() {
    $('btn-make').disabled = !canMake();
    $('btn-zip').disabled = Object.keys(state.outputs).length < 4;
    $('btn-auto').disabled = !state.img;
  }

  /* ---------- templates ---------- */
  state.templatesReady = Promise.all(Object.values(TEMPLATES).map(async (t) => {
    const [base, mask, shade] = await Promise.all(['base.jpg', 'mask.png', 'shade.jpg'].map((s) => loadImage(`templates/${t.name}-${s}`)));
    Object.assign(t, { base, mask, shade });
  }));

  /* ---------- product fields ---------- */
  $('paste-row').addEventListener('input', () => {
    const raw = $('paste-row').value.trim();
    if (!raw) return;
    const line = raw.split(/\r?\n/)[0];
    const cells = (line.includes('\t') ? line.split('\t') : line.split(/\s{2,}|,/)).map((c) => c.trim());
    const nums = [];
    let sku = '';
    for (const c of cells) {
      if (/^https?:\/\//i.test(c)) continue;
      const n = parseFloat(c.replace(/mm$/i, ''));
      if (!sku && !/^[\d.]+(\s*mm)?$/i.test(c)) { sku = c; continue; }
      if (Number.isFinite(n) && nums.length < 3) nums.push(n);
    }
    if (sku) $('f-sku').value = sku;
    if (nums[0]) $('f-width').value = nums[0];
    if (nums[1]) $('f-height').value = nums[1];
    if (nums[2]) $('f-depth').value = nums[2];
    const url = cells.find((c) => /^https:\/\/(drive|docs)\.google\.com\//i.test(c));
    const a = $('ref-link');
    if (url) { a.href = url; a.hidden = false; } else a.hidden = true;
    updateFaceInfo(); refreshButtons();
  });
  ['f-sku', 'f-width', 'f-height', 'f-depth'].forEach((id) => $(id).addEventListener('input', () => { updateFaceInfo(); refreshButtons(); }));

  /* ---------- photo ---------- */
  const drop = $('drop');
  $('file').addEventListener('change', (e) => e.target.files[0] && openFile(e.target.files[0]));
  ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => { const f = e.dataTransfer.files[0]; if (f) openFile(f); });

  async function openFile(file) {
    if (!/^image\//.test(file.type)) { setStatus('That file is not an image.', true); return; }
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      state.img = img;
      $('drop-text').textContent = file.name;
      // Guess the SKU from the file name if the field is empty
      if (!$('f-sku').value.trim()) $('f-sku').value = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      state.corners = PDP.detectCorners(img);
      state.guides = { l: 0, r: 1, t: 0.06, b: 0.86 };
      clearOutputs();
      setupCornerCanvas();
      await processSample();
      setStatus('Check the corners and the texture area, then click “Make images”.');
    } catch (err) { setStatus(err.message, true); }
    refreshButtons();
  }

  /* ---------- corner editor ---------- */
  const cvC = $('cv-corners');
  let drag = null;
  function setupCornerCanvas() {
    const W = 1000;
    cvC.width = W; cvC.height = Math.round(W * state.img.height / state.img.width);
    $('empty-corners').hidden = true;
    drawCorners();
  }
  function drawCorners() {
    if (!state.img) return;
    const cx = cvC.getContext('2d'), s = cvC.width / state.img.width;
    cx.clearRect(0, 0, cvC.width, cvC.height);
    cx.drawImage(state.img, 0, 0, cvC.width, cvC.height);
    const p = state.corners.map((q) => ({ x: q.x * s, y: q.y * s }));
    cx.fillStyle = 'rgba(15,23,42,0.35)';
    cx.beginPath(); cx.rect(0, 0, cvC.width, cvC.height);
    cx.moveTo(p[0].x, p[0].y); for (let i = 3; i >= 0; i--) cx.lineTo(p[i].x, p[i].y); cx.closePath(); cx.fill('evenodd');
    cx.strokeStyle = '#14b8a6'; cx.lineWidth = 2.5; cx.beginPath();
    p.forEach((q, i) => (i ? cx.lineTo(q.x, q.y) : cx.moveTo(q.x, q.y))); cx.closePath(); cx.stroke();
    p.forEach((q, i) => {
      cx.beginPath(); cx.arc(q.x, q.y, 11, 0, Math.PI * 2); cx.fillStyle = '#fff'; cx.fill();
      cx.lineWidth = 3; cx.strokeStyle = '#0B6B5F'; cx.stroke();
      cx.fillStyle = '#0B6B5F'; cx.font = 'bold 12px Segoe UI, sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      cx.fillText(['TL', 'TR', 'BR', 'BL'][i], q.x, q.y - 22);
    });
  }
  function canvasPoint(cv, e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height, k: cv.width / r.width };
  }
  cvC.addEventListener('pointerdown', (e) => {
    if (!state.img) return;
    const pt = canvasPoint(cvC, e), s = cvC.width / state.img.width;
    let best = -1, bd = 1e9;
    state.corners.forEach((q, i) => { const d = Math.hypot(q.x * s - pt.x, q.y * s - pt.y); if (d < bd) { bd = d; best = i; } });
    if (bd > 40 * pt.k) return;
    drag = best; cvC.setPointerCapture(e.pointerId);
  });
  cvC.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    const pt = canvasPoint(cvC, e), s = cvC.width / state.img.width;
    state.corners[drag] = { x: Math.max(0, Math.min(state.img.width, pt.x / s)), y: Math.max(0, Math.min(state.img.height, pt.y / s)) };
    drawCorners();
  });
  const endDrag = () => { if (drag !== null) { drag = null; processSampleSoon(); } };
  cvC.addEventListener('pointerup', endDrag); cvC.addEventListener('pointercancel', endDrag);
  $('btn-auto').addEventListener('click', () => { if (!state.img) return; state.corners = PDP.detectCorners(state.img); drawCorners(); processSampleSoon(); });

  /* ---------- straighten + colour ---------- */
  function options() {
    return {
      whiteBalance: $('o-wb').checked, wbStrength: +$('o-wbs').value / 100, exposure: $('o-exp').checked,
      brightness: +$('o-bri').value, contrast: +$('o-con').value, saturation: +$('o-sat').value,
      sharpen: +$('o-shp').value, cutout: $('o-cut').checked, tolerance: +$('o-tol').value,
      mode: $('o-mode').value, stretch: +$('o-str').value,
    };
  }
  async function processSample() {
    if (!state.img) return;
    const o = options();
    const sample = PDP.rectify(state.img, state.corners, 1600);
    const bg = PDP.backgroundColour(state.img, state.corners);
    const bgAfter = PDP.adjust(sample, bg, o);
    PDP.sharpen(sample, o.sharpen);
    if (o.cutout) PDP.cutout(sample, bgAfter, o.tolerance);
    state.sample = sample;
    clearOutputs();
    drawGuides(); updateFaceInfo(); refreshButtons();
  }
  const processSampleSoon = debounce(processSample, 160);
  [['o-wbs', 'v-wbs'], ['o-bri', 'v-bri'], ['o-con', 'v-con'], ['o-sat', 'v-sat'], ['o-shp', 'v-shp'], ['o-tol', 'v-tol']].forEach(([i, v]) => {
    $(i).addEventListener('input', () => { $(v).textContent = $(i).value; processSampleSoon(); });
  });
  ['o-wb', 'o-exp', 'o-cut'].forEach((id) => $(id).addEventListener('change', processSampleSoon));
  $('o-mode').addEventListener('change', clearOutputs);
  $('o-str').addEventListener('input', () => { $('v-str').textContent = (+$('o-str').value).toFixed(1); clearOutputs(); });

  /* ---------- texture-area guides ---------- */
  const cvG = $('cv-guides');
  let gDrag = null;
  function guideRect() {
    // sample drawn with a margin so guides at the edges are easy to grab
    const m = 30, W = cvG.width - 2 * m, s = W / state.sample.width;
    return { m, s, w: state.sample.width * s, h: state.sample.height * s };
  }
  function drawGuides() {
    if (!state.sample) return;
    $('empty-guides').hidden = true;
    cvG.width = 1000;
    const tmp = guideRect();
    cvG.height = Math.round(tmp.h + 2 * tmp.m);
    const { m, w, h } = guideRect(), g = state.guides, cx = cvG.getContext('2d');
    cx.clearRect(0, 0, cvG.width, cvG.height);
    cx.drawImage(state.sample, m, m, w, h);
    const X = (f) => m + f * w, Y = (f) => m + f * h;
    cx.fillStyle = 'rgba(15,23,42,0.45)';
    cx.beginPath(); cx.rect(m, m, w, h); cx.rect(X(g.l), Y(g.t), X(g.r) - X(g.l), Y(g.b) - Y(g.t)); cx.fill('evenodd');
    cx.strokeStyle = '#f59e0b'; cx.lineWidth = 3; cx.setLineDash([10, 6]);
    cx.beginPath();
    cx.moveTo(X(g.l), 0); cx.lineTo(X(g.l), cvG.height); cx.moveTo(X(g.r), 0); cx.lineTo(X(g.r), cvG.height);
    cx.moveTo(0, Y(g.t)); cx.lineTo(cvG.width, Y(g.t)); cx.moveTo(0, Y(g.b)); cx.lineTo(cvG.width, Y(g.b));
    cx.stroke(); cx.setLineDash([]);
  }
  cvG.addEventListener('pointerdown', (e) => {
    if (!state.sample) return;
    const pt = canvasPoint(cvG, e), { m, w, h } = guideRect(), g = state.guides;
    const cand = [['l', Math.abs(pt.x - (m + g.l * w))], ['r', Math.abs(pt.x - (m + g.r * w))], ['t', Math.abs(pt.y - (m + g.t * h))], ['b', Math.abs(pt.y - (m + g.b * h))]];
    cand.sort((a, b) => a[1] - b[1]);
    if (cand[0][1] > 24 * pt.k) return;
    gDrag = cand[0][0]; cvG.setPointerCapture(e.pointerId);
  });
  cvG.addEventListener('pointermove', (e) => {
    if (!gDrag) return;
    const pt = canvasPoint(cvG, e), { m, w, h } = guideRect(), g = state.guides;
    const fx = Math.max(0, Math.min(1, (pt.x - m) / w)), fy = Math.max(0, Math.min(1, (pt.y - m) / h));
    if (gDrag === 'l') g.l = Math.min(fx, g.r - 0.05); if (gDrag === 'r') g.r = Math.max(fx, g.l + 0.05);
    if (gDrag === 't') g.t = Math.min(fy, g.b - 0.05); if (gDrag === 'b') g.b = Math.max(fy, g.t + 0.05);
    drawGuides(); updateFaceInfo();
  });
  const endG = () => { if (gDrag) { gDrag = null; clearOutputs(); } };
  cvG.addEventListener('pointerup', endG); cvG.addEventListener('pointercancel', endG);

  function updateFaceInfo() {
    const el = $('face-info');
    if (!state.sample) { el.textContent = ''; return; }
    const g = state.guides, d = dims();
    const pxW = (g.r - g.l) * state.sample.width, pxH = (g.b - g.t) * state.sample.height;
    el.textContent = d.width > 0 ? `Texture area ≈ ${Math.round(d.width)} × ${Math.round(pxH / pxW * d.width)} mm` : '';
  }

  /* ---------- outputs ---------- */
  function clearOutputs() {
    for (const k of Object.keys(state.outputs)) URL.revokeObjectURL(state.outputs[k].url);
    state.outputs = {};
    document.querySelectorAll('#results figure').forEach((f) => { f.querySelector('.pp-thumb').innerHTML = ''; f.querySelector('.pp-dl').hidden = true; });
    $('colour-info').textContent = '';
    refreshButtons();
  }
  const toBlob = (c) => new Promise((res) => c.toBlob(res, 'image/jpeg', JPG_QUALITY));

  async function makeImages() {
    if (!canMake()) return;
    const btn = $('btn-make'); btn.disabled = true;
    try {
      clearOutputs();
      setStatus('Loading room templates…'); await state.templatesReady;
      try { await document.fonts.load('500 56px "Roboto Condensed"'); } catch (_) { /* falls back to Arial Narrow */ }
      const d = dims(), o = options();
      const { tile, cap } = PDP.makeTile(state.sample, state.guides);
      const seed = d.sku;
      const jobs = [
        ['PR', () => PDP.renderPR(state.sample)],
        ['HERO', () => PDP.renderHero(state.sample, state.guides)],
        ['DIM', () => PDP.renderDim(tile, cap, TEMPLATES.bedroom, d, o.mode, seed, o.stretch)],
        ['LIFESTYLE', () => PDP.renderLifestyle(tile, TEMPLATES.living, d, o.mode, seed, o.stretch)],
      ];
      for (const [key, fn] of jobs) {
        setStatus(`Making ${key}…`); await tick();
        const c = fn();
        const blob = await toBlob(c);
        const url = URL.createObjectURL(blob);
        state.outputs[key] = { blob, url };
        const fig = document.querySelector(`#results figure[data-key="${key}"]`);
        const im = new Image(); im.src = url; im.alt = key; im.addEventListener('click', () => zoom(url));
        fig.querySelector('.pp-thumb').replaceChildren(im);
        const a = fig.querySelector('.pp-dl'); a.href = url; a.download = `${safeName(d.sku)}_${key}.jpg`; a.hidden = false;
      }
      const t = PDP.averageColour(tile);
      $('colour-info').textContent = `Panel colour used: RGB ${t.join(', ')}`;
      setStatus('Done. Check each image, then download.');
    } catch (err) {
      console.error(err); setStatus('Something went wrong: ' + err.message, true);
    } finally { btn.disabled = !canMake(); refreshButtons(); }
  }
  $('btn-make').addEventListener('click', makeImages);

  $('btn-zip').addEventListener('click', async () => {
    if (typeof JSZip === 'undefined') { setStatus('The zip library did not load. Check the internet connection and reload.', true); return; }
    const name = safeName(dims().sku);
    const zip = new JSZip();
    for (const k of ['HERO', 'PR', 'DIM', 'LIFESTYLE']) if (state.outputs[k]) zip.file(`${name}_${k}.jpg`, state.outputs[k].blob);
    setStatus('Building zip…');
    const blob = await zip.generateAsync({ type: 'blob' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${name}.zip`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    setStatus(`Saved ${name}.zip`);
  });

  function zoom(url) {
    const z = document.createElement('div'); z.className = 'pp-zoom';
    const im = new Image(); im.src = url; z.appendChild(im);
    z.addEventListener('click', () => z.remove()); document.body.appendChild(z);
  }

  window.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.pp-zoom').forEach((z) => z.remove()); });
  refreshButtons();
  // for automated checks
  window.PanelPDP = { state, processSample, makeImages, openFile };
})();
