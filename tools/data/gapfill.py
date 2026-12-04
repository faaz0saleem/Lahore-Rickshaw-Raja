"""Fill in buildings that the footprint data misses, using Google's 2 m building-presence raster.

Dense old areas (the Walled City above all) are nearly solid buildings in the raster but only a fraction of them have
footprints. Every built-up patch with no footprint over it is turned into buildings: small patches stay whole, big
solid blocks are cut along their own street direction into house-sized plots. Heights are measured later by the
main pipeline from the same raster. Writes DATA_OUT/building.parquet = original rows + the new ones (source
'GapFill'), and symlinks the other layers, so process4.py can run on DATA_OUT unchanged.

usage: gapfill.py DATA_IN DATA_OUT HEIGHTS.npz"""
import sys, os, math, time
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely
from shapely.geometry import Polygon, box
from pyproj import Transformer
import rasterio.features
from affine import Affine

DIN, DOUT, HNPZ = sys.argv[1], sys.argv[2], sys.argv[3]
t0 = time.time()
def log(*a): print(f'[{time.time() - t0:6.1f}s]', *a, file=sys.stderr, flush=True)
os.makedirs(DOUT, exist_ok=True)
for f in os.listdir(DIN):
    if f.endswith('.parquet') and f != 'building.parquet' and not os.path.exists(f'{DOUT}/{f}'): os.symlink(os.path.abspath(f'{DIN}/{f}'), f'{DOUT}/{f}')

Z = np.load(HNPZ); PR, HG, X0, Y1, RES = Z['pres'], Z['hgt'], float(Z['x0']), float(Z['y1']), float(Z['res'])
H, W = PR.shape; AFF = Affine(RES, 0, X0, 0, -RES, Y1)
to_utm = Transformer.from_crs('EPSG:4326', 'EPSG:32643', always_xy=True)
to_ll = Transformer.from_crs('EPSG:32643', 'EPSG:4326', always_xy=True)
def utm(g): return shapely.transform(g, lambda c: np.column_stack(to_utm.transform(c[:, 0], c[:, 1])))
def ll(g): return shapely.transform(g, lambda c: np.column_stack(to_ll.transform(c[:, 0], c[:, 1])))

COLS = ['id', 'names', 'class', 'subtype', 'height', 'num_floors', 'is_underground', 'sources', 'geometry']
bt = pq.read_table(f'{DIN}/building.parquet', columns=COLS)
bg = utm(shapely.from_wkb(bt.column('geometry').to_numpy(zero_copy_only=False)))
log('footprints', len(bg))
F = rasterio.features.rasterize(((g, 1) for g in bg if g is not None and not g.is_empty), out_shape=(H, W), transform=AFF, fill=0, dtype='uint8')
def grow(m, n=1):
    m = m.copy()
    for _ in range(n): m[1:] |= m[:-1].copy(); m[:-1] |= m[1:].copy(); m[:, 1:] |= m[:, :-1].copy(); m[:, :-1] |= m[:, 1:].copy()
    return m
def shrink(m, n=1): return ~grow(~m, n)
F = grow(F.astype(bool), 1)
log('footprints rasterised')

# roads and water stay open
st = pq.read_table(f'{DIN}/segment.parquet', columns=['subtype', 'class', 'geometry'])
sg = utm(shapely.from_wkb(st.column('geometry').to_numpy(zero_copy_only=False)))
HALF = {'motorway': 9, 'trunk': 8, 'primary': 7, 'secondary': 6, 'tertiary': 5, 'residential': 3.2, 'unclassified': 3.2, 'living_street': 2.4,
        'service': 2.2, 'pedestrian': 2.0, 'footway': .9, 'path': .9, 'steps': .8, 'track': 2}
shapes = []
for sub, cls, g in zip(st.column('subtype').to_pylist(), st.column('class').to_pylist(), sg):
    if sub == 'road' and g is not None: shapes.append((g.buffer(HALF.get(cls, 2.4), cap_style='flat'), 1))
    elif sub == 'rail' and g is not None: shapes.append((g.buffer(3.0, cap_style='flat'), 1))
wt = pq.read_table(f'{DIN}/water.parquet', columns=['geometry'])
for g in utm(shapely.from_wkb(wt.column('geometry').to_numpy(zero_copy_only=False))):
    if g is not None and g.geom_type in ('Polygon', 'MultiPolygon'): shapes.append((g, 1))
ROADS = rasterio.features.rasterize(shapes, out_shape=(H, W), transform=AFF, fill=0, dtype='uint8').astype(bool)
log('roads and water rasterised')

G = (PR > 115) & (HG < 255) & (HG >= 5) & ~F & ~ROADS
G = grow(shrink(G, 1), 1)          # drop specks and 1-pixel threads
del F, ROADS
log('gap pixels', int(G.sum()), f'= {G.sum() * RES * RES / 1e6:.2f} km2')

def rng(seed):
    s = (seed * 2654435761) & 0xffffffff
    def r():
        nonlocal s; s = (1103515245 * s + 12345) & 0x7fffffff; return s / 0x7fffffff
    return r
out = []; n_in = 0
for geom, val in rasterio.features.shapes(G.astype('uint8'), mask=G, transform=AFF, connectivity=4):
    if val != 1: continue
    p = shapely.geometry.shape(geom)
    if p.area < 24: continue
    n_in += 1
    p = p.simplify(1.0, preserve_topology=True)
    if not p.is_valid: p = p.buffer(0)
    if p.is_empty or p.area < 24: continue
    mrr = p.minimum_rotated_rectangle
    if p.area <= 170:
        out.append(mrr if p.area / max(mrr.area, 1) > .78 else p); continue
    # cut big blocks into plots along their own direction
    cs = np.array(mrr.exterior.coords)[:4]; e1, e2 = cs[1] - cs[0], cs[2] - cs[1]
    ax = e1 if np.hypot(*e1) >= np.hypot(*e2) else e2; ang = math.atan2(ax[1], ax[0]); ca, sa = math.cos(ang), math.sin(ang)
    c = p.centroid; loc = shapely.affinity.rotate(shapely.affinity.translate(p, -c.x, -c.y), -ang, origin=(0, 0), use_radians=True)
    x0, y0, x1, y1 = loc.bounds; r = rng(n_in)
    dense = p.area > 2500
    ys = [y0]
    while ys[-1] < y1: ys.append(ys[-1] + (8 + r() * 6 if dense else 10 + r() * 7))
    for j in range(len(ys) - 1):
        xs = [x0 - r() * 4]
        while xs[-1] < x1: xs.append(xs[-1] + (6 + r() * 5 if dense else 8 + r() * 6))
        for i in range(len(xs) - 1):
            cell = box(xs[i], ys[j], xs[i + 1], ys[j + 1]); piece = loc.intersection(cell)
            for q in (piece.geoms if hasattr(piece, 'geoms') else [piece]):
                if q.geom_type != 'Polygon' or q.area < 18: continue
                q = shapely.affinity.translate(shapely.affinity.rotate(q, ang, origin=(0, 0), use_radians=True), c.x, c.y)
                out.append(q.simplify(.3, preserve_topology=True))
log('patches', n_in, '-> new buildings', len(out), f'mean {np.mean([q.area for q in out]):.0f} m2')

src_t = bt.schema.field('sources').type
rows = []
for k, q in enumerate(out):
    rows.append({'id': f'gapfill-{k}', 'names': None, 'class': None, 'subtype': None, 'height': None, 'num_floors': None, 'is_underground': False,
                 'sources': [{'dataset': 'GapFill'}], 'geometry': shapely.to_wkb(ll(q))})
gt = pa.Table.from_pylist(rows, schema=bt.schema)
pq.write_table(pa.concat_tables([bt, gt]), f'{DOUT}/building.parquet')
log('wrote', len(bt) + len(gt), 'buildings to', DOUT)
