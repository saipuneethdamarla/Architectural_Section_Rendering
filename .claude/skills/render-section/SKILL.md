---
name: render-section
description: Render a supplied technical section in the flat house style with the full bottom portion. Use whenever a section drawing, image or PDF is given.
---

Follow `CLAUDE.md`.

## Flat house style (default)
1. Run `npm install` once if `node_modules` is missing.
2. Read the whole drawing (every page). If there are several sections and the user has not said which, ask. Copy it into `input/`.
3. List every zone left to right with width, name and value exactly as written. Ask about anything unreadable or missing, including traffic direction.
4. Write `input/<job>.json` following `examples/presentation.example.json`:
   - `zones`: `width_m`, `type`, `name`, `value`, `direction`, and `level_left_m` / `level_right_m` traced from the drawn surface;
   - `items`: **required**. Every tree, shrub, vehicle and person on the drawing, with `at_m` and `height_m` traced from it. Use the `veg_*`, `veh*`, `ped_*` and `cyclist_*` assets; the renderer flattens them;
   - `extras.buildings`: outlines traced from the drawing, `{ "outline": [[x_m, height_m], ...], "hatch": true|false, "open": true }`;
   - `kerbs`, `underground`, `boundaries`, `callouts` as shown on the drawing;
   - leave out `groups`, `overall`, `notes` and `category` to get the house defaults, or set them from the drawing. Never set them empty unless the user asks;
   - streetlights: add none unless the input shows them. Trace a drawn streetlight into `extras.buildings` as outlines, in its drawn shape (`fill`, `line` set the weight). `extras.labels` holds lettering written on the drawing;
   - put decisions in `assumptions` and possible drawing errors in `observations`.
5. Run `npm run present -- input/<job>.json`.
6. Look at `rendered/<job>/presentation.png`. Check the flat style is applied, the bottom portion is complete, nothing is cut off, and every printed value matches the drawing. Give the user the PNG and `report.md`.

Assets are listed in `entourage/manifest.json`.

Only if the user asks for the saturated photographic style, add `--colour`; output goes to `rendered/<job>-colour/`.

## Overlay mode (only when the user asks to keep the original drawing)

1. Read the whole drawing (every PDF page). If there are several sections and the user has not said which, ask.
2. Copy the source into `input/` under a new name. For a PDF, export the chosen page to PNG at higher resolution only (no cropping that removes content). Check that the export tool exists before relying on it, and compare the PNG with the page.
3. Pick one dimension written on the drawing and measure its end points in pixels. That is the only source of scale. If the drawing has no usable dimension, ask the user for one.
4. Write `input/<job>.json` (format: `examples/section.example.json`):
   - one item per sketched tree, vehicle or person, at its position, with `ground_y` read from the drawn surface;
   - pick the view from the sketch (front, back, side). If direction or type is unclear, ask;
   - `hide_sketch` boxes only around sketched entourage, as tight as possible;
   - `exclude` boxes over all dimensions, labels, titles, boundaries and ground or structure lines (their ink stays on top of illustrations; keep the boxes tight). A box may carry a fifth number, the darkness threshold: about 125 for black text over grey sketches, about 200 for thin grey or coloured lines;
   - `observations`: possible drawing errors, for the report.
5. Assets are listed in `entourage/manifest.json`; overview in `entourage/library_vehicles_people.png`. Use `height_m` to match the drawn size.
6. Run `npm run render -- input/<job>.json`. The render stops if the drawing would change outside the illustrations or protected line work would be covered.
7. Look at `rendered/<job>/composite.png` against the source: no annotation covered, nothing added that was not asked for, no leftover sketch fragments that read as errors. Fix the job file, not the drawing.
8. Give the user the composite and `report.md`.

## Colour washes (when asked to illustrate or colour the drawing)
Add `fills` to the overlay job: `{ "polygon": [[x,y],...], "colour": "#rrggbb", "colour_bottom": "#rrggbb", "texture": "brick" | "tiles" }` in drawing pixels, listed back to front (sky first). Trace buildings, ground and surfaces exactly along the drawn outlines. Washes are multiplied, so line work stays visible.

