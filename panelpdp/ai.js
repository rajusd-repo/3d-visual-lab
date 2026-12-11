/* PanelPDP — Answerly (AI) step. Talks only to the local PanelPDP helper on port 5186,
 * which keeps the Answerly token. Exposes window.PanelAI.
 * v0.2 (2026-12-11): first AI version — prompts, model list, parallel jobs, token handling.
 */
(function () {
  'use strict';
  const PORT = 5186;
  const BASE = (location.hostname === '127.0.0.1' || location.hostname === 'localhost') && location.port === String(PORT)
    ? '' : `http://127.0.0.1:${PORT}`;
  const REQUIRED_SETUP_VERSION = '1.0.0';
  const SESSION_URL = 'https://answerly.livspace.com/api/auth/session';
  const WORKSPACE_ID = '00abf543-4fc6-4b57-b7c2-84c27d0cb14d';
  const LS_PROMPT = 'panelpdp.prompt.';

  /* ---------- default prompts ---------- */
  const RULES_MATERIAL = `- Exactly the same profile as the real sample: same number, width, shape and order of ridges / flutes / grooves / strips, left to right.
- Exactly the same surface as the real sample: same colour, brightness and saturation; same wood grain, marble veins, flakes or metallic strips. Do not invent a new pattern, do not simplify it, do not recolour it.
- No text, no logo, no watermark.`;

  const DEFAULT_PROMPTS = {
    PR: `Retouch this e-commerce product photo of a wall-panel sample.
INPUT IMAGE 1 is the real sample, already straightened and centred on white. It is the ground truth.
Produce the same photo, cleaned up:
- Keep the exact framing: same size and position of the sample on the square canvas, seen straight-on.
- Keep the cut edge / cross-section along the bottom exactly as it is (same core colour, same hollow chambers or solid core).
${RULES_MATERIAL}
- Remove dust, glare streaks, noise, blur and colour fringing; make the outline crisp; render the texture like a sharp high-resolution studio photo.
- Soft, even studio light from the top-left with natural shading on the ridges and grooves.
- Background pure white (#FFFFFF). No shadow, no props.`,

    HERO: `Create a premium studio catalogue photograph of a wall-panel sample.
INPUT IMAGE 1 = composition guide: camera angle, size, position and rotation of the sample on the canvas, and where its cut edge (thickness) shows. Match this composition closely.
INPUT IMAGE 2 = the real sample seen straight-on. It is the ground truth for the material and the profile.
- The sample lies flat on a seamless surface, seen from the front and above, rotated as in image 1.
- The front cut edge shows the real thickness and cross-section exactly like the bottom edge of image 2 (same core colour, same hollow chambers or solid core).
- Real 3D depth: crisp edges, soft shadows inside the grooves, highlights on ridge edges, soft contact shadow on the surface.
${RULES_MATERIAL}
- Background: smooth light warm-grey gradient, brighter at the top-left. No props.`,

    DIM: `Make this interior image photorealistic without changing its layout.
INPUT IMAGE 1 = the exact layout to keep. The left part is a bedroom whose back wall is covered with wall panels. The right part is a white area with one panel drawing, dimension arrows and text.
INPUT IMAGE 2 = the real wall-panel sample, photographed straight-on. It is the ground truth for the material.
Do:
- Turn the wall panelling of image 1 into real 3D panels: every ridge and groove gets real depth, soft shadows in the grooves, highlights on the ridge edges, and the warm light falloff from the pendant lamp.
- Keep the panel surface true to image 2: same colour and the same grain / veining / flake character.
Do not:
- Do not change the number, width, spacing or direction of the ridges and grooves on the wall. Every panel stays exactly where it is in image 1.
- Do not move, add or remove anything: bed, pillows, bedding, headboard, nightstand, books, bowl, vase, pendant lamp and cord, floor.
- Do not change the camera, crop, perspective or the room's lighting mood.
- Keep the right-hand white area, the panel drawing, arrows and text exactly as they are.
- No new text or logos.`,

    LIFESTYLE: `Make this living-room image photorealistic without changing its layout.
INPUT IMAGE 1 = the exact layout to keep. The TV wall is covered with wall panels.
INPUT IMAGE 2 = the real wall-panel sample, photographed straight-on. It is the ground truth for the material.
Do:
- Turn the wall panelling of image 1 into real 3D panels: every ridge and groove gets real depth, soft shadows in the grooves, highlights on the ridge edges, soft shadows under the TV and the floating console, and the warm glow from the ceiling cove light.
- Keep the panel surface true to image 2: same colour and the same grain / veining / flake character.
Do not:
- Do not change the number, width, spacing or direction of the ridges and grooves on the wall. Every panel stays exactly where it is in image 1.
- Do not move, add or remove anything: TV, console, books, candle, sofa, cushions, coffee table, rug, floor lamp, curtains, door, ceiling.
- Do not change the camera, crop, perspective or the room's lighting mood.
- No text or logos.`,
  };

  // Recommended model per image (used when that model is in the list).
  const RECOMMENDED = {
    PR: ['gemini-3-pro-image', 'gemini-3.1-flash-image'],
    HERO: ['gemini-3-pro-image', 'gemini-3.1-flash-image'],
    DIM: ['gemini-3.1-flash-image', 'gemini-3-pro-image'],
    LIFESTYLE: ['gemini-3.1-flash-image', 'gemini-3-pro-image'],
  };

  function getPrompt(key) {
    try { const v = localStorage.getItem(LS_PROMPT + key); if (v && v.trim()) return v; } catch (_) { /* storage off */ }
    return DEFAULT_PROMPTS[key];
  }
  function setPrompt(key, text) {
    try {
      if (!text || text.trim() === DEFAULT_PROMPTS[key].trim()) localStorage.removeItem(LS_PROMPT + key);
      else localStorage.setItem(LS_PROMPT + key, text);
    } catch (_) { /* storage off */ }
  }

  /* ---------- helper (bridge) calls ---------- */
  async function json(path, opts) {
    const res = await fetch(BASE + path, opts);
    let data = null;
    try { data = await res.json(); } catch (_) { data = null; }
    if (!res.ok) throw new Error((data && data.error) || ('HTTP ' + res.status));
    return data;
  }
  async function health(timeoutMs) {
    try { return await json('/answerly/health', { signal: AbortSignal.timeout(timeoutMs || 3500) }); } catch (_) { return null; }
  }
  function cmpVersion(a, b) {
    const pa = String(a || '0').split('.').map(Number), pb = String(b || '0').split('.').map(Number);
    for (let i = 0; i < 3; i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d; }
    return 0;
  }
  async function connect(onStatus) {
    let h = await health(4000);
    if (h) return h;
    onStatus && onStatus('Starting the PanelPDP helper…');
    try { location.href = 'panelpdp-bridge://start'; } catch (_) { /* not installed */ }
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 2000));
      h = await health(3000);
      if (h) return h;
      onStatus && onStatus(`Waiting for the helper… ${i + 1}/20`);
    }
    return null;
  }
  function extractToken(raw) {
    const text = String(raw || '').trim();
    if (!text) return { error: 'Paste the session page text (or the accessToken) first.' };
    if (/answerly\.livspace\.com\/api\/auth\/session/i.test(text) && text.indexOf('{') < 0) {
      return { error: 'That is the address, not the page text. Open the session page, press Ctrl+A, Ctrl+C, and paste here.' };
    }
    if (text[0] === '{' || text[0] === '[') {
      try {
        const o = JSON.parse(text);
        const t = o.accessToken || o.access_token || (o.user && (o.user.accessToken || o.user.access_token))
          || (o.session && (o.session.accessToken || o.session.access_token)) || (o.data && (o.data.accessToken || o.data.access_token));
        return t ? { token: String(t).trim() } : { error: 'No accessToken found in that text.' };
      } catch (_) { return { error: 'Could not read that text. Copy the whole session page.' }; }
    }
    return { token: text.replace(/^Bearer\s+/i, '').trim() };
  }
  async function saveToken(raw) {
    const t = extractToken(raw);
    if (t.error) throw new Error(t.error);
    await json('/answerly/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ accessToken: t.token, workspaceId: WORKSPACE_ID }) });
    return health();
  }
  async function clearToken() { await json('/answerly/token', { method: 'DELETE' }); return health(); }
  async function models() {
    try { return await json('/answerly/models'); } catch (_) { return { default_model_id: 'gemini-3.1-flash-image', models: [{ id: 'gemini-3.1-flash-image', label: 'Gemini 3.1 Flash Image' }, { id: 'gemini-3-pro-image', label: 'Gemini 3 Pro Image' }] }; }
  }

  function blobToBase64(blob) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
  }

  // images: [{ blob, name }]. Returns the result Blob. onProgress(text) is called while waiting.
  async function runJob({ prompt, images, model, size, quality, title }, onProgress, signal) {
    const parts = [];
    for (const im of images) parts.push({ base64: await blobToBase64(im.blob), name: im.name, mime: im.blob.type || 'image/jpeg' });
    const labelled = prompt + '\n\n---\n' + images.map((im, i) => `INPUT IMAGE ${i + 1} — ${im.label || im.name}`).join('\n');
    const queued = await json('/answerly/jobs', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workflow: 'image-to-image-workflow', model, image_size: size || '2K', quality: quality || undefined, prompt: labelled, title, images: parts }),
    });
    const started = Date.now();
    for (;;) {
      if (signal && signal.aborted) { try { await json(`/answerly/jobs/${encodeURIComponent(queued.id)}/cancel`, { method: 'POST' }); } catch (_) { /* ignore */ } throw new Error('Cancelled'); }
      await new Promise((r) => setTimeout(r, 2000));
      const job = await json('/answerly/jobs/' + encodeURIComponent(queued.id));
      const secs = Math.round((Date.now() - started) / 1000);
      onProgress && onProgress(`${job.stage || job.status || 'running'} · ${secs}s`);
      if (job.status === 'done') break;
      if (job.status === 'failed' || job.status === 'cancelled') throw new Error(job.error || ('Answerly job ' + job.status));
    }
    const res = await fetch(BASE + '/answerly/jobs/' + encodeURIComponent(queued.id) + '/result');
    if (!res.ok) throw new Error('Could not download the AI result');
    return res.blob();
  }

  window.PanelAI = {
    PORT, REQUIRED_SETUP_VERSION, SESSION_URL, DEFAULT_PROMPTS, RECOMMENDED,
    getPrompt, setPrompt, health, connect, saveToken, clearToken, models, runJob, cmpVersion,
  };
})();
