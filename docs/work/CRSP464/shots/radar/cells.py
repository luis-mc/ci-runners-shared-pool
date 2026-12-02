#!/usr/bin/env python3
"""Share of differing 8x8 cells between proto and app full-page PNGs. Shorter page padded with its bottom colour (counts as differing vs content)."""
import sys, os
from PIL import Image, ImageChops
import numpy as np
def share(pa, pb, thr=24):
    a=Image.open(pa).convert('RGB'); b=Image.open(pb).convert('RGB')
    w=max(a.width,b.width); h=max(a.height,b.height)
    def pad(im):
        f=Image.new('RGB',(w,h),(0,0,0)); f.paste(im,(0,0)); return f
    A=np.asarray(pad(a),dtype=np.int16); B=np.asarray(pad(b),dtype=np.int16)
    d=np.abs(A-B).max(axis=2)
    H=h//8*8; W=w//8*8
    d=d[:H,:W].reshape(H//8,8,W//8,8).max(axis=(1,3))
    return float((d>thr).mean()), (a.height,b.height)
if __name__=='__main__':
    out=sys.argv[1]; routes=sys.argv[2].split(',')
    for r in routes:
        for w in (1300,393):
            p=f'{out}/{r}-{w}-proto.png'; q=f'{out}/{r}-{w}-app.png'
            if os.path.exists(p) and os.path.exists(q):
                s,hh=share(p,q); lim=0.10 if w==1300 else 0.16
                print(f'{r}-{w}: {s:.3f} (limit {lim}) heights proto/app {hh} {"ok" if s<=lim else "FAIL"}')
