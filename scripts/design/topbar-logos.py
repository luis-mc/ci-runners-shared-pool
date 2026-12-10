#!/usr/bin/env python3
"""LOOK258: writes packages/ui/src/layouts/topbar-logos.css, the CRSP wordmark of each layout as a data-URI SVG mask
(custom properties). The marks are drawn shapes, never text, so no stylesheet puts letters on screen; the colour comes
from the scheme's tokens (the mask's alpha cuts a token-coloured background). Run: python3 scripts/design/topbar-logos.py && pnpm exec prettier --write packages/ui/src/layouts/topbar-logos.css"""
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


# Bulletin's solid block-letter banner (the console's own FONT, 5 columns by 5 rows of 10 x 16 cells; its Frame is
# deleted in LOOK261, so the drawn shape is kept here as it was approved in the LOOK258 prototype).
BANNER = (
    'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 300 80\'%3E%3Cpath d=\'M10 0h10v16h-10zM20 0h10v16h-10zM30 0h10v16h-10zM40 0h10v16h-10zM50 0h10v16h-10zM80 0h10v16h-10zM90 0h10v16h-10zM100 0h10v16h-10zM110 0h10v16h-10zM120 0h10v16h-10zM130 0h10v16h-10zM170 0h10v16h-10zM180 0h10v16h-10zM190 0h10v16h-10zM200 0h10v16h-10zM210 0h10v16h-10zM240 0h10v16h-10zM250 0h10v16h-10zM260 0h10v16h-10zM270 0h10v16h-10zM280 0h10v16h-10zM290 0h10v16h-10zM0 16h10v16h-10zM10 16h10v16h-10zM80 16h10v16h-10zM90 16h10v16h-10zM120 16h10v16h-10zM130 16h10v16h-10zM160 16h10v16h-10zM170 16h10v16h-10zM240 16h10v16h-10zM250 16h10v16h-10zM280 16h10v16h-10zM290 16h10v16h-10zM0 32h10v16h-10zM10 32h10v16h-10zM80 32h10v16h-10zM90 32h10v16h-10zM100 32h10v16h-10zM110 32h10v16h-10zM120 32h10v16h-10zM130 32h10v16h-10zM170 32h10v16h-10zM180 32h10v16h-10zM190 32h10v16h-10zM200 32h10v16h-10zM240 32h10v16h-10zM250 32h10v16h-10zM260 32h10v16h-10zM270 32h10v16h-10zM280 32h10v16h-10zM290 32h10v16h-10zM0 48h10v16h-10zM10 48h10v16h-10zM80 48h10v16h-10zM90 48h10v16h-10zM110 48h10v16h-10zM120 48h10v16h-10zM200 48h10v16h-10zM210 48h10v16h-10zM240 48h10v16h-10zM250 48h10v16h-10zM10 64h10v16h-10zM20 64h10v16h-10zM30 64h10v16h-10zM40 64h10v16h-10zM50 64h10v16h-10zM80 64h10v16h-10zM90 64h10v16h-10zM120 64h10v16h-10zM130 64h10v16h-10zM160 64h10v16h-10zM170 64h10v16h-10zM180 64h10v16h-10zM190 64h10v16h-10zM200 64h10v16h-10zM240 64h10v16h-10zM250 64h10v16h-10z\'/%3E%3C/svg%3E")'
)

OUT = Path(__file__).resolve().parents[2] / 'packages/ui/src/layouts/topbar-logos.css'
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
    '/* GENERATED by scripts/design/topbar-logos.py (LOOK258): the CRSP wordmarks as SVG masks, one per drawing style, and',
    '   each one\'s width:height ratio. Shapes only, no text; the colour is the background the mask cuts. */',
    ':root {',
]
for k, (url, ratio) in marks.items():
    css.append(f'  --tc-logo-{k}: {url};')
    css.append(f'  --tc-logo-{k}-ratio: {ratio:.4f};')
css.append('  /* Bulletin: the console\'s block-letter banner (Frame.tsx FONT), solid cells */')
css.append(f'  --tb-logo-banner: {BANNER};')
css.append('}')
OUT.write_text('\n'.join(css) + '\n')
print(OUT)
