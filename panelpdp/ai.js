/* PanelPDP — Answerly (AI) step. Talks only to the local PanelPDP helper on port 5186,
 * which keeps the Answerly token. Exposes window.PanelAI.
 * v0.3 (2026-12-11): PR uses rajusd's white-background prompt + vendor photo only.
 *   rooms re-rendered whole from room + layout + sample (no pasted seams kept).
 *   HERO uses rajusd's prompt + only the vendor photo; GPT Image 2.5 Sunburst recommended.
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
  const LS_PROMPT = 'panelpdp.prompt2.'; // v0.3: new HERO prompt, older saved prompts are not reused

  /* ---------- default prompts ---------- */
  const RULES_MATERIAL = `- Exactly the same profile as the real sample: same number, width, shape and order of ridges / flutes / grooves / strips, left to right.
- Exactly the same surface as the real sample: same colour, brightness and saturation; same wood grain, marble veins, flakes or metallic strips. Do not invent a new pattern, do not simplify it, do not recolour it.
- No text, no logo, no watermark.`;

  const DEFAULT_PROMPTS = {
    // PR: rajusd's white-background render prompt (2026-12-11), sent with ONE image = the vendor photo.
    PR: `# GPT SUNBURST – UNIVERSAL WALL PANEL WHITE BACKGROUND PRODUCT RENDER PROMPT

**TASK:** Create a premium, photorealistic e-commerce product render using the uploaded image as the PRIMARY AND ONLY PRODUCT REFERENCE.

The objective is to reproduce the exact same wall panel product in a clean, professional white-background studio presentation without changing its original design, material, texture, proportions or geometry.

## 1. PRODUCT DESIGN – STRICTLY LOCKED

- The uploaded image is the absolute master reference for the wall panel.
- Reproduce the exact same wall panel design without redesigning, modifying, simplifying or reinterpreting it.
- Preserve the original panel profile, shape, thickness, width, height and overall proportions.
- Maintain the exact number, arrangement, spacing and alignment of all individual sections.
- Preserve all original grooves, flutes, ridges, recessed channels, raised sections, grooves, borders, edges, patterns and decorative detailing wherever present.
- Maintain the original depth, profile and dimensional characteristics of every design element.
- Do not add, remove, merge, duplicate or alter any product components.
- Do not introduce additional design elements, trims, joints or decorative borders that are not present in the reference.

## 2. MATERIAL AND TEXTURE – 100% PRESERVATION

- Retain the exact original material and surface finish shown in the primary reference.
- Preserve the original material colour, texture, grain, patterns, surface irregularities and natural detailing.
- Maintain the exact texture scale, grain direction, pattern distribution and orientation.
- Preserve all original colour variations, veins, speckles, metallic detailing, wood grains, stone patterns or other surface characteristics wherever present.
- Retain the original matte, glossy, satin, metallic or textured finish according to the reference.
- Preserve the contrast between raised and recessed sections.
- Do not invent, enhance, replace or reinterpret any material patterns.
- Do not apply a different material or colour.
- Do not make the surface artificially smooth or remove original textural details.

**IMPORTANT:** The material and texture must always be determined by the uploaded primary reference image. Do not assume a specific material type.

## 3. PRODUCT PRESENTATION – WHITE BACKGROUND

- Isolate the complete wall panel product on a perfectly pure white background (#FFFFFF).
- Position the complete product at the exact centre of the canvas.
- Maintain balanced white margins around the product.
- Keep the entire product visible, including all outer edges and corners.
- Do not crop, cut off, stretch or distort any part of the product.
- Maintain the original orientation of the wall panel as shown in the primary reference.
- Use a straight-on, front-facing orthographic camera view.
- Maintain the exact front profile without perspective distortion.
- Ensure the product is presented clearly with its actual proportions.
- Do not introduce room interiors, walls, furniture, flooring, decorative objects or lifestyle elements.

## 4. LIGHTING AND RENDER QUALITY

- Use professional neutral-white studio lighting.
- Ensure uniform illumination across the entire product.
- Reveal the original material texture, surface grain, grooves and dimensional details clearly.
- Maintain realistic material depth and natural surface definition.
- Avoid overexposure, excessive contrast and colour shifts.
- No cast shadows.
- No floor shadows.
- No ambient shadows or artificial contact shadows.
- No reflections on the background.
- No background gradients, grey tones or vignetting.
- No unwanted highlights that modify the original material appearance.
- Produce clean, sharp, highly detailed photorealistic product visualization.

## 5. OUTPUT REQUIREMENTS

- Aspect Ratio: 1:1 (Square).
- Resolution: 2048 × 2048 pixels.
- Background: Pure White (#FFFFFF).
- Camera: Straight-on front-facing orthographic view.
- Product: Centred and completely visible.
- Orientation: Same as the primary reference.
- Shadows: Completely removed.
- Presentation: Premium architectural wall panel and interior material e-commerce catalogue quality.

## 6. UNIVERSAL PRODUCT COMPATIBILITY

This prompt must work universally for different wall panel designs without assuming a particular shape, material, colour or surface treatment.

Whether the uploaded product is:
- Vertical fluted wall panels.
- Decorative grooved wall panels.
- Wooden wall panels.
- Stone-textured wall panels.
- Marble-finish wall panels.
- Metallic-finish wall panels.
- 3D architectural wall panels.
- Multi-profile decorative panels.
- Plain or patterned wall panels.

Always reproduce the exact design and material properties visible in the uploaded primary reference.

Do not force any design characteristic from one wall panel onto another.

## CRITICAL INSTRUCTIONS – ABSOLUTE PRODUCT LOCK

**PRODUCT DESIGN LOCK – MATERIAL LOCK – TEXTURE LOCK – COLOUR LOCK – GEOMETRY LOCK – PROPORTION LOCK.**

The uploaded primary reference image is the ONLY source of truth.

Do not redesign, reinterpret, improve, stylize or modify the original product.

Only convert the uploaded reference into a clean, professional, photorealistic white-background product render.

**FINAL RESULT:** The output must look like the exact original physical wall panel photographed professionally in a studio, with 100% original product identity and no AI-generated design modifications.`,

    // HERO: rajusd's prompt that works well in Answerly (2026-12-11), sent with ONE image = the vendor photo.
    HERO: `# UNIVERSAL GPT SUNBURST PROMPT – PREMIUM WALL PANEL E-COMMERCE HERO IMAGE\n\n### STANDARD OUTPUT: 2048 × 2048 PX | SQUARE 1:1\n\n## 1. PRIMARY REFERENCE – STRICT PRODUCT DESIGN LOCK\n\nUse the uploaded Primary Reference Image as the **ONLY source of truth for the wall panel product design.**\n\nCarefully analyze the entire product before generating the image.\n\nPreserve the exact original:\n\n- Product geometry and construction\n- Overall width, height and thickness proportions\n- Raised profiles, flutes, ribs and recessed grooves\n- Number and arrangement of all design sections\n- Groove widths, spacing and depth\n- Outer edges, side profiles and end details\n- Original material, colour and finish\n- Surface texture, grain, patterns and natural variations\n- Metallic, stone, wood, laminate or other finishes, if present\n\n**CRITICAL: The uploaded product must remain IDENTICAL to the reference.**\n\nDo not redesign, simplify, reinterpret, modernize or modify the original product.\n\nDo not add new design elements or remove existing details.\n\nDo not replace the original material with a different material.\n\n## 2. PRODUCT ACCURACY – ABSOLUTE PRIORITY\n\nRecreate the exact uploaded wall panel as a premium three-dimensional product.\n\nIdentify the actual construction from the reference image and preserve it accurately.\n\nRequirements:\n\n1. Maintain the original number of raised and recessed sections.\n2. Preserve the exact profile arrangement and relative proportions.\n3. Maintain the original surface pattern and texture scale.\n4. Preserve the original colour variations and material character.\n5. Retain every visible decorative detail, metallic element and structural division.\n6. Maintain realistic product thickness and edge construction wherever visible.\n7. Preserve the original depth difference between raised and recessed sections.\n8. Maintain clean, straight and accurately formed product boundaries.\n\n**Never assume all wall panels have the same profile or construction.**\n\nEvery newly uploaded reference must be analyzed independently.\n\n## 3. MATERIAL AND TEXTURE – EXACT REFERENCE MATCH\n\nThe original uploaded reference image determines the material and finish.\n\nPreserve the actual material visible in the reference, including:\n\n- Original base colour\n- Surface texture and grain\n- Natural patterns and colour variations\n- Matte, satin or glossy finish\n- Metallic or reflective details\n- Stone, marble, wood or other surface characteristics\n- Original pattern density and scale\n\nDo not invent additional gold flecks, metallic lines, wood grains, marble veins or decorative patterns.\n\nDo not change the original material colour.\n\nDo not exaggerate texture, glossiness, reflections or surface imperfections.\n\n**The generated product must look like the same physical product photographed professionally, not a newly designed product inspired by it.**\n\n## 4. HERO PRODUCT PRESENTATION – PREMIUM E-COMMERCE\n\nCreate a premium e-commerce hero product photograph featuring the exact uploaded wall panel.\n\nPosition the product on a clean, warm-neutral studio background.\n\nBackground requirements:\n- Soft beige / greige background\n- Subtle natural studio gradient\n- Minimal and premium appearance\n- Clean, uncluttered composition\n- No visible horizon or distracting elements\n\nProduct placement:\n\n- Place the product near the centre of the composition.\n- Position it at a subtle diagonal angle for an attractive three-dimensional presentation.\n- Use a slightly elevated camera angle to show the actual surface profile and product depth.\n- Keep the complete product visible.\n- Preserve its original proportions.\n- Ensure the important profile details remain clearly visible.\n- Allow sufficient negative space around the product.\n\nThe product should occupy approximately 60–70% of the image area.\n\nDo not crop the product or hide important design details.\n\n## 5. CAMERA AND REALISTIC 3D PRESENTATION\n\nUse a premium architectural product-photography setup.\n\nCamera:\n- Slightly elevated three-quarter view\n- Natural perspective\n- Professional product-photography lens appearance\n- Sharp focus across the important product surfaces\n- Realistic depth and proportions\n\nThe product must look like a physically manufactured wall panel placed in a professional photography studio.\n\nShow realistic thickness and depth only where supported by the reference.\n\nDo not convert the product into a flat graphic or artificial 2D illustration.\n\nDo not alter the original profile to create a more attractive camera angle.\n\n## 6. LIGHTING AND SHADOWS\n\nUse premium soft studio lighting.\n\nLighting requirements:\n\n- Large soft key light from the top-left\n- Gentle fill light for balanced surface visibility\n- Natural shadows inside recessed grooves\n- Realistic highlights on raised profiles\n- Subtle reflections on existing metallic surfaces\n- Soft contact shadow beneath the product\n- Natural shading that reveals the original three-dimensional geometry\n\nAvoid:\n- Harsh lighting\n- Overexposed surfaces\n- Excessive reflections\n- Artificial glow\n- Heavy black shadows\n- Unwanted warm or cool colour casts\n- Incorrect material reflections\n\nMaintain accurate original product colours under neutral professional lighting.\n\n## 7. COMPOSITION AND OUTPUT FORMAT\n\n**FINAL IMAGE SPECIFICATIONS**\n\n- Resolution: 2048 × 2048 pixels\n- Aspect ratio: 1:1 square\n- Style: Premium photorealistic 3D product photography\n- Background: Warm-neutral beige / greige studio\n- Product placement: Centred, slightly diagonal\n- Quality: Ultra-detailed, high-resolution finish\n\nThe final image must be suitable for a premium furniture and architectural products e-commerce catalogue.\n\nIf the image-generation tool cannot produce the exact resolution directly, resize the final image to 2048 × 2048 pixels using high-quality Lanczos resampling without cropping the product.\n\n## 8. STRICT EXCLUSIONS – DO NOT ADD\n\nDo not include:\n\n- Product redesign or modifications\n- Additional grooves or raised profiles\n- Missing or duplicated product sections\n- Different materials or colours\n- Invented decorative details\n- Multiple product copies\n- Room installations or interior scenes\n- Furniture or accessories\n- People or hands\n- Text or typography\n- Product dimensions or measurement arrows\n- Logos or watermarks\n- Borders or graphic overlays\n- Unrequested props\n\n## 9. FINAL MASTER INSTRUCTION\n\nUsing the uploaded Primary Reference Image, create ONE premium, photorealistic e-commerce HERO IMAGE of the EXACT SAME wall panel.\n\nThe original uploaded image is the master product reference.\n\n**DO NOT REDESIGN THE PRODUCT. DO NOT MODIFY ITS GEOMETRY. DO NOT CHANGE ITS MATERIAL OR FINISH.**\n\nOnly improve the product presentation through professional studio lighting, realistic three-dimensional rendering, a premium warm-neutral background and an attractive camera angle.\n\nMaintain complete product visibility and accurately reproduce every original design feature.\n\nThe final result must look like a professional high-end catalogue photograph of the exact physical wall panel shown in the uploaded reference.\n\n### CONSISTENCY RULE FOR ALL PRODUCTS\n\nApply this same photography style, composition, lighting quality, camera approach and output resolution to every newly uploaded wall panel reference.\n\nOnly the product itself should change according to the new reference image.\n\n**ONE REFERENCE IMAGE = ONE EXACT PRODUCT = ONE PREMIUM E-COMMERCE HERO IMAGE.**`,

    // Rooms (v0.3): AI re-renders the whole image from 3 references (room, true-scale layout, sample).
    DIM: `Create ONE photorealistic interior photograph (square 1:1) by RE-RENDERING THE WHOLE IMAGE from three references.

INPUT IMAGE 1 — ROOM REFERENCE: the bedroom as it must look: camera, crop, perspective, furniture, objects, floor, ceiling and lighting mood. Its panelled wall shows an OLD panel that must be replaced.
INPUT IMAGE 2 — PANEL LAYOUT: the same room with the NEW panel already placed at true size. It fixes where every panel, ridge and groove is, their widths, spacing and count, and the panel colour. It may contain seams, halos or flat-looking areas — do NOT copy those.
INPUT IMAGE 3 — PRODUCT REFERENCE: the real panel sample photographed straight-on. It is the ONLY source of truth for the material and the profile.

DO
- Re-render every pixel so the result looks like ONE real photograph: consistent light, natural shadows and clean contact edges where the wall meets the headboard, bed, pillows, bedding, nightstand, books, bowl, glass carafe, pendant lamp and its cord. No halos, seams, patches, pasted-looking edges or leftovers of the old panel.
- Build the panelled wall as real 3D panels with exactly the profile of image 3: real depth, soft shadows inside the grooves, highlights on the ridge edges, lit by the warm pendant lamp and the soft room light.
- Ridge and groove positions, widths, count and spacing exactly as in image 2 (same size on the wall; panels shrink with perspective exactly as in image 2).
- Material exactly as image 3: same colour, brightness and finish; same grain, veining, flakes or metallic strips. Do not invent new patterns.
- Keep everything else identical to image 1: the headboard, bed, pillows, bedding, nightstand, books, bowl, glass carafe, pendant lamp and its cord, the floor, ceiling, windows and the camera.
- The right-hand white area with the single panel drawing, arrows and text must stay exactly as in image 2.

DO NOT
- Do not redesign, simplify or modify the panel profile; do not add or remove ridges or grooves.
- Do not move, add, remove or restyle any furniture or object; do not change the camera, crop or perspective.
- No text, logos, watermarks or people.

The final image must look like a professional interior photograph of the exact panel from image 3 installed in the room of image 1.`,

    LIFESTYLE: `Create ONE photorealistic interior photograph (square 1:1) by RE-RENDERING THE WHOLE IMAGE from three references.

INPUT IMAGE 1 — ROOM REFERENCE: the living room as it must look: camera, crop, perspective, furniture, objects, floor, ceiling and lighting mood. Its panelled wall shows an OLD panel that must be replaced.
INPUT IMAGE 2 — PANEL LAYOUT: the same room with the NEW panel already placed at true size. It fixes where every panel, ridge and groove is, their widths, spacing and count, and the panel colour. It may contain seams, halos or flat-looking areas — do NOT copy those.
INPUT IMAGE 3 — PRODUCT REFERENCE: the real panel sample photographed straight-on. It is the ONLY source of truth for the material and the profile.

DO
- Re-render every pixel so the result looks like ONE real photograph: consistent light, natural shadows and clean contact edges where the wall meets the TV, floating console, books, vase with dried flowers, candle, sofa, cushions, coffee table, rug and floor lamp. No halos, seams, patches, pasted-looking edges or leftovers of the old panel.
- Build the panelled wall as real 3D panels with exactly the profile of image 3: real depth, soft shadows inside the grooves, highlights on the ridge edges, lit by the window light, the ceiling cove light and the floor lamp.
- Ridge and groove positions, widths, count and spacing exactly as in image 2 (same size on the wall; panels shrink with perspective exactly as in image 2).
- Material exactly as image 3: same colour, brightness and finish; same grain, veining, flakes or metallic strips. Do not invent new patterns.
- Keep everything else identical to image 1: the TV, floating console, books, vase with dried flowers, candle, sofa, cushions, coffee table, rug and floor lamp, the floor, ceiling, windows and the camera.

DO NOT
- Do not redesign, simplify or modify the panel profile; do not add or remove ridges or grooves.
- Do not move, add, remove or restyle any furniture or object; do not change the camera, crop or perspective.
- No text, logos, watermarks or people.

The final image must look like a professional interior photograph of the exact panel from image 3 installed in the room of image 1.`,
  };

  // Recommended model per image (used when that model is in the list).
  const RECOMMENDED = {
    PR: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    HERO: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    DIM: ['gemini-3-pro-image', 'openai/gpt-image-2.5-sunburst', 'gemini-3.1-flash-image'],
    LIFESTYLE: ['gemini-3-pro-image', 'openai/gpt-image-2.5-sunburst', 'gemini-3.1-flash-image'],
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
