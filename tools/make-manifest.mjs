// Rebuilds entourage/manifest.json from the cut-out file names.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const H = { // default real-world heights in metres (cut-out bounding box)
  vehfront_sedan: 1.5, vehback_sedan: 1.5, vehfront_suv: 1.75, vehback_suv: 1.75, vehfront_van: 2.2, vehback_van: 2.2, vehfront_bus: 3.15, vehback_bus: 3.15, vehfront_motorbike: 1.6, vehback_motorbike: 1.6,
  vehside_sedan: 1.45, vehside_suv: 1.7, vehside_van: 2.0, vehside_bus: 3.15, vehside_motorbike: 1.5, vehside_bicycle: 1.75,
  ped_mother_child: 1.65, ped_stroller: 1.75, cyclist_front: 1.75, cyclist_back: 1.75, seated_front: 1.3, seated_side: 1.3, delivery_rider: 1.75, schoolchild_back: 1.35, wheelchair_side: 1.3,
  veg_palm_royal: 10, veg_palm_fishtail: 7, veg_palm_foxtail: 7, veg_raintree: 8.5, veg_angsana: 7, veg_tembusu: 7, veg_yellowflame: 7, veg_frangipani: 4,
  veg_heliconia: 1.5, veg_birdofparadise: 1.5, veg_fern: 0.85, veg_bamboo: 3, veg_bougainvillea: 1.7, veg_ixora: 1.0, veg_grassclump: 0.95, veg_lemongrass: 1.15, veg_cordyline: 1.25, veg_hedge: 0.9 };
const assets = {};
for (const file of fs.readdirSync(path.join(root, 'entourage/cutouts')).filter(f => f.endsWith('.png')).sort()) {
  const id = file.slice(0, -4);
  const legacy = /^(person|tree|vehicle)_\d+$/.test(id);
  const category = id.startsWith('veg_') || id.startsWith('tree_') ? 'vegetation' : id.startsWith('veh') ? 'vehicle' : 'person';
  const view = /front/.test(id) ? 'front' : /back/.test(id) ? 'back' : /side/.test(id) ? 'side' : category === 'vegetation' ? 'elevation' : 'three-quarter or mixed';
  const source = legacy ? 'Gamma image generator' : 'Figma image generator';
  const height_m = H[id] ?? (category === 'person' ? 1.68 : category === 'vehicle' ? 1.6 : 6);
  assets[id] = { file: `cutouts/${file}`, category, view, height_m, baseline: 'bottom-centre', source, ...(legacy ? { legacy: true } : {}) };
}
fs.writeFileSync(path.join(root, 'entourage/manifest.json'), JSON.stringify(assets, null, 1) + '\n');
console.log(Object.keys(assets).length, 'assets');
