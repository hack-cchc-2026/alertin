"""Arma alertin-one-pager.html (oscuro) y alertin-one-pager-blanco.html desde plantilla.html.
Uso: python3 build.py <qr.svg>  (el QR a https://alertin.cl se genera con segno: segno.make('https://alertin.cl').save('qr.svg', border=0))"""
import re, sys, pathlib
aqui = pathlib.Path(__file__).parent
qr = pathlib.Path(sys.argv[1]).read_text()
qr = re.sub(r'width="(\d+)" height="(\d+)"', r'viewBox="0 0 \1 \2"', qr, count=1)
qr = qr.replace('stroke="#000"', 'stroke="currentColor"')
plantilla = (aqui / "plantilla.html").read_text()
img = "../../../software/landing/img/modulo-heroe.webp"
for tema, nombre in (("oscuro", "alertin-one-pager.html"), ("blanco", "alertin-one-pager-blanco.html")):
    html = plantilla.replace("{{TEMA}}", tema).replace("{{QR}}", qr).replace("{{IMG}}", img)
    (aqui / nombre).write_text(html)
    print("ok", nombre)
