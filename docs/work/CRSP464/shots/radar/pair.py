# Side-by-side pair and a coarse pixel difference: both shots scaled to 1/10 width and blurred, so text and
# numbers (layout-neutral data) wash out and only arrangement, decoration and colour count.
import sys
from PIL import Image, ImageChops, ImageFilter, ImageStat
proto, app, out = sys.argv[1:4]
a, b = Image.open(proto).convert('RGB'), Image.open(app).convert('RGB')
h = max(a.height, b.height)
pair = Image.new('RGB', (a.width + b.width + 20, h), (128, 128, 128))
pair.paste(a, (0, 0)); pair.paste(b, (a.width + 20, 0)); pair.save(out)
w = max(8, a.width // 10)
def small(im, hh):
    return im.crop((0, 0, im.width, hh)).resize((w, max(1, hh * w // im.width))).filter(ImageFilter.GaussianBlur(2))
hh = min(a.height, b.height)
d = ImageChops.difference(small(a, hh), small(b, hh)).convert('L')
print(f'{out}: diff {ImageStat.Stat(d).mean[0] / 255 * 100:.1f}% (heights {a.height} vs {b.height})')
