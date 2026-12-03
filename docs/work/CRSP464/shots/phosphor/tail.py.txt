import sys
from PIL import Image
import numpy as np
for n in sys.argv[2:]:
  for k in ('proto','app'):
    a=np.asarray(Image.open(f'{sys.argv[1]}/{n}-{k}.png').convert('RGB')).astype(int)
    bg=a[-1,-1]; rows=np.where((np.abs(a-bg).max(axis=2)>12).any(axis=1))[0]
    print(n,k,'h',a.shape[0],'last content row',rows[-1],'tail',a.shape[0]-rows[-1])
