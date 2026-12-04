"""Иконка «Чётко» (тёмный модерн): графитовый фон, монета «голубой лёд», тёмная монограмма Ч.
Запуск: python tools/make_icon.py icon.svg — PNG рендерятся из SVG headless-браузером."""
import sys

svg = '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#17203a"/>
      <stop offset="1" stop-color="#0a0e1a"/>
    </linearGradient>
    <linearGradient id="coin" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#bfeaff"/>
      <stop offset="1" stop-color="#56bdf0"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="272" cy="272" r="150" fill="#000" opacity=".35"/>
  <circle cx="256" cy="256" r="150" fill="url(#coin)"/>
  <circle cx="256" cy="256" r="122" fill="none" stroke="#062433" stroke-width="6" opacity=".18"/>
  <path d="M208 180V236Q208 284 258 284H300M300 176V336" fill="none" stroke="#062433" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
'''
open(sys.argv[1], "w", encoding="utf-8").write(svg)
print(len(svg))
