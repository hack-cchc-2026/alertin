#!/usr/bin/env python3
"""Genera el PROYECTO DEMO de Alertín (obra CCHC) — TODO FICTICIO salvo cotas y niveles del edificio.

Una sola fuente para tres copias que tienen que ser idénticas:
  - software/agente/datos/proyecto-demo/proyecto-demo.json   (respaldo local del agente)
  - software/plataforma/app/src/lib/demo/proyecto-demo.json   (app: asistencia, dotación y respaldo de la página «Obra»)
  - (fuera de este repo) la plataforma de planos sirve láminas, avance, calidad e incidencias por su API

Correr:  python3 software/agente/datos/proyecto-demo/generar.py
Personas: las del organigrama de la app (software/plataforma/app/src/lib/demo/obra.ts). Sin RUT, sin teléfonos.
Fechas: semana del Hack (lun 14 a dom 20-dic-2026). El domingo 20 es jornada extraordinaria de hormigonado.
"""
import json
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[3]
SALIDAS = [AQUI / 'proyecto-demo.json', RAIZ / 'software/plataforma/app/src/lib/demo/proyecto-demo.json']

ROTULO = ('FICTICIO · proyecto demo de Alertín para el Hack CChC 2026. Personas, empresas, cifras, revisiones, '
          'protocolos e incidencias inventados. Solo las cotas y niveles vienen del modelo de referencia del edificio '
          '(reconstruido desde fuentes públicas; no as-built). Sin RUT, sin teléfonos, sin datos de salud.')

FICHA = {
    'obra_id': 'CCHC',
    'nombre': 'Obra Sede CChC (demo)',
    'que_es': 'Torre de oficinas de 22 pisos + 9 subterráneos, tratada como obra en construcción solo para la demo',
    'edificio': 'Modelo de referencia del edificio donde se hace el Hack (Av. Apoquindo 6750, Las Condes). No as-built',
    'constructora': 'Constructora Andes (ficticia)',
    'mandante': 'Inmobiliaria Ejemplo (ficticia)',
    'ito': 'Inspección Ejemplo (ficticia)',
    'plataforma_de_planos': 'Plataforma de planos de la obra (API de integración, una credencial por obra)',
    'etapa': 'Obra gruesa de la torre en pisos 8 y 9 · terminaciones e instalaciones en el subterráneo -1 (S-1) y S-2',
    'frentes': [
        {'piso': 'P08', 'que': 'Losa del piso 8: sector norte hormigonado el vie 18-dic; sector sur se hormigona el dom 20-dic', 'lamina': 'E-08 rev C'},
        {'piso': 'P09', 'que': 'Montaje de moldaje y enfierradura de losa', 'lamina': 'E-09 rev A'},
        {'piso': 'S01', 'que': 'Tabiquería y cielos de salones y cafetería, instalaciones; bodega de obra en el sector oriente', 'lamina': 'S01 rev R03'},
        {'piso': 'S02', 'que': 'Instalaciones sanitarias y eléctricas del auditorio', 'lamina': 'IS-S1 rev C'},
    ],
    'avance_fisico': {'real_pct': 36, 'programado_pct': 38, 'corte': '2026-12-19'},
    'dotacion_contratada': 142,
    'fecha_demo': '2026-12-20',  # día del pitch: si una fecha no tiene datos, se responde con esta jornada y se dice
    'semana': [
        {'dia': '2026-12-14', 'hito': 'Hormigonado de muros de núcleo P08'},
        {'dia': '2026-12-15', 'hito': 'Protocolo de moldaje de losa P08'},
        {'dia': '2026-12-16', 'hito': 'Recepción de enfierradura de losa P08 por la ITO (E-08 rev C)'},
        {'dia': '2026-12-17', 'hito': 'Montaje de moldaje de losa P09 con la grúa GT-1'},
        {'dia': '2026-12-18', 'hito': 'Hormigonado losa P08 sector norte (3 camiones) · cierre de tabiquería en salones S-1'},
        {'dia': '2026-12-19', 'hito': 'Sábado sin faena'},
        {'dia': '2026-12-20', 'hito': 'Jornada extraordinaria: hormigonado losa P08 sector sur (camiones 09:00, 11:00 y 13:00), autorizada por el administrador de obra'},
    ],
}

# ── Láminas por especialidad, con su historial de revisiones (la última vigente) ──
def lam(codigo, titulo, piso, especialidad, revisiones, nota=''):
    revs = []
    for i, (rev, fecha, cambio) in enumerate(revisiones):
        revs.append({'revision': rev, 'fecha': fecha, 'cambio': cambio,
                     'estado': 'vigente' if i == len(revisiones) - 1 else 'reemplazada'})
    v = revs[-1]
    return {'codigo': codigo, 'titulo': titulo, 'piso': piso, 'especialidad': especialidad,
            'revision_vigente': v['revision'], 'fecha_vigente': v['fecha'], 'emitida_por': 'Oficina técnica (Tomás Vera)',
            'revisiones': revs, 'nota': nota}

LAMINAS = [
    lam('S01', 'Planta subterráneo -1 · lobby, auditorio (nivel alto), cafetería y salones · NPT −4,88', 'S01', 'arquitectura', [
        ('R01', '2026-10-02', 'Emisión para construcción'),
        ('R02', '2026-11-14', 'Bodega de obra en el sector oriente; reubicación de tabiques de salones'),
        ('R03', '2026-12-12', 'Modulación de cielos de cafetería y salones; puertas del foyer'),
    ], 'Es la planta que se manda por WhatsApp. Las anotaciones de terreno crean revisiones R03-A1, A2… pendientes de validar, en la plataforma.'),
    lam('E-S1', 'Planta estructural subterráneo 1 · losa 0,30 m, pilares grilla 8,4 m', 'S01', 'estructura', [
        ('A', '2026-04-10', 'Emisión para construcción'),
    ]),
    lam('IS-S1', 'Instalaciones sanitarias subterráneo 1', 'S01', 'sanitaria', [
        ('A', '2026-08-20', 'Emisión para construcción'),
        ('B', '2026-10-30', 'Trazado de agua potable de la cafetería'),
        ('C', '2026-11-28', 'Desagües de baños del S-1 por el shaft del eje C'),
    ]),
    lam('EL-S1', 'Instalaciones eléctricas subterráneo 1 · alumbrado y enchufes', 'S01', 'electrica', [
        ('A', '2026-08-20', 'Emisión para construcción'),
        ('B', '2026-11-28', 'Bandejas sobre cielo de cafetería y circuitos de salones'),
    ]),
    lam('CL-S1', 'Climatización y extracción subterráneo 1', 'S01', 'climatizacion', [
        ('A', '2026-09-10', 'Emisión para construcción'),
        ('B', '2026-12-05', 'Ducto de extracción de la cafetería (en consulta por interferencia, RFI-024)'),
    ]),
    lam('PE-S1', 'Plano de evacuación y emergencia S-1', 'S01', 'seguridad', [
        ('A', '2026-10-05', 'Emisión'),
    ], 'Clase C0: lo recibe cualquier persona activa en la obra.'),
    lam('E-07', 'Planta estructural losa piso 7', 'P07', 'estructura', [
        ('A', '2026-06-18', 'Emisión para construcción'),
        ('B', '2026-09-30', 'Refuerzo de vigas del eje B'),
        ('C', '2026-11-12', 'Detalle de traslapos de losa'),
    ]),
    lam('E-08', 'Planta estructural losa piso 8 · detalle de losa y vigas', 'P08', 'estructura', [
        ('A', '2026-07-22', 'Emisión para construcción'),
        ('B', '2026-10-21', 'Shafts del eje C'),
        ('C', '2026-12-02', 'Viga V-B8 pasa de 25x50 a 25x60 (respuesta RFI-021); descimbre solo con ensayo de probetas'),
    ], 'La rev B está reemplazada: no se envía nunca.'),
    lam('E-09', 'Planta estructural losa piso 9', 'P09', 'estructura', [
        ('A', '2026-11-30', 'Emisión para construcción'),
    ]),
    lam('A-08', 'Planta de arquitectura piso 8', 'P08', 'arquitectura', [
        ('A', '2026-07-01', 'Emisión para construcción'),
        ('B', '2026-09-15', 'Núcleo de baños y shafts'),
    ]),
    lam('G-01', 'Plan de izaje y radio de la grúa GT-1', 'obra', 'seguridad', [
        ('A', '2026-05-04', 'Emisión'),
        ('B', '2026-12-01', 'Umbrales de viento: paneles 30 km/h, grúa 50 km/h'),
    ]),
]

# ── Avance por partida y piso (corte sáb 19-dic) ──
P = {'3.1': 'Moldaje de losa y vigas', '3.2': 'Enfierradura de losa y vigas', '3.3': 'Hormigonado de losa y vigas',
     '5.1': 'Tabiquería', '5.2': 'Cielos falsos', '5.3': 'Pintura', '5.4': 'Pavimentos',
     '6.1': 'Instalaciones eléctricas', '6.2': 'Instalaciones sanitarias', '6.3': 'Climatización y extracción',
     '7.1': 'Muro cortina'}

def av(partida, piso, real, prog, fecha, fuente):
    estado = 'terminada' if real >= 100 else ('sin_iniciar' if real == 0 else 'en_curso')
    return {'partida': partida, 'nombre': P[partida], 'piso': piso, 'real_pct': real, 'programado_pct': prog,
            'estado': estado, 'atraso': real < prog, 'fecha': fecha, 'fuente': fuente}

AVANCE = [
    av('3.1', 'P07', 100, 100, '2026-12-03', 'protocolo de moldaje aprobado'),
    av('3.2', 'P07', 100, 100, '2026-12-05', 'protocolo de enfierradura aprobado'),
    av('3.3', 'P07', 100, 100, '2026-12-06', 'guías de despacho + protocolo de hormigonado'),
    av('3.1', 'P08', 100, 100, '2026-12-15', 'protocolo PRT-P08-MOL aprobado'),
    av('3.2', 'P08', 100, 100, '2026-12-16', 'protocolo PRT-P08-ENF aprobado y liberado por la ITO'),
    av('3.3', 'P08', 50, 50, '2026-12-18', 'sector norte hormigonado (PRT-P08-HOR-N); sector sur el dom 20-dic'),
    av('3.1', 'P09', 45, 60, '2026-12-18', 'reporte del capataz de moldaje, validado por el jefe de terreno'),
    av('3.2', 'P09', 10, 20, '2026-12-18', 'reporte del capataz de enfierradura, validado por el jefe de terreno'),
    av('3.3', 'P09', 0, 0, '2026-12-18', 'sin inicio; programado para el 8-ene'),
    av('5.1', 'S01', 85, 80, '2026-12-18', 'cierre de tabiquería en salones; protocolo PRT-S1-TAB'),
    av('5.2', 'S01', 40, 50, '2026-12-18', 'cielo de cafetería detenido por la interferencia INC-020'),
    av('5.3', 'S01', 0, 0, '2026-12-18', 'parte en enero'),
    av('5.4', 'S01', 0, 0, '2026-12-18', 'parte en enero'),
    av('6.1', 'S01', 60, 65, '2026-12-18', 'canalizaciones aprobadas (PRT-S1-ELE)'),
    av('6.2', 'S01', 70, 70, '2026-12-18', 'prueba hidráulica aprobada (PRT-S1-SAN)'),
    av('6.3', 'S01', 35, 45, '2026-12-18', 'ducto de extracción en consulta (RFI-024)'),
    av('6.1', 'S02', 30, 35, '2026-12-18', 'reporte del subcontrato eléctrico'),
    av('6.2', 'S02', 45, 40, '2026-12-18', 'reporte del subcontrato sanitario'),
    av('7.1', 'P01-P03', 55, 60, '2026-12-18', 'subcontrato de fachada (fuera de la demo)'),
]

# ── Calidad: protocolos, ensayos, inspecciones de la ITO y no conformidades ──
CAL = 'Valentina Núñez (jefa de calidad)'
ITOE = 'Ricardo Alarcón (ITO externo)'
ITOI = 'Francisca Morales (ITO interna)'
PROTOCOLOS = [
    {'id': 'PRT-P08-MOL', 'tipo': 'protocolo', 'titulo': 'Moldaje de losa P08: niveles y alzaprimas', 'piso': 'P08', 'partida': '3.1', 'fecha': '2026-12-15', 'estado': 'aprobado', 'revisa': CAL, 'obs': 'Nivel de losa dentro de ±10 mm.'},
    {'id': 'PRT-P08-ENF', 'tipo': 'protocolo', 'titulo': 'Recepción de enfierradura de losa P08 (E-08 rev C)', 'piso': 'P08', 'partida': '3.2', 'fecha': '2026-12-16', 'estado': 'aprobado', 'revisa': f'{CAL} · liberado por {ITOE}', 'obs': 'Faltaban 3 separadores en el eje D: se corrigió antes de liberar.'},
    {'id': 'PRT-P08-HOR-N', 'tipo': 'protocolo', 'titulo': 'Hormigonado losa P08 sector norte', 'piso': 'P08', 'partida': '3.3', 'fecha': '2026-12-18', 'estado': 'aprobado', 'revisa': CAL, 'obs': '3 camiones G30, cono 12 cm, muestra de probetas M-118.'},
    {'id': 'PRT-P08-HOR-S', 'tipo': 'protocolo', 'titulo': 'Hormigonado losa P08 sector sur', 'piso': 'P08', 'partida': '3.3', 'fecha': '2026-12-20', 'estado': 'programado', 'revisa': CAL, 'obs': 'Jornada extraordinaria del domingo; cono por camión y muestra de probetas.'},
    {'id': 'PRT-P09-MOL', 'tipo': 'protocolo', 'titulo': 'Moldaje de losa P09', 'piso': 'P09', 'partida': '3.1', 'fecha': '2026-12-22', 'estado': 'programado', 'revisa': CAL, 'obs': 'Montaje al 45 %.'},
    {'id': 'PRT-S1-TAB', 'tipo': 'protocolo', 'titulo': 'Tabiquería de salones S-1: plomo y fijaciones', 'piso': 'S01', 'partida': '5.1', 'fecha': '2026-12-18', 'estado': 'aprobado_con_observaciones', 'revisa': CAL, 'obs': '2 tabiques con huelgo en el encuentro con el cielo: corregir antes de cerrar cielos.'},
    {'id': 'PRT-S1-SAN', 'tipo': 'protocolo', 'titulo': 'Prueba hidráulica de la red de agua potable S-1', 'piso': 'S01', 'partida': '6.2', 'fecha': '2026-12-11', 'estado': 'aprobado', 'revisa': ITOI, 'obs': '10 kg/cm² por 2 horas, sin pérdida.'},
    {'id': 'PRT-S1-ELE', 'tipo': 'protocolo', 'titulo': 'Canalizaciones eléctricas sobre cielo S-1', 'piso': 'S01', 'partida': '6.1', 'fecha': '2026-12-15', 'estado': 'aprobado', 'revisa': ITOI, 'obs': ''},
    {'id': 'PRT-S1-IMP', 'tipo': 'protocolo', 'titulo': 'Impermeabilización de baños S-1', 'piso': 'S01', 'partida': '5.4', 'fecha': '2026-12-17', 'estado': 'rechazado', 'revisa': CAL, 'obs': 'Prueba de estanqueidad con filtración en el baño de mujeres: ver NC-007.'},
    {'id': 'PRT-S1-CIE', 'tipo': 'protocolo', 'titulo': 'Cielo falso de cafetería S-1', 'piso': 'S01', 'partida': '5.2', 'fecha': None, 'estado': 'detenido', 'revisa': CAL, 'obs': 'Espera la respuesta de la RFI-024 (INC-020).'},
    {'id': 'ENS-P07-7D', 'tipo': 'ensayo', 'titulo': 'Probetas losa P07 a 7 días', 'piso': 'P07', 'partida': '3.3', 'fecha': '2026-12-13', 'estado': 'aprobado', 'revisa': 'Laboratorio Ensayos Ejemplo (ficticio)', 'obs': '24,1 MPa (80 % de G30): permite descimbrar el fondo de losa.'},
    {'id': 'ENS-P08N-7D', 'tipo': 'ensayo', 'titulo': 'Probetas losa P08 sector norte a 7 días', 'piso': 'P08', 'partida': '3.3', 'fecha': '2026-12-25', 'estado': 'programado', 'revisa': 'Laboratorio Ensayos Ejemplo (ficticio)', 'obs': 'Sin resultado no se descimbra (E-08 rev C).'},
]
INSPECCIONES = [
    {'id': 'ITO-031', 'fecha': '2026-12-16', 'inspector': ITOE, 'tema': 'Enfierradura de losa P08', 'piso': 'P08', 'resultado': 'liberada', 'obs': 'Liberada para hormigonar tras corregir separadores del eje D.'},
    {'id': 'ITO-032', 'fecha': '2026-12-18', 'inspector': ITOE, 'tema': 'Terminaciones S-1 (tabiquería y baños)', 'piso': 'S01', 'resultado': 'con_observaciones', 'obs': '2 observaciones: huelgos de tabiques y la NC-007 de impermeabilización.'},
    {'id': 'ITO-033', 'fecha': '2026-12-20', 'inspector': ITOI, 'tema': 'Hormigonado losa P08 sector sur', 'piso': 'P08', 'resultado': 'programada', 'obs': 'Presente durante el hormigonado; la ITO externa visita a las 15:00.'},
]
NO_CONFORMIDADES = [
    {'id': 'NC-007', 'titulo': 'Filtración en la impermeabilización del baño de mujeres S-1', 'piso': 'S01', 'abierta': '2026-12-17', 'estado': 'abierta', 'responsable': 'Subcontrato de terminaciones (Terminaciones Ejemplo, ficticia)', 'plazo': '2026-12-22', 'cierre': None},
    {'id': 'NC-006', 'titulo': 'Recubrimiento insuficiente en la viga V-B7', 'piso': 'P07', 'abierta': '2026-12-02', 'estado': 'cerrada', 'responsable': 'Capataz de enfierradura (Luis Paredes)', 'plazo': '2026-12-04', 'cierre': '2026-12-04'},
]

# ── Incidencias abiertas y cerradas (las de terreno por Alertín llegan aparte, «pendientes de validar») ──
INCIDENCIAS = [
    {'id': 'INC-019', 'tipo': 'calidad', 'titulo': 'Humedad en el muro perimetral poniente', 'piso': 'S01', 'prioridad': 'alta', 'estado': 'abierta', 'abierta': '2026-12-17', 'cerrada': None, 'responsable': 'Oficina técnica (Tomás Vera)', 'detalle': 'Mancha de humedad bajo la cota de la plaza; se pidió revisión del drenaje perimetral.'},
    {'id': 'INC-020', 'tipo': 'interferencia', 'titulo': 'Ducto de extracción de la cafetería choca con la bandeja eléctrica sobre el cielo', 'piso': 'S01', 'prioridad': 'media', 'estado': 'abierta', 'abierta': '2026-12-18', 'cerrada': None, 'responsable': 'Oficina técnica (Tomás Vera) · RFI-024 al proyectista de climatización', 'detalle': 'CL-S1 rev B contra EL-S1 rev B. Tiene detenido el cielo de la cafetería.'},
    {'id': 'INC-021', 'tipo': 'observacion', 'titulo': 'Luminarias de los salones no calzan con la modulación del cielo', 'piso': 'S01', 'prioridad': 'baja', 'estado': 'abierta', 'abierta': '2026-12-18', 'cerrada': None, 'responsable': 'Subcontrato eléctrico', 'detalle': 'EL-S1 rev B es anterior a la modulación de S01 rev R03.'},
    {'id': 'INC-022', 'tipo': 'seguridad', 'titulo': 'Bodega de obra S-1: solventes junto a los sacos de cemento y sin letrero de no fumar', 'piso': 'S01', 'prioridad': 'media', 'estado': 'abierta', 'abierta': '2026-12-18', 'cerrada': None, 'responsable': 'Prevención de riesgos (Daniela Pizarro)', 'detalle': 'Separar solventes en gabinete y poner señalética.'},
    {'id': 'INC-016', 'tipo': 'calidad', 'titulo': 'Tabique del auditorio fuera de plomo (9 mm)', 'piso': 'S01', 'prioridad': 'media', 'estado': 'cerrada', 'abierta': '2026-12-10', 'cerrada': '2026-12-15', 'responsable': 'Subcontrato de terminaciones', 'detalle': 'Se rehízo dentro de la tolerancia de ±6 mm.'},
    {'id': 'INC-017', 'tipo': 'interferencia', 'titulo': 'Desagüe del auditorio cruza bajo una viga', 'piso': 'S02', 'prioridad': 'media', 'estado': 'abierta', 'abierta': '2026-12-16', 'cerrada': None, 'responsable': 'Oficina técnica (Tomás Vera)', 'detalle': 'Propuesta de desvío por el shaft del eje C.'},
    {'id': 'INC-014', 'tipo': 'seguridad', 'titulo': 'Baranda provisoria faltante en el borde de losa, ejes D-E', 'piso': 'P08', 'prioridad': 'alta', 'estado': 'abierta', 'abierta': '2026-12-11', 'cerrada': None, 'responsable': 'Prevención de riesgos (Daniela Pizarro)', 'detalle': 'Mientras falte, arnés con doble cola anclado.'},
    {'id': 'RFI-021', 'tipo': 'rfi', 'titulo': 'Reubicación de los shafts del eje C', 'piso': 'P08', 'prioridad': 'media', 'estado': 'cerrada', 'abierta': '2026-11-28', 'cerrada': '2026-12-02', 'responsable': 'Oficina técnica (Tomás Vera)', 'detalle': 'Respondida: la incorpora la E-08 rev C.'},
    {'id': 'INC-018', 'tipo': 'seguridad', 'titulo': 'Paño sur del moldaje con alzaprimas a más de 1,2 m', 'piso': 'P09', 'prioridad': 'alta', 'estado': 'cerrada', 'abierta': '2026-12-17', 'cerrada': '2026-12-17', 'responsable': 'Capataz de moldaje (Pedro Soto)', 'detalle': 'Se agregaron alzaprimas el mismo día.'},
    {'id': 'INC-011', 'tipo': 'calidad', 'titulo': 'Recubrimiento insuficiente en la viga V-B7', 'piso': 'P07', 'prioridad': 'media', 'estado': 'cerrada', 'abierta': '2026-12-02', 'cerrada': '2026-12-04', 'responsable': 'Jefe de terreno', 'detalle': 'Ver NC-006.'},
]

# ── Dotación por día y por cargo (conteos, sin nombres) ──
CONTRATADA = [  # (cargo, empresa, contratada)
    ('Administración y profesionales', 'constructora', 9),
    ('Inspección técnica', 'ito', 2),
    ('Capataces', 'constructora', 5),
    ('Enfierradores', 'constructora', 18),
    ('Cuadrilla de hormigón', 'constructora', 10),
    ('Moldaje', 'subcontrato', 16),
    ('Grúa (operador y rigger)', 'constructora', 3),
    ('Bodega', 'constructora', 2),
    ('Jornales', 'constructora', 22),
    ('Tabiquería y cielos S-1', 'subcontrato', 22),
    ('Instalaciones eléctricas', 'subcontrato', 8),
    ('Instalaciones sanitarias', 'subcontrato', 6),
    ('Muro cortina', 'subcontrato', 15),
    ('Aseo y apoyo', 'constructora', 4),
]
assert sum(c for _, _, c in CONTRATADA) == FICHA['dotacion_contratada']
# Ausencias por día hábil y cargo (fijas: el dataset es determinista).
AUSENTES = {
    '2026-12-14': {'Jornales': 2, 'Enfierradores': 1, 'Tabiquería y cielos S-1': 2, 'Muro cortina': 1, 'Inspección técnica': 1},
    '2026-12-15': {'Jornales': 1, 'Moldaje': 1, 'Tabiquería y cielos S-1': 1, 'Inspección técnica': 1},
    '2026-12-16': {'Jornales': 3, 'Enfierradores': 1, 'Instalaciones sanitarias': 1, 'Muro cortina': 2, 'Bodega': 1},
    '2026-12-17': {'Jornales': 1, 'Tabiquería y cielos S-1': 1, 'Muro cortina': 1, 'Inspección técnica': 1},
    '2026-12-18': {'Jornales': 1, 'Moldaje': 1, 'Bodega': 1},
}
# Domingo 20: jornada extraordinaria de hormigonado (solo quien se necesita).
DOMINGO = {'Administración y profesionales': 7, 'Inspección técnica': 1, 'Capataces': 3, 'Enfierradores': 6,
           'Cuadrilla de hormigón': 10, 'Moldaje': 4, 'Grúa (operador y rigger)': 1, 'Jornales': 10}

def dia(fecha, jornada, presentes, antes_8=None):
    por_cargo = [{'cargo': c, 'empresa': e, 'contratada': n, 'presentes': presentes.get(c, 0)} for c, e, n in CONTRATADA]
    total = sum(x['presentes'] for x in por_cargo)
    return {'fecha': fecha, 'jornada': jornada, 'total': total, 'antes_de_las_8': antes_8, 'por_cargo': por_cargo}

DOTACION = []
for f, aus in AUSENTES.items():
    pres = {c: n - aus.get(c, 0) for c, _, n in CONTRATADA}
    DOTACION.append(dia(f, 'normal', pres))
DOTACION.append(dia('2026-12-19', 'sin_faena', {}))
DOTACION.append(dia('2026-12-20', 'extraordinaria_hormigonado', DOMINGO, antes_8=38))

# ── Asistencia con nombre: SOLO las 16 personas del organigrama (sus cuadrillas van en conteos) ──
# Nodos del organigrama de la app (dev 19-dic: sin ITO externo en el organigrama; la ITO externa es un contacto).
ORG = ['AO', 'ITOI', 'JT', 'CAL', 'OT', 'PR', 'JO', 'BOD', 'CAP1', 'MAE', 'CAP2', 'PRA', 'CAP3', 'GRU', 'RIG']
# Domingo 20 = ASISTENCIA_HOY de la app (obra.ts), tal cual.
HOY = {'AO': '07:42', 'ITOE': None, 'ITOI': '08:05', 'JT': '07:15', 'CAL': '08:12', 'OT': '08:20', 'PR': '07:25', 'JO': '07:18',
       'BOD': None, 'CAP1': '07:38', 'MAE': '07:51', 'CAP2': '07:42', 'PRA': '08:30', 'CAP3': '07:49', 'GRU': '07:40', 'RIG': None}
NOTAS_HOY = {'ITOE': 'Visita programada 15:00', 'BOD': 'Sin marca hoy', 'RIG': 'Sin marca hoy'}
BASE = {'AO': '07:40', 'ITOE': None, 'ITOI': '08:02', 'JT': '07:14', 'CAL': '07:55', 'OT': '07:58', 'PR': '07:22', 'JO': '07:16',
        'BOD': '07:35', 'CAP1': '07:36', 'MAE': '07:48', 'CAP2': '07:41', 'PRA': '08:05', 'CAP3': '07:45', 'GRU': '07:38', 'RIG': '07:39'}
ITO_VISITA = {'2026-12-16': '09:10', '2026-12-18': '10:00'}
FALTAS = {'2026-12-16': ['BOD'], '2026-12-18': ['BOD']}  # el bodeguero no marcó (lo cubre el jefe de obra)
ASISTENCIA = []
for f in ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18']:
    marcas = []
    for i, n in enumerate(ORG):
        h = ITO_VISITA.get(f) if n == 'ITOE' else (None if n in FALTAS.get(f, []) else BASE[n])
        if h and n != 'ITOE':  # pequeña variación determinista por día y persona
            hh, mm = map(int, h.split(':')); mm = min(59, mm + (i + int(f[-2:])) % 5); h = f'{hh:02d}:{mm:02d}'
        marcas.append({'nodo': n, 'presente': h is not None, 'hora_entrada': h})
    ASISTENCIA.append({'fecha': f, 'marcas': marcas})
ASISTENCIA.append({'fecha': '2026-12-19', 'marcas': [{'nodo': n, 'presente': False, 'hora_entrada': None, 'nota': 'Sábado sin faena'} for n in ORG]})
ASISTENCIA.append({'fecha': '2026-12-20', 'marcas': [{'nodo': n, 'presente': HOY[n] is not None, 'hora_entrada': HOY[n], **({'nota': NOTAS_HOY[n]} if n in NOTAS_HOY else {})} for n in ORG]})

# Coherencia: nadie más presente que contratado; con nombre presentes ≤ conteo del día.
for d in DOTACION:
    for c in d['por_cargo']:
        assert c['presentes'] <= c['contratada'], (d['fecha'], c['cargo'])
for d, a in zip(DOTACION, ASISTENCIA):
    assert d['fecha'] == a['fecha']
    assert sum(m['presente'] for m in a['marcas']) <= d['total'], d['fecha']

CONTACTOS = {
    'nota': 'Los correos y teléfonos están en software/agente/datos/contactos-proveedores.json y directorio-obra.json (dominios .example, teléfonos 5555: no marcar).',
    'proveedores': [
        {'id': 'PRV-HOR', 'empresa': 'Hormigonera Ejemplo (ficticia)', 'para': 'Despacho de camiones: borrador si se atrasa (prueba 2)', 'contacto': 'Mario Gálvez (ficticio), despacho'},
        {'id': 'PRV-ACE', 'empresa': 'Aceros Ejemplo (ficticia)', 'para': 'Fierro dimensionado para P09', 'contacto': 'Paula Núñez (ficticia), despacho'},
        {'id': 'PRV-MOL', 'empresa': 'Moldajes Ejemplo (ficticia)', 'para': 'Moldaje de losas P09', 'contacto': 'Felipe Araya (ficticio), despacho'},
    ],
    'directorio': [
        {'id': 'DIR-ITO', 'nombre': 'Ricardo Alarcón (ficticio)', 'rol': 'ITO externo (Inspección Ejemplo, ficticia)'},
        {'id': 'DIR-FAB', 'nombre': 'Fabián Morales (ficticio)', 'rol': 'Contratista de terminaciones del S-1'},
        {'id': 'DIR-ELE', 'nombre': 'Sebastián Ibáñez (ficticio)', 'rol': 'Contratista eléctrico'},
    ],
}

PREGUNTAS = [
    {'pregunta': '¿Qué revisión es la S01?', 'responde': 'plataforma de planos · laminas/', 'respuesta': 'S01 rev R03 del 12-12-2026 (más las anotaciones de terreno R03-A1… pendientes de validar)'},
    {'pregunta': '¿Cuál es la vigente de la E-08?', 'responde': 'plataforma de planos · laminas/', 'respuesta': 'E-08 rev C del 2-12-2026; la rev B está reemplazada'},
    {'pregunta': 'Mándame la planta del S-1', 'responde': 'plataforma de planos · lamina/', 'respuesta': 'Imagen de la S01 rev R03 por WhatsApp'},
    {'pregunta': 'Anota en el cruce C-4 que se actualizaron las medidas', 'responde': 'plataforma de planos · anotacion/', 'respuesta': 'Revisión R03-A1 pendiente de validar, visible en la plataforma'},
    {'pregunta': '¿Qué incidencias tiene el S-1?', 'responde': 'plataforma de planos · incidencias/', 'respuesta': '4 abiertas (humedad muro poniente, ducto vs bandeja, luminarias, bodega) y 1 cerrada'},
    {'pregunta': '¿Cómo va la calidad del piso 8?', 'responde': 'plataforma de planos · calidad/', 'respuesta': 'Moldaje y enfierradura aprobados, sector norte hormigonado; sector sur programado hoy'},
    {'pregunta': '¿Cómo va el avance del S-1?', 'responde': 'plataforma de planos · avance/', 'respuesta': 'Tabiquería 85 %, cielos 40 % (atrasado por INC-020), instalaciones 35-70 %'},
    {'pregunta': '¿Cuánta gente hay hoy?', 'responde': 'plataforma Alertín · /api/dotacion', 'respuesta': 'Conteo por cargo, sin nombres (domingo 20: 42 en la jornada de hormigonado)'},
    {'pregunta': '¿Llegó el capataz de moldaje?', 'responde': 'plataforma Alertín · /api/asistencia', 'respuesta': 'Una persona por consulta: sí, 07:42'},
    {'pregunta': 'Avísale a la hormigonera que el camión de las once se atrasa', 'responde': 'Gmail (borrador)', 'respuesta': 'Borrador al despacho de la hormigonera ficticia, sin enviar'},
]

PROYECTO = {
    '_rotulo': ROTULO, 'ficticio': True, 'version': '2026-12-19',
    'ficha': FICHA, 'laminas': LAMINAS, 'avance': AVANCE,
    'calidad': {'protocolos': PROTOCOLOS, 'inspecciones_ito': INSPECCIONES, 'no_conformidades': NO_CONFORMIDADES},
    'incidencias': INCIDENCIAS, 'dotacion': DOTACION, 'asistencia': ASISTENCIA,
    'contactos': CONTACTOS, 'preguntas': PREGUNTAS,
}

if __name__ == '__main__':
    txt = json.dumps(PROYECTO, ensure_ascii=False, indent=1) + '\n'
    for s in SALIDAS:
        s.write_text(txt, encoding='utf-8')
        print('escrito', s.relative_to(RAIZ))
    print('dotación:', ', '.join(f"{d['fecha'][5:]}={d['total']}" for d in DOTACION))
