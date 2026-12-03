# This repository only renders technical sections

Given a technical section, add illustrations (vegetation, vehicles, people) on top of it. Nothing else.

## Hard rules
- **Never correct, redraw or change the drawing** unless the user asks for that specific change. This covers geometry, levels, slopes, dimensions, labels, units, spelling, line work and layout.
- If something looks wrong or ambiguous, report it. Do not fix it.
- **Add only illustrations that stand for things already on the drawing** (a sketched tree, car or person, or an element it names). Ground colour, streetlights, buildings, extra planting, new callouts, titles and legends are added only when asked.
- Existing sketched trees, vehicles and people are **covered** by illustrations at the same position (the owner's choice). Never cover dimensions, labels, structure or levels: protect them with `exclude` boxes.
- Never write over the source file. Outputs go to `rendered/`.
- **This repository is public.** Source drawings, job files and renders stay in `input/` and `rendered/` (git-ignored). Never commit them, or redraws of them.

## Finalised house style
The owner's chosen look is the presentation style (`npm run present`). The supplied base drawing provides the outlines: trace building outlines, the ground profile, and the position and size of every tree, vehicle and person from it. No generic building blocks or silhouettes, and no entourage the drawing does not show. Zone notes, bars, streetlights and surface colours are as agreed with the user.

## "Illustrate the drawing"
When asked to illustrate or colour the drawing, use the overlay mode with `fills`: colour washes (sky, ground, surfaces, buildings) multiplied onto the base drawing. Fill only shapes that are outlined on the drawing, following its lines. Do not add generic building blocks, silhouettes, windows or other forms the drawing does not show unless asked. State that colours and materials are illustrative.

## Two modes
1. **Overlay (default).** Illustrations on top of the supplied drawing. `npm run render`.
2. **Presentation style (only when the user asks for it).** A re-drawn layout with coloured ground, zone rows and bars. `npm run present`. Here too:
   - every zone, width, label, value and unit is copied as written on the drawing; nothing is rounded, converted, reordered or fixed;
   - levels and slopes only if the drawing gives them (otherwise flat, and say so);
   - streetlights, bars, grouped widths, extra planting, direction arrows and new callouts only if the drawing shows them or the user asks;
   - anything unclear is asked, anything inconsistent is reported;
   - tell the user it is a redraw, not their drawing.

## How to render
Use the `render-section` skill (`.claude/skills/render-section/SKILL.md`). Do not write one-off scripts that redraw a section.
