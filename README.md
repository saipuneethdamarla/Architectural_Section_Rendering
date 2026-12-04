# Architectural Section Rendering

Turns a technical street section into a finished presentation sheet in a flat illustration style: tropical trees, vehicles and people in soft colours, flat colour blocks under the ground line, and a full dimension and label block underneath. The base drawing supplies the outlines.

![House style, example data](docs/example-final-style.png)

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

The output is a redraw in the house style, not the original drawing. No streetlights are added unless the input shows or names them, or you ask for them.

## Photographic colour style
Add `--colour` for the earlier saturated style with photographic cut-outs:
```
npm run present -- examples/presentation.example.json --colour
```

## Overlay mode (keeps your original drawing)
`npm run render -- input/<job>.json` places illustrations on the untouched drawing. Copy `examples/section.example.json` to `input/` and set `drawing`, `scale` and the positions to match your own drawing (no sample drawing is included).

## Illustrating the base drawing
Add `fills` (colour washes traced along the drawing's own outlines, optionally with brick or tile texture) to the overlay job. They are multiplied onto the drawing, so its lines and labels remain.

## What the overlay mode guarantees
- The source file is not modified or overwritten.
- Pixels outside the placed illustrations are identical to the drawing (after any resolution-only enlargement you request).
- Inside the protected areas you define (`exclude`), the drawing's dimensions, labels and lines stay on top of the illustrations.

It does **not** judge whether a placement is right; check the composite by eye.

## Assets
`entourage/manifest.json` lists every cut-out with category, view, default height and source. They are AI-generated; plant species names are intent, not verified identifications. Check the Figma and Gamma terms before commercial use.

## Licence
The code is released under the [MIT Licence](LICENSE). The licence does not cover the AI-generated images in `entourage/` (and the example render that uses them); their use is subject to the Figma and Gamma terms.

## Privacy
This repository is public. `input/` and `rendered/` are git-ignored so drawings stay on your machine.
