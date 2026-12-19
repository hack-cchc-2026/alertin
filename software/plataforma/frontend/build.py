# Arma index.html (autocontenido salvo logos/) desde:
#   src.html                       página (lleva __CONN__ donde se inyectan los datos)
#   conectores.json                107 conectores (79 fichas de Chile del Mapa ConTech + 28 fuera del mapa)
#   ../conocimiento/permisos/insumo-107.json   sitio web, ficha y video de cada uno
#   ../conocimiento/permisos/lotes/lote-*.json investigación de permisos (8-dic-2026)
#   extras.json                    dispositivos propios y plataformas de agentes
#   logos/                         un logo por conector (nombre = slug)
# Uso: python3 build.py
import json, os, re, glob, sys, unicodedata
MONO = '--monogramas' in sys.argv  # sin logos de terceros: solo monogramas (y los íconos propios)

here = os.path.dirname(os.path.abspath(__file__))
P = lambda *a: os.path.join(here, *a)
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', unicodedata.normalize('NFKD', s.lower()).encode('ascii', 'ignore').decode()).strip('-')

conn = json.load(open(P('conectores.json'), encoding='utf-8'))
ins = {r['n']: r for r in json.load(open(P('..', 'conocimiento', 'permisos', 'insumo-107.json'), encoding='utf-8'))}
perm = {}
for f in sorted(glob.glob(P('..', 'conocimiento', 'permisos', 'lotes', 'lote-*.json'))):
    try:
        for r in json.load(open(f, encoding='utf-8')):
            perm[r['id']] = r
    except Exception as e:
        print('ojo: no pude leer', os.path.basename(f), e)
logos = {os.path.splitext(x)[0]: x for x in os.listdir(P('logos'))}

PERSONAS = {'Buk', 'Talana', 'GeoVictoria', 'Rex+'}
FINANZAS = {'Softland', 'Defontana', 'Nubox', 'SAP', 'Mercado Público'}
CAMARAS = {'OpenSpace', 'Evercam', 'OxBlue', 'EarthCam', 'DroneDeploy', 'Pix4D', 'SmartRock', 'Maturix'}
BIM = {'Autodesk APS · ACC', 'Trimble Connect', 'Bentley iTwin', 'Catenda', 'IFC · BCF', 'Dalux'}

def grupo(c):
    n, cats = c['n'], c['c']
    if n in PERSONAS: return 'Personas'
    if n in FINANZAS: return 'Finanzas'
    if n in CAMARAS: return 'Cámaras y sensores'
    if n in BIM: return 'BIM y planos'
    if 'Seguridad' in cats[:1]: return 'Seguridad'
    if cats[0] == 'Gestión de proyectos y obra': return 'Obra'
    if cats[0] in ('Digitalización de proyectos', 'Diseño e ingeniería de proyectos'): return 'BIM y planos'
    if cats[0] == 'Materiales y métodos constructivos': return 'Materiales'
    return 'Inmobiliario'

KEEP = ('que_hace', 'usuarios_obra', 'acceso', 'roles_plataforma', 'quien_autoriza', 'por_obra', 'permisos',
        'datos_personales', 'pantallas', 'videos', 'fuentes', 'conf_global')
out = []
for idx, c in enumerate(conn):
    r = {'n': c['n'], 'e': c['e'] or (ins.get(c['n'], {}).get('empresa') or ''), 'd': c['d'], 'g': grupo(c),
         'o': c['o'], 'st': c['st']}
    if c.get('inactivo'): r['inactivo'] = c['inactivo']
    i = ins.get(c['n'], {})
    web = i.get('web') or next((l for l in i.get('links', []) if not re.search(r'youtu|linkedin|instagram|facebook|twitter|x\.com', l)), None)
    if web: r['web'] = web
    lg = logos.get(slug(c['n']))
    if lg and not MONO: r['logo'] = 'logos/' + lg
    p = perm.get(idx)
    if p:
        for k in KEEP:
            if p.get(k) not in (None, [], ''): r[k] = p[k]
    out.append(r)

for x in json.load(open(P('extras.json'), encoding='utf-8')):
    x = dict(x); x['g'] = 'Dispositivos' if x.pop('grupo') == 'dispositivo' else 'Agentes'
    x['o'] = 'propio'; x['st'] = 'propio'; x['logo'] = 'logos/' + x['logo']
    out.append(x)

src = open(P('src.html'), encoding='utf-8').read()
data = json.dumps(out, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
html = src.replace('__CONN__', data)
open(P('index.html'), 'w', encoding='utf-8').write(html)
con_perm = sum(1 for r in out if r.get('permisos'))
sin_logo = [r['n'] for r in out if not r.get('logo')]
print(('MODO MONOGRAMAS · ' if MONO else '') + f'index.html: {len(html):,} bytes · {len(out)} conectores · {con_perm} con permisos investigados · sin logo: {sin_logo or "ninguno"}')
