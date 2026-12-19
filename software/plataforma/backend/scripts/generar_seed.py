#!/usr/bin/env python3
"""Arma supabase/seed.sql desde las fuentes del repo, sin copiar nada a mano.

Fuentes:
  docs/arquitectura/PERMISOS.md §2                      matriz tipo × cargo (la que manda)
  software/agente/datos/obras-ficticias/personas.json   empresa, obras, personas, membresías, tarjetas, módulos
  (los ejemplos «en vivo» del final son ficticios y salen de DEMO.md / obra-a.json)

Uso:  python3 scripts/generar_seed.py   (desde software/plataforma/backend)
"""
import json
import os
import re

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.normpath(os.path.join(AQUI, '..', '..', '..', '..'))
PERMISOS_MD = os.path.join(RAIZ, 'docs', 'arquitectura', 'PERMISOS.md')
OBRAS = os.path.join(RAIZ, 'software', 'agente', 'datos', 'obras-ficticias')
SALIDA = os.path.join(AQUI, '..', 'supabase', 'seed.sql')

VERSION_POLITICA = 'v1-2026-12-16'

# Orden de columnas de la tabla de PERMISOS.md §2.
COLS = ['MAN', 'ITO', 'PRY', 'GP', 'AO', 'OT', 'JT', 'PR', 'CAL', 'ADM', 'BOD', 'CAP', 'MAE', 'SUB']

CARGOS = [  # codigo, slug, nombre, nivel (ORGANIGRAMA-Y-ROLES §3)
    ('MAN', 'mandante', 'Mandante', 'N1'),
    ('ITO', 'ito', 'Inspección técnica de obra', 'N2'),
    ('PRY', 'proyectista', 'Proyectista', 'N3'),
    ('GP', 'gerente_proyecto', 'Gerente de proyecto', 'N1'),
    ('AO', 'administrador_obra', 'Administrador de obra', 'N2'),
    ('OT', 'oficina_tecnica', 'Oficina técnica', 'N3'),
    ('JT', 'jefe_terreno', 'Jefe de terreno', 'N3'),
    ('PR', 'prevencionista', 'Prevencionista', 'N3'),
    ('CAL', 'calidad', 'Encargado de calidad', 'N3'),
    ('ADM', 'administrativo', 'Administrativo de obra', 'N3'),
    ('BOD', 'bodeguero', 'Bodeguero', 'N4'),
    ('CAP', 'capataz', 'Capataz', 'N4'),
    ('MAE', 'maestro', 'Maestro', 'N5'),
    ('SUB', 'subcontratista', 'Personal de subcontrato', 'N5'),
    ('PRA', 'practicante', 'Practicante', 'N4'),
]
SLUG_A_CODIGO = {slug: cod for cod, slug, _, _ in CARGOS}

CLASES = [  # PERMISOS.md §1.1
    ('C0', 'Seguridad', 'Riesgos, alertas, procedimientos, emergencias', True, True),
    ('C1', 'Operación del día', 'Tarea, ubicación, cuadrilla, materiales listos', True, False),
    ('C2', 'Técnico', 'Planos, cantidades, rendimientos, programa semanal', True, False),
    ('C3', 'Gestión', 'Programa maestro, avance global, subcontratos sin montos', True, False),
    ('C4', 'Comercial', 'Presupuesto, precios, contratos, estados de pago, utilidad', False, False),
    ('C5', 'Personal', 'Remuneraciones, licencias, salud', False, False),
]

ALCANCE = {'fr': 'frente', 'cu': 'cuadrilla', 'pe': 'persona', 'res': 'resumen'}
RANGO = {'N': 0, 'P': 1, 'V': 2, 'E': 3}


def q(v):
    """Literal SQL."""
    if v is None:
        return 'null'
    if isinstance(v, bool):
        return 'true' if v else 'false'
    if isinstance(v, (int, float)):
        return str(v)
    return "'" + str(v).replace("'", "''") + "'"


def celda(txt):
    t = re.sub(r'[¹²³]', '', txt.strip())
    if t in ('—', '-', ''):
        return 'N', None
    if t in ('E', 'V'):
        return t, 'obra'
    m = re.match(r'P·(\w+)', t)
    if m:
        return 'P', ALCANCE[m.group(1)]
    raise ValueError(f'celda desconocida: {txt!r}')


def leer_matriz():
    tipos, permisos = [], []
    fila_re = re.compile(r'^\|\s*(\d+)\s*\|\s*`([a-z_]+)`\s*([^|]*)\|\s*\**(C\d)\**\s*\|(.*)\|\s*$')
    for linea in open(PERMISOS_MD, encoding='utf-8'):
        m = fila_re.match(linea)
        if not m:
            continue
        orden, codigo, nombre, clase, resto = m.groups()
        celdas = [c for c in resto.split('|')]
        if len(celdas) != len(COLS):
            raise ValueError(f'fila {codigo}: {len(celdas)} celdas, esperaba {len(COLS)}')
        nombre = nombre.strip().strip('()') or codigo.replace('_', ' ')
        tipos.append((codigo, nombre, clase, int(orden)))
        for cargo, c in zip(COLS, celdas):
            nivel, alcance = celda(c)
            permisos.append((codigo, cargo, nivel, alcance))
    if len(tipos) < 20:
        raise SystemExit(f'Leí solo {len(tipos)} tipos de PERMISOS.md: revisa el formato de la tabla §2')
    # Practicante (PERMISOS.md §6, propuesta): como el capataz, sin tratos.
    for codigo, cargo, nivel, alcance in list(permisos):
        if cargo == 'CAP':
            if codigo == 'tratos':
                permisos.append((codigo, 'PRA', 'N', None))
            else:
                permisos.append((codigo, 'PRA', 'V' if nivel == 'E' else nivel, alcance))
    return tipos, permisos


def permisos_por_clase(tipos, permisos):
    """Regla gruesa cargo × clase: el nivel más alto del cargo entre los tipos de esa clase."""
    clase_de = {t[0]: t[2] for t in tipos}
    mejor = {}
    for tipo, cargo, nivel, alcance in permisos:
        k = (cargo, clase_de[tipo])
        if k not in mejor or RANGO[nivel] > RANGO[mejor[k][0]]:
            mejor[k] = (nivel, alcance)
    filas = []
    for cod, *_ in CARGOS:
        for clase, *_ in CLASES:
            nivel, alcance = mejor.get((cod, clase), ('N', None))
            if clase == 'C0' and nivel == 'N':  # C0 siempre pasa (PERMISOS.md §3; PRY con turno, nota ¹)
                nivel, alcance = 'V', 'obra'
            filas.append((cod, clase, nivel, alcance))
    return filas


def uid_hex(uid):
    return uid.replace(':', '').upper()


def main():
    tipos, permisos = leer_matriz()
    pc = permisos_por_clase(tipos, permisos)
    datos = json.load(open(os.path.join(OBRAS, 'personas.json'), encoding='utf-8'))

    out = []
    w = out.append
    w('-- seed.sql · GENERADO por scripts/generar_seed.py. No editar a mano.')
    w('-- TODO ES FICTICIO: personas, correos, teléfonos (+56 9 5555 = prueba, no marcar), obras y eventos.')
    w('-- Fuentes: docs/arquitectura/PERMISOS.md §2 y software/agente/datos/obras-ficticias/personas.json')
    w('')
    w('begin;')
    w('')
    w('-- Catálogos')
    for c in CLASES:
        w(f'insert into public.clases_informacion (codigo, nombre, descripcion, voz, siempre_pasa) values ({", ".join(q(x) for x in c)});')
    for c in CARGOS:
        w(f'insert into public.cargos (codigo, slug, nombre, nivel) values ({", ".join(q(x) for x in c)});')
    for t in tipos:
        w(f'insert into public.tipos_dato (codigo, nombre, clase, orden) values ({", ".join(q(x) for x in t)});')
    w('')
    w(f'-- Matriz tipo × cargo, versión {VERSION_POLITICA} (PERMISOS.md §2; practicante según §6)')
    for tipo, cargo, nivel, alcance in permisos:
        w(f'insert into public.permisos_tipo (version, tipo, cargo, nivel, alcance) values ({q(VERSION_POLITICA)}, {q(tipo)}, {q(cargo)}, {q(nivel)}, {q(alcance)});')
    w('')
    w('-- Regla gruesa cargo × clase (derivada de la matriz: el nivel más alto por clase; C0 siempre pasa)')
    for f in pc:
        w(f'insert into public.permisos_clase (cargo, clase, nivel, alcance) values ({", ".join(q(x) for x in f)});')
    w('')

    e = datos['empresa']
    w('-- Empresa y obras (ficticias)')
    w(f"insert into public.empresas (id, nombre, tipo) values ({q(e['id'])}, {q(e['nombre'])}, 'constructora');")
    for o in datos['obras']:
        w(f"insert into public.obras (id, empresa_id, nombre, detalle, estado, pausada, ficticia) values "
          f"({q(o['id'])}, {q(e['id'])}, {q(o['nombre'])}, {q(o['detalle'])}, {q(o['estado'])}, {q(o['pausada'])}, true);")
    w('')
    w('-- Personas (ficticias) y su contacto en tabla aparte')
    for p in datos['personas']:
        w(f"insert into public.personas (id, nombre, ficticia) values ({q(p['id'])}, {q(p['nombre'])}, true);")
        w(f"insert into public.personas_contacto (persona_id, correo, telefono) values ({q(p['id'])}, {q(p['correo'])}, {q(p['telefono'])});")
    w('')
    w('-- Membresías: el cargo es por obra (Luis Paredes es capataz en A y bodeguero en B)')
    mem_obra = {}
    for m in datos['membresias']:
        cargo = SLUG_A_CODIGO[m['rol']]
        mem_obra[m['id']] = m['obra_id']
        w(f"insert into public.membresias (id, persona_id, obra_id, cargo, estado, partida, revocada_en) values "
          f"({q(m['id'])}, {q(m['persona_id'])}, {q(m['obra_id'])}, {q(cargo)}, {q(m['estado'])}, {q(m.get('partida'))}, {q(m.get('revocada_en'))});")
    w('')
    w('-- Módulos de cintura. La demo puede correr en la obra CCHC (OBRA_DEMO=CCHC, software/agente): es la misma placa física que se mueve')
    w('-- de obra, así que los módulos de la obra A existen también ahí. Por eso la llave de dispositivos es (obra_id, id) (0003_modulo.sql).')
    dispositivos = list(datos['dispositivos'])
    if any(o['id'] == 'CCHC' for o in datos['obras']):
        dispositivos += [{**d, 'obra_id': 'CCHC'} for d in datos['dispositivos'] if d['obra_id'] == 'A']
    for d in dispositivos:
        w(f"insert into public.dispositivos (id, obra_id, tipo, nombre, nivel_autonomia, estado) values "
          f"({q(d['id'])}, {q(d['obra_id'])}, 'modulo_cintura', {q(d['nombre'])}, {q(d['nivel_autonomia'])}, {q(d['estado'])});")
    w('')
    w('-- Tarjetas NFC (UID sin separadores). La «desconocida» 04:00:00 no se siembra: no existe en la base a propósito.')
    for t in datos['tarjetas']:
        if not t['membresia_id']:
            continue
        w(f"insert into public.tarjetas (uid, obra_id, membresia_id, estado) values "
          f"({q(uid_hex(t['uid_nfc']))}, {q(mem_obra[t['membresia_id']])}, {q(t['membresia_id'])}, {q(t['estado'])});")
    w('')
    w(EJEMPLOS_EN_VIVO.strip())
    w('')
    w('commit;')
    open(SALIDA, 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print(f'seed.sql: {len(tipos)} tipos, {len(permisos)} celdas tipo×cargo, {len(pc)} celdas cargo×clase, '
          f"{len(datos['personas'])} personas, {len(datos['membresias'])} membresías")


# Ejemplos para que el monitor y la bitácora no partan vacíos. Ficticios, con hora relativa a cuando se siembra.
EJEMPLOS_EN_VIVO = r"""
-- ───────── Ejemplos «en vivo» (FICTICIOS) para que el monitor no parta vacío ─────────
insert into public.turnos (id, obra_id, tarjeta_uid, membresia_id, dispositivo_id, abierto_en, vence_en) values
  ('00000000-0000-4000-a000-000000000001', 'A', '04C35A', 'M-A04', 'RAD-4', now() - interval '12 minutes', now() + interval '18 minutes'),
  ('00000000-0000-4000-a000-000000000002', 'A', '04A17F', 'M-A01', 'RAD-2', now() - interval '6 minutes',  now() + interval '24 minutes');

-- Eventos del módulo (protocolo v1): solo hechos, UID enmascarado, sin batería (la placa no la mide). El estado va en estado_modulo.
insert into public.eventos_modulo (obra_id, dispositivo_id, tipo, payload, uid, membresia_id, cargo, permitido, ocurrido_en, creado_en) values
  ('A', 'RAD-4', 'hola',    '{"modulo":"RAD-4","version":"0.1.0"}', null, null, null, null, now() - interval '13 minutes', now() - interval '13 minutes'),
  ('A', 'RAD-4', 'tarjeta', '{"modulo":"RAD-4"}', '****5A', 'M-A04', 'CAP', true, now() - interval '12 minutes', now() - interval '12 minutes'),
  ('A', 'RAD-4', 'boton',   '{"modulo":"RAD-4","boton":"consulta","estado":"apretado"}', null, 'M-A04', 'CAP', null, now() - interval '11 minutes', now() - interval '11 minutes'),
  ('A', 'RAD-4', 'audio_fin','{"modulo":"RAD-4","motivo":"soltó","duracion_ms":2400}', null, 'M-A04', 'CAP', null, now() - interval '11 minutes', now() - interval '11 minutes'),
  ('A', 'RAD-2', 'tarjeta', '{"modulo":"RAD-2"}', '****7F', 'M-A01', 'AO', true, now() - interval '6 minutes', now() - interval '6 minutes'),
  ('A', 'RAD-2', 'boton',   '{"modulo":"RAD-2","boton":"consulta","estado":"apretado"}', null, 'M-A01', 'AO', null, now() - interval '5 minutes', now() - interval '5 minutes'),
  ('B', 'RAD-B1','tarjeta', '{"modulo":"RAD-B1"}', '****21', 'M-B02', 'CAP', true, now() - interval '4 minutes', now() - interval '4 minutes');

-- La pizarra: una fila por módulo. «Conectado» se calcula con visto_en (ver desde cuándo llegó la última señal).
insert into public.estado_modulo (obra_id, dispositivo_id, maquina, version, heap, uptime_s, wifi_rssi, bateria_mv, latencia_tarjeta_ms, capturas, fallas, visto_en, ocurrido_en) values
  ('A', 'RAD-2',  'con tarjeta', '0.1.0', 181000, 420, null, null,  640, 1, '{}'::jsonb, now(), now()),
  ('A', 'RAD-4',  'reposo',      '0.1.0', 182500, 840, null, null, 1250, 2,
     jsonb_build_object('enlace', jsonb_build_object('detalle', 'el PC no respondió en 8 s', 'en', now() - interval '9 minutes')), now(), now()),
  ('B', 'RAD-B1', 'reposo',      '0.1.0', 180200, 300, null, null,  720, 0, '{}'::jsonb, now(), now());

insert into public.consultas (id, obra_id, membresia_id, turno_id, canal, boton, texto, respuesta, cargo, tipo_dato, clase, herramienta, permitido, decision, fuente, version_politica, modelo, tokens_entrada, tokens_salida, costo_usd, latencia_ms, creado_en) values
  ('00000000-0000-4000-b000-000000000001', 'A', 'M-A04', '00000000-0000-4000-a000-000000000001', 'radio', 'consulta',
   'Mándame el detalle de la viga del eje B piso 8', 'V-B8 25x60, lámina E-08 rev C. Te la mando al WhatsApp.',
   'CAP', 'planos_vigentes', 'C2', 'bim_lamina', true, 'respondida', 'Lámina E-08 rev C (2-dic) · ficticio', 'v1-2026-12-16', 'ejemplo', 812, 41, 0.0012, 2300, now() - interval '11 minutes'),
  ('00000000-0000-4000-b000-000000000002', 'A', 'M-A04', '00000000-0000-4000-a000-000000000001', 'radio', 'consulta',
   '¿Cuánto cuesta el fierro del piso 8?', 'Eso no lo manejo para tu cargo. Pregúntale a la oficina técnica o el administrador de obra.',
   'CAP', 'costo_directo', 'C4', null, false, 'denegada', 'Matriz v1, fila 2', 'v1-2026-12-16', null, 0, 0, 0, 180, now() - interval '9 minutes'),
  ('00000000-0000-4000-b000-000000000003', 'A', 'M-A01', '00000000-0000-4000-a000-000000000002', 'radio', 'consulta',
   '¿Cuánto cuesta el fierro del piso 8?', 'Te lo mando al WhatsApp.',
   'AO', 'costo_directo', 'C4', 'bim_costo_partida', true, 'solo_whatsapp', 'Presupuesto rev 4, partida 3.2 · ficticio', 'v1-2026-12-16', 'ejemplo', 950, 30, 0.0011, 2100, now() - interval '5 minutes'),
  ('00000000-0000-4000-b000-000000000004', 'B', 'M-B02', null, 'radio', 'consulta',
   '¿Qué lámina tiene la V-B8?', 'Lámina E-08 rev A, cerchas nave 2.',
   'CAP', 'planos_vigentes', 'C2', 'bim_lamina', true, 'respondida', 'Lámina E-08 rev A · obra B · ficticio', 'v1-2026-12-16', 'ejemplo', 700, 20, 0.0008, 1900, now() - interval '4 minutes');

insert into public.alertas_canal (id, obra_id, canal, transcripcion, gravedad, lugar, estado, creado_en) values
  ('00000000-0000-4000-c000-000000000001', 'A', 'Canal 2 · terreno', 'están fumando en la zona de acopio', 'alta', 'Zona de acopio', 'abierta', now() - interval '3 minutes');

insert into public.acciones (obra_id, tipo, estado, consulta_id, alerta_id, destino_membresia_id, destino, resumen, fuente, creado_en) values
  ('A', 'whatsapp', 'enviada', '00000000-0000-4000-b000-000000000001', null, 'M-A04', 'capataz (quien preguntó)', 'Lámina E-08 rev C con el detalle de la V-B8', 'Lámina E-08 rev C · ficticio', now() - interval '10 minutes'),
  ('A', 'whatsapp', 'enviada', '00000000-0000-4000-b000-000000000003', null, 'M-A01', 'administrador de obra', 'Costo partida 3.2 piso 8 (monto solo por WhatsApp)', 'Presupuesto rev 4 · ficticio', now() - interval '5 minutes'),
  ('A', 'borrador_correo', 'borrador_listo', null, null, 'M-A02', 'proveedor de hormigón (borrador para oficina técnica)', 'El camión de las 11:00 se atrasó: correo listo para revisar y enviar', 'Programa de hormigonado 17-dic · ficticio', now() - interval '4 minutes'),
  ('A', 'llamada', 'contestada', null, '00000000-0000-4000-c000-000000000001', 'M-A01', 'administrador de obra', 'Llamada: reportan fumando en la zona de acopio', 'Oyente de canal, Canal 2', now() - interval '3 minutes');

insert into public.propuestas (obra_id, tipo, creada_por, texto, fuente, aprueba_cargo, estado, creado_en) values
  ('A', 'avance', 'M-A04', 'Moldaje piso 8 eje D al 100 %', 'Reporte por radio (1 fuente) · ficticio', 'JT', 'propuesta', now() - interval '8 minutes'),
  ('A', 'conocimiento', 'M-A05', 'Los separadores de 25 mm están en la bodega B3, caja azul de la repisa de abajo', 'Lo enseñó Rosa Díaz (maestra) · ficticio', 'JT', 'propuesta', now() - interval '7 minutes'),
  ('A', 'compra', 'M-A03', 'Pedir 1 t de fierro Ø22 para la V-B8 (stock en 0)', 'Bodega, conteo manual 11-dic · ficticio', 'AO', 'propuesta', now() - interval '2 minutes');
"""

if __name__ == '__main__':
    main()
