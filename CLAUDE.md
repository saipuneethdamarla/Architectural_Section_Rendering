# This repository renders technical sections in one finalised style

Given a technical section, produce the **final house style** (`npm run present`): a colourful presentation sheet with the coloured ground, photographic trees, vehicles and people, and the full bottom portion.

## Every render must have
- coloured ground by zone with icons and direction arrows, pale sky, kerbs, and below-ground features named on the drawing;
- trees, planting, vehicles and people at the positions shown on the base drawing, in full colour;
- the bottom portion: zone names, arrowed widths, zone notes, carriageway widths, PEDESTRIAN / VEHICULAR / CYCLE + MEDIAN bars and the overall width;
- streetlights on the verges (labelled as added when the drawing has none).

Do not drop any of these unless the user asks. Never deliver the plain overlay when the user just asks to render a section.

## Hard rules
- The base drawing supplies the outlines: building outlines, ground profile, and the position and size of every tree, vehicle and person. No generic building blocks, and no entourage the drawing does not show.
- **Never correct the drawing.** Zones, widths, labels, values and units are copied as written. Levels and slopes follow the drawing.
- Anything unclear is asked. Anything that looks wrong is reported, not fixed.
- Say that the output is a redraw in the house style, not the original drawing.
- Never write over the source file. Outputs go to `rendered/`.
- **This repository is public.** Source drawings, job files and renders stay in `input/` and `rendered/` (git-ignored). Never commit them.

## Only when asked
The overlay mode (`npm run render`) adds illustrations on top of the untouched original drawing. Use it only if the user asks to keep their original drawing.

## How to render
Use the `render-section` skill (`.claude/skills/render-section/SKILL.md`). Do not write one-off scripts.
