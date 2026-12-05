"""Download the Google Open Buildings v3 footprints for the game's window.

Streams Google's public S2 level-6 file that covers Lahore (token 3919, about 770 MB gzipped) and keeps only the rows
inside the bounding box, so nothing big is stored. Output: a gzipped CSV in Google's own column order
(latitude, longitude, area_in_meters, confidence, geometry WKT, full_plus_code), no header.

usage: fetch_ob.py OUT.csv.gz [lon0,lat0,lon1,lat1]"""
import sys, gzip, csv, io, urllib.request
URL = 'https://storage.googleapis.com/open-buildings-data/v3/polygons_s2_level_6_gzip_no_header/3919_buildings.csv.gz'
out = sys.argv[1]
lon0, lat0, lon1, lat1 = map(float, (sys.argv[2] if len(sys.argv) > 2 else '74.28,31.415,74.535,31.61').split(','))
csv.field_size_limit(1 << 30)
n_in = n_kept = 0
with urllib.request.urlopen(URL) as resp, gzip.open(out, 'wt', newline='') as fo:
    w = csv.writer(fo)
    for r in csv.reader(io.TextIOWrapper(gzip.GzipFile(fileobj=resp), encoding='utf-8', newline='')):
        n_in += 1
        lat, lon = float(r[0]), float(r[1])
        if lat0 <= lat <= lat1 and lon0 <= lon <= lon1:
            w.writerow(r); n_kept += 1
        if n_in % 2_000_000 == 0: print(f'read {n_in:,} kept {n_kept:,}', file=sys.stderr, flush=True)
print(f'read {n_in:,} footprints, kept {n_kept:,} inside the box -> {out}', file=sys.stderr)
