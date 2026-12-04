"""Иконка «Чётко»: кошелёк, из которого растут столбики трат. Палитра «Гибрид» (полночь + голубой лёд).
Запуск: python tools/make_icon.py icon.svg — PNG рендерятся из SVG headless-браузером.
Фон квадратный без скругления: iOS и браузер скругляют сами."""
import sys

svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#18223f"/>
      <stop offset="1" stop-color="#0a0e1a"/>
    </linearGradient>
  </defs>
  <rect width="120" height="120" fill="url(#bg)"/>
  <g transform="translate(0 6)">
  <rect x="44" y="20" width="9" height="30" rx="4.5" fill="#4b6ab0"/>
  <rect x="56" y="12" width="9" height="38" rx="4.5" fill="#7fa0e0"/>
  <rect x="68" y="26" width="9" height="24" rx="4.5" fill="#eef2ff"/>
  <rect x="24" y="44" width="72" height="50" rx="14" fill="#7dd3fc"/>
  <rect x="64" y="59" width="32" height="20" rx="10" fill="#062433"/>
  <circle cx="75" cy="69" r="4" fill="#7dd3fc"/>
  </g>
</svg>
'''
open(sys.argv[1], "w", encoding="utf-8").write(svg)
print(len(svg))
