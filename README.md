# 3D Visual Lab

Tools for the catalog visualization team. Live at **https://rajusd-repo.github.io/3d-visual-lab/**

## Tools

### TrueScale (`truescale/`)
Places a product next to a 183 cm human silhouette at its real height, extends the background with Answerly, adds dimension labels and exports a 3000 × 3000 PNG.

Based on *Human Scale Reference* by Vinay Varghese (`vinayvarghese-livspace/3d-playground/human-ref`), with these changes:

- **Own port, folder and link handler** (port `5185`, install folder `D:\truescale`, `truescale-bridge://`), so it can be installed alongside the original tool without clashing.
- **Security fixes:**
  - The local bridge only accepts requests from `https://rajusd-repo.github.io` and its own page at `http://127.0.0.1:5185`. The old setting accepted every `*.github.io` site and the `null` origin, which let any website use a running bridge.
  - The Answerly token is kept only by the bridge, never in browser storage.
  - On Windows, the saved token file is locked to the current user (`icacls`).
  - The port cleanup script only stops Node.js processes.

**Install (each PC):** download `dist/truescale.zip`, extract it, and run `Setup TrueScale.bat`.

### PanelPDP (`panelpdp/`)
Turns one vendor photo of a wall-panel sample plus its sheet row (SKU, width, height, thickness) into the four product-page images, each 2048 × 2048 JPG: **HERO**, **PR**, **DIM** (bedroom + labelled full panel) and **LIFESTYLE** (living room). **Download all** saves `<SKU>.zip`.

How it works:
1. **Code (in the browser):** straightens and colour-fixes the sample, then builds an accurate layout for each image. In both rooms the real panel is tiled across the wall at its true width, so the ridge count and size are right.
2. **AI (Answerly), in rajusd's chain:** PR and HERO are made from the vendor photo. A square, seamless **panel face** is made from PR (Answerly only returns square images). The code repeats it to the sheet's height for the DIM drawing, and across the walls every *width* mm, as the texture of both rooms. **Rooms default to true scale + AI polish:** DIM and LIFESTYLE walls are built by code at the real panel size, textured with the AI panel face (grain stretched lengthwise, slight tone difference per panel) and lit by each room's own light. The AI then retouches only the realism (groove shadows, natural grain variation, contact shadows) with every flute locked in place. If the flute spacing changes, the code version is kept. AI models don't keep a dense repeat at the right size; in testing they made flutes 3–4× too wide. An option lets the AI redraw the rooms instead (DIM from PR + bedroom template + vendor photo with rajusd's prompt, the tool filling in wall width and panels across; LIFESTYLE from the living-room template + the AI DIM + the true-size layout). DIM arrows and numbers are always drawn by code. Pick the model and size; every image can be switched between **AI** and **Code** and regenerated.
3. **Checks:** the tool compares each AI result with the code layout: ridge spacing and colour on the walls, proportions and colour for PR. A shape problem keeps the code version selected; a colour difference only shows a warning.

**AI setup (each PC, once):** download `dist/panelpdp.zip`, extract it and run `Setup PanelPDP.bat`. This installs a small local helper on port `5186` (folder `D:\panelpdp`, link `panelpdp-bridge://`), separate from TrueScale. Then paste your Answerly session in the page (Answerly chip, top-right). The token stays in the helper only.

The room templates (`panelpdp/templates/`) use rajusd's hand-made wall masks. The bedroom is the approved Fiora 04 DIM room, seen straight-on at 0.76 px/mm (fixed from the nightstand, carafe, pendant, book and headboard sizes). The living room is an angled view: the wall is drawn in perspective, as a 3300 × 2750 mm plane worked out from the 75" (16:9) TV. Each template also has a light/shadow map taken from the original render.

Rebuild the installer after changing anything in `panelpdp/`: `python3 tools/build_panelpdp_zip.py`.

## Rules for this repo

This repo is public (required for free GitHub Pages). **Never commit tokens, passwords or allowed-user lists.** `.gitignore` blocks the bridge's token file and job folder.

## Rebuilding the installer zip

After changing anything in `truescale/`:

```
python3 tools/build_truescale_zip.py
```

(or run `truescale/build-package.ps1` on Windows).

## Planned

- Google sign-in, limited to approved @livspace.com users (checked by the bridge).
- Import heights and Drive image links from a Google Sheet.
