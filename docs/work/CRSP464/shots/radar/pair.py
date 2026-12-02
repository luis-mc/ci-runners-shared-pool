#!/usr/bin/env python3
"""Pair harness for the Radar port (CRSP508): side-by-side image, per-region layout score, drift check.

Why not a blurred whole-page mean: a wrong page scored 3.4 % against the prototype and two different prototype pages
2.9 % against each other, so the mean says nothing. This compares the layout SKELETON, per kind and per band:

  skeleton   boxes of headings, tables, rows, controls, graphics, landmarks and text runs, read from the DOM at shot time
             (<name>.json from skeleton-eval.js), drawn on a grid 32 cells wide (x and y scaled by the page width, so
             393 and 1300 px use the same grid), one layer per kind. Distance per kind = 1 - sum(min) / sum(max) of the
             coverage (weighted Jaccard), averaged over the kinds either page has. 0 % = same arrangement, 100 % = none.
  band       the same distance per band of 8 grid rows (a quarter of the page width tall), all kinds together: tells
             WHERE the page differs. `worst` is the worst band.
  colour     colour histogram (64 bins) per band, half the L1 distance, mean over bands; `off` is the worst band. Shown, not
             gated: calibration showed it cannot tell a right page from a wrong one (all pages are dark with a green accent).
  height     the shorter page height over the taller.

Words and numbers do not count, except where they change the size of a box (a wrapped line makes a taller box).

Commands:
  pair.py pair PROTO.png APP.png OUT.png     side-by-side image only
  pair.py score DIR [--routes=a,b]            write <route>-<width>-pair.png and scores.json, print a table
  pair.py check DIR [--routes=a,b]            score, then exit 1 when a route is over the thresholds of thresholds.json
  pair.py calibrate DIR                       from prototype-only shots (self variants and other routes) write thresholds.json
"""
import json
import math
import os
import sys
from itertools import combinations

from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
COLS = 24
BLUR = 0.8  # blur radius in cells: a box moved by under a cell still counts as nearly in place
SUB = 4  # sub-samples per cell when drawing boxes
KINDS = ['head', 'table', 'row', 'control', 'graphic', 'land', 'text']
BAND = 8
OFF = 0.15


def load_json(p):
    with open(p) as f:
        return json.load(f)


def layers(sk):
    """kind -> flat list of coverage (0..1) per cell, rows x COLS; plus the row count."""
    scale = COLS / max(1, sk['w'])
    rows = max(1, math.ceil(sk['h'] * scale))
    out = {}
    for k in KINDS:
        im = Image.new('L', (COLS * SUB, rows * SUB), 0)
        d = ImageDraw.Draw(im)
        for it in sk['items']:
            if it['k'] != k:
                continue
            x0, y0 = it['x'] * scale * SUB, it['y'] * scale * SUB
            x1, y1 = (it['x'] + it['w']) * scale * SUB, (it['y'] + it['h']) * scale * SUB
            d.rectangle([x0, y0, max(x0, x1 - 1), max(y0, y1 - 1)], fill=255)
        im = im.filter(ImageFilter.GaussianBlur(SUB * BLUR))
        small = im.resize((COLS, rows), Image.BOX)
        out[k] = [v / 255 for v in small.tobytes()]
    return out, rows


def pad(cells, rows, to):
    return cells + [0.0] * (COLS * (to - rows))


def wj(a, b):
    num = sum(min(x, y) for x, y in zip(a, b))
    den = sum(max(x, y) for x, y in zip(a, b))
    return None if den == 0 else 1 - num / den


def skeleton_score(ska, skb):
    la, ra = layers(ska)
    lb, rb = layers(skb)
    rows = max(ra, rb)
    per, merged_a, merged_b = {}, [0.0] * (COLS * rows), [0.0] * (COLS * rows)
    for k in KINDS:
        a, b = pad(la[k], ra, rows), pad(lb[k], rb, rows)
        d = wj(a, b)
        if d is not None:
            per[k] = d
        merged_a = [max(x, y) for x, y in zip(merged_a, a)]
        merged_b = [max(x, y) for x, y in zip(merged_b, b)]
    bands = []
    for r0 in range(0, rows, BAND):
        sl = slice(r0 * COLS, min(rows, r0 + BAND) * COLS)
        d = wj(merged_a[sl], merged_b[sl])
        bands.append(0.0 if d is None else d)
    skel = sum(per.values()) / len(per) if per else 0.0
    return skel, per, bands, (ra, rb)


def band_hists(path, rows):
    """Colour histogram (4 levels a channel, 64 bins) of each band of BAND grid rows; pages are padded with their bottom colour."""
    im = Image.open(path).convert('RGB')
    cell = im.width / COLS
    need = math.ceil(rows * cell)
    if im.height < need:
        full = Image.new('RGB', (im.width, need), im.getpixel((0, im.height - 1)))
        full.paste(im, (0, 0))
        im = full
    out = []
    for r0 in range(0, rows, BAND):
        top, bot = int(r0 * cell), min(need, int((r0 + BAND) * cell))
        q = im.crop((0, top, im.width, bot)).point(lambda v: v // 64)
        h = {}
        px = q.tobytes()
        for i in range(0, len(px), 3):
            key = px[i] * 16 + px[i + 1] * 4 + px[i + 2]
            h[key] = h.get(key, 0) + 1
        n = max(1, sum(h.values()))
        out.append({k: v / n for k, v in h.items()})
    return out


def colour_score(pa, pb, ra, rb):
    rows = max(ra, rb)
    ha, hb = band_hists(pa, rows), band_hists(pb, rows)
    ds = []
    for x, y in zip(ha, hb):
        keys = set(x) | set(y)
        ds.append(sum(abs(x.get(k, 0) - y.get(k, 0)) for k in keys) / 2)
    return sum(ds) / len(ds), max(ds)


def metrics(proto_png, proto_json, app_png, app_json):
    ska, skb = load_json(proto_json), load_json(app_json)
    skel, per, bands, (ra, rb) = skeleton_score(ska, skb)
    col, off = colour_score(proto_png, app_png, ra, rb)
    return {
        'skeleton': skel,
        'colour': col,
        'off': off,
        'height': min(ra, rb) / max(ra, rb),
        'worst_band': max(bands) if bands else 0.0,
        'bands': [round(b, 3) for b in bands],
        'kinds': {k: round(v, 3) for k, v in per.items()},
    }


def side_by_side(proto, app, out):
    a, b = Image.open(proto).convert('RGB'), Image.open(app).convert('RGB')
    h = max(a.height, b.height)
    pair = Image.new('RGB', (a.width + b.width + 20, h), (128, 128, 128))
    pair.paste(a, (0, 0))
    pair.paste(b, (a.width + 20, 0))
    pair.save(out)


def routes_of(d, suffix_a='proto', suffix_b='app', only=None):
    found = {}
    for f in sorted(os.listdir(d)):
        if f.endswith(f'-{suffix_a}.png'):
            stem = f[: -len(f'-{suffix_a}.png')]
            route, _, width = stem.rpartition('-')
            if only and route not in only:
                continue
            if os.path.exists(os.path.join(d, f'{stem}-{suffix_b}.png')):
                found[(route, int(width))] = stem
    return found


def thresholds():
    p = os.path.join(HERE, 'thresholds.json')
    return load_json(p) if os.path.exists(p) else None


def opt(argv, name):
    for a in argv:
        if a.startswith(f'--{name}='):
            return a.split('=', 1)[1].split(',')
    return None


def pct(x):
    return f'{x * 100:5.1f}%'


def score(d, only):
    th = thresholds()
    res = {}
    for (route, width), stem in routes_of(d, only=only).items():
        p = lambda s, e: os.path.join(d, f'{stem}-{s}.{e}')  # noqa: E731
        if not (os.path.exists(p('proto', 'json')) and os.path.exists(p('app', 'json'))):
            continue
        m = metrics(p('proto', 'png'), p('proto', 'json'), p('app', 'png'), p('app', 'json'))
        side_by_side(p('proto', 'png'), p('app', 'png'), os.path.join(d, f'{stem}-pair.png'))
        m['pass'] = None
        if th and str(width) in th:
            t = th[str(width)]
            # Colour does not separate right from wrong pages (calibration says so), so it is shown, not gated.
            m['pass'] = m['skeleton'] <= t['skeleton'] and m['height'] >= t['height']
        res[f'{route}-{width}'] = m
    with open(os.path.join(d, 'scores.json'), 'w') as f:
        json.dump(res, f, indent=1)
    print(f'{"route-width":22} {"skeleton":>9} {"worst band":>10} {"colour":>8} {"off":>7} {"height":>7}  verdict')
    for k, m in res.items():
        v = {None: '-', True: 'ok', False: 'DRIFT'}[m['pass']]
        print(f'{k:22} {pct(m["skeleton"]):>9} {pct(m["worst_band"]):>10} {pct(m["colour"]):>8} {pct(m["off"]):>7} {pct(m["height"]):>7}  {v}')
    return res


def calibrate(d):
    """Prototype against itself (same route at a nearby width) and against its other routes."""
    variants = {1300: [1280, 1320], 393: [380, 406]}
    out = {}
    for width, alts in variants.items():
        selfs, others = [], []
        routes = sorted({r for (r, w) in routes_of(d, 'proto', 'proto').keys() if w == width})
        for r in routes:
            for alt in alts:
                a = os.path.join(d, f'{r}-{width}-proto')
                b = os.path.join(d, f'{r}-{alt}-proto')
                if os.path.exists(b + '.png'):
                    selfs.append((r, alt, metrics(a + '.png', a + '.json', b + '.png', b + '.json')))
        for r1, r2 in combinations(routes, 2):
            a = os.path.join(d, f'{r1}-{width}-proto')
            b = os.path.join(d, f'{r2}-{width}-proto')
            others.append((r1, r2, metrics(a + '.png', a + '.json', b + '.png', b + '.json')))
        t = {}
        for key in ['skeleton', 'colour', 'off']:
            s_max = max(m[key] for _, _, m in selfs)
            o_min = min(m[key] for *_, m in others)
            o_med = sorted(m[key] for *_, m in others)[len(others) // 2]
            # The worst the prototype scores against itself (same route, nearby width) plus 10 %.
            thr = s_max * 1.1
            t[f'{key}_other_pairs_under'] = sum(1 for *_, m in others if m[key] <= thr)
            t[key] = round(thr, 4)
            t[f'{key}_self_max'] = round(s_max, 4)
            t[f'{key}_other_min'] = round(o_min, 4)
            t[f'{key}_other_median'] = round(o_med, 4)
            t[f'{key}_separable'] = s_max < o_min
        t['height'] = round(min(m['height'] for _, _, m in selfs) * 0.95, 4)
        t['pairs_self'] = len(selfs)
        t['pairs_other'] = len(others)
        t['closest_other'] = sorted(((round(m['skeleton'], 3), r1, r2) for r1, r2, m in others))[:3]
        out[str(width)] = t
    with open(os.path.join(HERE, 'thresholds.json'), 'w') as f:
        json.dump(out, f, indent=1)
    print(json.dumps(out, indent=1))


def main():
    argv = sys.argv[1:]
    if not argv:
        print(__doc__)
        return 2
    cmd = argv[0]
    if cmd == 'pair':
        side_by_side(argv[1], argv[2], argv[3])
        return 0
    if cmd == 'calibrate':
        calibrate(argv[1])
        return 0
    if cmd in ('score', 'check'):
        res = score(argv[1], opt(argv, 'routes'))
        # The regions left out of the score (exempt.json, U.md rule 4), named per route as the shots found them.
        for k in sorted(res):
            for side in ('proto', 'app'):
                j = os.path.join(argv[1], f'{k}-{side}.json')
                if os.path.exists(j):
                    names = sorted({e['name'] for e in load_json(j).get('exempt', [])})
                    for n in names:
                        print(f'exempt {k} {side}: {n}')
        if cmd == 'check':
            if not thresholds():
                print('no thresholds.json: run calibrate first')
                return 2
            bad = [k for k, m in res.items() if m['pass'] is False]
            if bad:
                print(f'DRIFT over the threshold: {", ".join(bad)}')
                return 1
            if not res:
                print('no pairs to check')
                return 2
        return 0
    print(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main())
