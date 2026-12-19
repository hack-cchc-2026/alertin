"""Corre un IDS 1.0 contra un IFC con IfcTester y muestra N de M por especificación.

Uso: python -I validar_ids.py [ruta.ids] [ruta.ifc]
Por defecto: ../ids/avance-propio.ids contra obra-a-las-acacias/obra-a-las-acacias.ifc.
Tres chequeos: el IDS es válido contra el XSD (si no, se detiene), la aplicabilidad encuentra elementos
(0 aplicables = instrumento roto, salvo especificaciones opcionales o prohibitivas) y el resultado por especificación.
"""
import os
import sys

import ifcopenshell
import ifctester.ids

AQUI = os.path.dirname(os.path.abspath(__file__))
ids_ruta = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, "..", "ids", "avance-propio.ids")
ifc_ruta = sys.argv[2] if len(sys.argv) > 2 else os.path.join(AQUI, "obra-a-las-acacias", "obra-a-las-acacias.ifc")

ids = ifctester.ids.open(ids_ruta, validate=True)  # lanza excepción si no cumple el XSD de IDS 1.0
ifc = ifcopenshell.open(ifc_ruta)
ids.validate(ifc)
print(f"IDS {os.path.basename(ids_ruta)} (XSD válido) · IFC {os.path.basename(ifc_ruta)} ({ifc.schema})")
for s in ids.specifications:
    aplica = len(s.applicable_entities)
    fallan = len(s.failed_entities)
    cumple = aplica - fallan
    nota = ""
    if aplica == 0 and s.minOccurs and s.minOccurs > 0:
        nota = "  ← 0 aplicables: revisar la aplicabilidad"
    estado = "PASA" if s.status else "FALLA"
    print(f"{estado:5} {s.name}: aplica a {aplica}, cumplen {cumple}{nota}")
