---
name: render-section
description: Add illustrations (vegetation, vehicles, people) to a supplied technical section without changing the drawing. Use whenever a section drawing, image or PDF is given to render.
---

Follow `CLAUDE.md`. Use the overlay steps below unless the user asks for the presentation style (coloured ground, zone rows); then see the last section.

Overlay steps:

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

## Presentation style (only on request)
1. Read the drawing and list every zone left to right with width, name and value exactly as written. Confirm with the user anything unreadable, missing or ambiguous (including traffic direction).
2. Write `input/<job>.json` following `examples/presentation.example.json`. Positions are metres from the left edge of the first zone. Put anything you had to decide in `assumptions`, and possible drawing errors in `observations`.
3. Trace from the base drawing (pixels to metres using a written dimension): building outlines into `extras.buildings` as `{ "outline": [[x_m, height_m], ...], "hatch": true|false, "open": true for single lines }`, ground levels per zone, and each tree, vehicle and person position and height. `extras.streetlights` only on request.
4. Leave out `extras`, `groups`, `category`, `direction`, `footnotes` and `callouts` unless the drawing shows them or the user asked.
5. Run `npm run present -- input/<job>.json`, look at `presentation.png`, compare every printed value with the drawing, then give the user the image and `report.md`.
