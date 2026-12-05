"""Pack Overture Maps (OSM + Google/Microsoft footprints) data for greater central Lahore (Walled City to DHA) for the
browser game. Writes OUTDIR/lahore-core.json (roads, land, areas, spawns) and OUTDIR/tiles/t_<tx>_<tz>.json (2048 m tiles
with buildings, trees, lamps and real shop signs). Coordinates: x = east (m), z = south (m), origin LON0/LAT0."""
import sys, os, json, math, base64, hashlib, collections, time, re
import numpy as np, pyarrow.parquet as pq, shapely
from shapely import STRtree
from shapely.geometry import Point, Polygon, LineString, MultiPolygon, box as sbox
from shapely.ops import substring
from pyproj import Transformer

D = sys.argv[1]; OUTDIR = sys.argv[2]; HNPZ = sys.argv[3]
os.makedirs(OUTDIR + '/tiles', exist_ok=True)
LON0, LAT0 = 74.3305, 31.550
QC = 1 / 16   # core: Int32 absolute positions, Int16 deltas
QT = 1 / 8    # tiles: Int16 relative to the tile origin
CH, TS = 256, 2048
tr = Transformer.from_crs('EPSG:4326', f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m', always_xy=True)
def _pj(c):
    x, y = tr.transform(c[:, 0], c[:, 1]); return np.column_stack([x, -y])
def proj(g): return shapely.transform(g, _pj)
def pt(lon, lat): x, y = tr.transform(lon, lat); return (x, -y)
t0 = time.time()
def log(*a): print(f'[{time.time() - t0:6.1f}s]', *a, file=sys.stderr, flush=True)

W = 74.285, 31.42, 74.53, 31.605
x0, z1 = pt(W[0], W[1]); x1, z0 = pt(W[2], W[3])
XMIN, XMAX, ZMIN, ZMAX = max(x0, pt(W[0], W[3])[0]), min(x1, pt(W[2], W[1])[0]), z0, z1
XMIN, XMAX, ZMIN, ZMAX = round(XMIN, 1), round(XMAX, 1), round(ZMIN, 1), round(ZMAX, 1)
GXC, GZC = int(math.ceil((XMAX - XMIN) / CH)), int(math.ceil((ZMAX - ZMIN) / CH))
TPC = TS // CH
TXN, TZN = (GXC + TPC - 1) // TPC, (GZC + TPC - 1) // TPC
def tile_of(x, z):
    cx = min(max(int(math.floor((x - XMIN) / CH)), 0), GXC - 1); cz = min(max(int(math.floor((z - ZMIN) / CH)), 0), GZC - 1)
    return (cx // TPC, cz // TPC)
def tile_origin(t): return (XMIN + t[0] * TS, ZMIN + t[1] * TS)
log('bounds', XMIN, XMAX, ZMIN, ZMAX, 'chunks', GXC, GZC, 'tiles', TXN, TZN)
AREA = sbox(XMIN, ZMIN, XMAX, ZMAX)

def b64(a): return base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def q32(v): return np.round(np.asarray(v, np.float64) / QC).astype('<i4')
def qt(v, o):
    a = np.asarray(v, np.float64).reshape(-1, 2) - o; r = np.round(a / QT)
    assert np.abs(r).max(initial=0) < 32767, 'tile-local overflow'
    return r.astype('<i2')
def h32(s): return int(hashlib.md5(s.encode()).hexdigest()[:8], 16)
def rnd(seed, k=0): return ((h32(f'{seed}:{k}')) % 100000) / 100000.0

def read(name, cols=None):
    t = pq.read_table(f'{D}/{name}.parquet', columns=cols)
    g = shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False))
    return t, proj(g)

# ---------- named places / landmarks ----------
LM = {
    'minar': (74.30953, 31.59255), 'badshahi': (74.30995, 31.58805), 'fort': (74.31530, 31.58840), 'alamgiri': (74.31248, 31.58790),
    'foodstreet': (74.31125, 31.58655), 'datadarbar': (74.30455, 31.57880), 'wazirkhan': (74.32362, 31.58310), 'delhigate': (74.32515, 31.58235),
    'station': (74.33660, 31.57720), 'anarkali': (74.31180, 31.57150), 'gpo': (74.31310, 31.56580), 'museum': (74.30850, 31.56880),
    'highcourt': (74.31470, 31.56360), 'lakshmi': (74.32350, 31.56750), 'assembly': (74.32560, 31.56100), 'bagh': (74.33060, 31.55260),
    'library': (74.33175, 31.55456), 'zoo': (74.32593, 31.55633), 'chauburji': (74.30270, 31.55320), 'gaddafi': (74.33340, 31.51340),
    'liberty': (74.34475, 31.51028), 'canal': (74.33600, 31.53050), 'gawalmandi': (74.31950, 31.57370), 'samadhi': (74.31130, 31.58920),
    'hafeez': (74.34298, 31.51607), 'packages': (74.35600, 31.47123), 'dolmen': (74.43589, 31.46699), 'airport': (74.41058, 31.51998),
    'fortress': (74.36569, 31.53165), 'cantt': (74.36112, 31.53055), 'shalimar': (74.38232, 31.58693), 'yblock': (74.37734, 31.47292),
    'dha5': (74.41369, 31.46330), 'modeltown': (74.32440, 31.48290), 'kalma': (74.33173, 31.50478), 'racecourse': (74.33651, 31.54358),
    'gymkhana': (74.35411, 31.53497), 'askaripark': (74.38016, 31.46533), 'cavalry': (74.36661, 31.50071), 'ichhra': (74.31200, 31.52810),
    'gardentown': (74.32220, 31.50390), 'mallroad': (74.32350, 31.56030),
    'dha6': (74.44850, 31.47810), 'dha7': (74.48600, 31.46400), 'raya': (74.47150, 31.46980), 'dha9': (74.44300, 31.44300), 'dha8': (74.43820, 31.51080),
}
LMX = {k: pt(*v) for k, v in LM.items()}
BARADARI = pt(74.31185, 31.58838)

# zones (approximate where open data has no boundary)
WALLED = proj(Polygon([(74.3040, 31.5840), (74.3070, 31.5908), (74.3190, 31.5920), (74.3268, 31.5862), (74.3266, 31.5797), (74.3180, 31.5762), (74.3078, 31.5766), (74.3040, 31.5800)]))
OLDISH = proj(Polygon([(74.2990, 31.5960), (74.3360, 31.5960), (74.3420, 31.5650), (74.3300, 31.5640), (74.3050, 31.5650), (74.2990, 31.5700)]))
GULBERG = proj(Polygon([(74.3150, 31.5000), (74.3660, 31.5000), (74.3660, 31.5300), (74.3150, 31.5300)]))
GULBERG_BIG = proj(Polygon([(74.3300, 31.4970), (74.3720, 31.4970), (74.3720, 31.5350), (74.3300, 31.5350)]))
DHA = proj(Polygon([(74.3640, 31.4550), (74.4450, 31.4550), (74.4450, 31.4800), (74.4300, 31.4840), (74.4050, 31.4860), (74.3920, 31.4900), (74.3800, 31.4880), (74.3700, 31.4830), (74.3640, 31.4720)]))
# real DHA phase outlines from OpenStreetMap land use
_lu = pq.read_table(f'{D}/land_use.parquet', columns=['names', 'class', 'geometry'])
DHA_POLYS = []
for _n, _c, _g in zip(_lu.column('names').to_pylist(), _lu.column('class').to_pylist(), proj(shapely.from_wkb(_lu.column('geometry').to_numpy(zero_copy_only=False)))):
    _nm = (_n or {}).get('primary') or ''
    if _c != 'residential' or not re.search(r'\b(dha|defen[cs]e)\b', _nm, re.I) or _g.geom_type not in ('Polygon', 'MultiPolygon'): continue
    _m = re.search(r'ph(?:ase)?[\s\-\.]*(\d+|vii|viii|vi|iv|v|ix|iii|ii|i)\b', _nm, re.I)
    _rom = {'I': '1', 'II': '2', 'III': '3', 'IV': '4', 'V': '5', 'VI': '6', 'VII': '7', 'VIII': '8', 'IX': '9'}
    _ph = (_rom.get(_m.group(1).upper(), _m.group(1)) if _m else ('1' if _nm.strip().upper() == 'DHA' else None))
    if _ph: DHA_POLYS.append((_ph, _g.buffer(0)))
DHA = shapely.union_all([DHA] + [g for _, g in DHA_POLYS])
CANTT = proj(Polygon([(74.3550, 31.5150), (74.4000, 31.5150), (74.4000, 31.5580), (74.3700, 31.5580), (74.3550, 31.5400)]))
DHA_PH = {'DHA Phase 1': (74.3930, 31.4820), 'DHA Phase 2': (74.4150, 31.4780), 'DHA Phase 3': (74.3760, 31.4720), 'DHA Phase 4': (74.3880, 31.4630),
          'DHA Phase 5': (74.4150, 31.4630), 'DHA Phase 6': (74.4400, 31.4680)}
OLD_NAMES = ('Walled City', 'Misri Shah', 'Naulakha', 'Baghbanpura', 'Begampura', 'Sultanpura', 'Swami Nagar', 'Tajpura', 'Islampura', 'Sant Nagar', 'Shadipura',
             'Mahmood Booti', 'Salamatpura', 'Ramgarh', 'Taj Bagh', 'Mustafabad', 'Garhi Shahu', 'Bibi Pak Daman', 'Qila Gujjar Singh', 'Ichhra', 'Gulshan-e-Ravi', 'Mehrabad',
             'Khuda Buksh', 'Gulshan Ali', 'Ali Park', 'Real Cottages', 'Shad Bagh', 'Bilal Gunj', 'Krishan Nagar', 'Gawalmandi', 'Dharampura', 'Wahdat', 'Sanda', 'Ravi Road')
POSH_NAMES = ('Model Town', 'Garden Town', 'Cavalry Ground', 'Upper Mall', 'Shadman', 'Mayo Gardens', 'DHA', 'Askari', 'Gulberg', 'Liberty', 'Officer Colony',
              'Zaman Colony', 'Aitchison', 'Gymkhana', 'Walton Railway Officers', 'CBD Walton', 'Faisal Town', 'Johar Town')

# division areas (needed early for zones)
daT = pq.read_table(f'{D}/division_area.parquet', columns=['subtype', 'names', 'geometry'])
daG = proj(shapely.from_wkb(daT.column('geometry').to_numpy(zero_copy_only=False)))
ARAB = re.compile(r'[؀-ۿ]')
def names_of(nmz):
    prim = (nmz or {}).get('primary') or ''; com = dict((nmz or {}).get('common') or [])
    en = com.get('en') or (prim if not ARAB.search(prim) else None); ur = com.get('ur') or (prim if ARAB.search(prim) else None)
    if en and ARAB.search(en): en = None
    return en, ur
old_parts, posh_parts = [WALLED, OLDISH], [DHA, CANTT, GULBERG_BIG]
import time as _t
for st, nmz, g in zip(daT.column('subtype').to_pylist(), daT.column('names').to_pylist(), daG):
    if st not in ('neighborhood', 'macrohood', 'microhood'): continue
    en, _ = names_of(nmz)
    if not en or g.area > 20e6: continue
    if any(k.lower() in en.lower() for k in OLD_NAMES): old_parts.append(g.buffer(0))
    elif any(k.lower() in en.lower() for k in POSH_NAMES): posh_parts.append(g.buffer(0))
luZ = pq.read_table(f'{D}/land_use.parquet', columns=['names', 'class', 'geometry'])
for nmz, c, g in zip(luZ.column('names').to_pylist(), luZ.column('class').to_pylist(), proj(shapely.from_wkb(luZ.column('geometry').to_numpy(zero_copy_only=False)))):
    en, _ = names_of(nmz)
    if en and c == 'residential' and re.search(r'askari|defence|dha', en, re.I) and g.geom_type in ('Polygon', 'MultiPolygon'): posh_parts.append(g.buffer(0))
OLDZ = shapely.union_all(old_parts).intersection(AREA)
POSH = shapely.union_all(posh_parts).difference(OLDZ).intersection(AREA)
shapely.prepare(OLDZ); shapely.prepare(POSH)
log('zones: old', round(OLDZ.area / 1e6, 1), 'km2, posh', round(POSH.area / 1e6, 1), 'km2')

# ---------- roads ----------
WIDTH = {'motorway': 22, 'trunk': 20, 'primary': 16, 'secondary': 13, 'tertiary': 10, 'residential': 7, 'living_street': 5.5, 'unclassified': 7,
         'service': 5, 'pedestrian': 6, 'footway': 2.4, 'path': 2.2, 'steps': 2.4, 'track': 3, 'cycleway': 2.4, 'unknown': 6, 'rail': 5}
CODE = {'motorway': 1, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4, 'residential': 5, 'unclassified': 5, 'living_street': 6, 'service': 7,
        'pedestrian': 8, 'footway': 9, 'path': 9, 'steps': 9, 'track': 9, 'cycleway': 9, 'unknown': 6, 'rail': 10}
segT, segG = read('segment', ['id', 'names', 'subtype', 'class', 'connectors', 'road_flags', 'access_restrictions', 'road_surface', 'geometry'])
conT, conG = read('connector', ['id', 'geometry'])
conPos = {cid: (g.x, g.y) for cid, g in zip(conT.column('id').to_pylist(), conG)}
names_l = segT.column('names').to_pylist(); sub_l = segT.column('subtype').to_pylist(); cls_l = segT.column('class').to_pylist()
cons_l = segT.column('connectors').to_pylist(); flg_l = segT.column('road_flags').to_pylist(); acc_l = segT.column('access_restrictions').to_pylist(); srf_l = segT.column('road_surface').to_pylist()
SURF = {'paved': 1, 'asphalt': 1, 'paving_stones': 2, 'sett': 2, 'cobblestone': 2, 'gravel': 3, 'unpaved': 4, 'dirt': 4, 'ground': 4, 'sand': 4, 'concrete': 5}
nodes = {}; node_xy = []
def node_of(cid):
    if cid not in nodes:
        nodes[cid] = len(node_xy); node_xy.append(conPos[cid])
    return nodes[cid]
road_names = []; rn_idx = {}
def name_idx(n):
    if not n: return 65535
    if n not in rn_idx: rn_idx[n] = len(road_names); road_names.append(n)
    return rn_idx[n]
AREA_BIG = AREA.buffer(150)
edges = []  # (a, b, code, flags, nameidx, coords ndarray, width, class)
for i, g in enumerate(segG):
    st = sub_l[i]; cl = cls_l[i] if st == 'road' else 'rail'
    if st == 'rail' and cls_l[i] not in ('standard_gauge', 'narrow_gauge', 'light_rail'): continue
    if cl == 'subway' or cl not in CODE: continue
    flags = set(v for f in (flg_l[i] or []) if f.get('between') is None for v in f['values'])
    if 'is_tunnel' in flags or 'is_under_construction' in flags or 'is_abandoned' in flags: continue
    if not g.intersects(AREA): continue
    oneway = 0
    for a in (acc_l[i] or []):
        w = a.get('when') or {}
        if a.get('access_type') == 'denied' and w.get('heading') and not w.get('mode') and not w.get('vehicle') and a.get('between') is None and not w.get('during'):
            oneway = 1 if w['heading'] == 'backward' else 2
    nm = (names_l[i] or {}).get('primary') if names_l[i] else None
    cs = sorted([(c['at'], c['connector_id']) for c in (cons_l[i] or []) if c['connector_id'] in conPos])
    if len(cs) < 2: continue
    width = WIDTH[cl] * (0.62 if oneway and CODE[cl] <= 4 else 1)
    for (a0, c0), (a1, c1) in zip(cs, cs[1:]):
        if a1 - a0 < 1e-9 or c0 == c1: continue
        sg = substring(g, a0, a1, normalized=True)
        if sg.geom_type != 'LineString' or sg.length < 0.5: continue
        if not sg.intersects(AREA_BIG): continue
        sg = sg.simplify(0.4)
        co = np.array(sg.coords)
        na, nb = node_of(c0), node_of(c1)
        co[0] = node_xy[na]; co[-1] = node_xy[nb]
        # keep every step under 1.5 km so Int16 deltas never overflow
        out = [co[0]]
        for p0, p1 in zip(co, co[1:]):
            L = math.hypot(*(p1 - p0)); k = int(L // 1500) + 1
            for j in range(1, k + 1): out.append(p0 + (p1 - p0) * j / k)
        co = np.array(out)
        sv = next((r['value'] for r in (srf_l[i] or []) if r.get('between') is None or (r['between'][0] <= a0 + 1e-6 and r['between'][1] >= a1 - 1e-6)), None)
        edges.append((na, nb, CODE[cl], oneway | (4 if 'is_bridge' in flags else 0) | (SURF.get(sv, 0) << 4), name_idx(nm), co, width, cl))
log('edges', len(edges), 'nodes', len(node_xy), 'names', len(road_names))

drive_codes = {1, 2, 3, 4, 5, 6, 7, 8}
road_lines = [LineString(e[5]) for e in edges]
road_w = np.array([e[6] for e in edges]); road_c = np.array([e[2] for e in edges])
rtree = STRtree(road_lines)

mall_lines = [road_lines[k] for k, e in enumerate(edges) if e[4] != 65535 and any(s in road_names[e[4]] for s in ('مال روڈ', 'Mall Road', 'The Mall', 'Shahrah-e-Quaid'))]
MALL = shapely.union_all([l.buffer(130) for l in mall_lines]) if mall_lines else Polygon()
shapely.prepare(MALL)
log('mall pieces', len(mall_lines))
# M.M. Alam Road midpoint (a spawn point)
alam = [road_lines[k] for k, e in enumerate(edges) if e[4] != 65535 and re.search(r'alam', road_names[e[4]], re.I) and e[2] <= 4]
if alam:
    al = shapely.union_all(alam); c = al.centroid; q = al.interpolate(al.project(c)); LMX['mmalam'] = (q.x, q.y)

# ---------- petrol pumps, bus stops (real locations, turned to face their road) ----------
plF = pq.read_table(f'{D}/place.parquet', columns=['names', 'basic_category', 'taxonomy', 'confidence', 'brand', 'geometry'])
plFG = proj(shapely.from_wkb(plF.column('geometry').to_numpy(zero_copy_only=False)))
BRANDS = [('shell', 'Shell'), ('total', 'Total'), ('parco', 'Total'), ('pso', 'PSO'), ('caltex', 'Caltex'), ('attock', 'Attock'), ('hascol', 'Hascol'), ('byco', 'Byco'), ('go ', 'GO'), ('cng', 'CNG')]
fuel_raw = []
for nm, bc, tx, cf, br, gg in zip(plF.column('names').to_pylist(), plF.column('basic_category').to_pylist(), plF.column('taxonomy').to_pylist(), plF.column('confidence').to_pylist(), plF.column('brand').to_pylist(), plFG):
    name = ((nm or {}).get('primary') or ''); prim = (tx or {}).get('primary') or ''
    if gg.geom_type != 'Point' or not AREA.contains(gg) or (cf or 0) < .4: continue
    if not (bc in ('gas_station', 'fueling_station') or prim in ('gas_station', 'fuel_station') or re.search(r'petrol (pump|station)|filling station|fuel station|\bcng station\b', name, re.I)): continue
    if re.search(r'office|head ?quarter|divisional|depot|terminal', name, re.I): continue
    bn = ((br or {}).get('names') or {}).get('primary') or ''
    low = (name + ' ' + bn + ' ').lower(); brand = next((b for k, b in BRANDS if k in low), 'Petrol')
    fuel_raw.append((gg.x, gg.y, brand, name))
FUEL = []
for x, z, brand, name in fuel_raw:
    if any(math.hypot(x - f[0], z - f[1]) < 45 for f in FUEL): continue
    FUEL.append([x, z, brand, name])
def face_road(x, z, max_d=60, min_code=1, max_code=6):
    best = None
    for k in rtree.query(Point(x, z).buffer(max_d)):
        if not (min_code <= road_c[k] <= max_code): continue
        d = road_lines[k].distance(Point(x, z))
        if best is None or d < best[0]: best = (d, k)
    if not best: return None
    d, k = best; ln = road_lines[k]; t = ln.project(Point(x, z)); p = ln.interpolate(t); q = ln.interpolate(min(ln.length, t + 1)); q0 = ln.interpolate(max(0, t - 1))
    tx, tz = q.x - q0.x, q.y - q0.y; tl = math.hypot(tx, tz) or 1; tx /= tl; tz /= tl
    nx, nz = tz, -tx
    if (x - p.x) * nx + (z - p.y) * nz < 0: nx, nz = -nx, -nz
    return p.x, p.y, tx, tz, nx, nz, road_w[k]
fuel_out = []
for x, z, brand, name in FUEL:
    fr = face_road(x, z, 70, 1, 5)
    if not fr: continue
    px, pz, tx, tz, nx, nz, w = fr
    ox, oz = px + nx * (w / 2 + 1.2), pz + nz * (w / 2 + 1.2)  # front edge of the forecourt, at the kerb
    fuel_out.append([round(ox, 1), round(oz, 1), round(math.atan2(nx, nz), 3), brand, name[:40]])
STATIONS = [Polygon([(f[0] + math.cos(f[2]) * a + math.sin(f[2]) * b, f[1] - math.sin(f[2]) * a + math.cos(f[2]) * b) for a, b in [(-15, 0), (15, 0), (15, 22), (-15, 22)]]) for f in fuel_out]
log('petrol pumps', len(fuel_out), collections.Counter(f[3] for f in fuel_out).most_common())
_ib = pq.read_table(f'{D}/infrastructure.parquet', columns=['class', 'names', 'geometry'])
bus_out = []
for c, nm, gg in zip(_ib.column('class').to_pylist(), _ib.column('names').to_pylist(), proj(shapely.from_wkb(_ib.column('geometry').to_numpy(zero_copy_only=False)))):
    if c != 'bus_stop' or gg.geom_type != 'Point' or not AREA.contains(gg): continue
    if any(math.hypot(gg.x - b[0], gg.y - b[1]) < 30 for b in bus_out): continue
    fr = face_road(gg.x, gg.y, 40, 1, 6)
    if not fr: continue
    px, pz, tx, tz, nx, nz, w = fr
    bus_out.append([round(px + nx * (w / 2 + 1.6), 1), round(pz + nz * (w / 2 + 1.6), 1), round(math.atan2(nx, nz), 3), (((nm or {}).get('primary')) or '')[:36]])
log('bus stops', len(bus_out))
# ---------- custom landmark footprints (exclusion zones) ----------
_bt = pq.read_table(f'{D}/building.parquet', columns=['names', 'geometry'])
_bn = [(n or {}).get('primary') if n else None for n in _bt.column('names').to_pylist()]
_bg = proj(shapely.from_wkb(_bt.column('geometry').to_numpy(zero_copy_only=False)))
def rect_of(name):
    for n, g in zip(_bn, _bg):
        if n == name: return g.minimum_rotated_rectangle
    raise SystemExit('missing ' + name)
RECTS = {'badshahi': rect_of('بادشاہی مسجد'), 'datadarbar': rect_of('داتا دربار'), 'wazirkhan': rect_of('مسجد وزیر خان')}
del _bt, _bn, _bg
excl = list(RECTS.values()) + [Point(LMX['minar']).buffer(38)] + STATIONS
_it = pq.read_table(f'{D}/infrastructure.parquet', columns=['class', 'names', 'geometry'])
_ig = proj(shapely.from_wkb(_it.column('geometry').to_numpy(zero_copy_only=False)))
FBOX = proj(sbox(74.3118, 31.5856, 74.3182, 31.5905))
fort_walls = []
for c, n, g in zip(_it.column('class').to_pylist(), _it.column('names').to_pylist(), _ig):
    nm = (n or {}).get('primary') if n else ''
    if c in ('wall', 'city_wall') and g.geom_type == 'LineString' and g.within(FBOX) and g.length > 12 and 'Circular' not in (nm or ''):
        fort_walls.append(np.array(g.simplify(0.8).coords))
FORT = shapely.MultiLineString([LineString(w) for w in fort_walls]).convex_hull.buffer(4)
log('fort walls', len(fort_walls), 'fort area', round(FORT.area))
EXCL = shapely.union_all(excl)

# ---------- buildings ----------
bT, bG = read('building', ['id', 'names', 'class', 'subtype', 'height', 'num_floors', 'is_underground', 'sources', 'geometry'])
bnames = bT.column('names').to_pylist(); bcls = bT.column('class').to_pylist(); bsub = bT.column('subtype').to_pylist()
bh = bT.column('height').to_pylist(); bfl = bT.column('num_floors').to_pylist(); bund = bT.column('is_underground').to_pylist(); bsrc = bT.column('sources').to_pylist()
polys = []
for i, g in enumerate(bG):
    if bund[i]: continue
    parts = list(g.geoms) if g.geom_type == 'MultiPolygon' else [g] if g.geom_type == 'Polygon' else []
    for p in parts:
        p = Polygon(p.exterior)
        if not p.is_valid: p = p.buffer(0)
        if p.geom_type != 'Polygon' or p.area < 10: continue
        polys.append((i, p))
log('raw polygons', len(polys))
# Google footprints added by addob.py are mostly the street-front row of houses: the other sources leave it out
# because it crosses the road centre-line's class width. Trim each one back to the road edge (a little inside it:
# real lanes are narrower than their class width) instead of dropping it, so streets get their continuous fronts.
bids = bT.column('id').to_pylist()
gob_at = [a for a, (i, _) in enumerate(polys) if (bids[i] or '').startswith('gob-')]
gob_flush = set()
if gob_at:
    gp = [polys[a][1] for a in gob_at]
    # every road whose drawn width reaches the footprint, not only the ones whose centre line crosses it:
    # a house a few centimetres short of the centre line still stands in the lane
    qa, qr = rtree.query(gp, predicate='dwithin', distance=float(road_w.max()) / 2)
    cuts = collections.defaultdict(list)
    for a, r in zip(qa, qr):
        if road_c[r] in drive_codes and gp[a].distance(road_lines[r]) < max(1.0, road_w[r] / 2 - 0.8): cuts[a].append(r)
    n_trim = n_drop = 0
    for a, rs in cuts.items():
        p = gp[a]; a0 = p.area
        q = p.difference(shapely.union_all([road_lines[r].buffer(max(1.0, road_w[r] / 2 - 0.8)) for r in rs]))
        if q.geom_type != 'Polygon':
            parts = [g for g in getattr(q, 'geoms', []) if g.geom_type == 'Polygon']
            q = max(parts, key=lambda g: g.area) if parts else Polygon()
        if not q.is_empty and q.area >= 10 and q.area >= 0.55 * a0:
            q = Polygon(q.exterior).simplify(0.2, preserve_topology=True)
            if not q.is_valid: q = q.buffer(0)
        if q.is_empty or q.geom_type != 'Polygon' or q.area < 10 or q.area < 0.55 * a0:
            polys[gob_at[a]] = None; n_drop += 1; continue
        polys[gob_at[a]] = (polys[gob_at[a]][0], q); n_trim += 1
    # the ones that now stand at the street edge never get the DHA-villa treatment: its porch would stand in the road
    left = [polys[a] for a in gob_at if polys[a] is not None]
    lg = [p for _, p in left]
    qa, qr = rtree.query(shapely.buffer(lg, 3.4), predicate='intersects')
    for a, r in zip(qa, qr):
        if road_c[r] in drive_codes and lg[a].distance(road_lines[r]) < road_w[r] / 2 + 3.4: gob_flush.add(left[a][0])
    polys = [t for t in polys if t is not None]
    log('added google footprints', len(gob_at), 'trimmed to the road edge', n_trim, 'dropped (mostly on the road)', n_drop, 'at the street edge', len(gob_flush))
P = [p for _, p in polys]
cent = shapely.centroid(P)
keep = shapely.contains_xy(AREA, shapely.get_x(cent), shapely.get_y(cent)) & ~shapely.contains_xy(EXCL, shapely.get_x(cent), shapely.get_y(cent))
drv = np.array([e[2] in drive_codes for e in edges])
pi, ri = rtree.query(P, predicate='intersects')
bad = np.zeros(len(P), bool)
for a, r in zip(pi, ri):
    if not keep[a] or not drv[r] or bad[a]: continue
    core = road_lines[r].buffer(max(0.8, road_w[r] / 2 - 1.2), cap_style='flat')
    inter = P[a].intersection(core).area
    if inter > 0.18 * P[a].area or inter > 25: bad[a] = True
keep &= ~bad
log('kept', int(keep.sum()), 'dropped on roads', int(bad.sum()))
cx_all, cz_all = shapely.get_x(cent), shapely.get_y(cent)
in_posh = shapely.contains_xy(POSH, cx_all, cz_all); in_oldz = shapely.contains_xy(OLDZ, cx_all, cz_all)
in_walled = shapely.contains_xy(WALLED, cx_all, cz_all); in_oldish = shapely.contains_xy(OLDISH, cx_all, cz_all)
in_gul = shapely.contains_xy(GULBERG, cx_all, cz_all); in_mall = shapely.contains_xy(MALL, cx_all, cz_all) if not MALL.is_empty else np.zeros(len(P), bool)

def style_for(a, i, c, name, area, floors):
    nm = (name or '').lower()
    cls = (bcls[i] or '') + ' ' + (bsub[i] or '')
    if 'mosque' in cls or 'masjid' in nm or 'mosque' in nm: return 6
    if any(k in nm for k in ('tomb', 'shrine', 'samadhi', 'darbar', 'gurdwara', 'gurudwara', 'mazar', 'baradari', 'chauburji')): return 7
    if 'grandstand' in cls or 'stadium' in cls or 'pavilion' in cls: return 8
    if 'church' in cls or 'cathedral' in nm or 'church' in nm: return 4
    if FORT.contains(c): return 10
    if math.hypot(c.x - LMX['station'][0], c.y - LMX['station'][1]) < 260 and area > 350 and bsrc[i] and bsrc[i][0]['dataset'] == 'OpenStreetMap': return 9
    if any(k in nm for k in ('museum', 'high court', 'railway')): return 9
    if math.hypot(c.x - BARADARI[0], c.y - BARADARI[1]) < 14: return 11
    if in_walled[a]: return 0 if rnd(i, 1) < 0.72 else 1
    old = in_oldish[a]
    if in_mall[a] or any(k in nm for k in ('historic', 'museum', 'post office', 'court', 'library', 'college', 'assembly', 'tollinton', 'governor', 'kinnaird', 'university')) or ('university' in cls or 'college' in cls or 'civic' in cls) and old:
        return 4 if rnd(i, 2) < 0.8 else 2
    if floors >= 6: return 5
    if old: return 1 if rnd(i, 3) < 0.45 else 2
    if in_oldz[a]: return 2 if rnd(i, 3) < 0.7 else 3
    commercial = any(k in cls for k in ('commercial', 'retail', 'office', 'hotel'))
    if in_posh[a] and floors <= 3 and area < 2200 and not commercial: return 12
    if (in_gul[a] or in_posh[a]) and (commercial or area > 900) and rnd(i, 4) < 0.6: return 5
    return 2 if rnd(i, 5) < 0.6 else 3

def floors_for(a, i, c, area):
    if bh[i]: return max(1, round(bh[i] / 3.2))
    if bfl[i]: return int(bfl[i])
    r = rnd(i, 7)
    if area < 35: return 1 if r < 0.6 else 2
    if in_walled[a]: return 3 + int(r * 3.2)
    if in_oldish[a] or in_oldz[a]: return 2 + int(r * 3.3)
    cls = (bcls[i] or '') + (bsub[i] or '')
    if 'commercial' in cls or 'office' in cls or 'hotel' in cls: return 4 + int(r * 7)
    if in_posh[a]: return 1 + int(r * 2.4)
    if area > 2500: return 2 + int(r * 3)
    return 2 + int(r * 2.2)

kidx = np.nonzero(keep)[0]
recs = []; tests = []; tmeta = []
for a in kidx:
    i, p = polys[a]
    p = p.simplify(0.35, preserve_topology=True)
    if p.geom_type != 'Polygon' or p.area < 10: continue
    co = np.array(p.exterior.coords)[:-1]
    if len(co) < 3: continue
    if len(co) > 60:
        p2 = p.simplify(1.2, preserve_topology=True); co = np.array(p2.exterior.coords)[:-1]
        if len(co) > 60 or len(co) < 3: continue
    sa = 0.5 * np.sum(co[:, 0] * np.roll(co[:, 1], -1) - np.roll(co[:, 0], -1) * co[:, 1])
    if sa < 0: co = co[::-1]
    nxt = np.roll(co, -1, axis=0); d = nxt - co; L = np.hypot(d[:, 0], d[:, 1]) + 1e-9
    mid = (co + nxt) / 2; nrm = np.column_stack([d[:, 1], -d[:, 0]]) / L[:, None]
    tp = mid + nrm * 3.2
    base = len(tests); tests.extend(map(tuple, tp)); tmeta.append((base, len(co), L))
    nm = (bnames[i] or {}).get('primary') if bnames[i] else None
    recs.append((i, co, p, nm, a))
log('buildings', len(recs), 'wall tests', len(tests))
tp = shapely.points(np.array(tests))
near_i, near_d = rtree.query_nearest(tp, max_distance=14, return_distance=True, all_matches=False)
front = np.zeros(len(tests), np.uint8)
for (ti, ri2), dd in zip(near_i.T, near_d):
    c = road_c[ri2]
    if c in (9, 10): continue
    if dd < road_w[ri2] / 2 + 2.6: front[ti] = 2 if c <= 4 else 1
del tp, near_i, near_d

import rasterio.features
from affine import Affine
HZ = np.load(HNPZ); HG, PR, HX0, HY1, HRES = HZ['hgt'], HZ['pres'], float(HZ['x0']), float(HZ['y1']), float(HZ['res'])
to_utm = Transformer.from_crs(f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m', 'EPSG:32643', always_xy=True)
def _u(c):
    x, y = to_utm.transform(c[:, 0], -c[:, 1]); return np.column_stack([x, y])
utm_polys = [shapely.transform(Polygon(r[1]), _u) for r in recs]
lab = rasterio.features.rasterize(((g, k + 1) for k, g in enumerate(utm_polys)), out_shape=HG.shape, transform=Affine(HRES, 0, HX0, 0, -HRES, HY1), fill=0, dtype='int32')
ok = (lab > 0) & (HG < 255) & (PR > 87)
prr, pcc = np.nonzero(ok); prr = prr.astype(np.int32); pcc = pcc.astype(np.int32)
ids = lab[prr, pcc] - 1; hv = HG[prr, pcc].astype(np.float32) / 2
del lab, ok
order = np.lexsort((hv, ids)); ids, hv, prr, pcc = ids[order], hv[order], prr[order], pcc[order]
starts = np.searchsorted(ids, np.arange(len(recs))); ends = np.searchsorted(ids, np.arange(len(recs)), side='right')
meas = np.zeros(len(recs), np.float32)
nz = ends > starts
idx = starts + ((ends - starts - 1) * 0.75).astype(np.int64)
meas[nz] = hv[idx[nz]]
for k in np.nonzero(meas <= 0)[0]:
    c = utm_polys[k].centroid; col = int((c.x - HX0) / HRES); row = int((HY1 - c.y) / HRES)
    if row < 2 or col < 2 or row >= HG.shape[0] - 2 or col >= HG.shape[1] - 2: continue
    win = HG[row - 2:row + 3, col - 2:col + 3]; pw = PR[row - 2:row + 3, col - 2:col + 3]
    v = win[(win < 255) & (pw > 62)]
    if v.size: meas[k] = float(np.median(v)) / 2
log('measured heights for', int((meas > 0).sum()), 'of', len(recs), 'pct 10/50/90:', np.percentile(meas[meas > 0], [10, 50, 90]).round(1))
# massing of posh houses: the raster resolves a lower part (a porch, a one-storey wing, a terrace) inside many
# footprints. Split each footprint's pixels into a low and a high group; keep the split only when the two groups
# differ by a storey-ish height AND sit on opposite ends of the house (blurred edges make a ring, not an end).
# Stored per house: low height x2, direction from the low part to the high part (byte angle), share that is high.
MZ = np.zeros((len(recs), 3), np.uint8); mz_front = [0, 0, 0]
for k in np.nonzero(nz)[0]:
    a = recs[k][4]
    if not in_posh[a]: continue
    ar = recs[k][2].area
    if ar < 60 or ar > 900: continue
    s0, s1 = int(starts[k]), int(ends[k]); m = s1 - s0
    if m < 10: continue
    h = hv[s0:s1]; p15, p85 = float(h[int(m * .15)]), float(h[min(m - 1, int(m * .85))])
    if p85 - p15 < 2.0: continue
    j = int(np.searchsorted(h, (p15 + p85) / 2))
    if j < 4 or m - j < 4: continue
    lo = float(np.median(h[:j])); hi2 = float(np.median(h[j:]))
    if hi2 - lo < 2.0: continue
    xs = HX0 + (pcc[s0:s1] + .5) * HRES; ys = HY1 - (prr[s0:s1] + .5) * HRES
    ddx = xs[j:].mean() - xs[:j].mean(); ddy = ys[j:].mean() - ys[:j].mean(); dl = math.hypot(ddx, ddy)
    if dl < max(3.0, .3 * math.sqrt(ar)): continue
    th = math.atan2(-ddy, ddx)  # game axes: x east, z south
    MZ[k] = (min(255, int(round(lo * 2))), int(round(th / (2 * math.pi) * 256)) % 256, int(round((m - j) / m * 255)))
    # diagnostic: is the low end on the road side? (a real porch/terrace mostly is; noise would split 50/50)
    base, nw, Lw = tmeta[k]; co = recs[k][1]; fx = fz = 0.0
    for e in range(nw):
        if front[base + e]:
            x0, z0 = co[e]; x1, z1 = co[(e + 1) % nw]; fx += (z1 - z0); fz += -(x1 - x0)
    fl_ = math.hypot(fx, fz)
    if fl_ > 1e-6:
        cs = -(fx * math.cos(th) + fz * math.sin(th)) / fl_
        mz_front[0 if cs > .5 else 2 if cs < -.5 else 1] += 1
log('massing split for', int((MZ[:, 0] > 0).sum()), 'houses; low end toward road / side / back:', mz_front)
del HG, PR, utm_polys

TB = collections.defaultdict(lambda: {'n': [], 'xy': [], 'fr': [], 'h': [], 's': [], 'hm': [], 'mzi': [], 'mzv': [], 'named': []})
b_tile = []
for k_rec, ((i, co, p, nm, a), (base, n, L)) in enumerate(zip(recs, tmeta)):
    c = p.centroid; area = p.area
    fl = max(1, min(floors_for(a, i, c, area), 40))
    st = style_for(a, i, c, nm, area, fl)
    if st == 12 and i in gob_flush: st = 2 if rnd(i, 5) < 0.6 else 3
    if st == 5 and fl < 4: fl = 4 + int(rnd(i, 8) * 4)
    if st in (6, 7): fl = min(fl, 3)
    if st in (10, 11): fl = 2 + int(rnd(i, 9) * 2) if st == 10 else 2
    if st == 9: fl = 3 + int(rnd(i, 9) * 2)
    hm = float(meas[k_rec]) if st not in (6, 7, 10, 11) and not bh[i] and not bfl[i] else 0.0
    t = tile_of(co[0][0], co[0][1]); b_tile.append(t)
    T = TB[t]
    T['n'].append(n); T['xy'].append(co); T['fr'].append(front[base:base + n]); T['h'].append(fl); T['s'].append(st)
    T['hm'].append(int(min(255, round(hm * 2))) if hm > 0 else 0)
    if st == 12 and hm > 0 and MZ[k_rec, 0]: T['mzi'].append(len(T['n']) - 1); T['mzv'].extend(int(v) for v in MZ[k_rec])
    if nm and st in (4, 6, 7): T['named'].append([len(T['n']) - 1, nm[:60]])
log('building tiles', len(TB), 'styles', collections.Counter(s for T in TB.values() for s in T['s']).most_common())

# ---------- real place names on signboards ----------
plT = pq.read_table(f'{D}/place.parquet', columns=['names', 'basic_category', 'taxonomy', 'confidence', 'operating_status', 'geometry'])
plG = proj(shapely.from_wkb(plT.column('geometry').to_numpy(zero_copy_only=False)))
SKIPC = {'park', 'historic_site', 'public_transit_facility_or_service', 'muslim_place_of_worship', 'christian_place_of_worship', 'religious_organization',
         'structure_and_geography', 'landmark_and_historical_building', 'neighborhood', 'bus_station', 'train_station', 'parking', 'cemetery', 'monument'}
PLUS = re.compile(r'\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b')
OKCH = re.compile(r"^[A-Za-z0-9À-ɏ؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿\s\.\,\&\-\'\(\)\/\+\#\:\!\@’‘\"]+$")
def clean_name(nm):
    if not nm: return None
    nm = PLUS.sub('', nm).strip(' ,-|')
    nm = re.sub(r'\s+', ' ', nm)
    if not OKCH.match(nm): return None
    for sep in (' | ', ' - ', ' – ', ' — ', ', ', ' (', ';', ' /'):
        if len(nm) > 30 and sep in nm: nm = nm.split(sep)[0].strip()
    if len(nm) > 34: nm = nm[:34].rsplit(' ', 1)[0]
    nm = nm.strip(' ,-|(')
    if len(nm) < 3 or nm.lower() in ('shop', 'store', 'office', 'house', 'home', 'mobile'): return None
    return nm
BIGRE = re.compile(r'\b(mall|plaza|centre|center|tower|towers|arcade|emporium|market|heights|trade cent(er|re))\b', re.I)
k2bpoly = [r[2] for r in recs]; bt2 = STRtree(k2bpoly)
pl_names = plT.column('names').to_pylist(); pl_cat = plT.column('basic_category').to_pylist(); pl_conf = plT.column('confidence').to_pylist(); pl_stat = plT.column('operating_status').to_pylist()
cands = []
for j, g in enumerate(plG):
    if g.geom_type != 'Point' or not AREA.contains(g): continue
    if (pl_conf[j] or 0) < 0.42 or pl_stat[j] in ('permanently_closed', 'temporarily_closed'): continue
    cat = pl_cat[j] or ''
    if cat in SKIPC: continue
    nm = clean_name((pl_names[j] or {}).get('primary'))
    if not nm: continue
    cands.append((j, nm, cat, g))
log('place candidates', len(cands))
pts = shapely.points([(c[3].x, c[3].y) for c in cands])
nb, nd = bt2.query_nearest(pts, max_distance=22, return_distance=True, all_matches=False)
near_b = {int(a): (int(b), float(d)) for (a, b), d in zip(nb.T, nd)}
rec_local = {}
for k_rec, t in enumerate(b_tile): pass
# local index of each record inside its tile
_cnt = collections.Counter()
rec_tile_idx = []
for t in b_tile: rec_tile_idx.append(_cnt[t]); _cnt[t] += 1
def bheight(k):
    t = b_tile[k]; j = rec_tile_idx[k]; T = TB[t]; st = T['s'][j]
    band = 3.6 if st in (0, 1, 2, 3, 4, 5) else 0
    if T['hm'][j]: return max(3.6, T['hm'][j] / 2), band
    return (band + T['h'][j] * 3.2) if band else max(4.2, T['h'][j] * 3.2), band
used = collections.defaultdict(list); sign_rows = []; seen_grid = set()
for ci, (j, nm, cat, g) in enumerate(cands):
    if ci not in near_b: continue
    k, dist = near_b[ci]
    key = (round(g.x / 25), round(g.y / 25), nm.lower())
    if key in seen_grid: continue
    seen_grid.add(key)
    i, co, p, _, _a = recs[k]; base, n, Lw = tmeta[k]; fr = front[base:base + n]
    H, band = bheight(k)
    walls = [w for w in range(n) if Lw[w] >= 2.6 and fr[w]] or [w for w in range(n) if Lw[w] >= 2.6]
    if not walls: continue
    best = None
    for w in walls:
        a_, b_ = co[w], co[(w + 1) % n]; seg = LineString([a_, b_]); dd = seg.distance(g)
        if best is None or dd < best[0]: best = (dd, w, seg)
    _, w, seg = best
    a_, b_ = co[w], co[(w + 1) % n]; L = Lw[w]; dx, dz = (b_ - a_) / L; nx, nz = dz, -dx
    tproj = float(np.clip(seg.project(g), 0, L))
    low = nm.lower()
    big = bool(BIGRE.search(nm)) and not any(x in low for x in ('mall road', 'branch', 'atm', 'service centre', 'service center', 'pet', 'clinic', 'optics', 'police')) and p.area > 350 and H > 8
    rows = [(max(4.6, H - 2.5), 2.1, min(L - 0.8, 16.0))] if big else [(2.72, 0.95, min(L - 0.4, 5.4))] + [(band + 3.2 * r + 0.2, 0.95, min(L - 0.6, 6.0)) for r in range(0, max(0, int((H - band) / 3.2)))][:3]
    if not band and not big: rows = [(min(2.6, H - 1.2), 0.95, min(L - 0.4, 5.4))]
    placed = False
    for ri, (y0, hh, sw0) in enumerate(rows):
        for sw in (sw0, max(2.4, sw0 * 0.7), 2.4):
            if sw < 2.2 or sw > L - 0.2: continue
            c0 = float(np.clip(tproj, sw / 2 + 0.1, L - sw / 2 - 0.1)); iv = (c0 - sw / 2 - 0.15, c0 + sw / 2 + 0.15)
            occ = used[(k, w, ri if not big else 99)]
            if any(not (iv[1] <= o[0] or iv[0] >= o[1]) for o in occ):
                for c1 in np.linspace(sw / 2 + 0.1, L - sw / 2 - 0.1, 9):
                    iv = (c1 - sw / 2 - 0.15, c1 + sw / 2 + 0.15)
                    if all(iv[1] <= o[0] or iv[0] >= o[1] for o in occ): c0 = float(c1); break
                else: continue
            occ.append(iv)
            cx, cz = a_[0] + dx * c0 + nx * 0.2, a_[1] + dz * c0 + nz * 0.2
            sign_rows.append((cx, cz, math.atan2(nx, nz), sw, y0, hh, nm, 1 if big else 0))
            placed = True; break
        if placed: break
log('signs placed', len(sign_rows), 'banners', sum(1 for r in sign_rows if r[7]))

# ---------- real neighbourhood names ----------
areas = []
for st, nmz, g in zip(daT.column('subtype').to_pylist(), daT.column('names').to_pylist(), daG):
    if st not in ('neighborhood', 'macrohood', 'microhood') or g.area > 20e6: continue
    en, ur = names_of(nmz)
    if not en and not ur: continue
    gg = g.intersection(AREA)
    if gg.is_empty: continue
    for q in [q for q in (gg.geoms if hasattr(gg, 'geoms') else [gg]) if q.geom_type == 'Polygon' and q.area > 400]:
        q = q.simplify(4)
        areas.append({'k': 1 if st == 'macrohood' else 0, 'en': en, 'ur': ur, 'a': round(q.area), 'p': [[round(x, 1), round(z, 1)] for x, z in list(q.exterior.coords)[:-1]]})
# hand-drawn fallback areas where the open data has no polygon (k = 2: used only when no real macro area matches)
def add_area(poly, en, ur, k):
    poly = poly.intersection(AREA)
    for q in (poly.geoms if hasattr(poly, 'geoms') else [poly]):
        if q.geom_type != 'Polygon' or q.area < 400: continue
        q = q.simplify(4); areas.append({'k': k, 'en': en, 'ur': ur, 'a': round(q.area), 'p': [[round(x, 1), round(z, 1)] for x, z in list(q.exterior.coords)[:-1]]})
add_area(DHA, 'DHA (Defence)', 'ڈیفنس', 2); add_area(GULBERG_BIG, 'Gulberg', 'گلبرگ', 2); add_area(CANTT, 'Lahore Cantt', 'لاہور کینٹ', 2)
PH_UR = {str(k): f'ڈیفنس فیز {k}' for k in range(1, 10)}
_byph = collections.defaultdict(list)
for _ph, _g in DHA_POLYS: _byph[_ph].append(_g)
for _ph, _gs in _byph.items():
    _u = shapely.union_all(_gs)
    for _k, _other in _byph.items():  # keep phases from swallowing each other: smaller outlines win
        if _k != _ph and shapely.union_all(_other).area < _u.area: _u = _u.difference(shapely.union_all(_other))
    add_area(_u, f'DHA Phase {_ph}', PH_UR.get(_ph, 'ڈیفنس'), 0)
dvT = pq.read_table(f'{D}/division.parquet', columns=['subtype', 'names', 'geometry'])
dvG = proj(shapely.from_wkb(dvT.column('geometry').to_numpy(zero_copy_only=False)))
area_pts = []
for st, nmz, g in zip(dvT.column('subtype').to_pylist(), dvT.column('names').to_pylist(), dvG):
    if st not in ('neighborhood', 'macrohood', 'microhood', 'locality') or g.geom_type != 'Point' or not AREA.contains(g): continue
    en, ur = names_of(nmz)
    if en or ur: area_pts.append({'k': 1 if st == 'macrohood' else 0, 'en': en, 'ur': ur, 'x': round(g.x, 1), 'z': round(g.y, 1)})
for _ph, _gs in _byph.items():
    _c = shapely.union_all(_gs).representative_point()
    if AREA.contains(_c): area_pts.append({'k': 0, 'en': f'DHA Phase {_ph}', 'ur': PH_UR.get(_ph, 'ڈیفنس'), 'x': round(_c.x, 1), 'z': round(_c.y, 1)})
log('area polygons', len(areas), 'area points', len(area_pts))

# ---------- land use, water ----------
luT, luG = read('land_use', ['class', 'subtype', 'names', 'geometry'])
GREEN = {'park', 'garden', 'grass', 'zoo', 'meadow', 'recreation_ground', 'golf_course', 'playground', 'flowerbed', 'theme_park', 'species_management_area'}
land = []  # (type, polygon) 1 green 2 cemetery 3 pitch 4 water 5 paved 6 sand
for c, s, g in zip(luT.column('class').to_pylist(), luT.column('subtype').to_pylist(), luG):
    tp_ = 1 if c in GREEN else 2 if c in ('cemetery', 'grave_yard') else 3 if c in ('pitch', 'stadium', 'track') else 5 if c == 'pedestrian' else 0
    if not tp_: continue
    land.append((tp_, g))
wT, wG = read('water', ['class', 'subtype', 'geometry'])
for c, s, g in zip(wT.column('class').to_pylist(), wT.column('subtype').to_pylist(), wG):
    if g.geom_type in ('Polygon', 'MultiPolygon'):
        if s == 'human_made': continue
        land.append((4, g))
    elif g.geom_type in ('LineString', 'MultiLineString'):
        if c == 'canal': land.append((4, g.buffer(13, cap_style='flat'))); land.append((1, g.buffer(30, cap_style='flat').difference(g.buffer(13))))
        elif c == 'drain': land.append((4, g.buffer(3, cap_style='flat')))
lpolys = []
for t_, g in land:
    g = g.intersection(AREA)
    for p in (g.geoms if hasattr(g, 'geoms') else [g]):
        if p.geom_type != 'Polygon' or p.area < 30: continue
        p = p.simplify(0.8, preserve_topology=True)
        if p.geom_type != 'Polygon': continue
        co = np.array(p.exterior.coords)[:-1]
        if len(co) < 3: continue
        holes = [np.array(h.coords)[:-1] for h in p.interiors if Polygon(h).area > 60]
        lpolys.append((t_, co, holes))
log('land polygons', len(lpolys))

# ---------- trees ----------
lnT, lnG = read('land', ['class', 'geometry'])
bpoly = [r[2] for r in recs]; btree = STRtree(bpoly)
trees = []
for c, g in zip(lnT.column('class').to_pylist(), lnG):
    if c == 'tree' and g.geom_type == 'Point': trees.append((g.x, g.y, 1))
    elif c == 'tree_row' and g.geom_type == 'LineString':
        for d in np.arange(0, g.length, 9): q = g.interpolate(d); trees.append((q.x, q.y, 1))
    elif c in ('wood', 'forest') and g.geom_type == 'Polygon':
        minx, miny, maxx, maxy = g.bounds
        for k in range(int(min(g.area / 60, 6000))):
            q = (minx + rnd(f'w{len(trees)}', k) * (maxx - minx), miny + rnd(f'w{len(trees)}', k + 7) * (maxy - miny))
            if g.contains(Point(q)): trees.append((q[0], q[1], 1))
dens = {1: 140.0, 2: 260.0, 3: 0}
for k, (t_, co, holes) in enumerate(lpolys):
    if t_ not in (1, 2): continue
    g = Polygon(co, holes)
    n = int(min(g.area / dens[t_], 4000))
    minx, miny, maxx, maxy = g.bounds
    for j in range(n):
        q = (minx + rnd(f'l{k}', j) * (maxx - minx), miny + rnd(f'l{k}', j + 99991) * (maxy - miny))
        trees.append((q[0], q[1], 2 if t_ == 1 else 3, g))
lamps = []
for k, e in enumerate(edges):
    code = e[2]
    line = road_lines[k]; w = e[6]
    if line.length < 20: continue
    mid = line.interpolate(0.5, normalized=True)
    posh = POSH.contains(mid)
    if code > 4 and not (posh and code <= 6): continue
    old = shapely.contains_xy(WALLED, mid.x, mid.y)
    mall = MALL.contains(mid) if not MALL.is_empty else False
    step = 13 if mall else 15 if posh else 17
    keep_p = 0.9 if mall else 0.72 if posh else 0.55
    if code > 4: keep_p = 0.42
    for side in (-1, 1):
        off = line.offset_curve(side * (w / 2 + 2.3))
        if off.is_empty or off.geom_type != 'LineString': continue
        for d in np.arange(6, off.length - 6, step):
            if old or rnd(f'r{k}{side}', int(d)) > keep_p: continue
            q = off.interpolate(d); trees.append((q.x, q.y, 4))
    if code > 4: continue
    def lamp_at(q):
        r = line.interpolate(line.project(q)); lamps.append((q.x, q.y, math.atan2(r.x - q.x, r.y - q.y)))
    off = line.offset_curve(w / 2 + 0.9)
    if not off.is_empty and off.geom_type == 'LineString':
        for j, d in enumerate(np.arange(10, off.length - 8, 32)): lamp_at(off.interpolate(d))
    off2 = line.offset_curve(-(w / 2 + 0.9))
    if code <= 3 and not off2.is_empty and off2.geom_type == 'LineString':
        for d in np.arange(26, off2.length - 8, 32): lamp_at(off2.interpolate(d))
def clear(pts, rad):
    if not pts: return np.zeros(0, bool)
    pp = shapely.points(np.array([(p[0], p[1]) for p in pts]))
    ok = shapely.contains_xy(AREA, shapely.get_x(pp), shapely.get_y(pp))
    bi, _ = btree.query(shapely.buffer(pp, rad), predicate='intersects'); ok[np.unique(bi)] = False
    ni, nd = rtree.query_nearest(pp, max_distance=30, return_distance=True, all_matches=False)
    for (a, r), dd in zip(ni.T, nd):
        if road_c[r] != 10 and dd < road_w[r] / 2 + 0.6: ok[a] = False
        if road_c[r] == 10 and dd < 4: ok[a] = False
    return ok
okT = clear(trees, 1.2)
trees = [t for t, ok in zip(trees, okT) if ok and (len(t) < 4 or t[3].contains(Point(t[0], t[1])))]
okL = clear(lamps, 0.4); lamps = [l for l, ok in zip(lamps, okL) if ok]
log('trees', len(trees), 'lamps', len(lamps))

iT, iG = read('infrastructure', ['class', 'geometry'])
signals = [(g.x, g.y) for c, g in zip(iT.column('class').to_pylist(), iG) if c == 'traffic_signals' and g.geom_type == 'Point' and AREA.contains(g)]

# ---------- write tiles ----------
TT = collections.defaultdict(list); TL = collections.defaultdict(list); TS_ = collections.defaultdict(list)
for t in trees: TT[tile_of(t[0], t[1])].append(t)
for l in lamps: TL[tile_of(l[0], l[1])].append(l)
for s in sign_rows: TS_[tile_of(s[0], s[1])].append(s)
all_tiles = sorted(set(TB) | set(TT) | set(TL) | set(TS_))
tile_sizes = {}
for t in all_tiles:
    o = np.array(tile_origin(t)); out = {'t': list(t), 'o': [round(float(o[0]), 1), round(float(o[1]), 1)], 'q': QT}
    if t in TB:
        T = TB[t]; xy = np.concatenate(T['xy']); fr = np.concatenate(T['fr']).astype(np.uint8)
        out.update({'b_n': b64(np.array(T['n'], np.uint8)), 'b_xy': b64(qt(xy, o).reshape(-1)),
                    'b_fr': b64(np.pad(fr, (0, (-len(fr)) % 4)).reshape(-1, 4) @ np.array([1, 4, 16, 64], np.uint8)),
                    'b_h': b64(np.array(T['h'], np.uint8)), 'b_s': b64(np.array(T['s'], np.uint8)), 'b_hm': b64(np.array(T['hm'], np.uint8)), 'b_named': T['named']})
        if T['mzi']: out.update({'b_mzi': b64(np.array(T['mzi'], '<u4')), 'b_mzv': b64(np.array(T['mzv'], np.uint8))})
    if t in TT:
        tt = TT[t]; out['t_xy'] = b64(qt([(a[0], a[1]) for a in tt], o).reshape(-1)); out['t_k'] = b64(np.array([a[2] for a in tt], np.uint8))
    if t in TL:
        ll = TL[t]; out['lamps'] = b64(qt([(a[0], a[1]) for a in ll], o).reshape(-1)); out['lamp_a'] = b64((np.round(np.array([a[2] for a in ll]) / (2 * math.pi) * 256) % 256).astype(np.uint8))
    if t in TS_:
        SR = TS_[t]; names_out = []; nix = {}
        for r in SR:
            if r[6] not in nix: nix[r[6]] = len(names_out); names_out.append(r[6])
        out.update({'s_xy': b64(qt([(r[0], r[1]) for r in SR], o).reshape(-1)), 's_a': b64((np.round(np.array([r[2] for r in SR]) / (2 * math.pi) * 65536) % 65536).astype('<u2')),
                    's_w': b64(np.round(np.array([r[3] for r in SR]) * 10).astype(np.uint8)), 's_y': b64(np.round(np.array([r[4] for r in SR]) * 10).astype('<u2')),
                    's_h': b64(np.round(np.array([r[5] for r in SR]) * 10).astype(np.uint8)), 's_n': b64(np.array([nix[r[6]] for r in SR], '<u2')),
                    's_k': b64(np.array([r[7] for r in SR], np.uint8)), 's_names': names_out})
    s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f'{OUTDIR}/tiles/t_{t[0]}_{t[1]}.json', 'w').write(s); tile_sizes[f'{t[0]}_{t[1]}'] = len(s)
log('tiles written', len(all_tiles), 'largest', max(tile_sizes.values()) / 1e6, 'MB total', sum(tile_sizes.values()) / 1e6, 'MB')

# ---------- write core ----------
nxy = np.array(node_xy)
nq = q32(nxy)
e_k = []; dl = []
for e in edges:
    qa = q32(e[5]).astype(np.int64)
    qa[0] = nq[e[0]]; qa[-1] = nq[e[1]]
    d = np.diff(qa, axis=0, prepend=qa[:1])
    assert np.abs(d).max() < 32767
    dl.append(d.astype('<i2')); e_k.append(len(qa))
e_pts = np.concatenate(dl)
lt = np.array([t for t, _, _ in lpolys], np.uint8)
lk = []; lco = []
for _, co, holes in lpolys:
    rings = [co] + holes
    lk.append(len(rings))
    for r in rings: lco.append(r)
lrk = np.array([len(r) for r in lco], np.uint32); lco = np.concatenate(lco)
def zone_polys(g, z):
    out = []
    for q in (g.geoms if hasattr(g, 'geoms') else [g]):
        if q.geom_type != 'Polygon' or q.area < 20000: continue
        q = q.simplify(12)
        if q.geom_type == 'Polygon': out.append({'z': z, 'p': [[round(x), round(y)] for x, y in list(q.exterior.coords)[:-1]]})
    return out
zones = zone_polys(OLDZ, 0) + zone_polys(POSH, 2)
SPAWN = [('foodstreet', 'Badshahi Mosque & Food Street', 'بادشاہی مسجد', 'badshahi'), ('wazirkhan', 'Walled City · Wazir Khan', 'اندرون شہر', 'delhigate'),
         ('datadarbar', 'Data Darbar', 'داتا دربار', 'minar'), ('anarkali', 'Anarkali Bazaar', 'انارکلی', 'gpo'), ('mallroad', 'Mall Road · Charing Cross', 'مال روڈ', 'gpo'),
         ('station', 'Lahore Railway Station', 'ریلوے اسٹیشن', 'lakshmi'), ('shalimar', 'Shalimar Gardens', 'شالامار باغ', 'station'),
         ('liberty', 'Gulberg · Liberty Market', 'لبرٹی مارکیٹ', 'hafeez'), ('mmalam', 'Gulberg · M.M. Alam Road', 'ایم ایم عالم روڈ', 'liberty'),
         ('gaddafi', 'Gaddafi Stadium', 'قذافی اسٹیڈیم', 'kalma'), ('fortress', 'Cantt · Fortress Stadium', 'فورٹریس اسٹیڈیم', 'gymkhana'),
         ('airport', 'Allama Iqbal Airport', 'ایئرپورٹ', 'fortress'), ('modeltown', 'Model Town', 'ماڈل ٹاؤن', 'kalma'),
         ('yblock', 'DHA Phase 3 · Y Block', 'ڈیفنس وائی بلاک', 'packages'), ('dha5', 'DHA Phase 5', 'ڈیفنس فیز 5', 'dolmen'), ('dha6', 'DHA Phase 6', 'ڈیفنس فیز 6', 'raya'),
         ('dha7', 'DHA Phase 7', 'ڈیفنس فیز 7', 'raya'), ('packages', 'Packages Mall', 'پیکجز مال', 'yblock')]
spawns = [{'k': k, 'en': en, 'ur': ur, 'x': round(LMX[k][0], 1), 'z': round(LMX[k][1], 1), 'lx': round(LMX[l][0], 1), 'lz': round(LMX[l][1], 1)} for k, en, ur, l in SPAWN if k in LMX]
dests = {k: [round(v[0], 1), round(v[1], 1)] for k, v in LMX.items()}
core = {
    'v': 2, 'qc': QC, 'origin': [LON0, LAT0], 'bounds': [XMIN, ZMIN, XMAX, ZMAX], 'ch': CH, 'ts': TS, 'tiles': sorted(tile_sizes),
    'nodes': b64(nq.reshape(-1)),
    'e_a': b64(np.array([e[0] for e in edges], '<u4')), 'e_b': b64(np.array([e[1] for e in edges], '<u4')),
    'e_c': b64(np.array([e[2] for e in edges], np.uint8)), 'e_f': b64(np.array([e[3] for e in edges], np.uint8)),
    'e_n': b64(np.array([e[4] for e in edges], '<u2')), 'e_w': b64(np.round(np.array([e[6] for e in edges]) * 4).astype(np.uint8)),
    'e_k': b64(np.array(e_k, '<u2')), 'e_d': b64(e_pts.reshape(-1)), 'road_names': road_names,
    'areas': areas, 'area_pts': area_pts, 'zones': zones, 'spawns': spawns,
    'l_t': b64(lt), 'l_k': b64(np.array(lk, np.uint8)), 'l_rk': b64(lrk), 'l_xy': b64(q32(lco).reshape(-1)),
    'signals': b64(q32(np.array(signals)).reshape(-1)) if signals else '', 'lm': dests, 'fuel': fuel_out, 'bus': bus_out,
    'rects': {k: [[round(x, 1), round(z, 1)] for x, z in list(r.exterior.coords)[:4]] for k, r in RECTS.items()}, 'fort_walls': [[[round(x, 1), round(z, 1)] for x, z in w] for w in fort_walls],
    'walled': [[round(x, 1), round(z, 1)] for x, z in list(WALLED.exterior.coords)[:-1]],
    'attribution': 'Map data: OpenStreetMap contributors (ODbL), Overture Maps Foundation; building footprints include Google Open Buildings (CC BY 4.0) and Microsoft Global ML Building Footprints (ODbL); heights from Google Open Buildings 2.5D Temporal (CC BY 4.0).',
}
s = json.dumps(core, separators=(',', ':'), ensure_ascii=False)
open(f'{OUTDIR}/lahore-core.json', 'w').write(s)
log('wrote core', len(s) / 1e6, 'MB')
for k, v in core.items():
    sz = len(json.dumps(v, ensure_ascii=False))
    if sz > 20000: print(f'  {k}: {sz / 1e3:.0f} KB', file=sys.stderr)
