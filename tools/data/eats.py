"""Real restaurants, cafes, fast food and tea spots from Overture places -> 'eats' in lahore-core.json:
[x, z, name, kind] in game coordinates (kind 0 restaurant, 1 fast food, 2 cafe/coffee, 3 juice/sweets/bakery, 4 dhaba/eatery)."""
import sys, json, re, math
import numpy as np, pyarrow.parquet as pq, shapely
from pyproj import Transformer
D, CORE = sys.argv[1], sys.argv[2]
LON0, LAT0 = 74.3305, 31.550
tr = Transformer.from_crs('EPSG:4326', f'+proj=tmerc +lat_0={LAT0} +lon_0={LON0} +k=1 +x_0=0 +y_0=0 +ellps=WGS84 +units=m', always_xy=True)
core = json.load(open(CORE)); XMIN, ZMIN, XMAX, ZMAX = core['bounds']
t = pq.read_table(f'{D}/place.parquet', columns=['names', 'basic_category', 'confidence', 'operating_status', 'geometry'])
G = shapely.from_wkb(t.column('geometry').to_numpy(zero_copy_only=False))
KIND = {'restaurant': 0, 'fast_food_restaurant': 1, 'cafe': 2, 'coffee_shop': 2, 'smoothie_juice_bar': 3, 'casual_eatery': 4, 'food_truck_stand': 4, 'food_service': 4, 'food_and_drink': 4}
OK = re.compile(r"^[A-Za-z0-9À-ɏ؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿\s\.\,\&\-\'\(\)\/\+\#\:\!\@’‘\"]+$")
out, seen = [], set()
for nm, cat, cf, st, g in zip(t.column('names').to_pylist(), t.column('basic_category').to_pylist(), t.column('confidence').to_pylist(), t.column('operating_status').to_pylist(), G):
    if cat not in KIND or (cf or 0) < .42 or st in ('permanently_closed', 'temporarily_closed') or g is None or g.geom_type != 'Point': continue
    name = ((nm or {}).get('primary') or '').strip()
    name = re.sub(r'\s+', ' ', re.sub(r'\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,3}\b', '', name)).strip(' ,-|')
    if len(name) < 3 or not OK.match(name): continue
    if len(name) > 34: name = name[:34].rsplit(' ', 1)[0]
    x, y = tr.transform(g.x, g.y); z = -y
    if not (XMIN < x < XMAX and ZMIN < z < ZMAX): continue
    k = (round(x / 20), round(z / 20), name.lower())
    if k in seen: continue
    seen.add(k); kind = KIND[cat]
    if re.search(r'juice|shake|ice cream|sweets|bakers|bakery|mithai|kulfi|falooda', name, re.I): kind = 3
    elif re.search(r'dhaba|chai|tea|paratha|nihari|siri paye|halwa puri|tikka|karahi', name, re.I) and kind == 0: kind = 4
    out.append([round(x, 1), round(z, 1), name, kind])
core['eats'] = out; json.dump(core, open(CORE, 'w'), separators=(',', ':'))
print('eats', len(out), {k: sum(1 for o in out if o[3] == k) for k in range(5)})
