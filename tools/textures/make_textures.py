"""Poly Haven originals (assets-src/textures/polyhaven, 1k JPGs) -> the game's tex/*.jpg.
Originals came from https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/<id>/<id>_diff_1k.jpg
(asphalt_02_nor is <id>_nor_gl_1k.jpg). Needs Pillow:  python3 tools/textures/make_textures.py"""
import os
from PIL import Image
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
D, O = os.path.join(ROOT, 'assets-src', 'textures', 'polyhaven'), os.path.join(ROOT, 'tex')
PACK = {'brick_old': 'medieval_red_brick', 'brick_red': 'red_brick', 'plaster_clean': 'white_plaster_02', 'plaster_stain': 'concrete_wall_003',
        'plaster_peel': 'cracked_concrete_wall', 'plaster_beige': 'plastered_wall', 'stone_clad': 'rustic_stone_wall_02', 'stone_block': 'sandstone_blocks_05',
        'wood_slat': 'synthetic_wood', 'marble': 'marble_01', 'concrete': 'concrete_floor_02', 'roof': 'gravel_concrete', 'asphalt': 'asphalt_02',
        'asphalt_n': 'asphalt_02_nor', 'dirt': 'brown_mud_dry', 'grass': 'aerial_grass_rock', 'sand': 'gravelly_sand', 'tiles': 'large_floor_tiles_02'}
os.makedirs(O, exist_ok=True)
for k, src in PACK.items():
    im = Image.open(os.path.join(D, src + '.jpg')).convert('RGB')
    size = 1024 if k in ('asphalt', 'asphalt_n') else 512
    im.resize((size, size), Image.LANCZOS).save(os.path.join(O, k + '.jpg'), quality=88 if k == 'asphalt_n' else 84, optimize=True, progressive=False)
print('wrote', len(PACK), 'textures to tex/')
