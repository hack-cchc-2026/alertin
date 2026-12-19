# Extrae los pilares de cada nivel del IFC de estructura de la sede, con su posición en la lámina (mm de papel) y el
# recinto más cercano del IFC de arquitectura. Salida: planos-bim/pilares.json (fuera del repo). Requiere IfcOpenShell 0.9.
# Uso: python extraer_pilares.py planos-bim/pilares.json   (rutas de origen en BASE)
import json, os, sys, numpy as np, ifcopenshell, ifcopenshell.geom, ifcopenshell.util.placement as up, ifcopenshell.util.element as ue
BASE = os.environ['MODELO_SEDE_DIR'].rstrip('/') + '/'  # carpeta del modelo (fuera del repo)
man = json.load(open(BASE + 'planos/R03/2a9092bf849cdd5f/manifiesto.json'))
est = ifcopenshell.open(BASE + 'modelo/CCHC-REF-EST_R03.ifc'); arq = ifcopenshell.open(BASE + 'modelo/CCHC-REF-ARQ_R03.ifc')
st = ifcopenshell.geom.settings(); st.set('use-world-coords', True)
def piso(e):
    c = ue.get_container(e) or ue.get_aggregate(e)
    return c.Name if c else None
# recintos: centroide en planta
esp = {}
for s in arq.by_type('IfcSpace'):
    try:
        sh = ifcopenshell.geom.create_shape(st, s); v = np.array(sh.geometry.verts).reshape(-1, 3)
        esp.setdefault(piso(s), []).append(((s.LongName or s.Name or '').strip(), float(v[:, 0].mean()), float(v[:, 1].mean())))
    except Exception: pass
out = {}
for p in man['pisos']:
    t = p['papel_a_modelo']; L = []
    for c in est.by_type('IfcColumn'):
        if piso(c) != p['id']: continue
        g = np.array(ifcopenshell.geom.create_shape(st, c).geometry.verts).reshape(-1, 3); u, v = float(g[:, 0].mean()), float(g[:, 1].mean())
        x = t['x0'] + (u - t['umin']) * t['k']; y = t['y0'] + (t['vmax'] - v) * t['k']
        cerca = min(esp.get(p['id'], []), key=lambda e: (e[1] - u) ** 2 + (e[2] - v) ** 2, default=('', 0, 0))[0]
        L.append({'id': (c.Name or '').replace('Pilar ', '').split(' ')[0], 'x_mm': round(float(x), 2), 'y_mm': round(float(y), 2), 'junto_a': cerca})
    out[p['id']] = sorted(L, key=lambda a: a['id'])
json.dump(out, open(sys.argv[1], 'w'), ensure_ascii=False)
print({k: len(v) for k, v in out.items()}); print(out['P04'][:5])
