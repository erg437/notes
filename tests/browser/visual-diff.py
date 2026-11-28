"""Compares two folders of screenshots made by screens.mjs and reports the share of pixels that differ.
Usage: python3 visual-diff.py <before-dir> <after-dir> [<diff-dir>]"""
import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1], sys.argv[2]; d = sys.argv[3] if len(sys.argv) > 3 else None
if d: os.makedirs(d, exist_ok=True)
worst = 0
for n in sorted(os.listdir(a)):
    if not n.endswith('.png') or not os.path.exists(os.path.join(b, n)): print(f'{n:40} missing after'); continue
    x, y = Image.open(os.path.join(a, n)).convert('RGB'), Image.open(os.path.join(b, n)).convert('RGB')
    if x.size != y.size: print(f'{n:40} size {x.size} -> {y.size}'); worst = 100; continue
    diff = ImageChops.difference(x, y).convert('L').point(lambda v: 255 if v > 24 else 0)
    share = 100 * sum(diff.histogram()[255:]) / (x.size[0] * x.size[1]); worst = max(worst, share)
    print(f'{n:40} {share:6.2f}% {"SAME" if share < 0.05 else "DIFFERENT"}')
    if d and share >= 0.05: Image.composite(Image.new('RGB', x.size, '#f0f'), y, diff).save(os.path.join(d, n))
print(f'worst {worst:.2f}%')
