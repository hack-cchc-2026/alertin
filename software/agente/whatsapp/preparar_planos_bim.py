# Convierte las láminas por nivel del modelo BIM de la sede (SVG) en PNG para WhatsApp, con rótulo del equipo Alertín.
# Uso: python3 preparar_planos_bim.py <carpeta con manifiesto.json y SVG> planos-bim/ <carpeta temporal>
# Las PNG quedan fuera del repo (planos-bim/ está en .gitignore); el bot las sirve por un enlace temporal.
import json, os, subprocess, sys, pathlib
SRC = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(sys.argv[2]); TMP = pathlib.Path(sys.argv[3])
BRAVE = '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser'
REEMPLAZOS = [
  ('Generador Metabuild BIM', 'Equipo Alertín'),
  ('Meta Build City SpA · bim.metabuild.city', 'Equipo Alertín · Hack CChC 2026'),
  ('METABUILD BIM', 'ALERTÍN · PLANOS DE LA OBRA'),
  ('Reconstruido por Meta Build City desde', 'Reconstruido por el equipo Alertín desde'),
]
man = json.load(open(SRC / 'manifiesto.json'))
cat = {}
for p in man['pisos']:
    svg = (SRC / f"{p['id']}.svg").read_text(encoding='utf-8')
    for a, b in REEMPLAZOS: svg = svg.replace(a, b)
    if any(x in svg.lower() for x in ['metabuild', 'meta build']): sys.exit(f"marca en {p['id']}")
    (TMP / f"{p['id']}.svg").write_text(svg, encoding='utf-8')
    html = TMP / f"{p['id']}.html"
    html.write_text(f'<html><body style="margin:0;background:#fff"><img src="{p["id"]}.svg" style="width:2800px;height:1978px;display:block"></body></html>')
    png = OUT / f"{p['id']}.png"
    subprocess.run([BRAVE, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--screenshot={png}', '--window-size=2800,1978', '--allow-file-access-from-files', f'file://{html}'], check=True, capture_output=True, timeout=60)
    cat[p['id']] = {'nombre': p['nombre'], 'descripcion': p['descripcion'], 'elevacion': p['elevacion'], 'escala': p.get('escala')}
    print(p['id'], png.stat().st_size // 1024, 'KB')
json.dump({'revision': man['revision'], 'fecha': man['fecha'], 'rotulo': man['rotulo'], 'pisos': cat}, open(OUT / 'catalogo.json', 'w'), ensure_ascii=False, indent=1)
