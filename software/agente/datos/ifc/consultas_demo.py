"""Comprueba que las consultas de los guiones de Alertín encuentran su elemento en los IFC de preparación.

Uso:
  python -I consultas_demo.py                       # corre las consultas de los guiones y verifica lo esperado
  python -I consultas_demo.py "detalle viga eje B piso 8"            # una consulta suelta a la obra A
  python -I consultas_demo.py --cchc "dónde está la bodega"          # una consulta suelta al interior CChC

Es solo lectura y es preparación (no es el código de la demo): muestra que el dato que necesita cada guion
existe en el modelo, con su GUID como fuente. Las respuestas son FICTICIAS.
Guiones: conocimiento/arquitectura/FLUJOS-WHATSAPP-Y-RADIO.md (§1 detalle de viga, §2 avance, §3 foto) y
DEMO-BODEGA.md.
"""
from __future__ import annotations

import os
import re
import sys
import unicodedata

import ifcopenshell
import ifcopenshell.util.element as ue

AQUI = os.path.dirname(os.path.abspath(__file__))
OBRA_A = os.path.join(AQUI, "obra-a-las-acacias", "obra-a-las-acacias.ifc")
CCHC = os.path.join(AQUI, "cchc-interior", "cchc-interior.ifc")

TIPOS = {"viga": "IfcBeam", "pilar": "IfcColumn", "columna": "IfcColumn", "losa": "IfcSlab", "muro": "IfcWall"}
PARTIDAS = {"moldaje": "Moldaje", "fierro": "Fierro", "hormigon": "Hormigon"}


def norm(t: str) -> str:
    t = unicodedata.normalize("NFD", t.lower())
    return "".join(c for c in t if unicodedata.category(c) != "Mn")


class Obra:
    def __init__(self, ruta):
        self.f = ifcopenshell.open(ruta)
        self.idx = []
        for el in self.f.by_type("IfcElement") + self.f.by_type("IfcSpace"):
            ps = ue.get_psets(el)
            self.idx.append((el, ps))

    def piso_en_curso(self):
        for el, ps in self.idx:
            if ps.get("Alertin_Avance", {}).get("Moldaje") == "EN_EJECUCION":
                return ps["Alertin_Ubicacion"]["Piso"]
        return None

    def buscar(self, clase=None, piso=None, eje=None, toca=None):
        out = []
        for el, ps in self.idx:
            u = ps.get("Alertin_Ubicacion", {})
            if clase and not el.is_a(clase):
                continue
            if piso is not None and u.get("Piso") != str(piso):
                continue
            if eje is not None and u.get("Eje") != eje:
                continue
            if toca is not None and toca not in (u.get("EjesQueToca") or "").split(","):
                continue
            out.append((el, ps))
        return out


def responder_obra(o: Obra, consulta: str) -> dict:
    q = norm(consulta)
    m_piso = re.search(r"piso\s*(\d+)", q)
    m_eje = re.search(r"eje\s*([a-z]\d?|\d)\b", q)
    tipo = next((TIPOS[k] for k in TIPOS if re.search(rf"\b{k}", q)), None)
    partida = next((PARTIDAS[k] for k in PARTIDAS if k in q), None)

    if "bodega" in q:
        r = [(el, ps) for el, ps in o.buscar("IfcSpace") if el.LongName == "Bodega"]
        if not r:
            return {"ok": False, "texto": "No encuentro la bodega en el modelo."}
        el, ps = r[0]
        area = ps.get("Qto_SpaceBaseQuantities", {}).get("NetFloorArea")
        return {"ok": True, "elemento": el.Name, "guid": el.GlobalId,
                "texto": f"Bodega {el.Name}: piso {ps['Alertin_Ubicacion']['Piso']}, ejes {ps['Alertin_Ubicacion']['Eje']}, "
                         f"{area:.1f} m² (el stock vive fuera del IFC)."}

    piso = int(m_piso.group(1)) if m_piso else None
    eje = m_eje.group(1).upper() if m_eje else None

    if partida:  # «avance eje D moldaje»: si no dice piso, se pregunta; para el guion se usa el piso en curso
        piso_usado = piso if piso is not None else o.piso_en_curso()
        r = o.buscar(piso=piso_usado, toca=eje) if eje else o.buscar(piso=piso_usado)
        # moldaje, fierro y hormigón del piso en curso = losa y vigas (los pilares de ese piso van después)
        clases = (tipo,) if tipo else ("IfcSlab", "IfcBeam")
        r = [(el, ps) for el, ps in r if "Alertin_Avance" in ps and el.is_a() in clases]
        if not r:
            return {"ok": False, "texto": f"No encuentro elementos en el eje {eje}, piso {piso_usado}."}
        estados = {}
        for el, ps in r:
            estados.setdefault(ps["Alertin_Avance"][partida], []).append(el.Name)
        resumen = "; ".join(f"{k}: {len(v)}" for k, v in sorted(estados.items()))
        return {"ok": True, "piso": piso_usado, "n": len(r), "estados": estados,
                "texto": f"Eje {eje}, piso {piso_usado}{' (piso en curso, no lo dijo)' if piso is None else ''}: "
                         f"{partida.lower()} en {len(r)} elementos → {resumen}."}

    if tipo and piso is not None and eje:
        r = o.buscar(tipo, piso=piso, eje=eje)
        if not r:
            palabra = next(k for k in TIPOS if TIPOS[k] == tipo)
            return {"ok": False, "texto": f"No encuentro {palabra} en el eje {eje}, piso {piso}. ¿Otro eje?"}
        el, ps = r[0]
        doc = ps.get("Alertin_Documentacion", {})
        refs = [rel.RelatingDocument for rel in getattr(el, "HasAssociations", [])
                if rel.is_a("IfcRelAssociatesDocument")]
        return {"ok": True, "elemento": el.Name, "lamina": doc.get("Lamina"), "guid": el.GlobalId,
                "doc_ifc": refs[0].Identification if refs else None,
                "texto": f"{el.Name}. Lámina {doc.get('Lamina')} rev. {doc.get('Revision')} "
                         f"({doc.get('TituloLamina')}). Fuente: GUID {el.GlobalId}."}

    return {"ok": False, "texto": "No te entendí. Escríbeme corto: qué necesitas y en qué piso y eje."}


def responder_cchc(o: Obra, consulta: str) -> dict:
    q = norm(consulta)
    claves = [("bodega", "Bodega"), ("salon de trabajo 1", "Salón de trabajo 1"),
              ("salon de trabajo 2", "Salón de trabajo 2"), ("salon de trabajo 3", "Salón de trabajo 3"),
              ("auditorio", "Auditorio"), ("cafeteria", "Cafetería"), ("bano", "Baños"),
              ("ascensor", "Hall de ascensores"), ("escalera", "Escalera E1"), ("foyer", "Foyer y acreditación"),
              ("acreditacion", "Foyer y acreditación")]
    for k, nombre in claves:
        if k in q:
            r = [(el, ps) for el, ps in o.buscar("IfcSpace") if el.LongName == nombre]
            if r:
                el, ps = r[0]
                u = ps["Alertin_Ubicacion"]
                area = ps.get("Qto_SpaceBaseQuantities", {}).get("NetFloorArea", 0)
                return {"ok": True, "elemento": el.Name, "guid": el.GlobalId,
                        "texto": f"{nombre} ({el.Name}): piso {u['Piso']}, ejes {u['Eje']}, {area:.0f} m² "
                                 f"(modelo aproximado, sin planos oficiales)."}
    return {"ok": False, "texto": "No encuentro ese recinto en el modelo aproximado de la sede."}


# Consultas de los guiones con lo que se espera encontrar
CASOS_OBRA = [
    ("detalle viga eje B piso 8", lambda r: r["ok"] and r["elemento"] == "V-B8" and r["lamina"] == "E-08"
     and r["doc_ifc"] == "E-08"),
    ("Alertín, detalle viga eje B, piso 8.", lambda r: r["ok"] and r["elemento"] == "V-B8"),
    ("avance eje D moldaje", lambda r: r["ok"] and r["piso"] == "8" and set(r["estados"]) == {"EN_EJECUCION"}),
    ("avance eje D piso 8 moldaje", lambda r: r["ok"] and r["n"] >= 5),
    ("fierro eje C piso 8", lambda r: r["ok"] and "Fierro" not in r["estados"]),
    ("viga eje E piso 8", lambda r: not r["ok"] and "No encuentro" in r["texto"]),
    ("pilar eje B2 piso 8", lambda r: r["ok"] and r["elemento"] == "P-B2-8" and r["lamina"] == "E-08"),
    ("dónde está la bodega", lambda r: r["ok"] and r["elemento"] == "B-01"),
    ("alertin el d 8 q onda", lambda r: not r["ok"]),
]
CASOS_CCHC = [
    ("dónde está la bodega", lambda r: r["ok"] and r["elemento"] == "B-01"),
    ("cómo llego al salón de trabajo 2", lambda r: r["ok"] and r["elemento"] == "S-05"),
    ("dónde está el auditorio", lambda r: r["ok"] and r["elemento"] == "A-01"),
    ("ascensores", lambda r: r["ok"] and r["elemento"] == "N-01"),
]


def main(argv):
    if len(argv) > 1:
        if argv[1] == "--cchc":
            print(responder_cchc(Obra(CCHC), " ".join(argv[2:]))["texto"])
        else:
            print(responder_obra(Obra(OBRA_A), " ".join(argv[1:]))["texto"])
        return 0
    fallas = 0
    for titulo, ruta, casos, fn in (("Obra A «Edificio Las Acacias» (ficticio)", OBRA_A, CASOS_OBRA, responder_obra),
                                    ("Sede CChC piso -1 (aproximado)", CCHC, CASOS_CCHC, responder_cchc)):
        o = Obra(ruta)
        print(f"\n== {titulo} · {os.path.basename(ruta)}")
        for consulta, esperado in casos:
            r = fn(o, consulta)
            ok = bool(esperado(r))
            fallas += not ok
            print(f"[{'OK ' if ok else 'FALLA'}] «{consulta}» → {r['texto']}")
    print(f"\n{'Todas las consultas encuentran su elemento.' if not fallas else f'{fallas} consultas fallaron.'}")
    return 1 if fallas else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
