/* PanelPDP — Answerly (AI) step. Talks only to the local PanelPDP helper on port 5186,
 * which keeps the Answerly token. Exposes window.PanelAI.
 * v0.3 (2026-12-16): AI polish prompts for the true-scale rooms; panel face removes vendor glare.
 * v0.3 (2026-12-16): sections count removed — panels repeat by their true width only.
 * v0.3 (2026-12-11): DIM = rajusd's 'Final 4' prompt with counts; PANEL = square seamless face section.
 *   rajusd's chain — PR → full panel → DIM → LIFESTYLE, using his prompts.
 *   PR uses rajusd's white-background prompt + vendor photo only.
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
  const LS_PROMPT = 'panelpdp.prompt3.'; // v0.3: rajusd's prompts; older saved prompts are not reused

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

    // Panel face (based on rajusd's full-panel prompt): AI renders a square, edge-to-edge, seamless section of the
    // panel face; PanelPDP repeats it to the sheet's height (Answerly only returns square images). Input: PR.
    PANEL: `# UNIVERSAL GPT SUNBURST PROMPT – STRAIGHT-ON PANEL FACE (SEAMLESS VERTICAL SECTION)

## 1. PRIMARY REFERENCE – PRODUCT DESIGN LOCK

Use the single uploaded Primary Reference Image as the ONLY source for the product design.

Carefully analyze and preserve:

- Original product geometry and construction
- Exact material and surface finish
- Original colour and colour variations
- Surface texture, grain and patterns
- Raised sections and recessed grooves
- Original louver arrangement and spacing
- Edge details and structural divisions
- All visible design characteristics

Do not introduce unrelated materials, colours or decorative details.

## 2. REQUIRED VIEW – PANEL FACE FILLING THE WHOLE CANVAS

Render the FRONT FACE of ONE wall panel, straight-on (orthographic, no perspective), filling the entire square canvas:

1. The panel's LEFT edge lies exactly on the left image edge and its RIGHT edge exactly on the right image edge. The full panel width ({{WIDTH}} mm) spans the full image width.
2. All raised sections and every groove across the panel width are visible, in the same order, widths and spacing as the reference.
3. The panel is vertical and continues beyond the top and bottom of the image: show a section exactly as tall as the panel is wide ({{WIDTH}} mm × {{WIDTH}} mm). No top or bottom end is visible.
4. Raised profiles and grooves run perfectly straight and vertical from the top edge to the bottom edge of the image.
5. The section must be SEAMLESS vertically: the top edge and the bottom edge must match so the image can be repeated end-to-end without a visible join.
6. Realistic 3D depth: soft shadows inside the grooves, highlights on ridge edges, soft neutral studio light from the top-left.

Remove photographic glare, white reflection streaks and camera highlights that are in the reference photo: show the true material colour, lit evenly.
Do not show any background, wall, floor or white margin around the panel.
Do not rotate the photograph, do not stretch it, do not make a flat 2D graphic.

## 3. MATERIAL AND FINISH ACCURACY

Maintain the exact material character visible in the Primary Reference Image: original colour, surface texture, grain and pattern, matte/satin/glossy appearance, natural reflections, realistic edge highlights.
Do not change the material type or finish. Do not introduce wood grain, marble patterns, metallic accents or other finishes unless they already exist in the Primary Reference Image. Grain and patterns keep their real scale and run lengthwise as on the real product.

## 4. DO NOT INCLUDE

Rooms, furniture, dimension arrows, labels, logos, watermarks, extra panels, perspective views, panel ends, background.

## FINAL MASTER INSTRUCTION

ONE straight-on, edge-to-edge, seamless vertical section of the exact panel from the Primary Reference Image, {{WIDTH}} mm wide and {{WIDTH}} mm tall, filling the whole square canvas, with all sections visible and realistic 3D depth.`,

    // DIM: rajusd's "Dimension New Prompt Final 4"; variables filled in by PanelPDP. Inputs: PR, bedroom template, vendor photo.
    DIM: `# WALL PANEL LIFESTYLE RENDER + DIMENSION VIEW

## VARIABLES (filled in by PanelPDP from the sheet and the sample)
PANEL_W = {{WIDTH}} mm
PANEL_H = {{HEIGHT}} mm
PANEL_D = {{DEPTH}} mm

WALL_W = {{WALL_W}} mm         (width of the feature wall shown in the room render)
SAMPLE_W = {{SAMPLE_W}} mm        (physical width of the material sample in Reference 3)
SAMPLE_H = {{SAMPLE_H}} mm        (physical height of the material sample in Reference 3)

CALCULATED:
PANELS_ACROSS = WALL_W ÷ PANEL_W = {{WALL_W}} ÷ {{WIDTH}} = {{PANELS_ACROSS}}
  → FULL_PANELS = {{FULL_PANELS}} (rounded down)
  → the remaining {{CUT}} panel is a cut panel at the far-right wall edge
VERTICAL_REPEATS = PANEL_H ÷ SAMPLE_H = {{HEIGHT}} ÷ {{SAMPLE_H}} ≈ {{VERTICAL_REPEATS}}

Use these values exactly. Never round, convert, or recalculate them.

## TASK
Create a photorealistic 1:1 architectural interior render with a product
dimension view, using three references with strictly separate roles:
- REFERENCE 1 = PRODUCT DESIGN (the wall panel).
- REFERENCE 2 = ROOM + LAYOUT TEMPLATE (room, camera, framing, dimension-
  view layout).
- REFERENCE 3 = MATERIALS + TEXTURE SAMPLE (room finishes and panel
  surface texture).
Priority if they conflict: Ref 1 > Ref 2 > Ref 3.

## 1. PRODUCT (Reference 1)
Reproduce the panel exactly as shown across its full width: every section,
groove, rib, trim, border, edge, colour, and finish. Do not redesign,
simplify, merge, add, or remove anything. No generic slats.

## 2. ROOM INSTALLATION (Reference 2)
Keep the bedroom exactly as in Reference 2: bed and headboard, cushions,
pendant lamp, nightstand with books and carafe, wood flooring, lighting,
camera angle, perspective, and framing. Replace only the fluted wall
panelling behind them.
- Cover the whole feature wall, edge to edge and floor to ceiling, with
  no gaps. The panels run behind the headboard and nightstand down to the
  floor.
- The visible wall equals WALL_W. Install FULL_PANELS complete panels side
  by side, each exactly one full Reference 1 panel, with the cut panel
  closing the far-right edge.
- Every panel is exactly PANEL_W wide and shows the complete Reference 1
  profile; the panels repeat every PANEL_W in a uniform, dense, vertical rhythm.
- Do not enlarge, widen, merge, or skip panels, and do not change the
  count.

## 3. DIMENSION VIEW (right side, per Reference 2)
- One front-facing, full-height panel sample on a clean white background,
  at the same position and narrow width as in Reference 2.
- Compress the ENTIRE width of Reference 1 into this sample so all
  sections, trims, and edges remain visible. Never crop
  to the centre or drop sections. Keep full height.
- Do not draw a red outline around the sample.
- Annotations in black, matching Reference 2's style:
  - "PANEL_W mm" above the sample, with a horizontal double-headed arrow
  - "PANEL_H mm" as vertical text beside the sample, with a vertical
    double-headed arrow and end ticks
  - "Depth: PANEL_D mm" below the sample
- Show values exactly as given.

## 4. TEXTURE MAPPING (Reference 3 → panel surface)
Apply the Reference 3 sample only to the panel's corresponding material
surface, not to metal trims, black divisions, or borders.
- Keep true physical scale on both axes (SAMPLE_W × SAMPLE_H); no
  stretching, mirroring, or rotation.
- Horizontally, SAMPLE_W maps onto PANEL_W.
- Vertically, repeat the sample VERTICAL_REPEATS times over PANEL_H:
  full sample at the bottom, partial repeat cut off at the top.
- Seamless repeats with no visible tile lines or colour jumps.
- Identical texture scale in the room view and the dimension view.

## 5. ROOM MATERIALS (Reference 3 → room)
Match colour, grain, weave, sheen, and finish of identifiable materials in
Reference 3 to the corresponding objects in Reference 2 (upholstery,
bedding, nightstand, flooring, metal). If a material is not identifiable
in Reference 3, keep Reference 2's original. No colour casts or
exaggerated gloss.

## 6. QUALITY
Premium 4K-quality architectural photograph: realistic lighting, contact
shadows, correct perspective, sharp detail. No flat 2D look, floating
panels, or uneven spacing.

Output: 1:1 square, room render left, dimension view right, clearly
separated.`,

    // LIFESTYLE (rajusd's prompt, colour words made general + true-size layout as image 3). Inputs: living template, new DIM, layout.
    LIFESTYLE: `# GPT IMAGE 2.5 – SUNBURST MODULE
## MASTER PROMPT: PRECISE LOUVER PRODUCT REPLACEMENT

### 1. IMAGE REFERENCE DEFINITIONS – STRICT IMAGE CONTROL

**IMAGE 1 – PRIMARY IMAGE | LOCKED ROOM SCENE**

Image 1 is the master/base image. It defines the final composition and must remain visually identical to the original.

Use Image 1 as the absolute reference for:

- Room architecture, wall dimensions and overall layout.
- Camera angle, perspective, framing and composition.
- TV position, dimensions, proportions and appearance.
- Floating TV console, its dimensions, finish and positioning.
- Ceiling design, recessed areas and cove lighting.
- Sofa, coffee table, carpet, flooring and curtains.
- Accessories, decorative objects and their exact positions.
- Existing lighting, shadows, reflections, exposure and ambience.

**IMAGE 2 – SECONDARY IMAGE | LOCKED PRODUCT REFERENCE**

Image 2 is the exclusive product reference for the replacement louvers.

Extract ONLY the actual installed vertical louver panel visible behind the bed.

Use the bedroom wall installation as the source for the following product characteristics:

- Exact individual louver width and proportions.
- Exact groove width and spacing between adjacent louvers.
- Louver profile and cross-sectional appearance.
- Depth, thickness and projection of each slat.
- Original colour and tonal variation.
- Material characteristics, surface texture and finish.
- Grain direction and detailing.
- Overall pattern density and repetition scale.

**IMAGE 3 – TRUE-SIZE LAYOUT | SPACING GUIDE**

Image 3 is Image 1 with the new product already placed at its real size and in correct perspective. Use it ONLY to confirm module width, groove positions, spacing and wall coverage; ignore its flat look, seams or halos.

**IMPORTANT:** Ignore the bedroom furniture, pendant light, wall decorations, dimension diagram, white background and all other elements in Image 2. Only the installed louver product is relevant.

### 2. MAIN EDITING TASK – PRODUCT REPLACEMENT ONLY

Replace ONLY the existing vertical louver cladding behind the television in Image 1 with the exact louver product extracted from Image 2.

The new louver installation must reproduce the same manufactured product appearance, colour, profile, proportions, spacing and finish shown in Image 2.

This is a direct material and product replacement, not a new design interpretation.

### 3. CRITICAL PRODUCT SCALE AND SPACING LOCK

**HIGHEST PRIORITY: Maintain the exact visual scale of the louvers shown in Image 2, placed exactly as in Image 3 (real size, correct perspective).**

The new louvers installed on the TV feature wall must retain the same individual slat-to-groove proportions and repetition density as the bedroom reference.

Strictly follow these instructions:

- Do NOT enlarge or exaggerate individual slats.
- Do NOT increase the width or thickness of the louvers.
- Do NOT widen the grooves or gaps.
- Do NOT compress or stretch the louver pattern.
- Do NOT create a different repetition pattern.
- Do NOT modify the product proportions to accommodate the TV wall.
- Do NOT independently redesign the spacing.
- Do NOT introduce additional grooves or decorative detailing.

Treat the reference louver as a fixed-size, repeatable manufactured product module.

Repeat the same module consistently across the complete TV feature wall. Preserve its original proportions and spacing, allowing only natural boundary termination where the installation meets the existing wall edges.

**The final result must look like the exact same louver product installed in two different rooms, without any change in its manufacturing dimensions or design.**

### 3B. PANEL COUNT LOCK

The TV feature wall is about {{LIVING_WALL_W}} mm wide (from its left edge to the right edge of the image). Each panel is {{WIDTH}} mm wide, so the wall shows about {{LIVING_PANELS}} complete panels side by side, getting narrower towards the far (left) end because of the perspective. This is the same module size as in Image 2. Do not make the panels wider or fewer.

### 4. COMPLETE FEATURE WALL COVERAGE

Apply the replacement product across the entire existing wooden louver feature-wall area in Image 1.

Coverage must extend:

- From the original left boundary to the original right boundary.
- From the original top boundary to the original bottom boundary.
- Behind the television.
- Across all visible areas surrounding the television.
- Behind and below the floating console, wherever the original louver cladding is visible.

Maintain uninterrupted vertical alignment across the full installation.

The louvers must appear continuous and consistent behind the television, with the TV naturally obscuring the portions positioned behind it.

Do not leave any patches of the original louver finish visible.

Do not extend the replacement product onto adjacent painted walls, ceiling, furniture or any other surface.

### 5. PRODUCT COLOUR AND MATERIAL LOCK

The existing louver colour in Image 1 must be completely replaced.

Use the exact colour and material appearance of the installed louver product in Image 2.

Preserve:

- The colour tone of the product in Image 2.
- Original surface finish.
- Natural material texture.
- Consistent highlights and shadow variations.
- Original slat and groove contrast.
- Overall appearance of the reference product.

Do not retain the original louver colour of Image 1.
Do not introduce colour shifts that are not in Image 2.
Do not make the new material glossy, metallic or artificially reflective.

The replacement must accurately reflect the secondary product reference while responding naturally to the lighting already present in Image 1.

### 6. STRICT BASE IMAGE PRESERVATION

Everything outside the existing TV feature-wall louver cladding is LOCKED.

Do not modify or regenerate:

- TV design, screen, position, size or proportions.
- Floating console design, finish, dimensions or position.
- Ceiling, cove lighting or recessed ceiling details.
- Sofa, cushions, coffee table or carpet.
- Curtains, doors, handles or adjacent painted walls.
- Flooring, accessories, books or decorative objects.
- Room dimensions, architectural details or wall boundaries.
- Camera angle, lens perspective, composition or framing.
- Existing light intensity, shadows, exposure or ambience.

Do not add, remove, move, replace or redesign any object.

Do not introduce new furniture or decorative elements.

Do not apply the replacement material to any area other than the existing wooden TV feature wall.

### 7. REALISTIC ARCHITECTURAL INSTALLATION

The replaced louvers must look physically installed, not digitally pasted onto the wall.

Ensure:

- Perfectly vertical and parallel slats.
- Uniform product width and groove spacing.
- Consistent depth and projection.
- Realistic contact shadows between adjacent slats.
- Natural depth and shadowing within the grooves.
- Correct perspective relative to the original camera.
- Consistent material appearance across the full wall.
- Natural interaction with the existing room lighting.
- Realistic occlusion behind the television and floating console.

Maintain the same louver pattern and product scale throughout the entire feature wall.

### 8. OUTPUT REQUIREMENTS

Generate a high-quality, photorealistic edited version of Image 1.

Preserve the original image aspect ratio, resolution, camera composition and framing.

The output must look like the original room photographed or rendered again with ONLY the TV feature-wall louver product replaced.

No redesign.
No reinterpretation.
No additional styling.
No changes outside the specified replacement area.

### 9. FINAL PRIORITY ORDER

When processing the two reference images, follow this priority hierarchy:

**PRIORITY 1:** Exact louver product identity from Image 2.

**PRIORITY 2:** Exact individual louver proportions, profile, spacing and repetition scale from Image 2.

**PRIORITY 3:** Exact colour, material and finish from Image 2.

**PRIORITY 4:** Complete replacement of the existing TV feature-wall cladding.

**PRIORITY 5:** Absolute preservation of Image 1's room, furniture, architecture, lighting, camera and composition.

### FINAL COMMAND

This is a STRICT PRODUCT REPLACEMENT AND IMAGE EDITING TASK.

Image 1 controls the room. Image 2 controls the replacement louver product.

Replace ONLY the existing TV feature-wall louvers with the exact louver product shown behind the bed in Image 2.

Maintain the same manufactured product scale, slat proportions, groove spacing, material, colour and finish.

**Do not generate a new interior design. Do not invent or modify the louver pattern. Do not alter anything outside the specified TV feature wall.**

The final output must be immediately recognizable as Image 1, with the sole visible design change being the exact louver product replacement.`,

    // AI polish of the true-scale rooms (v0.3, 2026-12-16): only realism, geometry locked. Inputs: code room, PR.
    DIM_POLISH: `# PHOTO RETOUCH OF A TRUE-SCALE WALL PANEL RENDER — KEEP THE GEOMETRY

INPUT IMAGE 1 is the final layout of the bedroom. The wall panels in it are ALREADY installed at their exact real size: every panel, flute, groove and panel joint is in the correct place. It looks too flat and too repetitive.
INPUT IMAGE 2 is the product (wall panel) for material reference only.

## TASK
Retouch IMAGE 1 so the panelled wall looks like a real interior photograph:
- Give every flute real 3D depth: soft shadow inside each groove, highlight along each ridge, lit by the warm pendant lamp and the soft room light.
- Remove the visible repetition: let the wood grain, veining or texture vary naturally from panel to panel and along the height, with the same colour, finish and material character as IMAGE 2. No glare streaks.
- Integrate the wall with the room: soft contact shadows behind and around the headboard, bed, bedding, pillows, nightstand, books, bowl, glass carafe and pendant lamp with its cord; consistent light falloff.

## STRICT GEOMETRY LOCK (highest priority)
- Keep the number, width, spacing and position of EVERY flute, groove and panel joint exactly as in IMAGE 1. Work on top of the existing pattern, pixel-aligned.
- Do not enlarge, widen, merge, remove or add flutes or panels. Do not change the rhythm.
- Do not change the panel colour to something other than IMAGE 2.

## STRICT ROOM LOCK
- Do not change anything that is not the panelled wall: the headboard, bed, bedding, pillows, nightstand, books, bowl, glass carafe and pendant lamp with its cord, floor, ceiling, light fixtures, camera, crop and framing stay identical.
- Keep the right-hand white area, the panel drawing, arrows and text exactly as they are.
- No text, logos or watermarks.

OUTPUT: the same image, square 1:1, photorealistic, with only the wall's realism improved.`,

    LIFESTYLE_POLISH: `# PHOTO RETOUCH OF A TRUE-SCALE WALL PANEL RENDER — KEEP THE GEOMETRY

INPUT IMAGE 1 is the final layout of the living room. The wall panels in it are ALREADY installed at their exact real size: every panel, flute, groove and panel joint is in the correct place. It looks too flat and too repetitive.
INPUT IMAGE 2 is the product (wall panel) for material reference only.

## TASK
Retouch IMAGE 1 so the panelled wall looks like a real interior photograph:
- Give every flute real 3D depth: soft shadow inside each groove, highlight along each ridge, lit by the window light, the ceiling cove light and the floor lamp.
- Remove the visible repetition: let the wood grain, veining or texture vary naturally from panel to panel and along the height, with the same colour, finish and material character as IMAGE 2. No glare streaks.
- Integrate the wall with the room: soft contact shadows behind and around the TV, floating console, books, vase, candle, sofa, cushions, coffee table, rug and floor lamp; consistent light falloff.

## STRICT GEOMETRY LOCK (highest priority)
- Keep the number, width, spacing and position of EVERY flute, groove and panel joint exactly as in IMAGE 1. Work on top of the existing pattern, pixel-aligned.
- Do not enlarge, widen, merge, remove or add flutes or panels. Do not change the rhythm.
- Do not change the panel colour to something other than IMAGE 2.

## STRICT ROOM LOCK
- Do not change anything that is not the panelled wall: the TV, floating console, books, vase, candle, sofa, cushions, coffee table, rug and floor lamp, floor, ceiling, light fixtures, camera, crop and framing stay identical.
- No text, logos or watermarks.

OUTPUT: the same image, square 1:1, photorealistic, with only the wall's realism improved.`,
  };

  // Recommended model per image (used when that model is in the list).
  const RECOMMENDED = {
    PR: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    HERO: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    DIM_POLISH: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    LIFESTYLE_POLISH: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    PANEL: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    DIM: ['gemini-3-pro-image', 'openai/gpt-image-2.5-sunburst', 'gemini-3.1-flash-image'],
    LIFESTYLE: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
  };

  function getPrompt(key, dims) {
    let t = DEFAULT_PROMPTS[key];
    try { const v = localStorage.getItem(LS_PROMPT + key); if (v && v.trim()) t = v; } catch (_) { /* storage off */ }
    if (dims) for (const [k, v] of Object.entries(dims)) t = t.split('{{' + k + '}}').join(v);
    return t;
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
