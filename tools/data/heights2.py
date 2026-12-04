"""Google Open Buildings 2.5D Temporal (2023) heights for the extended Lahore area, 2 m grid, stored as uint8."""
import sys, json, numpy as np, rasterio, time
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
OUT = sys.argv[1]; T = json.load(open(sys.argv[2]))
X0, X1, Y0, Y1 = [float(v) for v in T['bbox']]
RES = 2.0
X0 = np.floor(X0 / RES) * RES; Y1 = np.ceil(Y1 / RES) * RES
W, H = int(np.ceil((X1 - X0) / RES)), int(np.ceil((Y1 - Y0) / RES))
hgt = np.zeros((H, W), np.uint8); pres = np.zeros((H, W), np.uint8)   # hgt in 0.5 m units (255 = unknown), pres 0..250
hgt[:] = 255
t0 = time.time()
for uri, l, b, r_, tp in T['tiles']:
    url = '/vsicurl/' + uri.replace('gs://', 'https://storage.googleapis.com/').replace('/geotiffs/3/', '/geotiffs/3').replace('/geotiffs/3b/', '/geotiffs/3b')
    with rasterio.open(url) as r:
        bb = r.bounds
        ix0, ix1, iy0, iy1 = max(X0, bb.left), min(X0 + W * RES, bb.right), max(Y1 - H * RES, bb.bottom), min(Y1, bb.top)
        if ix0 >= ix1 or iy0 >= iy1: continue
        win = from_bounds(ix0, iy0, ix1, iy1, r.transform)
        ow, oh = int(round((ix1 - ix0) / RES)), int(round((iy1 - iy0) / RES))
        data = r.read([2, 3], window=win, out_shape=(2, oh, ow), resampling=Resampling.nearest)
        col0, row0 = int(round((ix0 - X0) / RES)), int(round((Y1 - iy1) / RES))
        h, p = data[0], data[1]
        hv = np.where(h <= -90, 255, np.clip(np.round(h * 2), 0, 254)).astype(np.uint8)
        pv = np.where(p <= -90, 0, np.clip(np.round(p * 250), 0, 250)).astype(np.uint8)
        hgt[row0:row0 + oh, col0:col0 + ow] = hv; pres[row0:row0 + oh, col0:col0 + ow] = pv
        print(uri.rsplit('/', 1)[1], 'read', oh, ow, round(time.time() - t0, 1), 's', file=sys.stderr, flush=True)
np.savez_compressed(OUT, hgt=hgt, pres=pres, x0=X0, y1=Y1, res=RES)
m = (pres > 125) & (hgt < 255)
print('done', round(time.time() - t0, 1), 's; building pixels', int(m.sum()), 'height pct 10/50/90:', (np.percentile(hgt[m], [10, 50, 90]) / 2).round(1), file=sys.stderr)
