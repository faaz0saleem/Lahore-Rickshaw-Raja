"""Add the Google Open Buildings v3 footprints that the Overture + GapFill building set lacks.

Overture already carries Google's most confident footprints; thousands of real houses in the outer neighbourhoods sit
just under its cut. A footprint is added when Google is confident on its own (>= .80, its own 80%-precision threshold
for this S2 region) or when Google's separate 2.5D height raster also sees a built structure inside it. Each new
footprint is clipped off the existing ones (and off other new ones) so no two buildings overlap.

usage: addob.py DATA_IN DATA_OUT OB_CSV_GZ HEIGHTS.npz
Writes DATA_OUT/building.parquet = input rows + new rows (source 'GoogleOpenBuildings'), symlinks the other layers,
so process4.py runs on DATA_OUT unchanged."""
import sys, os, gzip, csv, time
import numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely
from shapely import STRtree
from pyproj import Transformer
import rasterio.features
from affine import Affine

DIN, DOUT, OB, HNPZ = sys.argv[1:5]
t0 = time.time()
def log(*a): print(f'[{time.time() - t0:6.1f}s]', *a, file=sys.stderr, flush=True)
os.makedirs(DOUT, exist_ok=True)
for f in os.listdir(DIN):
    if f.endswith('.parquet') and f != 'building.parquet' and not os.path.exists(f'{DOUT}/{f}'):
        os.symlink(os.path.realpath(f'{DIN}/{f}'), f'{DOUT}/{f}')
csv.field_size_limit(1 << 30)

to_utm = Transformer.from_crs('EPSG:4326', 'EPSG:32643', always_xy=True)
to_ll = Transformer.from_crs('EPSG:32643', 'EPSG:4326', always_xy=True)
def utm(g): return shapely.transform(g, lambda c: np.column_stack(to_utm.transform(c[:, 0], c[:, 1])))
def ll(g): return shapely.transform(g, lambda c: np.column_stack(to_ll.transform(c[:, 0], c[:, 1])))

# ---- what we already have
COLS = ['id', 'names', 'class', 'subtype', 'height', 'num_floors', 'is_underground', 'sources', 'geometry']
bt = pq.read_table(f'{DIN}/building.parquet', columns=COLS)
bg = shapely.make_valid(utm(shapely.from_wkb(bt.column('geometry').to_numpy(zero_copy_only=False))))
bg = bg[~shapely.is_empty(bg)]
log('existing footprints', len(bt))
tree = STRtree(bg)

# ---- Google's footprints
lat, lon, area, conf, wkt = [], [], [], [], []
with gzip.open(OB, 'rt') as fh:
    for r in csv.reader(fh):
        lat.append(float(r[0])); lon.append(float(r[1])); area.append(float(r[2])); conf.append(float(r[3])); wkt.append(r[4])
conf = np.array(conf, np.float32); area = np.array(area, np.float32)
og = shapely.make_valid(utm(shapely.from_wkt(np.array(wkt, dtype=object))))
del wkt, lat, lon
log('google footprints', len(og))

# ---- not covered by anything we have (same 30% test as the gap check)
A = shapely.area(og)
pi, gi = tree.query(og, predicate='intersects')
inter = shapely.area(shapely.intersection(og[pi], bg[gi]))
frac = np.maximum(inter / np.maximum(A[pi], 1e-6), inter / np.maximum(shapely.area(bg[gi]), 1e-6))
cov = np.zeros(len(og)); np.maximum.at(cov, pi, frac)
cand = np.nonzero((cov < 0.3) & (A >= 10))[0]
log('candidates (missing, >= 10 m2)', len(cand))

# ---- what the 2.5D raster sees inside each candidate
Z = np.load(HNPZ); PR, HG, X0, Y1, RES = Z['pres'], Z['hgt'], float(Z['x0']), float(Z['y1']), float(Z['res'])
lab = rasterio.features.rasterize(((og[k], j + 1) for j, k in enumerate(cand)), out_shape=PR.shape,
                                  transform=Affine(RES, 0, X0, 0, -RES, Y1), fill=0, dtype='int32')
rr, cc = np.nonzero(lab); ids = lab[rr, cc] - 1; del lab
pr = PR[rr, cc].astype(np.float32) / 255; hg = HG[rr, cc]
n = len(cand)
npx = np.bincount(ids, minlength=n)
pmean = np.bincount(ids, weights=pr, minlength=n) / np.maximum(npx, 1)
built = (pr > 115 / 255) & (hg >= 5) & (hg < 255)
fbuilt = np.bincount(ids, weights=built.astype(np.float32), minlength=n) / np.maximum(npx, 1)
okh = (hg < 255) & (pr > 87 / 255)
hi, hv = ids[okh], hg[okh].astype(np.float32) / 2
o = np.lexsort((hv, hi)); hi, hv = hi[o], hv[o]
st = np.searchsorted(hi, np.arange(n)); en = np.searchsorted(hi, np.arange(n), side='right')
h75 = np.zeros(n, np.float32); has = en > st
h75[has] = hv[st[has] + ((en[has] - st[has] - 1) * 0.75).astype(np.int64)]
# footprints too small to hold a pixel centre: read the pixel under the centroid
for j in np.nonzero(npx == 0)[0]:
    c = shapely.centroid(og[cand[j]]); col = int((c.x - X0) / RES); row = int((Y1 - c.y) / RES)
    if 0 <= row < PR.shape[0] and 0 <= col < PR.shape[1]:
        p, h = PR[row, col] / 255, HG[row, col]
        pmean[j] = p; fbuilt[j] = float(p > 115 / 255 and 5 <= h < 255); h75[j] = h / 2 if h < 255 and p > 87 / 255 else 0
del PR, HG, rr, cc, ids, pr, hg
c = conf[cand]
log('raster read')

def show(keep, label):
    print(f'-- {label}: keep {int(keep.sum())} of {n}')
    for lo, hi_ in ((.65, .7), (.7, .75), (.75, .8), (.8, 1.01)):
        m = (c >= lo) & (c < hi_)
        print(f'   conf {lo:.2f}-{hi_:.2f}: {int(m.sum()):7d} candidates  keep {int((m & keep).sum()):7d}   '
              f'median pres {np.median(pmean[m]):.2f}  built {np.median(fbuilt[m]):.2f}  h75 {np.median(h75[m]):.1f}')
for lo, hi_ in ((.65, .7), (.7, .75), (.75, .8), (.8, 1.01)):
    m = (c >= lo) & (c < hi_)
    print(f'conf {lo:.2f}-{hi_:.2f}: pres>=.45 {np.mean(pmean[m] >= .45):.2f}  built>=.3 {np.mean(fbuilt[m] >= .3):.2f}  '
          f'h75>=2.5 {np.mean(h75[m] >= 2.5):.2f}  h75 p10/50/90 {np.percentile(h75[m], [10, 50, 90]).round(1)}')

keep = (c >= .80) | ((c >= .70) & ((fbuilt >= .3) | ((pmean >= .40) & (h75 >= 2.5)))) | ((c >= .65) & (fbuilt >= .5) & (h75 >= 2.5))
show(keep, 'rule')
sel = cand[keep]; sconf = c[keep]
order = np.argsort(-sconf); sel, sconf = sel[order], sconf[order]

# ---- clip each new footprint off existing buildings and off more confident new ones
new = og[sel]
pa_, ga_ = tree.query(new, predicate='intersects')
ex_n = {}
for a, g in zip(pa_, ga_): ex_n.setdefault(a, []).append(g)
ntree = STRtree(new)
na, nb = ntree.query(new, predicate='intersects')
nn = {}
for a, b in zip(na, nb):
    if b < a: nn.setdefault(a, []).append(b)          # b is more confident (sorted by confidence)
def largest(p):  # the biggest polygon in whatever make_valid / difference returned
    if p.geom_type == 'Polygon': return p
    parts = []
    for g in getattr(p, 'geoms', []):
        if g.geom_type == 'Polygon': parts.append(g)
        elif g.geom_type == 'MultiPolygon': parts.extend(g.geoms)
    return max(parts, key=lambda q: q.area) if parts else shapely.Polygon()
out = []; outc = []; dropped = 0
done = np.empty(len(new), dtype=object)
for k in range(len(new)):
    p = new[k]; a0 = shapely.area(p)
    cut = [bg[g] for g in ex_n.get(k, [])] + [done[b] for b in nn.get(k, []) if done[b] is not None]
    if cut:
        p = shapely.difference(p, shapely.buffer(shapely.union_all(cut), 0.4, join_style='mitre'))
    p = largest(p)
    if p.is_empty or p.area < 10 or p.area < 0.6 * a0: dropped += 1; continue
    p = shapely.Polygon(p.exterior)
    if cut: p = p.simplify(0.25, preserve_topology=True)
    if not p.is_valid or p.area < 10: dropped += 1; continue
    done[k] = p; out.append(p); outc.append(sconf[k])
log('clipped; added', len(out), 'dropped as slivers', dropped)

src_t = bt.schema.field('sources').type
rows = [{'id': f'gob-{k}', 'names': None, 'class': None, 'subtype': None, 'height': None, 'num_floors': None,
         'is_underground': False, 'sources': [{'dataset': 'GoogleOpenBuildings', 'confidence': float(cf)}] if 'confidence' in str(src_t) else [{'dataset': 'GoogleOpenBuildings'}],
         'geometry': shapely.to_wkb(ll(q))} for k, (q, cf) in enumerate(zip(out, outc))]
gt = pa.Table.from_pylist(rows, schema=bt.schema)
pq.write_table(pa.concat_tables([bt, gt]), f'{DOUT}/building.parquet')
np.savez_compressed(f'{DOUT}/added_utm.npz', n=np.array([len(q.exterior.coords) for q in out], np.int32),
                    xy=np.concatenate([np.asarray(q.exterior.coords) for q in out]).astype(np.float64), conf=np.array(outc, np.float32))
log('wrote', len(bt) + len(gt), 'buildings to', DOUT)
