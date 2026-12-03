# Architectural Section Rendering

Adds illustrations (tropical vegetation, vehicles, people) to a technical section you supply. **The drawing itself is not corrected, redrawn or changed.** It stays as the base layer.

## Use with Claude Code
Open this folder, give a section drawing, and ask to render it. `CLAUDE.md` and the `render-section` skill set the rules.

## Use by hand
```
npm install
npm run render -- input/my-section.json
```
Copy `examples/section.example.json` to `input/`, point it at your drawing and set the positions in the drawing's own pixels.

Outputs in `rendered/<job>/`: `composite.png`, `overlay.png` (illustrations only, transparent) and `report.md`.

## Illustrating the base drawing
Add `fills` (colour washes traced along the drawing's own outlines, optionally with brick or tile texture) to the overlay job. They are multiplied onto the drawing, so its lines and labels remain.

## Presentation style (opt-in)
```
npm run present -- input/my-presentation.json
```
Redraws the section as a coloured presentation sheet (zone names, widths, notes, optional grouped widths, category bars, illustrations). Copy `examples/presentation.example.json` to `input/`. Values are printed exactly as you enter them. Use it only when a redraw is wanted; the overlay mode is the one that preserves your drawing.

## What the overlay mode guarantees
- The source file is not modified or overwritten.
- Pixels outside the placed illustrations are identical to the drawing (after any resolution-only enlargement you request).
- Inside the protected areas you define (`exclude`), the drawing's dimensions, labels and lines stay on top of the illustrations.

It does **not** judge whether a placement is right; check the composite by eye.

## Assets
`entourage/manifest.json` lists every cut-out with category, view, default height and source. They are AI-generated; plant species names are intent, not verified identifications. Check the Figma and Gamma terms before commercial use.

## Privacy
This repository is public. `input/` and `rendered/` are git-ignored so drawings stay on your machine.
