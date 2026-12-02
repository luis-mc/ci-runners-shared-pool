import sys
from PIL import Image
import numpy as np
def load(p): return np.asarray(Image.open(p).convert('RGB')).astype(int)
def share(a,b,thr=40):
    h=max(a.shape[0],b.shape[0]); w=max(a.shape[1],b.shape[1])
    def pad(x):
        o=np.zeros((h,w,3),int); o[:x.shape[0],:x.shape[1]]=x; return o
    d=np.abs(pad(a)-pad(b)).max(axis=2)
    h8,w8=h//8*8,w//8*8
    c=d[:h8,:w8].reshape(h8//8,8,w8//8,8).max(axis=(1,3))>thr
    return c.mean()
for r in sys.argv[2:]:
    print(r, round(share(load(f'{sys.argv[1]}/{r}-proto.png'),load(f'{sys.argv[1]}/{r}-app.png')),3))
