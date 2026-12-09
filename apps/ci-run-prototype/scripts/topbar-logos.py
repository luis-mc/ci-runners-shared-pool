#!/usr/bin/env python3
"""LOOK258: writes src/themes-css/themes/topbar-logos.css, the CRSP wordmark of each layout as a data-URI SVG mask
(custom properties). The marks are drawn shapes, never text, so no stylesheet puts letters on screen; the colour comes
from the scheme's tokens (the mask's alpha cuts a token-coloured background). Run: python3 scripts/topbar-logos.py && pnpm exec prettier --write src/themes-css/themes/topbar-logos.css"""
from pathlib import Path
from urllib.parse import quote

GLYPHS = {
    'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
}
WORD = 'CRSP'
U = 10  # one pixel of the 5x7 font


def cells():
    """(col, row, lit) for every cell of the word's grid, letters 6 columns apart."""
    for i, ch in enumerate(WORD):
        for r, line in enumerate(GLYPHS[ch]):
            for c, v in enumerate(line):
                yield i * 6 + c, r, v == '#'


COLS, ROWS = len(WORD) * 6 - 1, 7


def svg(w, h, body):
    s = f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {w} {h}'>{body}</svg>"
    return 'url("data:image/svg+xml,' + quote(s, safe=" =:/'(),.-") + '")'


def blocks(gap=1):
    rects = ''.join(
        f"<rect x='{c*U}' y='{r*U}' width='{U-gap}' height='{U-gap}'/>" for c, r, on in cells() if on
    )
    return svg(COLS * U, ROWS * U, rects)


def scan():
    # amber CRT: each pixel cut by a scan line, and a soft bloom behind
    lit = ''.join(f"<rect x='{c*U}' y='{r*U+6}' width='{U}' height='8'/>" for c, r, on in cells() if on)
    lit2 = ''.join(f"<rect x='{c*U}' y='{r*U+6}' width='{U}' height='10'/>" for c, r, on in cells() if on)
    return svg(
        COLS * U + 12,
        ROWS * U + 12,
        "<filter id='b' x='-20%' y='-40%' width='140%' height='180%'><feGaussianBlur stdDeviation='2.2'/></filter>"
        f"<g transform='translate(6 0)'><g opacity='.6' filter='url(#b)'>{lit2}</g>{lit}</g>",
    )


def leds():
    dots = ''.join(
        f"<circle cx='{c*U+5}' cy='{r*U+5}' r='4' opacity='{1 if on else .16}'/>" for c, r, on in cells()
    )
    return svg(COLS * U, ROWS * U, dots)


def flaps():
    # split-flap tiles: one tile per letter, the letter cut out, the split line across the middle
    tw, th = 7 * U, 9 * U
    tiles = ''.join(f"<rect x='{i*(tw+U)}' y='0' width='{tw}' height='{th}' rx='6' fill='white'/>" for i in range(len(WORD)))
    holes = ''
    for i, ch in enumerate(WORD):
        for r, line in enumerate(GLYPHS[ch]):
            for c, v in enumerate(line):
                if v == '#':
                    holes += f"<rect x='{i*(tw+U)+U+c*U}' y='{U+r*U}' width='{U}' height='{U}'/>"
    split = f"<rect x='0' y='{th/2-1.5}' width='{len(WORD)*(tw+U)}' height='3'/>"
    w = len(WORD) * (tw + U) - U
    return svg(
        w,
        th,
        f"<mask id='m'>{tiles}<g fill='black'>{holes}{split}</g></mask><rect width='{w}' height='{th}' mask='url(#m)'/>",
    )


TUBES = {
    'C': 'M26 8Q22 3 15 3Q4 3 4 20Q4 37 15 37Q22 37 26 32',
    'R': 'M5 37V3H17Q26 3 26 12Q26 21 17 21H5M15 21L26 37',
    'S': 'M25 8Q22 3 15 3Q5 3 5 11Q5 18 15 20Q25 22 25 29Q25 37 15 37Q7 37 4 32',
    'P': 'M5 37V3H17Q26 3 26 12Q26 21 17 21H5',
}


def tubes():
    d = ''.join(f"<path transform='translate({6+i*34} 4)' d='{TUBES[ch]}'/>" for i, ch in enumerate(WORD))
    g = "fill='none' stroke='black' stroke-linecap='round' stroke-linejoin='round'"
    return svg(
        6 + len(WORD) * 34 + 4,
        48,
        "<filter id='g' x='-10%' y='-30%' width='120%' height='160%'><feGaussianBlur stdDeviation='2.2'/></filter>"
        f"<g {g} stroke-width='9' opacity='.55' filter='url(#g)'>{d}</g><g {g} stroke-width='4.5'>{d}</g>",
    )


def prompt():
    # the shell's chevron, then the word in blocks
    chev = "<path d='M0 10L18 35L0 60' fill='none' stroke='black' stroke-width='9' stroke-linejoin='miter'/>"
    rects = ''.join(
        f"<rect x='{36+c*U}' y='{r*U}' width='{U-1}' height='{U-1}'/>" for c, r, on in cells() if on
    )
    return svg(36 + COLS * U, ROWS * U, chev + rects)


def sheet_cells():
    # spreadsheet cells: the word's cells filled, the grid lines faint around them
    pad = 1
    w, h = (COLS + 2 * pad) * U, (ROWS + 2 * pad) * U
    lines = ''.join(f"<rect x='{x*U}' y='0' width='1' height='{h}'/>" for x in range(COLS + 2 * pad + 1))
    lines += ''.join(f"<rect x='0' y='{y*U}' width='{w}' height='1'/>" for y in range(ROWS + 2 * pad + 1))
    fill = ''.join(
        f"<rect x='{(c+pad)*U+1}' y='{(r+pad)*U+1}' width='{U-1}' height='{U-1}'/>" for c, r, on in cells() if on
    )
    return svg(w + 1, h + 1, f"<g opacity='.35'>{lines}</g>{fill}")


OUT = Path(__file__).resolve().parent.parent / 'src/themes-css/themes/topbar-logos.css'
marks = {
    'blocks': (blocks(), COLS / ROWS),
    'scan': (scan(), (COLS * U + 12) / (ROWS * U + 12)),
    'leds': (leds(), COLS / ROWS),
    'flaps': (flaps(), (len(WORD) * 80 - 10) / 90),
    'tubes': (tubes(), (6 + len(WORD) * 34 + 4) / 48),
    'prompt': (prompt(), (36 + COLS * U) / (ROWS * U)),
    'cells': (sheet_cells(), ((COLS + 2) * U + 1) / ((ROWS + 2) * U + 1)),
}
css = [
    '/* GENERATED by scripts/topbar-logos.py (LOOK258): the CRSP wordmarks as SVG masks, one per drawing style, and',
    '   each one\'s width:height ratio. Shapes only, no text; the colour is the background the mask cuts. */',
    ':root {',
]
for k, (url, ratio) in marks.items():
    css.append(f'  --tc-logo-{k}: {url};')
    css.append(f'  --tc-logo-{k}-ratio: {ratio:.4f};')
css.append('}')
OUT.write_text('\n'.join(css) + '\n')
print(OUT)
