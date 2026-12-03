import sys
from PIL import Image
import numpy as np
def load(p,H,W):
    a=np.asarray(Image.open(p).convert('RGB'),dtype=np.int16)
    out=np.zeros((H,W,3),dtype=np.int16); h=min(H,a.shape[0]); w=min(W,a.shape[1]); out[:h,:w]=a[:h,:w]; return out
def share(d,n):
    p=load(f'{d}/{n}-proto.png',10**5,1)  if False else None
    ia=Image.open(f'{d}/{n}-proto.png'); ib=Image.open(f'{d}/{n}-app.png')
    H=max(ia.height,ib.height); W=max(ia.width,ib.width); H-=H%8; W-=W%8
    a=load(f'{d}/{n}-proto.png',H,W); b=load(f'{d}/{n}-app.png',H,W)
    diff=(np.abs(a-b).max(axis=2)>0.19*255)
    c=diff.reshape(H//8,8,W//8,8).sum(axis=(1,3))>=8
    return c.mean(), ia.height, ib.height
for n in sys.argv[2:]:
    s,h1,h2=share(sys.argv[1],n); print(f'{n} {s:.3f} protoH={h1} appH={h2}')
