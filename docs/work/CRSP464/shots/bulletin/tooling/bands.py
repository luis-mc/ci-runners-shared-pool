import sys
from PIL import Image
import numpy as np
n=sys.argv[2]; B=int(sys.argv[3]) if len(sys.argv)>3 else 200
a=np.asarray(Image.open(f'{sys.argv[1]}/{n}-proto.png').convert('RGB')).astype(int)
b=np.asarray(Image.open(f'{sys.argv[1]}/{n}-app.png').convert('RGB')).astype(int)
H=max(a.shape[0],b.shape[0]);W=a.shape[1]
def pad(x):
    o=np.zeros((H,W,3),int);o[:x.shape[0],:x.shape[1]]=x[:,:W];return o
d=(np.abs(pad(a)-pad(b)).max(axis=2)>0.19*255)
H8=H//8*8;W8=W//8*8
c=(d[:H8,:W8].reshape(H8//8,8,W8//8,8).sum(axis=(1,3))>=8)
per=B//8
for i in range(0,c.shape[0],per): print(i*8, '%.2f'%c[i:i+per].mean())
