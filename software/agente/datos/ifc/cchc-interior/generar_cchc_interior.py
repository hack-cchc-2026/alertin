"""Genera cchc-interior.ifc: interior APROXIMADO del piso -1 de la sede CChC donde se hace el Hack CChC 2026.

Uso (desde esta carpeta):  python -I generar_cchc_interior.py [salida.ifc]

APROXIMADO · FICTICIO · SIN PLANOS OFICIALES. No hay planos públicos del edificio; la planta es una
interpretación del equipo a partir de datos publicados (ver README.md, «De dónde sale cada medida»).

Datos públicos usados:
- Sede del evento: Av. Apoquindo 6750, piso -1, Las Condes (Bases Hack CChC 2026 v3, Anexo 2, 3-dic-2026).
- Revista BiT 98 (sept-2014, CDT): 9 subterráneos en 28 m de profundidad; auditorio para 418 personas entre los
  niveles -1 y -2, con lobby, cafetería y salas de reuniones; estructura de marco perimetral (vigas y columnas) con
  núcleo; muros perimetrales de HA en el subterráneo; 4 ascensores para plantas bajas y 4 para plantas altas con
  paradas en -2 y -1; escaleras de escape presurizadas.
Todo lo demás (grilla, luces, espesores, distribución de salas, bodega, puertas) es INVENTADO para la demo.
"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from comun import Modelo, ROTULO  # noqa: E402

LETRAS = {"A": 0.0, "B": 12.0, "C": 24.0, "D": 36.0}
NUMEROS = {"1": 0.0, "2": 10.0, "3": 20.0, "4": 30.0}
ALTO = 4.0          # piso -1 a piso 1 (supuesto)
LOSA = 0.25
PILAR = 0.80
MURO_HA = 0.30
TABIQUE = 0.12
H40, H30 = "H40 hormigón armado (aprox.)", "H30 hormigón armado"
TAB = "Tabique de yeso-cartón sobre perfiles (aprox.)"
MADERA = "Puerta de madera"
ACERO = "Acero (cabina de ascensor)"
OBRA = "Sede CChC, piso -1 (aproximado)"


class Planta:
    def __init__(self, m: Modelo):
        self.m = m
        self.c = {"losas": [], "pilares": [], "muros": [], "tabiques": [], "puertas": [], "ascensores": [],
                  "escaleras": []}

    def ubic(self, el, piso_txt, ejes):
        self.m.pset(el, "Alertin_Ubicacion", {"Piso": piso_txt, "Eje": ejes, "EjesQueToca": ejes, "Obra": OBRA})

    def muro(self, piso, piso_txt, nombre, eje, x0, y0, x1, y1, esp, alto, material, tipo, puertas=(),
             cat="concrete", externo=False, desc=None):
        """Muro recto paralelo a X (y0 == y1) o a Y (x0 == x1). puertas: [(nombre, desde, ancho, alto)]
        con «desde» medido a lo largo del muro desde (x0, y0)."""
        m = self.m
        en_x = y0 == y1
        largo = (x1 - x0) if en_x else (y1 - y0)
        # Muros paralelos a Y: placement girado 90° (X local = +Y global) para que el Qto mida largo y ancho bien
        px, py = (x0, y0 - esp / 2) if en_x else (x0 + esp / 2, y0)
        rot = not en_x
        mu = m.elemento("IfcWall", nombre, piso, px, py, 0.0, largo, esp, alto, material, cat, predefinido=tipo,
                        tag=nombre, descripcion=desc or f"{nombre} (aproximado)", rot90=rot)
        m.pset(mu, "Pset_WallCommon", {"Reference": nombre, "IsExternal": externo,
                                       "LoadBearing": material != TAB})
        self.ubic(mu, piso_txt, eje)
        (self.c["tabiques"] if material == TAB else self.c["muros"]).append(mu)
        for (pn, desde, ancho, alto_p) in puertas:
            # coordenadas en el sistema local del muro: X a lo largo, Y en el espesor (0 a esp)
            if en_x:
                o = (x0 + desde, y0 - esp / 2 - 0.05)
                lv = (x0 + desde, y0 - 0.025)
            else:
                o = (x0 + esp / 2 + 0.05, y0 + desde)
                lv = (x0 + 0.025, y0 + desde)
            op = m.vano(mu, piso, f"VANO-{pn}", o[0], o[1], 0.0, ancho, esp + 0.10, alto_p, rot90=rot)
            pu = m.elemento("IfcDoor", pn, piso, lv[0], lv[1], 0.0, ancho, 0.05, alto_p, MADERA, "wood",
                            predefinido="DOOR", tag=pn, descripcion=f"Puerta {pn} (aproximado)", rot90=rot)
            pu.OverallWidth, pu.OverallHeight = ancho, alto_p
            m.relleno(op, pu)
            m.pset(pu, "Pset_DoorCommon", {"Reference": pn, "IsExternal": False})
            self.ubic(pu, piso_txt, eje)
            self.c["puertas"].append(pu)
        return mu

    def espacio(self, piso, piso_txt, nombre, largo_nombre, x0, y0, x1, y1, alto, ejes, desc=None):
        m = self.m
        s = m.elemento("IfcSpace", nombre, piso, x0, y0, 0.0, x1 - x0, y1 - y0, alto, predefinido="INTERNAL",
                       descripcion=desc or f"{largo_nombre} (aproximado)")
        s.LongName = largo_nombre
        m.pset(s, "Pset_SpaceCommon", {"Reference": nombre, "IsExternal": False})
        self.ubic(s, piso_txt, ejes)
        return s


def construir(salida: str):
    m = Modelo("cchc-interior", "Sede CChC · piso -1 del Hack CChC 2026 (aproximado)",
               "Interior aproximado del piso -1 de Av. Apoquindo 6750, Las Condes, hecho por el Equipo Alertín "
               "desde información pública. No es un plano de la CChC ni de sus arquitectos.")
    m.sitio_y_edificio("Terreno Apoquindo con Las Condes", "Edificio CChC (aproximado)",
                       f"{ROTULO}. Solo el sector de salones del piso -1 y el auditorio; el resto del edificio "
                       "(22 pisos, 9 subterráneos) no se modela.",
                       direccion={"lineas": ["Av. Apoquindo 6750"], "ciudad": "Las Condes",
                                  "region": "Región Metropolitana", "pais": "Chile"})
    m.pset(m.edificio, "Alertin_Rotulo", {
        "Rotulo": ROTULO,
        "Origen": "Interpretación del Equipo Alertín sobre datos públicos; sin planos oficiales",
        "FuenteSede": "Bases Generales Hack CChC 2026 v3, Anexo 2 (Apoquindo 6750, piso -1)",
        "FuenteEdificio": "Revista BiT 98, sept-2014, «Edificio corporativo de la CChC»",
        "NoUsarPara": "Evacuación, seguridad, diseño ni ninguna decisión sobre el edificio real",
    })

    p2 = m.piso("Piso -2", -2 * ALTO, "Solo la platea del auditorio (aproximado)")
    p1 = m.piso("Piso -1", -ALTO, "Piso del evento: salones, foyer, cafetería, núcleo y bodega (aproximado)")
    m.grilla(p1, "Grilla piso -1", LETRAS, NUMEROS, extension=3.0)
    pl = Planta(m)
    X, Y = LETRAS, NUMEROS

    # ── Piso -2: platea del auditorio (doble altura hasta el piso -1) ──
    lo = m.elemento("IfcSlab", "L-2-AB-14", p2, 0.0, 0.0, -LOSA, 12.0, 30.0, LOSA, H30, "concrete",
                    predefinido="FLOOR", tag="L-2-AB-14", descripcion="Losa platea auditorio (aproximado)")
    pl.ubic(lo, "-2", "A-B/1-4"); pl.c["losas"].append(lo)
    pl.muro(p2, "-2", "MP-2-A", "A", 0, 0, 0, 30, MURO_HA, ALTO, H30, "SOLIDWALL", externo=True,
            desc="Muro perimetral HA eje A, piso -2 (aproximado)")
    pl.muro(p2, "-2", "MP-2-1", "1", 0, 0, 12, 0, MURO_HA, ALTO, H30, "SOLIDWALL", externo=True)
    pl.muro(p2, "-2", "MP-2-4", "4", 0, 30, 12, 30, MURO_HA, ALTO, H30, "SOLIDWALL", externo=True)
    pl.muro(p2, "-2", "MA-2-B", "B", 12, 0, 12, 30, 0.25, ALTO, H30, "SOLIDWALL",
            desc="Muro auditorio eje B, piso -2 (aproximado)")
    pl.espacio(p2, "-2", "A-01", "Auditorio", 0.15, 0.15, 11.875, 29.85, 2 * ALTO, "A-B/1-4",
               desc="Auditorio para 418 personas entre -2 y -1 (BiT 98); forma, tamaño y platea aproximados")

    # ── Piso -1: losas por paño (sin losa en el auditorio, que es doble altura, ni en el núcleo) ──
    for (l0, l1, n0, n1) in [("B", "C", "1", "2"), ("B", "C", "3", "4"), ("C", "D", "1", "2"),
                             ("C", "D", "2", "3"), ("C", "D", "3", "4")]:
        nom = f"L-1-{l0}{l1}-{n0}{n1}"
        lo = m.elemento("IfcSlab", nom, p1, X[l0], Y[n0], -LOSA, X[l1] - X[l0], Y[n1] - Y[n0], LOSA, H30,
                        "concrete", predefinido="FLOOR", tag=nom, descripcion=f"Losa piso -1, paño {l0}-{l1}/{n0}-{n1} (aproximado)")
        pl.ubic(lo, "-1", f"{l0}-{l1}/{n0}-{n1}"); pl.c["losas"].append(lo)

    # Pilares en los cruces de grilla, salvo las 4 esquinas del núcleo (las toman sus muros)
    for l, x in X.items():
        for k, y in Y.items():
            if l in "BC" and k in "23":
                continue
            nom = f"P-{l}{k}-(-1)"
            pi = m.elemento("IfcColumn", nom, p1, x - PILAR / 2, y - PILAR / 2, 0.0, PILAR, PILAR, ALTO, H40,
                            "concrete", predefinido="COLUMN", tag=f"P-{l}{k}",
                            descripcion=f"Pilar {l}{k} piso -1, 0,80 × 0,80 (aproximado)")
            m.pset(pi, "Pset_ColumnCommon", {"Reference": f"P-{l}{k}", "LoadBearing": True})
            pl.ubic(pi, "-1", f"{l}{k}"); pl.c["pilares"].append(pi)

    # Muros perimetrales de HA (contención); el acceso al sector está en el eje 1
    pl.muro(p1, "-1", "MP-1-A", "A", 0, -0.15, 0, 30.15, MURO_HA, ALTO, H30, "SOLIDWALL", externo=True)
    pl.muro(p1, "-1", "MP-1-D", "D", 36, -0.15, 36, 30.15, MURO_HA, ALTO, H30, "SOLIDWALL", externo=True)
    pl.muro(p1, "-1", "MP-1-1", "1", 0, 0, 36, 0, MURO_HA, ALTO, H30, "SOLIDWALL", externo=True,
            puertas=[("PU-ACCESO", 17.0, 2.0, 2.4)],
            desc="Muro eje 1, piso -1; la puerta PU-ACCESO conecta con el resto del piso (aproximado)")
    pl.muro(p1, "-1", "MP-1-4", "4", 0, 30, 36, 30, MURO_HA, ALTO, H30, "SOLIDWALL", externo=True)

    # Muro del auditorio en el eje B (dos tramos; entre 2 y 3 lo cierra el núcleo)
    pl.muro(p1, "-1", "MA-1-B-12", "B", 12, 0, 12, 10, 0.25, ALTO, H30, "SOLIDWALL",
            puertas=[("PU-AUD-S", 4.1, 1.8, 2.4)])
    pl.muro(p1, "-1", "MA-1-B-34", "B", 12, 20, 12, 30, 0.25, ALTO, H30, "SOLIDWALL",
            puertas=[("PU-AUD-N", 4.1, 1.8, 2.4)])

    # Núcleo B-C / 2-3: escaleras E1 y E2, 4 ascensores de plantas bajas (LR) y 4 de plantas altas (HR), hall
    pl.muro(p1, "-1", "MN-S", "2", 12, 10, 24, 10, MURO_HA, ALTO, H40, "SHEAR",
            puertas=[("PU-E1", 0.8, 1.0, 2.2), ("PU-HALL-S", 5.0, 2.0, 2.4)], desc="Núcleo, muro sur (aproximado)")
    pl.muro(p1, "-1", "MN-N", "3", 12, 20, 24, 20, MURO_HA, ALTO, H40, "SHEAR",
            puertas=[("PU-HALL-N", 5.0, 2.0, 2.4), ("PU-E2", 10.2, 1.0, 2.2)], desc="Núcleo, muro norte (aproximado)")
    pl.muro(p1, "-1", "MN-O", "B", 12, 10, 12, 20, MURO_HA, ALTO, H40, "SHEAR", desc="Núcleo, muro oeste (aproximado)")
    pl.muro(p1, "-1", "MN-E", "C", 24, 10, 24, 20, MURO_HA, ALTO, H40, "SHEAR", desc="Núcleo, muro este (aproximado)")
    pl.muro(p1, "-1", "MN-E1", "B-C", 14.6, 10, 14.6, 20, 0.20, ALTO, H40, "SHEAR",
            desc="Núcleo, muro escalera E1 / ascensores LR (aproximado)")
    pl.muro(p1, "-1", "MN-LR", "B-C", 16.8, 10, 16.8, 20, 0.20, ALTO, H40, "SHEAR",
            puertas=[(f"PU-ASC-LR{i + 1}", 0.75 + 2.5 * i, 1.0, 2.2) for i in range(4)],
            desc="Núcleo, muro de puertas de ascensores de plantas bajas (aproximado)")
    pl.muro(p1, "-1", "MN-HR", "B-C", 19.2, 10, 19.2, 20, 0.20, ALTO, H40, "SHEAR",
            puertas=[(f"PU-ASC-HR{i + 1}", 0.75 + 2.5 * i, 1.0, 2.2) for i in range(4)],
            desc="Núcleo, muro de puertas de ascensores de plantas altas (aproximado)")
    pl.muro(p1, "-1", "MN-E2", "B-C", 21.4, 10, 21.4, 20, 0.20, ALTO, H40, "SHEAR",
            desc="Núcleo, muro ascensores HR / escalera E2 (aproximado)")
    for grupo, x0 in (("LR", 14.6), ("HR", 19.2)):
        for i in range(4):
            nom = f"ASC-{grupo}{i + 1}"
            a = m.elemento("IfcTransportElement", nom, p1, x0 + 0.3, 10.45 + 2.5 * i, 0.0, 1.6, 1.6, 2.3, ACERO,
                           "steel", predefinido="ELEVATOR", tag=nom,
                           descripcion=f"Cabina ascensor {'plantas bajas' if grupo == 'LR' else 'plantas altas'} {i + 1} (aproximado)")
            pl.ubic(a, "-1", "B-C/2-3"); pl.c["ascensores"].append(a)
    contrahuella, huella, n_esc = ALTO / 22, 0.40, 22
    for nom, x0, y_ini, signo in (("ESC-E1", 12.3, 10.6, 1), ("ESC-E2", 21.7, 19.4, -1)):
        sol = []
        for i in range(n_esc):
            y = y_ini + signo * i * huella - (huella if signo < 0 else 0)
            sol.append(m.prisma(2.0, huella, (i + 1) * contrahuella, ox=0.0, oy=y - 10.0, material_nombre=H30))
        e = m.elemento("IfcStair", nom, p1, x0, 10.0, 0.0, 0, 0, 0, H30, "concrete", predefinido="STRAIGHT_RUN_STAIR",
                       tag=nom, solidos=sol, descripcion=f"Escalera de escape presurizada {nom[-2:]}, un tramo simplificado (aproximado)")
        pl.ubic(e, "-1", "B-C/2-3"); pl.c["escaleras"].append(e)

    # Tabiques: pasillo en x = 26 y salones al oriente
    pl.muro(p1, "-1", "T-PAS", "C-D", 26, 0.15, 26, 29.85, TABIQUE, ALTO, TAB, "PARTITIONING", cat="gypsum",
            puertas=[("PU-SAL1", 3.0, 1.0, 2.2), ("PU-SAL2", 10.6, 1.0, 2.2), ("PU-SAL3", 18.1, 1.0, 2.2),
                     ("PU-BAN", 24.1, 1.0, 2.2), ("PU-BOD", 27.85, 1.0, 2.2)])
    for nom, y in (("T-75", 7.5), ("T-150", 15.0), ("T-225", 22.5), ("T-270", 27.0)):
        pl.muro(p1, "-1", nom, "C-D", 26.06, y, 35.85, y, TABIQUE, ALTO, TAB, "PARTITIONING", cat="gypsum")

    # Espacios del piso -1
    E = [("S-01", "Foyer y acreditación", 12.15, 0.15, 24.0, 9.85, "B-C/1-2"),
         ("S-02", "Cafetería", 12.15, 20.15, 24.0, 29.85, "B-C/3-4"),
         ("S-03", "Pasillo de salones", 24.0, 0.15, 25.94, 29.85, "C/1-4"),
         ("S-04", "Salón de trabajo 1", 26.06, 0.15, 35.85, 7.44, "C-D/1-2"),
         ("S-05", "Salón de trabajo 2", 26.06, 7.56, 35.85, 14.94, "C-D/1-3"),
         ("S-06", "Salón de trabajo 3", 26.06, 15.06, 35.85, 22.44, "C-D/2-4"),
         ("S-07", "Baños", 26.06, 22.56, 35.85, 26.94, "C-D/3-4"),
         ("B-01", "Bodega", 26.06, 27.06, 35.85, 29.85, "C-D/3-4"),
         ("N-01", "Hall de ascensores", 16.9, 10.15, 19.1, 19.85, "B-C/2-3"),
         ("N-02", "Escalera E1", 12.15, 10.15, 14.5, 19.85, "B-C/2-3"),
         ("N-03", "Escalera E2", 21.5, 10.15, 23.85, 19.85, "B-C/2-3"),
         ("N-04", "Ascensores plantas bajas (LR)", 14.7, 10.15, 16.7, 19.85, "B-C/2-3"),
         ("N-05", "Ascensores plantas altas (HR)", 19.3, 10.15, 21.3, 19.85, "B-C/2-3")]
    for nom, largo, x0, y0, x1, y1, ejes in E:
        pl.espacio(p1, "-1", nom, largo, x0, y0, x1, y1, ALTO - 0.4, ejes)

    c = pl.c
    m.clasificar(c["losas"], "3.1", "Losa HA")
    m.clasificar(c["pilares"], "3.2", "Pilar HA")
    m.clasificar(c["muros"], "3.4", "Muro HA")
    m.clasificar(c["escaleras"], "3.5", "Escalera HA")
    m.clasificar(c["tabiques"], "4.1", "Tabique")
    m.clasificar(c["puertas"], "6.2", "Puerta")
    m.clasificar(c["ascensores"], "7.1", "Ascensor")

    m.cantidades()
    m.propietario_y_guids()
    m.guardar(salida)
    return m


if __name__ == "__main__":
    aqui = os.path.dirname(os.path.abspath(__file__))
    salida = sys.argv[1] if len(sys.argv) > 1 else os.path.join(aqui, "cchc-interior.ifc")
    construir(salida)
    print(f"OK {salida}")
