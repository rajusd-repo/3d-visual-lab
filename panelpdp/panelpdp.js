/* PanelPDP — page logic.
 * v0.4 (2026-12-16): rooms and the DIM drawing are LIT BY CODE: AI makes only a flat material sheet; flute
 *   count (measured from the photo), shape and depth are code; zoom circle on DIM. AI polish/panel face removed.
 * v0.3 (2026-12-16): rooms default to 'True scale + AI polish'; per-panel tone variation; face grain stretched 2.5x.
 * v0.3 (2026-12-16): 'Sections per panel' removed; walls repeat one panel every <width> mm.
 * v0.3 (2026-12-11): rooms default to TRUE SCALE (code wall textured with the AI panel face); AI room redraw optional.
 *   sections-per-panel field; prompt numbers filled in; AI panel face = texture for drawing + rooms;
 *   ridge check compares spacing; LIFESTYLE always uses the AI DIM when there is one.
 *   AI chain like rajusd's offline flow: PR → full panel → DIM → LIFESTYLE (HERO alongside).
 *   PR AI job = rajusd's prompt + vendor photo; PR check compares proportions + colour.
 *   room AI jobs get 3 images (room, layout, sample) and re-render the whole picture.
 *   HERO AI job = rajusd's prompt + the uploaded vendor photo only (no code layout).
 * v0.2 (2026-12-11): rajusd's hand-made masks + new angled living room (wall drawn in perspective).
 *   DIM panel drawing now uses the true width : height ratio from the sheet.
 *   AI finish through Answerly (own helper, port 5186), AI/Code switch, Regenerate,
 *   colour + ridge checks; room templates without old-wall leftovers.
 * v0.1 (2026-12-11): first version. Product details + vendor photo → HERO, PR, DIM, LIFESTYLE (2048 px JPG) → zip.
 */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const PDP = window.PDP;

  // Room templates (made from the approved Fiora 04 images). pxPerMm = real scale on the wall plane.
  const TEMPLATES = {
    // Bedroom scale fixed 2026-12-11 from 6 objects (median 0.76 px/mm): nightstand 500 mm high / 705 mm wide,
    // carafe 238 mm, pendant shade 270 mm, top book 317 mm, headboard top 1217 mm above the floor.
    bedroom: { name: 'bedroom', width: 1444, height: 2048, floorY: 1700, pxPerMm: 0.76,
      light: { fill: [-0.35, 0.94], lamp: { xMm: 1321, distMm: 260, weight: 0.55 } } }, // pendant lamp at x 1004 px
    // Angled living room (rajusd's template, 2026-12-11): wall plane 3300 × 2750 mm, found from the 75" (16:9) TV.
    // Cross-checked: existing slats 40 mm apart (standard acoustic slat panel), console top 595 mm, TV centre 1357 mm,
    // camera eye height 1087 mm — all normal for a real room.
    // img = wall corners in the photo (left-top, left-floor, right-top, right-floor); mm = same corners on the wall.
    living: { name: 'living', width: 2048, height: 2048, pxPerMm: 0.45, light: { fill: [-0.62, 0.78] }, // window on the left
      plane: { img: [[678, 406.9], [678, 1508.4], [2047, 119.1], [2047, 1696.3]], mm: [[0, 2750], [0, 0], [3300, 2750], [3300, 0]], pxPerMm: 0.6 } },
  };
  const JPG_QUALITY = 0.93;
  const MATERIAL_MM = 600; // the AI material square shows 600 × 600 mm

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
      state.refFile = file; // the vendor photo exactly as uploaded (HERO's only AI reference)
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
      stretch: +$('o-str').value,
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
  ['o-flutes', 'o-depth', 'o-shape'].forEach((id) => $(id).addEventListener('change', () => { updateFaceInfo(); clearOutputs(); }));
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
    // flutes per panel, measured from the texture area; colour of the cut edge (below the bottom guide)
    const { tile } = PDP.makeTile(state.sample, g);
    state.flutes = PDP.measureFlutes(tile);
    const cutY = Math.round(g.b * state.sample.height), eh = state.sample.height - cutY;
    if (eh > 3) { const e = PDP.canvas(state.sample.width, eh); e.getContext('2d').drawImage(state.sample, 0, cutY, e.width, eh, 0, 0, e.width, eh); const c = PDP.averageColour(e); state.edgeColour = `rgb(${c.join(',')})`; } else state.edgeColour = null;
    const N = fluteCount(), m = state.flutes;
    $('flute-info').textContent = (m ? `Measured from the photo: ${m.count} flutes per panel.` : 'Could not count flutes in the photo — type the number.')
      + (N && d.width > 0 ? ` Using ${N} → one flute = ${Math.round(d.width / N * 10) / 10} mm.` : '');
  }
  function fluteCount() { const v = Math.round(+$('o-flutes').value); if (v > 0) return v; if ($('o-shape').value === 'flat') return 0; return state.flutes ? state.flutes.count : 0; }
  // Everything the code needs to draw the wall: material + shape numbers.
  function look(mat) {
    const d = dims(), N = fluteCount(), shape = $('o-shape').value, c = N ? d.width / N : d.width;
    const auto = shape === 'flat' ? 0 : (shape === 'slat' || shape === 'vgroove') ? Math.min(3, d.depth * 0.3 || 3)
      : Math.min(c * (shape === 'halfround' ? 0.4 : 0.24), (d.depth || 12) * 0.45);
    const dep = +$('o-depth').value > 0 ? +$('o-depth').value : auto;
    return { mat: mat.canvas, matMm: mat.mm, stretch: +$('o-str').value, widthMm: d.width, flutes: N, shape, depthMm: dep, seed: d.sku, edgeColour: state.edgeColour };
  }

  /* ---------- outputs: each image has a code version and (optionally) an AI version ---------- */
  const KEYS = ['HERO', 'PR', 'DIM', 'LIFESTYLE'];
  const ai = { health: null, models: [], quality: {} };

  function buildCards() {
    const box = $('results'); box.innerHTML = '';
    for (const key of KEYS) {
      const f = document.createElement('figure'); f.dataset.key = key;
      f.innerHTML = `<div class="pp-thumb"></div>
        <figcaption><span>${key}</span><a class="pp-dl" hidden>Download</a></figcaption>
        <div class="pp-card-tools" hidden>
          <span class="pp-seg"><button type="button" data-use="ai">AI</button><button type="button" data-use="code">Code</button></span>
          <select class="pp-mini" title="Model for Regenerate"></select>
          <button type="button" class="pp-btn pp-btn-sm" data-regen>Regenerate</button>
          ${key === 'DIM' || key === 'LIFESTYLE' ? '<button type="button" class="pp-btn pp-btn-sm" data-panel title="Ask the AI for a new material sheet, then rebuild DIM and LIFESTYLE">New material</button>' : ''}
        </div>
        <div class="pp-checks"></div><div class="pp-ai-status"></div>`;
      f.querySelectorAll('[data-use]').forEach((btn) => btn.addEventListener('click', () => { const o = state.outputs[key]; if (!o || (btn.dataset.use === 'ai' && !o.ai)) return; o.use = btn.dataset.use; renderCard(key); }));
      f.querySelector('[data-regen]').addEventListener('click', () => runAI(key, f.querySelector('.pp-mini').value));
      const rp = f.querySelector('[data-panel]');
      if (rp) rp.addEventListener('click', () => runMaterial(f.querySelector('.pp-mini').value));
      box.appendChild(f);
    }
    fillModelSelects();
  }
  const card = (key) => document.querySelector(`#results figure[data-key="${key}"]`);

  function renderCard(key) {
    const f = card(key), o = state.outputs[key];
    const thumb = f.querySelector('.pp-thumb'), dl = f.querySelector('.pp-dl'), tools = f.querySelector('.pp-card-tools');
    thumb.classList.toggle('pp-busy', !!(o && o.busy));
    f.querySelector('.pp-ai-status').textContent = (o && o.status) || '';
    const checks = f.querySelector('.pp-checks'); checks.innerHTML = '';
    if (!o) { thumb.innerHTML = ''; dl.hidden = true; tools.hidden = true; return; }
    const v = o.use === 'ai' && o.ai ? o.ai : o.code;
    if (thumb.dataset.url !== v.url) {
      const im = new Image(); im.src = v.url; im.alt = key; im.addEventListener('click', () => zoom(v.url));
      thumb.replaceChildren(im); thumb.dataset.url = v.url;
    }
    dl.href = v.url; dl.download = `${safeName(dims().sku)}_${key}.jpg`; dl.hidden = false;
    tools.hidden = false;
    f.querySelectorAll('[data-use]').forEach((b) => { b.classList.toggle('on', b.dataset.use === (o.use === 'ai' && o.ai ? 'ai' : 'code')); b.disabled = b.dataset.use === 'ai' && !o.ai; });
    f.querySelector('[data-regen]').disabled = !!o.busy || !aiReady();
    if (o.ai && o.ai.check) for (const [ok, text] of o.ai.check) {
      const s = document.createElement('span'); s.className = ok ? 'pp-badge-ok' : 'pp-badge-warn'; s.textContent = text; checks.appendChild(s);
    }
  }

  function clearOutputs() {
    for (const k of Object.keys(state.outputs)) {
      const o = state.outputs[k]; if (o.abort) o.abort.abort();
      URL.revokeObjectURL(o.code.url); if (o.ai) URL.revokeObjectURL(o.ai.url);
    }
    state.outputs = {};
    KEYS.forEach((k) => { const t = card(k).querySelector('.pp-thumb'); t.dataset.url = ''; renderCard(k); });
    $('colour-info').textContent = '';
    refreshButtons();
  }
  const toBlob = (c, q) => new Promise((res) => c.toBlob(res, 'image/jpeg', q || JPG_QUALITY));
  async function version(canvas) { const blob = await toBlob(canvas); return { canvas, blob, url: URL.createObjectURL(blob) }; }

  async function makeImages() {
    if (!canMake()) return;
    const btn = $('btn-make'); btn.disabled = true;
    try {
      clearOutputs();
      setStatus('Loading room templates…'); await state.templatesReady;
      try { await document.fonts.load('500 56px "Roboto Condensed"'); } catch (_) { /* falls back to Arial Narrow */ }
      const d = dims(), o = options();
      const { tile } = PDP.makeTile(state.sample, state.guides);
      const seed = d.sku, N = fluteCount();
      // until the AI material arrives: material from the photo with the flute shading and glare taken out
      const photoMat = { canvas: PDP.flattenFlutes(tile, N ? tile.width / N : 0), mm: d.width };
      state.render = { tile, d, o, seed, photoMat }; state.material = null;
      const jobs = [
        ['PR', () => PDP.renderPR(state.sample)],
        ['HERO', () => PDP.renderHero(state.sample, state.guides)],
        ['DIM', () => PDP.renderDim(look(photoMat), TEMPLATES.bedroom, d)],
        ['LIFESTYLE', () => PDP.renderLifestyle(look(photoMat), TEMPLATES.living)],
      ];
      for (const [key, fn] of jobs) {
        setStatus(`Making ${key} (code)…`); await tick();
        state.outputs[key] = { code: await version(fn()), ai: null, use: 'code', status: '' };
        renderCard(key);
      }
      const t = PDP.averageColour(photoMat.canvas);
      $('colour-info').textContent = `Panel colour from the photo: RGB ${t.join(', ')}`;
      if ($('o-ai').checked) {
        if (!aiReady()) { setStatus('Code images are ready. Connect Answerly (top-right) to finish them with AI.', true); return; }
        setStatus('Code images ready. AI chain: PR → material → rooms (HERO alongside). Usually 2–5 minutes…');
        state.outputs.DIM.status = 'Waiting for PR, then the material…'; state.outputs.LIFESTYLE.status = 'Waiting for the material…';
        renderCard('DIM'); renderCard('LIFESTYLE');
        const hero = runAI('HERO');
        await runAI('PR');
        await runMaterial();
        if ($('o-rooms').value === 'ai') { await runAI('DIM'); await runAI('LIFESTYLE'); }
        await hero;
        const aiKeys = $('o-rooms').value === 'ai' ? KEYS : ['HERO', 'PR'];
        const failed = aiKeys.filter((k) => !state.outputs[k] || !state.outputs[k].ai);
        if (!state.material) failed.push('material');
        setStatus(failed.length ? `Done. AI did not finish for ${failed.join(', ')}; the code version is used there.` : 'Done. Check each image (AI / Code), then download.');
      } else setStatus('Done (code only). Check each image, then download.');
    } catch (err) {
      console.error(err); setStatus('Something went wrong: ' + err.message, true);
    } finally { btn.disabled = !canMake(); refreshButtons(); }
  }
  $('btn-make').addEventListener('click', makeImages);

  /* ---------- AI step ---------- */
  function aiReady() { const h = ai.health; return !!(h && h.token && h.token.hasToken && !h.token.expired); }
  function pickModel(key, override) {
    if (override) return override;
    const chosen = $('o-model').value; if (chosen) return chosen;
    const ids = ai.models.map((m) => m.id);
    return PanelAI.RECOMMENDED[key].find((id) => ids.includes(id)) || ids[0] || 'gemini-3.1-flash-image';
  }
  async function blobToCanvas(blob) {
    const url = URL.createObjectURL(blob);
    try { const im = await loadImage(url); const c = PDP.canvas(PDP.OUT, PDP.OUT); c.getContext('2d').drawImage(im, 0, 0, PDP.OUT, PDP.OUT); return c; }
    finally { URL.revokeObjectURL(url); }
  }

  // The room as rendered (template photo). For DIM the right-hand drawing/labels come from the code version.
  async function roomReference(key, o) {
    const tpl = key === 'DIM' ? TEMPLATES.bedroom : TEMPLATES.living;
    const c = PDP.canvas(PDP.OUT, PDP.OUT), cx = c.getContext('2d');
    cx.drawImage(o.code.canvas, 0, 0);
    cx.drawImage(tpl.base, 0, 0, tpl.width, tpl.height);
    return toBlob(c);
  }

  // Numbers for the prompts ({{NAME}} placeholders). Wall widths come from the fixed room templates.
  function promptVars() {
    const d = dims();
    const g = state.guides, sw = state.sample ? (g.r - g.l) * state.sample.width : 1, sh = state.sample ? (g.b - g.t) * state.sample.height : 1;
    const sampleH = Math.max(1, Math.round(sh / sw * d.width));
    const wallW = Math.round(TEMPLATES.bedroom.width / TEMPLATES.bedroom.pxPerMm);
    const livW = Math.max(...TEMPLATES.living.plane.mm.map((q) => q[0]));
    const across = wallW / d.width, full = Math.floor(across);
    return {
      WIDTH: d.width, HEIGHT: d.height, DEPTH: d.depth,
      WALL_W: wallW, SAMPLE_W: d.width, SAMPLE_H: sampleH,
      PANELS_ACROSS: (Math.round(across * 100) / 100), FULL_PANELS: full, CUT: (Math.round((across - full) * 100) / 100),
      VERTICAL_REPEATS: (Math.round(d.height / sampleH * 100) / 100),
      LIVING_WALL_W: livW, LIVING_PANELS: Math.round(livW / d.width), MATERIAL_MM,
    };
  }
  const chosen = (key) => { const o = state.outputs[key]; return o.use === 'ai' && o.ai ? o.ai : o.code; };

  // Material (v0.4): image AI cannot keep the flute size at room scale, so it only makes a flat sheet of the surface
  // material (colour + grain, no flutes). Code then builds the walls and the drawing from it at the true size.
  async function rerenderRooms(status) {
    const { d } = state.render, mat = state.material || state.render.photoMat;
    for (const [key, fn] of [['DIM', () => PDP.renderDim(look(mat), TEMPLATES.bedroom, d)], ['LIFESTYLE', () => PDP.renderLifestyle(look(mat), TEMPLATES.living)]]) {
      const o = state.outputs[key]; if (!o) continue;
      URL.revokeObjectURL(o.code.url); o.code = await version(fn());
      if ($('o-rooms').value !== 'ai' || !o.ai) o.use = 'code';
      o.status = status; renderCard(key);
    }
  }
  async function runMaterial(modelOverride) {
    const dim = state.outputs.DIM, life = state.outputs.LIFESTYLE; if (!dim || !aiReady() || !state.render) return;
    const model = pickModel('MATERIAL', modelOverride), render = state.render;
    const say = (t) => { for (const k of ['DIM', 'LIFESTYLE']) if (state.outputs[k]) { state.outputs[k].status = t; renderCard(k); } };
    say(`Material (${model}) starting…`);
    const photo = { blob: state.refFile || state.outputs.PR.code.blob, name: (state.refFile && state.refFile.name) || 'reference.jpg', label: 'INPUT 2 – REAL VENDOR PHOTO' };
    try {
      const blob = await PanelAI.runJob({
        prompt: PanelAI.getPrompt('MATERIAL', promptVars()), model, size: $('o-size').value, title: `PanelPDP — ${dims().sku} — MATERIAL`,
        images: [{ blob: chosen('PR').blob, name: 'pr.jpg', label: 'INPUT 1 – PRODUCT (clean render)' }, photo],
      }, (p) => say(`Material (${model}): ${p}`));
      if (state.render !== render) return; // new images were started meanwhile
      let mc = await blobToCanvas(blob), note = '';
      const m = PDP.measureFlutes(mc); // the AI still drew stripes? take them out
      if (m && m.confidence > 0.35 && m.count > 2) { mc = PDP.flattenFlutes(mc, mc.width / m.count); note = ' · stripes removed'; }
      const a = PDP.averageColour(mc), b = PDP.averageColour(render.photoMat.canvas), dc = Math.round(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
      state.material = { canvas: mc, mm: MATERIAL_MM, model };
      await rerenderRooms(`Lit by code at true scale · AI material (${model})${note}` + (dc > 30 ? ` · colour differs from the photo (Δ${dc}) — check, or New material` : ` · colour ok (Δ${dc})`));
    } catch (err) {
      if (state.render !== render) return;
      say(`AI material failed: ${err.message} — material from the photo is used`);
    }
  }

  async function runAI(key, modelOverride) {
    const o = state.outputs[key]; if (!o || o.busy || !aiReady()) return;
    const model = pickModel(key, modelOverride);
    const pr = state.outputs.PR.code.blob;
    const photo = { blob: state.refFile || pr, name: (state.refFile && state.refFile.name) || 'reference.jpg', label: 'Primary Reference Image (the real wall-panel sample)' };
    let images, promptKey = key;
    if (key === 'PR' || key === 'HERO') images = [photo];
    else if (key === 'DIM') {
      images = [{ blob: chosen('PR').blob, name: 'pr.jpg', label: 'REFERENCE 1 = PRODUCT DESIGN (the wall panel)' },
        { blob: await roomReference(key, o), name: 'bedroom-template.jpg', label: 'REFERENCE 2 = ROOM + LAYOUT TEMPLATE' },
        photo && { ...photo, label: 'REFERENCE 3 = MATERIALS + TEXTURE SAMPLE (the real panel sample)' }];
    } else {
      const dimO = state.outputs.DIM, dimV = dimO.ai || dimO.code; // the AI DIM whenever it exists
      images = [{ blob: await roomReference(key, o), name: 'living-template.jpg', label: 'Image 1 – LOCKED ROOM SCENE' },
        { blob: dimV.blob, name: 'dim.jpg', label: 'Image 2 – LOCKED PRODUCT REFERENCE (panel installed behind the bed)' },
        { blob: o.code.blob, name: 'lifestyle-layout.jpg', label: 'Image 3 – TRUE-SIZE LAYOUT' }];
    }
    o.busy = true; o.abort = new AbortController(); o.status = `AI (${model}) starting…`; renderCard(key);
    try {
      const blob = await PanelAI.runJob({
        prompt: PanelAI.getPrompt(promptKey, promptVars()), images, model, size: $('o-size').value,
        quality: ai.quality[model] ? $('o-quality').value : '', title: `PanelPDP — ${dims().sku} — ${key}`,
      }, (p) => { o.status = `AI (${model}): ${p}`; renderCard(key); }, o.abort.signal);
      if (state.outputs[key] !== o) return; // outputs were cleared meanwhile
      let c = await blobToCanvas(blob);
      if (key === 'DIM') {
        // keep the drawing, arrows and numbers exactly as the code drew them
        const w = TEMPLATES.bedroom.width;
        c.getContext('2d').drawImage(o.code.canvas, w, 0, PDP.OUT - w, PDP.OUT, w, 0, PDP.OUT - w, PDP.OUT);
      }
      const check = [];
      if (key === 'DIM' || key === 'LIFESTYLE') {
        const r = PDP.compareWall(o.code.canvas, c, key === 'DIM' ? TEMPLATES.bedroom : TEMPLATES.living);
        if (r) {
          check.push([r.ridgeMatch >= 0.85, r.ridgeMatch >= 0.85 ? `Ridge spacing ok (${r.ridgeMatch})` : `Ridge spacing differs (${r.aiPeriod} vs ${r.codePeriod} px)`, true]);
          check.push([r.colourDiff <= 30, r.colourDiff <= 30 ? `Colour ok (Δ${r.colourDiff})` : `Colour differs (Δ${r.colourDiff}) — compare`]);
        }
      } else if (key === 'PR') {
        const r = PDP.compareSample(o.code.canvas, c);
        if (r) {
          check.push([r.shape >= 0.92, r.shape >= 0.92 ? `Proportions ok (${r.shape})` : `Proportions changed (${r.shape})`, true]);
          check.push([r.colourDiff <= 30, r.colourDiff <= 30 ? `Colour ok (Δ${r.colourDiff})` : `Colour differs (Δ${r.colourDiff}) — compare`]);
        }
      }
      if (o.ai) URL.revokeObjectURL(o.ai.url);
      o.ai = await version(c); o.ai.check = check; o.ai.model = model;
      // shape problems (ridges, proportions) keep the code version selected; colour only warns
      const flagged = check.some(([ok, , hard]) => !ok && hard);
      o.use = flagged ? 'code' : 'ai';
      o.status = flagged ? `AI (${model}) differs from the real panel — click AI to compare, or Regenerate` : `AI: ${model}`;
    } catch (err) {
      o.status = err.message === 'Cancelled' ? '' : `AI failed: ${err.message}`;
    } finally { o.busy = false; o.abort = null; renderCard(key); refreshButtons(); }
  }

  /* ---------- Answerly connection UI ---------- */
  function setChip(kind, text) { $('ai-dot').className = 'pp-dot ' + kind; $('ai-chip-text').textContent = text; }
  async function refreshAI() {
    const h = await PanelAI.health();
    ai.health = h;
    const st = $('ai-status');
    if (!h) {
      setChip('err', 'Answerly: helper offline'); st.textContent = 'The PanelPDP helper is not running on this PC.';
      $('ai-offline').hidden = false; $('ai-token-form').hidden = true;
    } else {
      $('ai-offline').hidden = true; $('ai-token-form').hidden = false;
      const old = PanelAI.cmpVersion(h.setupVersion, PanelAI.REQUIRED_SETUP_VERSION) < 0;
      const tok = h.token || {};
      if (tok.hasToken && !tok.expired) {
        setChip(old ? 'warn' : 'ok', old ? 'Answerly: update helper' : 'Answerly ready');
        st.textContent = `Connected · ${h.workspaceName || 'Answerly'} · token valid` + (old ? ` · helper v${h.setupVersion}, please re-run Setup (v${PanelAI.REQUIRED_SETUP_VERSION})` : '');
        if (!ai.models.length) await loadModels();
      } else {
        setChip('warn', tok.hasToken ? 'Answerly: token expired' : 'Answerly: paste token');
        st.textContent = tok.hasToken ? 'Token expired — paste a fresh session below.' : 'Helper connected — paste your Answerly session below.';
      }
    }
    KEYS.forEach((k) => state.outputs[k] && renderCard(k));
    return h;
  }
  async function loadModels() {
    const data = await PanelAI.models();
    ai.models = data.models || [];
    ai.quality = {}; ai.models.forEach((m) => { if (m.quality && m.quality.length) ai.quality[m.id] = m.quality; });
    const sel = $('o-model'), keep = sel.value;
    sel.innerHTML = '<option value="">Recommended for each image</option>' + ai.models.map((m) => `<option value="${m.id}">${m.label || m.id}</option>`).join('');
    sel.value = keep; fillModelSelects(); syncQuality();
  }
  function fillModelSelects() {
    document.querySelectorAll('#results .pp-mini').forEach((s) => {
      const key = s.closest('figure').dataset.key, rec = pickModel(key);
      const list = ai.models.length ? ai.models : [{ id: rec, label: rec }];
      s.innerHTML = list.map((m) => `<option value="${m.id}">${m.label || m.id}</option>`).join('');
      s.value = rec;
    });
  }
  function syncQuality() {
    const m = $('o-model').value, q = ai.quality[m];
    $('quality-wrap').hidden = !q;
    if (q) $('o-quality').innerHTML = q.map((v) => `<option>${v}</option>`).join('');
  }
  $('o-model').addEventListener('change', () => { syncQuality(); fillModelSelects(); });

  const openModal = (id) => { $(id).hidden = false; };
  document.querySelectorAll('.pp-modal').forEach((m) => {
    m.addEventListener('click', (e) => { if (e.target === m || e.target.hasAttribute('data-close')) m.hidden = true; });
  });
  $('ai-chip').addEventListener('click', async () => { openModal('modal-ai'); await refreshAI(); });
  $('btn-connect').addEventListener('click', async () => {
    const st = $('ai-status');
    const h = await PanelAI.connect((t) => { st.textContent = t; });
    if (!h) st.textContent = 'Still offline. First time? Download and run the setup above. If Chrome blocked local access: lock icon → Site settings → Local network access → Allow, then reload.';
    await refreshAI();
  });
  $('open-session').addEventListener('click', (e) => { e.preventDefault(); window.open(PanelAI.SESSION_URL, '_blank', 'noopener'); });
  $('ai-token-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    try { $('ai-status').textContent = 'Saving…'; await PanelAI.saveToken($('ai-token').value); $('ai-token').value = ''; const h = await refreshAI(); if (aiReady()) $('modal-ai').hidden = true; return h; }
    catch (err) { $('ai-status').textContent = err.message; }
  });
  $('btn-clear-token').addEventListener('click', async () => { try { await PanelAI.clearToken(); } catch (_) { /* offline */ } await refreshAI(); });

  // prompts editor
  let promptKey = 'HERO';
  function showPrompt(k) {
    promptKey = k; $('prompt-text').value = PanelAI.getPrompt(k);
    document.querySelectorAll('#prompt-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.k === k));
  }
  $('prompt-tabs').innerHTML = ['HERO', 'PR', 'MATERIAL', 'DIM', 'LIFESTYLE'].map((k) => `<button type="button" data-k="${k}">${({ DIM: 'DIM (AI room)', LIFESTYLE: 'LIFESTYLE (AI room)' })[k] || k}</button>`).join('');
  document.querySelectorAll('#prompt-tabs button').forEach((b) => b.addEventListener('click', () => { PanelAI.setPrompt(promptKey, $('prompt-text').value); showPrompt(b.dataset.k); }));
  $('btn-prompts').addEventListener('click', () => { showPrompt(promptKey); openModal('modal-prompts'); });
  $('btn-prompt-save').addEventListener('click', () => { PanelAI.setPrompt(promptKey, $('prompt-text').value); $('modal-prompts').hidden = true; });
  $('btn-prompt-reset').addEventListener('click', () => { PanelAI.setPrompt(promptKey, ''); showPrompt(promptKey); });

  $('btn-zip').addEventListener('click', async () => {
    if (typeof JSZip === 'undefined') { setStatus('The zip library did not load. Check the internet connection and reload.', true); return; }
    const name = safeName(dims().sku);
    const zip = new JSZip();
    for (const k of KEYS) { const o = state.outputs[k]; if (o) zip.file(`${name}_${k}.jpg`, (o.use === 'ai' && o.ai ? o.ai : o.code).blob); }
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

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('.pp-zoom').forEach((z) => z.remove());
    document.querySelectorAll('.pp-modal').forEach((m) => { m.hidden = true; });
  });
  buildCards();
  refreshButtons();
  refreshAI();
  setInterval(() => { if (document.visibilityState === 'visible') refreshAI(); }, 20000);
  // for automated checks
  window.PanelPDP = { state, processSample, makeImages, openFile, runAI, refreshAI, ai };
})();
