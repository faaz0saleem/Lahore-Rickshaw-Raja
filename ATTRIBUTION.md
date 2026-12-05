# Attribution and licences

Lahore Rickshaw Raja is built on open map data, Creative Commons 3D models and CC0 photo textures. Everything below is used under its own licence, which is separate from the game code. The game shows the same credits in-game, under Pause → Credits.

Where I couldn't confirm a licence detail, the entry says so instead of guessing.

## Map data

| Source | What the game uses it for | Licence |
| --- | --- | --- |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, through Overture Maps | roads, land use, water, infrastructure, many building outlines and names | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Attribution: "© OpenStreetMap contributors" |
| [Overture Maps Foundation](https://overturemaps.org), release `2026-11-18.0` (themes: buildings, transportation, base, divisions, places) | the combined dataset the pipeline reads (`tools/data/fetch.py`) | Per theme: buildings, transportation and base themes that contain OSM data are ODbL. Places and divisions are mainly [CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/), with other sources mixed in. Check the exact per-theme terms at https://docs.overturemaps.org/attribution/, because they change between releases. |
| [Google Open Buildings](https://sites.research.google/open-buildings/) (V3 polygons, via Overture's buildings theme, plus the V3 polygons Overture leaves out, read straight from Google's public bucket: `tools/data/fetch_ob.py`, `addob.py`) | building outlines, including most street-front houses | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) or ODbL 1.0, user's choice |
| [Google Open Buildings 2.5D Temporal](https://sites.research.google/gr/open-buildings/temporal/), 2023 (gs://open-buildings-temporal-data) | building heights; building-presence raster used to fill gaps in the Walled City (`tools/data/heights2.py`, `gapfill.py`) | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Microsoft Global ML Building Footprints](https://github.com/microsoft/GlobalMLBuildingFootprints) (via Overture's buildings theme) | building outlines | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) |
| Overture Maps places (sources include Meta and Microsoft) | real shop, restaurant and landmark names on signs | CDLA-Permissive-2.0 per Overture. Individual records can carry other source terms; I haven't checked them one by one. |

`lahore-core.json` and `tiles/` are a Produced Work / derivative database of the above. The ODbL share-alike terms apply to the underlying database if you publish it.

## 3D models (Sketchfab, all CC BY 4.0)

Each model was downloaded from Sketchfab and optimised for the game: resized, simplified, textures converted to webp. The originals are in `assets-src/models/sketchfab/` and the optimised versions in `models/`. Every model's Sketchfab licence label is "CC Attribution", which means [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

| Game file | Model | Author (Sketchfab user) | Link |
| --- | --- | --- | --- |
| `rick.json`, `rick_lod.json` | Autorikshaw - Indian Tuk Tuk | bhagathartworks | https://sketchfab.com/3d-models/autorikshaw-indian-tuk-tuk-5775d012693741008acff9dad410e92d |
| `corolla.json`, `corolla_lod.json` | Toyota Corola | danieljorge435 | https://sketchfab.com/3d-models/toyota-corola-aab1b90a73f7416890c31a8927cc5038 |
| `city.json`, `city_lod.json` | Honda City 2017 | dewa | https://sketchfab.com/3d-models/honda-city-2017-75671276d4da476294202a5dc050a99e |
| `hiace.json`, `hiace_lod.json` | 2005 Toyota Hiace | DisneyCars (supercarmodels) | https://sketchfab.com/3d-models/2005-toyota-hiace-a066fa74844c43878f7174d3ade85773 |
| `bolan.json`, `bolan_lod.json` | Suzuki Carry Minivan | ProPolyModels | https://sketchfab.com/3d-models/suzuki-carry-minivan-5c0007c0c6ed4d298b8c80646efa09d2 |
| `cultus.json`, `cultus_lod.json` | Suzuki Cultus 3D Car Model – Game Ready | Saad Khalid (xaadxhaudhary) | https://sketchfab.com/3d-models/suzuki-cultus-3d-car-model-game-ready-54c710029ecb47e19615d0bab019c9e2 |
| `ravi.json` | Suzuki Carry kei truck low poly | bean(alwayshasbean) | https://sketchfab.com/3d-models/suzuki-carry-kei-truck-low-poly-6bc99e709e9748da98cc9ac676684510 |
| `truckorange.json`, `truckorange_lod.json` | Pakistani Truck | Sba Stuff (sbastuff) | https://sketchfab.com/3d-models/pakistani-truck-44fef485de0b45d09665582cf395ff9a |
| `mehran.json` (original: `mehran2.glb`) | Maruti 800 lowpoly Free download | Titan Settan (titansettanofficial) | https://sketchfab.com/3d-models/maruti-800-lowpoly-free-download-8324add0fee14ffe936090050f7d2721 |
| `alto.json`, `alto_lod.json` | 2017 Suzuki Alto Works | DisneyCars (supercarmodels) | https://sketchfab.com/3d-models/2017-suzuki-alto-works-0fda9e9048524ddba8f13e64de958f70 |
| `civic.json`, `civic_lod.json` | honda civic low poly | klebermanto2016 | https://sketchfab.com/3d-models/honda-civic-low-poly-0bbe83b58a204d3e9903f445535dd6ca |
| `corolla2.json`, `corolla2_lod.json` | 2014 Toyota Corolla E180 EU (with interior) | Armored Wave (armoredwave) | https://sketchfab.com/3d-models/2014-toyota-corolla-e180-eu-with-interior-36f95efb0585464cae43a25a3b3392e8 |
| `lc100.json`, `lc100_lod.json` | Toyota Land Cruiser 100 series | mavogen1 | https://sketchfab.com/3d-models/toyota-land-cruiser-100-series-8c6e399714754b31b2bc5208c926204a |
| `fortuner.json`, `fortuner_lod.json` | 2015 Toyota Fortuner | BHP3D | https://sketchfab.com/3d-models/2015-toyota-fortuner-663a6ab1ca4248acb3d0468cb23ad52b |
| `hilux.json`, `hilux_lod.json` | Toyota Hilux Low Poly | sebodeweb | https://sketchfab.com/3d-models/toyota-hilux-low-poly-87dc5e8d45724fe6b4b68b1f432976fc |
| `palm.json` | Coconut Tree Low poly | Nodeaxis Interactive (ar.jethin) | https://sketchfab.com/3d-models/coconut-tree-low-poly-8c5d6b661b2f4c37834d87cd187eb907 |
| `treeA.json`, `treeB.json` (original: `tree2.glb`) | Tree low poly lowpoly | 00amza | https://sketchfab.com/3d-models/tree-low-poly-lowpoly-73201f05280d48dcb10ed4ca362d69f8 |
| `stool.json` | Plastic chair | iperbole | https://sketchfab.com/3d-models/plastic-chair-ef34e3f4c45348cfa92b993f3fc44531 |
| `acunit.json` | Lowpoly Air Conditioner Outdoor Unit | qb (l0wpoly) | https://sketchfab.com/3d-models/lowpoly-air-conditioner-outdoor-unit-cbb20b6c0e0f4312bce9ceb0a6bedcd8 |

Changes made to all of them: scaled to real-world size, re-oriented, floors and stray parts removed, meshes simplified, a lower-detail `_lod` copy made for distant traffic, textures resized and re-encoded as webp, and the paint recoloured in-game.

The licences were read from the Sketchfab API when each model was downloaded (early December 2026). Re-check the model pages before any public release, in case an author has changed a licence since.

## Photo textures (Poly Haven, CC0)

All from [Poly Haven](https://polyhaven.com), under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) (public domain, no attribution required, credited anyway). The 1k originals are in `assets-src/textures/polyhaven/`. `tools/textures/make_textures.py` resizes them into `tex/`.

| Game texture | Poly Haven asset |
| --- | --- |
| `brick_old.jpg` | [medieval_red_brick](https://polyhaven.com/a/medieval_red_brick) |
| `brick_red.jpg` | [red_brick](https://polyhaven.com/a/red_brick) |
| `plaster_clean.jpg` | [white_plaster_02](https://polyhaven.com/a/white_plaster_02) |
| `plaster_stain.jpg` | [concrete_wall_003](https://polyhaven.com/a/concrete_wall_003) |
| `plaster_peel.jpg` | [cracked_concrete_wall](https://polyhaven.com/a/cracked_concrete_wall) |
| `plaster_beige.jpg` | [plastered_wall](https://polyhaven.com/a/plastered_wall) |
| `stone_clad.jpg` | [rustic_stone_wall_02](https://polyhaven.com/a/rustic_stone_wall_02) |
| `stone_block.jpg` | [sandstone_blocks_05](https://polyhaven.com/a/sandstone_blocks_05) |
| `wood_slat.jpg` | [synthetic_wood](https://polyhaven.com/a/synthetic_wood) |
| `marble.jpg` | [marble_01](https://polyhaven.com/a/marble_01) |
| `concrete.jpg` | [concrete_floor_02](https://polyhaven.com/a/concrete_floor_02) |
| `roof.jpg` | [gravel_concrete](https://polyhaven.com/a/gravel_concrete) |
| `asphalt.jpg`, `asphalt_n.jpg` (normal map) | [asphalt_02](https://polyhaven.com/a/asphalt_02) |
| `dirt.jpg` | [brown_mud_dry](https://polyhaven.com/a/brown_mud_dry) |
| `grass.jpg` | [aerial_grass_rock](https://polyhaven.com/a/aerial_grass_rock) |
| `sand.jpg` | [gravelly_sand](https://polyhaven.com/a/gravelly_sand) |
| `tiles.jpg` | [large_floor_tiles_02](https://polyhaven.com/a/large_floor_tiles_02) |

All other textures (facades, signs, road markings, truck and rickshaw art, sky) are drawn by the game's own code at load time.

## Code and fonts loaded at runtime

| Component | Licence |
| --- | --- |
| [three.js](https://github.com/mrdoob/three.js) r160, including `GLTFLoader` and the meshopt decoder from `three/examples`, loaded from jsDelivr | MIT |
| Google Fonts: Yatra One, Hind, Noto Nastaliq Urdu, IBM Plex Mono | SIL Open Font License 1.1 |
| Model pipeline: [glTF Transform](https://gltf-transform.dev), [meshoptimizer](https://github.com/zeux/meshoptimizer), [sharp](https://sharp.pixelplumbing.com) (only in `tools/models`, not shipped) | MIT, MIT, Apache-2.0 |
