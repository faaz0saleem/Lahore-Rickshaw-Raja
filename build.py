"""Build index.html from the game sources in src/.

The game is one page: every src/*.html file in name order, then every src/*.js file in name order
inside a single <script type="module">, wrapped in the same small document shell (doctype, charset,
viewport) that the published v11 page has. three.js is not bundled: the page loads three@0.160.0
from the jsDelivr CDN through the import map in src/01-importmap.html.

    python3 build.py            # writes index.html next to this file

Built from the v12 sources, the output is byte-identical to the published v12 index.html
(sha256 940367576083c3af6e32cef6a7962c47e792f4ddff00cc32174db0a5033d5a9e). The v11 sources (commit c390818)
build the published v11 page (sha256 4ad6db01adc6392907fbea78c400e6cbea299a9b1dbd1e535749d7199dd7241f).
"""
import glob
import hashlib
import os

SHELL_START = '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"><style>:root{color-scheme:light;box-sizing:border-box;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}html{scroll-padding-top:env(safe-area-inset-top,0px)}body{margin:0;padding:0;font:14px -apple-system,BlinkMacSystemFont,sans-serif;background:#fff;color:#000}img{max-width:100%}[hidden]:not([hidden=until-found i]){display:none!important}</style></head><body>\n'
SHELL_END = '\n</body></html>'

d = os.path.dirname(os.path.abspath(__file__))
src = sorted(glob.glob(os.path.join(d, 'src', '*')))
html = ''.join(open(f, encoding='utf-8').read() for f in src if f.endswith('.html'))
js = ''.join(open(f, encoding='utf-8').read() for f in src if f.endswith('.js'))
out = (SHELL_START + html + '<script type="module">' + js + '</script>\n' + SHELL_END).encode('utf-8')
with open(os.path.join(d, 'index.html'), 'wb') as f:
    f.write(out)
print('built index.html:', len(out), 'bytes from', len(src), 'files, sha256', hashlib.sha256(out).hexdigest())
