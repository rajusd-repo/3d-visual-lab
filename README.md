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
Turns one vendor photo of a wall-panel sample plus its sheet row (SKU, width, height, thickness) into the four product-page images, each 2048 × 2048 JPG:

- **HERO**: the sample lying at an angle on a light studio background, with the cut edge standing up as the panel's thickness.
- **PR**: the straightened, colour-corrected sample on white.
- **DIM**: the fixed bedroom with the panel on the wall at true width, plus one full-length panel with width, height and depth labels.
- **LIFESTYLE**: the fixed living room (TV wall) with the panel on the wall at true width.

**Download all** saves `<SKU>.zip`. Everything runs in the browser. Nothing is uploaded and there is no helper to install.
The room templates (`panelpdp/templates/`) were made from the approved Fiora 04 images. Each has a wall mask, a light/shadow map and the wall's real scale (bedroom 0.67 px/mm, living room 0.44 px/mm). The panel is tiled across the wall from the real photo, so ridge count and texture match the product.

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
