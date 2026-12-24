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

**Install (each PC):** download `dist/truescale.zip`, extract it, and run `Setup TrueScale.bat`. **Mac:** paste in Terminal `curl -L -o /tmp/truescale.zip https://github.com/rajusd-repo/3d-visual-lab/raw/main/dist/truescale.zip && mkdir -p ~/truescale && unzip -oq /tmp/truescale.zip -d ~/truescale && bash ~/truescale/"Start TrueScale (Mac).command"` once; afterwards double-click `~/truescale/Start TrueScale (Mac).command` (keeps the token, finds Node.js, opens TrueScale on port 5185).

### PanelPDP (`panelpdp/`)

*Mac:* paste in Terminal `curl -L -o /tmp/panelpdp.zip https://github.com/rajusd-repo/3d-visual-lab/raw/main/dist/panelpdp.zip && mkdir -p ~/panelpdp && unzip -oq /tmp/panelpdp.zip -d ~/panelpdp && bash ~/panelpdp/"Start PanelPDP (Mac).command"` once; afterwards double-click `~/panelpdp/Start PanelPDP (Mac).command` (finds Node.js, keeps the token, opens the quick page).

*Temporary:* `panelpdp/quick.html` (open http://127.0.0.1:5186/quick.html with the helper running) makes only the AI HERO, PR and FRONT (straight-on, seamless panel face, made from the finished PR) from one vendor photo, with a repeat check for the FRONT.
Turns one vendor photo of a wall-panel sample plus its sheet row (SKU, width, height, thickness) into the four product-page images, each 2048 × 2048 JPG: **HERO**, **PR**, **DIM** (bedroom + labelled full panel) and **LIFESTYLE** (living room). **Download all** saves `<SKU>.zip`.

How it works:
1. **Code (in the browser):** straightens and colour-fixes the sample, then builds an accurate layout for each image. In both rooms the real panel is tiled across the wall at its true width, so the ridge count and size are right.
2. **AI makes the look, code makes the shape (v0.4):** PR and HERO are made by AI (Answerly) from the vendor photo. AI also makes a flat **material** sheet: the panel's colour and grain with no flutes, 600 × 600 mm. Image AI cannot keep flutes at their true size in a room view (in testing it made them 3–10× too wide), so the walls are built by code. Panels sit every *width* mm. The flutes per panel are counted from the photo (and can be changed), and the flute shape (rounded, half-round, hollow, slats, V-groove, flat) and depth are set in "Panel shape". Each flute is lit like a 3D surface by the room's own light (the bedroom pendant lamp, the living-room window), and each panel gets a different part of the material. The DIM image shows one full panel at its true width:height ratio with code-drawn dimensions, plus a **zoom circle** with a close-up of the flutes and their profile. Until the AI material arrives (or without AI), the material comes from the photo with the flute shading and glare removed. An experimental option still lets the AI redraw the rooms.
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
