# Lahore Rickshaw Raja (v12)

A browser driving game set in a 3D Lahore built from real map data. You drive a rickshaw (or step out and walk) through the Walled City, Anarkali, Mall Road, Gulberg, Model Town, Cantt and DHA Phases 5 to 7. The roads, building outlines and building heights are real. So are the shop and restaurant names. There's traffic of about 200 vehicles, pedestrians, a day and night cycle with rain at night, and vehicle damage.

It is one HTML page made with [three.js](https://threejs.org) r160. The page loads three.js from the jsDelivr CDN and streams the city from the JSON tiles in this repo. There is no install and no server code.

This repo is v12, the version published on claude.ai on 4 December 2026. `python3 build.py` rebuilds `index.html` from `src/`, byte for byte identical to the published page (sha256 `94036757…33d5a9e`). Every other served file matches the published artifact too. v11 is commit `c390818` in the history.

## What's new in v12

- **No two buildings look alike.** Every building carries its own number into the shader. From it, each building gets its own shade of paint, roof colour and parapet height, a shifted wall texture, its own weathering (damp and sun-bleached patches, rain streaks, grime under the sills, road dirt at the foot), and floors repainted at different times. Shops and gates are dealt out bay by bay from 16 fronts, each shop in its own colours. Doors, shutters, vents and meter boxes vary too.
- **A GTA-style look at every quality level, Fast included.** The colour grade lives in the filmic tone curve: richer colour, cool shade, warm light and a gentle S-curve. Haze thins with height and glows warm towards the sun, in the sky too. The midday sky is a deeper blue under an afternoon sun, and at night the street lamps wash the lower walls in sodium orange.
- **Wazir Khan's kashi tiles** are four different panels (flower vase, star lattice, arabesques, cypress), chipped and faded. The Walled City has lime-washed and painted houses among the bare brick.

## Run it locally

The page fetches its map tiles, models and textures with `fetch()`, which browsers block for `file://` pages. Opening `index.html` directly gives you an empty city, so serve the folder over http:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000 in Chrome, Edge, Firefox or Safari. You need an internet connection for three.js (jsDelivr) and the fonts (Google Fonts). The city itself loads from this folder.

Any static host works the same way, for example GitHub Pages or Netlify.

## Controls

| Key | Action |
| --- | --- |
| W A S D or arrow keys | drive / walk |
| Space | handbrake |
| F | get out of / into the vehicle |
| H | horn |
| C | change camera |
| M | full-screen map (M or Esc to close) |
| T | time of day |
| R | put the vehicle back on the road |
| N | sound on / off |
| Esc or P | pause (model credits are in the pause menu) |

On a touch screen, on-screen controls appear instead.

## Repository layout

```
index.html           the game (built from src/ by build.py)
lahore-core.json     roads, land use, areas, districts, spawn points, restaurants
tiles/               131 map tiles (2048 m): buildings, heights, trees, lamps, shop signs
models/              34 optimised glTF models (geometry + textures embedded; saved as .json)
tex/                 18 photo textures
src/                 the 45 source files, concatenated in name order into index.html
build.py             src/ -> index.html
tools/data/          map data pipeline (Overture Maps + Google Open Buildings -> lahore-core.json, tiles/)
tools/models/        model pipeline (Sketchfab .glb -> optimised .glb -> models/*.json)
tools/textures/      texture pipeline (Poly Haven originals -> tex/*.jpg)
assets-src/          original downloads: 19 Sketchfab models, 18 Poly Haven textures
```

## Build

Edit files in `src/` and rebuild the page:

```bash
python3 build.py
```

`build.py` joins every `src/*.html` in name order, then every `src/*.js` in name order inside a single `<script type="module">`. It wraps the result in the same small document shell (doctype, charset, viewport) that the published page has.

### Regenerating the map data (optional)

`lahore-core.json` and `tiles/` are committed, so you only need this to rebuild the map from scratch. It needs Python 3.11+ with `overturemaps pyarrow shapely pyproj numpy rasterio affine`.

Three raw inputs are larger than 50 MB and are not in the repo, so regenerate them first:

1. **Overture Maps extract** (`building.parquet` alone is 75 MB). Release `2026-11-18.0`, bounding box `74.285,31.42,74.53,31.605`:
   ```bash
   for t in building connector division division_area infrastructure land land_use place segment water; do
     python3 tools/data/fetch.py $t raw/overture/$t.parquet 74.285,31.42,74.53,31.605
   done
   ```
   Overture removes old releases after a while. If `2026-11-18.0` is gone, set a newer release in `fetch.py`. The result will then differ slightly from v11.
2. **Google Open Buildings 2.5D Temporal heights, 2023** (`lahore_heights_ext4.npz`, 85 MB). The tiles are listed in `tools/data/ext4_tiles.json` and read straight from Google's public bucket:
   ```bash
   python3 tools/data/heights2.py raw/lahore_heights_ext4.npz tools/data/ext4_tiles.json
   ```
3. **Google Open Buildings v3 polygons** for the window (`lahore_ob.csv.gz`, 130 MB). Streamed from Google's public bucket, keeping only the rows inside the box:
   ```bash
   python3 tools/data/fetch_ob.py raw/lahore_ob.csv.gz
   ```

Then run the pipeline in this order:

```bash
python3 tools/data/gapfill.py raw/overture raw/overture-gapfilled raw/lahore_heights_ext4.npz   # adds buildings the footprints miss (writes building.parquet, 99 MB)
for f in connector division division_area infrastructure land land_use place segment water; do cp raw/overture/$f.parquet raw/overture-gapfilled/; done
python3 tools/data/addob.py raw/overture-gapfilled raw/overture-full raw/lahore_ob.csv.gz raw/lahore_heights_ext4.npz   # adds the Google footprints Overture leaves out
python3 tools/data/process4.py raw/overture-full . raw/lahore_heights_ext4.npz                    # writes lahore-core.json and tiles/
python3 tools/data/eats.py raw/overture lahore-core.json                                         # adds restaurants and cafes
```

`addob.py` adds the Google footprints that Overture leaves out, which are mostly the street-front houses. A footprint is kept when Google is confident on its own (0.80 or more, its 80%-precision threshold for this region) or when the 2.5D height raster also sees a building inside it. It is clipped off any building already there. `process4.py` then trims these footprints back to the road edge instead of dropping them.

`raw/` is in `.gitignore`.

### Regenerating the models and textures (optional)

- Textures: `python3 tools/textures/make_textures.py` (needs Pillow) rebuilds `tex/` from `assets-src/textures/polyhaven/`.
- Models: run `cd tools/models && npm install`. `prep.mjs` normalises and optimises one downloaded model: real-world size, facing +z, meshopt geometry and webp textures. `embed.mjs` then turns the optimised .glb into the self-contained `.json` the game loads. The per-model settings (target length, simplify ratio, texture size, rotation) were passed on the command line when each model was prepared and are not recorded, so treat `models/*.json` as the reference output. `sketchfab_download.sh` re-downloads an original model with your own Sketchfab API token.

## Credits

Map data © OpenStreetMap contributors, Overture Maps Foundation, Google Open Buildings and Microsoft Building Footprints. 3D models are from Sketchfab creators under CC BY 4.0, and photo textures are from Poly Haven (CC0). Full list with licences in [ATTRIBUTION.md](ATTRIBUTION.md).

The repo has no licence file, so the game code is not licensed for reuse.
