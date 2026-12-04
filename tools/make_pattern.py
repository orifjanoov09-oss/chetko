"""Фон «Созвездие»: редкая сеть узлов, связанных тонкими нитями — деньги, переходящие из рук в руки.
Один цвет (голубой лёд), ярче вверху, тает к низу, чтобы не мешать записям.
Запуск: python tools/make_pattern.py pattern.svg"""
import math
import sys

W, H = 400, 860
C = "#7dd3fc"

seed = 23
def rnd():
    global seed
    seed = seed * 16807 % 2147483647
    return seed / 2147483647

pts = [(rnd() * W, rnd() * H * 0.8) for _ in range(26)]
lim = 130 ** 2

lines, dots = [], []
for i, a in enumerate(pts):
    for b in pts[i + 1:]:
        if (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 < lim:
            lines.append(f'<path d="M{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}"/>')
for i, (x, y) in enumerate(pts):
    big = i % 4 == 0
    dots.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{2.6 if big else 1.4}"/>')
    if big:
        dots.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="8" fill="none" stroke="url(#g)" stroke-width=".8"/>')

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMin slice">
<defs>
<radialGradient id="g" gradientUnits="userSpaceOnUse" cx="{W/2}" cy="40" r="620">
<stop offset="0" stop-color="{C}" stop-opacity=".85"/><stop offset=".45" stop-color="{C}" stop-opacity=".4"/><stop offset="1" stop-color="{C}" stop-opacity=".1"/>
</radialGradient>
<linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity=".12"/></linearGradient>
<mask id="m"><rect width="{W}" height="{H}" fill="url(#f)"/></mask>
</defs>
<g mask="url(#m)">
<g fill="none" stroke="url(#g)" stroke-width=".9" stroke-linecap="round">{"".join(lines)}</g>
<g fill="url(#g)">{"".join(dots)}</g>
</g>
</svg>
'''
open(sys.argv[1], "w", encoding="utf-8", newline="\n").write(svg)
print(len(svg), len(lines), "lines")
