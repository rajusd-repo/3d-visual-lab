# 3D Visual Lab — guide for Claude

## What this repo is
A collection of small browser tools for Livspace's catalog visualization team, published free on
GitHub Pages at https://rajusd-repo.github.io/3d-visual-lab/. Owner: rajusd-repo (not a full-time
developer). Explain changes in plain, simple language, step by step, and avoid jargon.

## Layout
```
index.html                  home page: one card per tool (add a card for every new tool)
<tool-name>/                one folder per tool, e.g. truescale/
  index.html                the tool's page
  bridge/                   only if the tool needs a local helper (Node.js, no npm packages)
shared/                     code reused by several tools (planned: Google sign-in, Sheet/Drive import)
dist/<tool-name>.zip        installer zip for tools with a local helper
tools/                      build scripts (e.g. build_truescale_zip.py)
```

## Rules for every tool
- **The repo is public.** Never commit tokens, passwords, API keys, or allowed-user lists.
  Google OAuth Client IDs are public and may be committed.
- **Plain HTML/CSS/JS, no build step.** Pages must work when served straight from GitHub Pages.
  Load any library from a pinned CDN version (esm.sh, jsdelivr or cdnjs).
- **Local helpers (bridges):**
  - Each tool gets its own port, install folder and link handler so tools never clash.
    Ports in use: TrueScale = 5185, PanelPDP = 5186. Pick the next free one (5186, 5187…) and record it here.
  - `allowedOrigins` must list exact origins only: `https://rajusd-repo.github.io` and the
    helper's own `http://127.0.0.1:<port>`. Never `null`, never wildcards like `*.github.io`.
  - Secrets stay inside the helper (on Windows, lock files with icacls), never in browser storage.
  - Scripts that free a port only stop that tool's own Node.js process.
- Answerly session tokens: since 2026-12 `accessToken` is opaque (`ans_st_…`, ~2 h life), not a JWT. Bridges accept both; expiry comes from the JWT `exp` or the session JSON's `accessTokenExpiresAt` (pages send it along). TrueScale bridge 1.1.1, PanelPDP bridge 1.0.1.
- Windows `.bat` files must be shipped with CRLF line endings (the zip build scripts handle this).
- Keep a short changelog note at the top of a tool's bridge or main script when versions change,
  and bump the setup version in both the page and the bridge together.

## Before pushing
- `node --check` every changed .js file.
- For helpers: start the bridge and confirm with curl that the allowed origins get 200 and others
  (`null`, `https://evil.github.io`) get 403.
- Rebuild the tool's zip in `dist/` if anything the installer ships has changed.
- Add or update the tool's card on the home page and its section in README.md.

## Tools
| Tool | Folder | Port | Status |
|---|---|---|---|
| TrueScale | truescale/ | 5185 | v1.1 live. Based on Vinay Varghese's Human Scale Reference. Mac starter: `Start TrueScale (Mac).command` (copies to ~/truescale, keeps token, finds node, opens http://127.0.0.1:5185/; the Connect bridge button is Windows-only). |
| PanelPDP | panelpdp/ | 5186 | v0.4 beta: AI (Answerly via own helper, setup 1.0.1) makes PR + HERO from the vendor photo and a flat MATERIAL sheet (600 × 600 mm, no flutes). Walls + DIM drawing are LIT BY CODE (render.js litWall): panels every <width> mm, flute count measured from the photo (PDP.measureFlutes, editable), shape/depth from 'Panel shape', per-column 3D lighting from each template's `light` (bedroom pendant lamp, living window), different material crop + ±4% tone per panel. DIM: true width:height drawing + zoom circle with the profile; labels always by code. Why: image AI cannot keep ~12 px flutes at true scale (rajusd's tests: 3–10× too wide, even when given the true-scale picture to retouch). AI room redraw kept only as an experimental option (ridge check). Room templates in panelpdp/templates/ (rajusd's masks + light map; scale FIXED in panelpdp.js: bedroom 0.76 px/mm, living = perspective plane 3300 × 2750 mm — do not change without a new template). Mac starter: `Start PanelPDP (Mac).command` (zip keeps its +x bit; copies itself to ~/panelpdp, finds node, opens quick.html). Zip: tools/build_panelpdp_zip.py. |

## Planned
- Google sign-in for approved @livspace.com users, verified by the bridge (needs an OAuth Client ID
  from Google Cloud project "Human Ref Tools"; consent screen = Internal).
- Import heights and Drive image links from a Google Sheet; optional write-back of results to Drive.
