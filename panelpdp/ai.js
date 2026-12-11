/* PanelPDP — Answerly (AI) step. Talks only to the local PanelPDP helper on port 5186,
 * which keeps the Answerly token. Exposes window.PanelAI.
 * v0.3 (2026-12-11): rajusd's chain — PR → full panel → DIM → LIFESTYLE, using his prompts.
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

    // Full-height panel (rajusd's prompt; fixed sizes replaced by {{WIDTH}}/{{HEIGHT}}/{{RATIO}} from the sheet). Input: the PR image.
    PANEL: `# UNIVERSAL GPT SUNBURST PROMPT – REALISTIC VERTICAL WALL LOUVER PANEL GENERATION
### OUTPUT: SQUARE CANVAS | ONE PANEL, WIDTH : HEIGHT = {{WIDTH}} : {{HEIGHT}}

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

Preserve the original product's identity and material character.

Do not introduce unrelated materials, colours or decorative details.

## 2. REQUIRED TRANSFORMATION – HORIZONTAL PRODUCT INTO VERTICAL LOUVER PANEL

Transform the uploaded horizontal product reference into one tall, narrow, vertically oriented architectural wall louver panel.

**IMPORTANT: The final result must look like a real manufactured vertical wall panel, matching the successful vertical product presentation.**

Requirements:

1. Convert the original horizontal product design into a full-height vertical panel.
2. Arrange the original raised louver sections vertically.
3. Extend the original raised profiles continuously from the top to the bottom of the panel.
4. Preserve the original number of raised sections and recessed grooves wherever the design allows.
5. Maintain the original spacing, widths, depths and relative proportions of the louver sections.
6. Preserve the original material, colour, surface finish and texture.
7. Create realistic 3D depth between raised and recessed areas.
8. Maintain clean, straight outer boundaries and consistent panel width.

Do not simply rotate the uploaded photograph by 90 degrees.

Do not stretch the source photograph vertically.

Do not flatten the product into a 2D graphic.

Reconstruct the appearance of a real manufactured vertical panel using the Primary Reference Image as the master design reference.

## 3. CONTINUOUS VERTICAL STRUCTURE – NO HORIZONTAL JOINTS

**CRITICAL REQUIREMENT: THE PRODUCT MUST LOOK LIKE ONE COMPLETE, CONTINUOUS VERTICAL WALL LOUVER PANEL.**

- Raised louver profiles must extend continuously from top to bottom.
- Recessed grooves must remain continuous and vertically aligned.
- Maintain consistent louver widths and spacing throughout the height.
- Preserve realistic transitions between raised and recessed profiles.
- Ensure uninterrupted material continuity.
- Maintain consistent surface colour and texture.
- Avoid visible horizontal seams or joints.
- Do not create stacked or repeated horizontal product sections.
- Do not introduce unnecessary horizontal divisions.
- Do not create random or artificial design patterns.

The final panel must look like a professionally manufactured architectural product suitable for real-world wall installation.

## 4. MATERIAL AND FINISH ACCURACY

Maintain the exact material character visible in the Primary Reference Image.

Preserve:

- Original material colour
- Original surface texture
- Original grain and pattern
- Matte, satin or glossy appearance
- Natural surface reflections
- Realistic edge highlights
- Original material depth and character

Do not change the material type or finish.

Do not introduce wood grain, marble patterns, metallic accents or other decorative finishes unless they already exist in the Primary Reference Image.

## 5. PRODUCT GEOMETRY AND VERTICAL PRESENTATION

The final product must have:

- One single vertical wall panel
- Front-facing, straight-on camera view
- Multiple continuous raised vertical louver profiles as present in the reference
- Consistent recessed groove spacing
- Uniform overall panel width
- Full-height visibility
- Realistic 3D depth
- Clean outer edges
- Correct product proportions

Keep the complete product centered in the image.

Do not show multiple panels, additional product copies or perspective views.

## 6. EXACT PRODUCT PROPORTIONS

**PHYSICAL PRODUCT DIMENSIONS**

- WIDTH: {{WIDTH}} mm
- HEIGHT: {{HEIGHT}} mm
- WIDTH : HEIGHT = 1 : {{RATIO}}

**DIGITAL OUTPUT**

- Square canvas, pure white.
- The single panel stands upright in the centre and fills about 94% of the canvas height.
- The panel's width : height must be exactly 1 : {{RATIO}}, matching the physical dimensions above.
- Do not add any other object, margin decoration or text.

## 7. BACKGROUND AND PRODUCT PRESENTATION

Generate one isolated premium product render.

Requirements:

- Pure white background.
- Single vertical louver panel only.
- Product centered in the composition.
- Full product visible from top to bottom.
- Realistic photorealistic 3D appearance.
- Accurate material texture.
- Natural surface depth and shading.
- Soft neutral studio lighting.
- Clean product edges.
- Professional architectural product-rendering quality.

**DO NOT INCLUDE:**

- Bedroom or room installation
- Furniture or accessories
- Dimension arrows or measurement labels
- Red markings
- Logos or watermarks
- Additional decorative elements
- Multiple product variations
- Extra panels or background objects

## 8. FINAL OUTPUT – MASTER REQUIREMENTS

Generate ONE isolated vertical wall louver panel using the uploaded Primary Product Reference Image.

The final output must match the visual presentation of the previously approved vertical louver render.

Maintain the same:

- Overall vertical proportions
- Panel width
- Full-height presentation
- Realistic 3D depth
- White background
- Centered product placement
- Clean architectural product appearance

Only the product's material, colour, groove profile and design characteristics should change according to the newly uploaded Primary Reference Image.

## 9. FINAL PRIORITY ORDER

**PRIORITY 1 – PRODUCT ACCURACY**

Preserve the original product's design, geometry, material and surface finish.

**PRIORITY 2 – VERTICAL LOUVER STRUCTURE**

Create continuous full-height raised louver profiles and recessed grooves based on the original product design.

**PRIORITY 3 – REALISTIC MANUFACTURING APPEARANCE**

Maintain accurate structural depth, clean edges, realistic materials and professional product presentation.

**PRIORITY 4 – FIXED OUTPUT FORMAT**

One upright panel on a square white canvas, width : height exactly 1 : {{RATIO}}.

---

## FINAL MASTER INSTRUCTION

Transform the uploaded Primary Product Reference into ONE realistic, professionally manufactured vertical wall louver panel.

Preserve the original product's material identity, colours, groove profile, raised sections and surface finish.

Convert the design into continuous full-height vertical louver sections with realistic 3D depth.

The finished product must look like a real architectural wall panel, not a rotated photograph, stretched image or flat 2D illustration.

**FINAL OUTPUT: ONE UPRIGHT PANEL, WIDTH : HEIGHT = 1 : {{RATIO}} | PURE WHITE BACKGROUND | SINGLE ISOLATED PRODUCT.**

Apply this exact presentation consistently to every new product reference. Only the uploaded Primary Product Reference Image will change. Maintain the same output resolution, aspect ratio, camera view, lighting and product presentation for all products.`,

    // DIM (from rajusd's template prompt; '25% visual width' replaced by the true-size layout). Inputs: PR, bedroom template, full panel, layout.
    DIM: `# UNIVERSAL WALL PANEL BEDROOM RENDER — PRODUCT REPLACEMENT IN THE APPROVED TEMPLATE
### MASTER PROMPT — GEMINI 3 PRO / GPT IMAGE

**TASK:** Generate a premium, photorealistic interior product render: the approved bedroom template with its wall panel replaced by the PRIMARY WALL PANEL PRODUCT, installed at its TRUE SIZE.

## PRODUCT DIMENSIONS
- Width: {{WIDTH}} mm · Height: {{HEIGHT}} mm · Depth: {{DEPTH}} mm
Never change these values.

## 1. IMAGE REFERENCE ROLES

### REFERENCE IMAGE 1 — PRIMARY WALL PANEL PRODUCT
The absolute MASTER PRODUCT REFERENCE. Use it exclusively for the product design: structure and construction, number and arrangement of raised sections, grooves, flutes, ribs and divisions, metallic trims or separators, material colours and finish, surface texture, grain and patterns, edges and thickness.

### REFERENCE IMAGE 2 — APPROVED ROOM TEMPLATE
The MASTER OUTPUT TEMPLATE: bedroom architecture, feature-wall placement, camera angle and perspective, furniture and accessories, lighting and shadows, framing and composition, and the white dimension area on the right.

### REFERENCE IMAGE 3 — FULL-HEIGHT PANEL
The same product shown as one complete vertical panel. It shows how the profile runs continuously from top to bottom with no horizontal joints.

### REFERENCE IMAGE 4 — TRUE-SIZE PANEL LAYOUT
The bedroom with the new panels already placed at their real size. It fixes the exact width of every panel module, the position and spacing of every ridge and groove, and the complete wall coverage. Use it ONLY for size, spacing and coverage; ignore its flat look, seams or halos.

## 2. STRICT PRIMARY PRODUCT LOCK — NO REDESIGN
Reproduce the exact product of Reference Image 1: same number of sections and divisions, same metallic trims, same spacing and arrangement, same material, finish, colours and texture, same edges and detailing.
Do not redesign or simplify the product, do not remove or add divisions, trims or grooves, do not change the colour or material, do not replace the surface with generic wooden slats, do not reinterpret it as a different fluted panel.

## 3. WALL INSTALLATION — COMPLETE COVERAGE AT TRUE SIZE
- Replace the existing wall panel of Reference Image 2 with the primary product across the entire feature wall: left edge to right edge, floor to the top of the image, no gaps or uncovered areas, continuous vertical installation.
- Module width, ridge and groove positions and spacing EXACTLY as in Reference Image 4. Do not enlarge or narrow the modules; do not invent a different rhythm.
- Real 3D panels: depth between raised and recessed sections, natural shadows inside the grooves, highlights on ridge edges, lit by the room's pendant lamp and ambient light. It must look physically installed, not pasted.

## 4. RIGHT-SIDE DIMENSION AREA
Keep the white area on the right exactly as in Reference Image 2 (panel drawing, arrows and labels). It is replaced by the tool afterwards.

## 5. STRICT ROOM ENVIRONMENT LOCK
Keep everything else from Reference Image 2 unchanged: architecture, ceiling and floor, bed, headboard, pillows and bedding, nightstand, books, bowl, glass carafe, pendant lamp and its cord, lighting, shadows, camera angle, perspective, framing and composition. Do not modify, remove, resize or reposition any furniture or accessory. The only change is the wall panel product.

## 6. LIGHTING AND PHOTOREALISTIC QUALITY
Premium architectural interior render: realistic interior lighting, accurate material appearance, natural metallic reflections where present, detailed textures, realistic contact shadows, correct perspective and wall integration, sharp product details. Avoid distorted geometry, blurred textures, artificial reflections, inconsistent spacing and unrealistic materials.

## 7. OUTPUT
Square 1:1, premium photorealistic architectural visualization, professional e-commerce presentation.

## FINAL PRIORITY
1. PRODUCT IDENTITY — Reference Image 1 controls the product design.
2. TRUE SIZE AND SPACING — Reference Image 4 controls module width, groove positions and coverage.
3. CONTINUOUS PROFILE — as in Reference Image 3, no horizontal joints.
4. ROOM ENVIRONMENT — Reference Image 2 controls everything else.
`,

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
  };

  // Recommended model per image (used when that model is in the list).
  const RECOMMENDED = {
    PR: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    HERO: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    PANEL: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
    DIM: ['gemini-3-pro-image', 'openai/gpt-image-2.5-sunburst', 'gemini-3.1-flash-image'],
    LIFESTYLE: ['openai/gpt-image-2.5-sunburst', 'gemini-3-pro-image', 'gemini-3.1-flash-image'],
  };

  function getPrompt(key, dims) {
    let t = DEFAULT_PROMPTS[key];
    try { const v = localStorage.getItem(LS_PROMPT + key); if (v && v.trim()) t = v; } catch (_) { /* storage off */ }
    if (dims) {
      const ratio = dims.width > 0 ? Math.round(dims.height / dims.width * 10) / 10 : '';
      t = t.split('{{WIDTH}}').join(dims.width).split('{{HEIGHT}}').join(dims.height).split('{{DEPTH}}').join(dims.depth).split('{{RATIO}}').join(ratio);
    }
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
