# Character Showroom

A Three.js showroom for the [Kenney Mini Characters](https://kenney.nl/assets) pack
(CC0). All 43 objects from `assets/kenney_mini-characters/Overview.html` are
displayed on pedestals: 20 animated characters (each playing its `idle` clip,
32 animations per character) and 23 props.

## Run

```sh
python3 -m http.server 8123
# open http://127.0.0.1:8123/
```

No build step: Three.js r188 is vendored in `vendor/three/` and loaded via an
import map.

## Controls

- drag to orbit, scroll to zoom
- click a model to focus it, click empty space or press `Esc` to reset

## Verification

`tools/verify.py` (Playwright, headless Chromium) loads the page, waits for all
43 models, and captures an overview plus one close-up per model into `shots/`,
along with `report.json` (console/load errors, animation-clip names).
`tools/sheets.py` builds side-by-side contact sheets (`shots/sheets/`) of each
Kenney preview PNG next to its showroom render for visual comparison.

```sh
python3 -m pip install playwright pillow
python3 -m playwright install --with-deps chromium
python3 tools/verify.py 8123
python3 tools/sheets.py
```