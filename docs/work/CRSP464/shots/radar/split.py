import sys
from PIL import Image
S=sys.argv[1]
for n in sys.argv[2:]:
  im=Image.open(f'{S}/out/{n}.png');w,h=im.size;print(n,im.size)
  for i in range(0,h,1300):
    im.crop((0,i,w,min(h,i+1300))).save(f'{S}/v/{n}_{i//1300}.png')
