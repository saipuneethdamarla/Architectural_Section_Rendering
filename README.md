# Architectural Section Rendering

Turns a technical street section into a finished, colourful presentation sheet with photographic tropical planting, vehicles and people, and a full dimension and label block underneath. The base drawing supplies the outlines.

![Final style, example data](docs/example-final-style.png)

## Quick start (anyone)
Requires [Node.js](https://nodejs.org) 20 or newer.
```
git clone https://github.com/saipuneethdamarla/Architectural_Section_Rendering.git
cd Architectural_Section_Rendering
npm install
npm run present -- examples/presentation.example.json
```
The result is `rendered/example-presentation/presentation.png`, and should look like the image above.

## Render your own section
**With Claude Code (recommended):** open this folder, attach your section and say "render this section". Claude traces it and runs the renderer.

**By hand:** copy `examples/presentation.example.json` to `input/`, enter your zones left to right, list the trees, vehicles and people, and run `npm run present -- input/<your-file>.json`. Uploading a drawing alone does not render it: the zones and positions must be entered.

## Overlay mode (keeps your original drawing)
`npm run render -- input/<job>.json` places illustrations on the untouched drawing. Copy `examples/section.example.json`.

## Illustrating the base drawing
Add `fills` (colour washes traced along the drawing's own outlines, optionally with brick or tile texture) to the overlay job. They are multiplied onto the drawing, so its lines and labels remain.

## What the overlay mode guarantees
- The source file is not modified or overwritten.
- Pixels outside the placed illustrations are identical to the drawing (after any resolution-only enlargement you request).
- Inside the protected areas you define (`exclude`), the drawing's dimensions, labels and lines stay on top of the illustrations.

It does **not** judge whether a placement is right; check the composite by eye.

## Assets
`entourage/manifest.json` lists every cut-out with category, view, default height and source. They are AI-generated; plant species names are intent, not verified identifications. Check the Figma and Gamma terms before commercial use.

## Privacy
This repository is public. `input/` and `rendered/` are git-ignored so drawings stay on your machine.
