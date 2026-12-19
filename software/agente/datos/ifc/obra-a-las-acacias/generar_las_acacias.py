"""Genera obra-a-las-acacias.ifc: obra FICTICIA «Edificio Las Acacias» para los guiones de Alertín.

Uso (desde esta carpeta):  python -I generar_las_acacias.py [salida.ifc]
Requiere ifcopenshell 0.9.0.post1 e ifc5d 0.9.0 (ver ../requirements.txt).

Qué trae (todo ficticio, ningún dato es de una obra real):
- 12 pisos de hormigón armado (P1-P12, 2,70 m entre losas) + cubierta, IFC4, metros.
- Grilla A-D (X: 0, 6, 12, 18 m) × 1-4 (Y: 0, 5, 10, 15 m) como IfcGrid en cada piso.
- Por piso: 16 pilares 0,40 × 0,40 (H30), 9 paños de losa de 0,18 (1 paño = 1 IfcSlab = 1 GUID),
  vigas 0,25 × 0,50 (0,32 descolgada) en los 8 ejes (las de eje letra continuas, las de eje número
  por vano), muros de HA de 0,20 (H25) en las fachadas de los ejes 1 y 4 con 4 ventanas.
- Viga del eje B del piso 8 = «V-B8», ligada a la lámina «E-08» (propiedad + IfcDocumentReference).
- Avance sembrado (moldaje, fierro, hormigón) en el pset propio Alertin_Avance: P1-P7 ejecutado,
  P8 en curso (moldaje listo salvo el eje D, fierro en curso en el eje A y el vano A-B), P9 en adelante sin iniciar.
- Bodega: IfcSpace «Bodega» (3 × 2 m) en el piso 1, entre los ejes A-B / 1-2.
"""
from __future__ import annotations

import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
from comun import Modelo, ROTULO  # noqa: E402

LETRAS = {"A": 0.0, "B": 6.0, "C": 12.0, "D": 18.0}
NUMEROS = {"1": 0.0, "2": 5.0, "3": 10.0, "4": 15.0}
ALTO_PISO = 2.70
N_PISOS = 12
PISO_EN_CURSO = 8
LOSA = 0.18
VIGA_B, VIGA_H = 0.25, 0.50
PILAR = 0.40
MURO = 0.20
H30, H25 = "H30 hormigón armado", "H25 hormigón armado"
VIDRIO = "Aluminio y vidrio"
FECHA_AVANCE = "2026-12-12"


def vanos(ejes: dict):
    claves = list(ejes)
    return [(claves[i], claves[i + 1]) for i in range(len(claves) - 1)]


def estado_avance(piso: int, clase: str, ejes: set[str]) -> dict:
    """Avance ficticio sembrado. Devuelve {Moldaje, Fierro, Hormigon} con valores NO_INICIADO/EN_EJECUCION/EJECUTADO."""
    hecho = {"Moldaje": "EJECUTADO", "Fierro": "EJECUTADO", "Hormigon": "EJECUTADO"}
    nada = {"Moldaje": "NO_INICIADO", "Fierro": "NO_INICIADO", "Hormigon": "NO_INICIADO"}
    if piso < PISO_EN_CURSO:
        return hecho
    if piso > PISO_EN_CURSO or clase in ("IfcColumn", "IfcWall"):
        # pilares y muros del piso 8 van después de hormigonar la losa del 8
        return nada
    # piso 8, losa y vigas (las que se construyen con la losa del piso 8)
    return {
        "Moldaje": "EN_EJECUCION" if "D" in ejes else "EJECUTADO",
        "Fierro": "EN_EJECUCION" if ejes and ejes <= {"A", "B", "1", "2", "3", "4"} and "A" in ejes else "NO_INICIADO",
        "Hormigon": "NO_INICIADO",
    }


def lamina(piso_num: int, cubierta: bool = False):
    if cubierta:
        return "E-13", "Estructura cubierta: vigas y losa"
    return f"E-{piso_num:02d}", f"Estructura piso {piso_num}: vigas, losa y pilares"


def comunes(m: Modelo, el, clase, piso_num, eje, ejes: set[str], lam, ref, cubierta=False, externo=False):
    pset_comun = {"IfcColumn": "Pset_ColumnCommon", "IfcBeam": "Pset_BeamCommon",
                  "IfcSlab": "Pset_SlabCommon", "IfcWall": "Pset_WallCommon"}[clase]
    m.pset(el, pset_comun, {"Reference": ref, "LoadBearing": True, "IsExternal": externo})
    m.pset(el, "Pset_ConcreteElementGeneral", {"StrengthClass": "H25" if clase == "IfcWall" else "H30"})
    m.pset(el, "Alertin_Ubicacion", {
        "Piso": "Cubierta" if cubierta else str(piso_num),
        "Eje": eje,
        "EjesQueToca": ",".join(sorted(ejes, key=lambda s: (s.isdigit(), s))),
        "Obra": "Edificio Las Acacias (ficticio)",
    })
    m.pset(el, "Alertin_Documentacion", {
        "Lamina": lam[0], "TituloLamina": lam[1], "Revision": "B",
        "EstadoLamina": "Para construcción (ficticio)",
    })
    av = estado_avance(99 if cubierta else piso_num, clase, ejes)
    m.pset(el, "Alertin_Avance", {**av, "FechaActualizacion": FECHA_AVANCE,
                                   "Fuente": "Sembrado ficticio para la demo; no es avance real"})


def construir(salida: str):
    m = Modelo("obra-a-las-acacias", "Edificio Las Acacias (ficticio)",
               "Obra ficticia A de los guiones de Alertín. Ninguna medida corresponde a un proyecto real.")
    m.sitio_y_edificio("Terreno Las Acacias (ficticio)", "Edificio Las Acacias",
                       f"{ROTULO}. Edificio de 12 pisos de hormigón armado inventado para la demo del Hack CChC 2026.")
    m.pset(m.edificio, "Alertin_Rotulo", {
        "Rotulo": ROTULO, "Obra": "A (ficticia)",
        "Origen": "Generado con IfcOpenShell por el Equipo Alertín; sin planos ni datos de una obra real",
        "NoUsarPara": "Diseño, cálculo, cubicación real ni licitación",
    })

    niveles = [(n, f"P{n}", (n - 1) * ALTO_PISO, False) for n in range(1, N_PISOS + 1)]
    niveles.append((N_PISOS + 1, "Cubierta", N_PISOS * ALTO_PISO, True))
    xs, ys = LETRAS, NUMEROS
    x_max, y_max = max(xs.values()), max(ys.values())

    for n, nombre, elev, cub in niveles:
        piso = m.piso(nombre, elev, "Cubierta (ficticio)" if cub else f"Piso {n} (ficticio)")
        m.grilla(piso, f"Grilla {nombre}", xs, ys)
        lam = lamina(n, cub)
        tag_piso = "Cub" if cub else str(n)
        losas, vigas, pilares, muros, ventanas = [], [], [], [], []

        # Losas: 9 paños por piso, superficie superior en la cota del piso
        for (l0, l1) in vanos(xs):
            for (n0, n1) in vanos(ys):
                nom = f"L-{tag_piso}-{l0}{l1}-{n0}{n1}"
                el = m.elemento("IfcSlab", nom, piso, xs[l0], ys[n0], -LOSA,
                                xs[l1] - xs[l0], ys[n1] - ys[n0], LOSA, H30, "concrete",
                                predefinido="ROOF" if cub else "FLOOR", tag=nom,
                                descripcion=f"Losa {nombre}, paño {l0}-{l1} / {n0}-{n1} (ficticio)")
                ejes = {l0, l1, n0, n1}
                comunes(m, el, "IfcSlab", n, f"{l0}-{l1}/{n0}-{n1}", ejes, lam, nom, cub, externo=cub)
                losas.append(el)

        # Vigas bajo la losa (no en P1, que es losa sobre terreno)
        if n > 1:
            for l, x in xs.items():  # ejes letra: continuas de 1 a 4
                nom = f"V-{l}{'Cub' if cub else n}"
                el = m.elemento("IfcBeam", nom, piso, x - VIGA_B / 2, -PILAR / 2, -VIGA_H,
                                VIGA_B, y_max + PILAR, VIGA_H - LOSA, H30, "concrete", predefinido="BEAM", tag=nom,
                                descripcion=f"Viga eje {l}, {nombre}, 0,25 × 0,50 (0,32 descolgada), ejes 1 a 4 (ficticio)")
                comunes(m, el, "IfcBeam", n, l, {l}, lam, nom, cub)
                vigas.append(el)
            for k, y in ys.items():  # ejes número: por vano entre vigas de eje letra
                for (l0, l1) in vanos(xs):
                    nom = f"V-{k}-{tag_piso}-{l0}{l1}"
                    x0 = xs[l0] + VIGA_B / 2
                    el = m.elemento("IfcBeam", nom, piso, x0, y - VIGA_B / 2, -VIGA_H,
                                    xs[l1] - xs[l0] - VIGA_B, VIGA_B, VIGA_H - LOSA, H30, "concrete",
                                    predefinido="BEAM", tag=nom,
                                    descripcion=f"Viga eje {k}, vano {l0}-{l1}, {nombre} (ficticio)")
                    comunes(m, el, "IfcBeam", n, k, {k, l0, l1}, lam, nom, cub)
                    vigas.append(el)

        if not cub:
            alto_libre = ALTO_PISO - VIGA_H
            # Pilares: del piso hasta el fondo de las vigas del piso de arriba
            for l, x in xs.items():
                for k, y in ys.items():
                    nom = f"P-{l}{k}-{n}"
                    el = m.elemento("IfcColumn", nom, piso, x - PILAR / 2, y - PILAR / 2, 0.0,
                                    PILAR, PILAR, alto_libre, H30, "concrete", predefinido="COLUMN", tag=f"P-{l}{k}",
                                    descripcion=f"Pilar {l}{k}, piso {n}, 0,40 × 0,40 (ficticio)")
                    comunes(m, el, "IfcColumn", n, f"{l}{k}", {l, k}, lam, nom,
                            externo=(l in "AD" or k in "14"))
                    pilares.append(el)
            # Muros de fachada en los ejes 1 y 4, entre caras de pilares; ventana en los vanos A-B y C-D
            for k in ("1", "4"):
                y = ys[k]
                for (l0, l1) in vanos(xs):
                    nom = f"M-{k}-{n}-{l0}{l1}"
                    x0, x1 = xs[l0] + PILAR / 2, xs[l1] - PILAR / 2
                    muro = m.elemento("IfcWall", nom, piso, x0, y - MURO / 2, 0.0,
                                      x1 - x0, MURO, alto_libre, H25, "concrete", predefinido="SOLIDWALL", tag=nom,
                                      descripcion=f"Muro HA eje {k}, vano {l0}-{l1}, piso {n} (ficticio)")
                    comunes(m, muro, "IfcWall", n, k, {k, l0, l1}, lam, nom, externo=True)
                    muros.append(muro)
                    if (l0, l1) in (("A", "B"), ("C", "D")):
                        ancho, alto, antepecho = 1.60, 1.20, 0.90
                        xv = (x0 + x1) / 2 - ancho / 2
                        op = m.vano(muro, piso, f"VANO-{nom}", xv, y - MURO / 2 - 0.05, antepecho,
                                    ancho, MURO + 0.10, alto)
                        nv = f"VE-{k}-{n}-{l0}{l1}"
                        ven = m.elemento("IfcWindow", nv, piso, xv, y - 0.03, antepecho, ancho, 0.06, alto,
                                         VIDRIO, "glass", predefinido="WINDOW", tag=nv,
                                         descripcion=f"Ventana fachada eje {k}, vano {l0}-{l1}, piso {n} (ficticio)")
                        ven.OverallWidth, ven.OverallHeight = ancho, alto
                        m.relleno(op, ven)
                        m.pset(ven, "Pset_WindowCommon", {"Reference": nv, "IsExternal": True})
                        ventanas.append(ven)

        m.clasificar(losas, "3.1", "Losa HA")
        if pilares:
            m.clasificar(pilares, "3.2", "Pilar HA")
        if vigas:
            m.clasificar(vigas, "3.3", "Viga HA")
        if muros:
            m.clasificar(muros, "3.4", "Muro HA")
        if ventanas:
            m.clasificar(ventanas, "6.1", "Ventana de aluminio")
        m.documento(losas + vigas + pilares + muros, lam[0], lam[1],
                    f"Lámina ficticia de la obra A. {ROTULO}.")

        if n == 1:
            b = m.elemento("IfcSpace", "B-01", piso, 0.4, 0.4, 0.0, 3.0, 2.0, 2.2, predefinido="INTERNAL",
                           descripcion="Bodega de obra del piso 1 (ficticio); el stock vive fuera del IFC")
            b.LongName = "Bodega"
            m.pset(b, "Pset_SpaceCommon", {"Reference": "B-01", "IsExternal": False})
            m.pset(b, "Alertin_Ubicacion", {"Piso": "1", "Eje": "A-B/1-2", "EjesQueToca": "A,B,1,2",
                                            "Obra": "Edificio Las Acacias (ficticio)"})

    m.cantidades()
    m.propietario_y_guids()
    m.guardar(salida)
    return m


if __name__ == "__main__":
    aqui = os.path.dirname(os.path.abspath(__file__))
    salida = sys.argv[1] if len(sys.argv) > 1 else os.path.join(aqui, "obra-a-las-acacias.ifc")
    construir(salida)
    print(f"OK {salida}")
