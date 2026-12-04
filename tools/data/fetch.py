import sys, time, pyarrow.parquet as pq
from overturemaps import core
t, out = sys.argv[1], sys.argv[2]
bbox = tuple(float(v) for v in sys.argv[3].split(','))
t0 = time.time()
rdr = core.record_batch_reader(t, bbox=bbox, release='2026-11-18.0', stac=False)
tbl = rdr.read_all()
pq.write_table(tbl, out)
print(t, tbl.num_rows, 'rows', round(time.time() - t0, 1), 's', file=sys.stderr)
