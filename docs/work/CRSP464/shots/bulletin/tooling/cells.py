#!/usr/bin/env python3
"""cells.py DIR NAME-WIDTH: share of 8x8 cells (full page, shorter image padded) whose mean colour differs >19%."""
import sys
import numpy as np
from PIL import Image
d, n = sys.argv[1], sys.argv[2]
a = Image.open(f"{d}/{n}-proto.png").convert("RGB")
b = Image.open(f"{d}/{n}-app.png").convert("RGB")
w = max(a.width, b.width); h = max(a.height, b.height)
def pad(i):
    c = Image.new("RGB", (w, h), (0, 0, 0)); c.paste(i, (0, 0)); return np.asarray(c, dtype=np.float32)
A, B = pad(a), pad(b)
H, W = h // 8 * 8, w // 8 * 8
A, B = A[:H, :W], B[:H, :W]
d_ = np.abs(A - B).max(axis=2) > 0.19 * 255
cells = d_.reshape(H // 8, 8, W // 8, 8).any(axis=(1, 3))
print(f"{n} cells {cells.mean():.3f} (proto {a.width}x{a.height}, app {b.width}x{b.height})")
if len(sys.argv) > 3:
    m = np.kron(cells, np.ones((8, 8), dtype=bool))
    out = (A[:H, :W] * 0.35).astype(np.uint8)
    out[m] = [255, 0, 0]
    Image.fromarray(out).save(sys.argv[3])
