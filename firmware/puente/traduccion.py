"""Traducción pura entre las tramas del módulo (protocolo v1) y los eventos del servidor (`POST /modulo/evento`).

Sin red ni puerto serie: solo datos. La tabla de referencia está en firmware/PROTOCOLO.md («Traducción del puente»).
El contrato del servidor es software/agente/servidor/src/modulo.mjs (solo lectura desde aquí).
"""
from __future__ import annotations

import json
import os

import protocolo as p

# Copia de TARJETAS_DEMO de software/agente/servidor/src/servidor.mjs (datos ficticios). test_traduccion.py avisa si se desfasa.
TARJETAS_DEMO = {
    "maestro": ("04D49C", "Maestra · Rosa Díaz (ficticia)"),
    "jefe_terreno": ("04B211", "Jefe de terreno · Martín"),
    "capataz": ("04C35A", "Capataz · Luis Paredes"),
    "administrador": ("04A17F", "Administrador · Rodrigo Requena"),
    "revocada": ("049901", "Tarjeta revocada"),
    "supervisor_coreano": ("04E5A1", "Supervisor de montaje · Park Ji-ho (ficticio, coreano)"),
}

# Las tarjetas reales NO se escriben en el repo: viven en un archivo del PC que mapea UID real → UID ficticio de la demo.
# {"<UID real en hex>": "<UID ficticio, p. ej. 04D49C>"}. Ruta: variable ALERTIN_ALIAS o ~/.config/alertin/alias-uid.json
RUTA_ALIAS = os.path.expanduser("~/.config/alertin/alias-uid.json")
SIN_ALIAS = "SIN-ALIAS"   # no es hexadecimal: el servidor la rechaza como desconocida y el UID real no sale del PC


def cargar_alias(ruta: str | None = None) -> dict[str, str]:
    ruta = ruta or os.environ.get("ALERTIN_ALIAS") or RUTA_ALIAS
    try:
        with open(ruta, encoding="utf-8") as f:
            crudo = json.load(f)
    except FileNotFoundError:
        return {}
    if not isinstance(crudo, dict):
        raise ValueError(f"{ruta}: debe ser un objeto {{UID real: UID ficticio}}")
    return {str(k).strip().upper(): str(v).strip().upper() for k, v in crudo.items() if not str(k).startswith("_")}


def enmascarar(uid_hex: str) -> str:
    """Para pantallas y bitácoras del puente: nunca el UID completo."""
    return "****" + uid_hex[-2:] if uid_hex else "(vacío)"


def aplicar_alias(uid_hex: str, alias: dict[str, str]) -> str:
    return alias.get(uid_hex.upper(), SIN_ALIAS)


# ── Módulo → servidor ────────────────────────────────────────────────────────────────────────────

def evento_de_trama(t: p.Trama, modulo: str, alias: dict[str, str]) -> dict | None:
    """Evento para el servidor, o None si esa trama no se reenvía (AUDIO, ESTADO periódico, ERROR del enlace…)."""
    if t.tipo == p.HOLA:
        h = p.leer_hola(t.payload)
        ev = {"modulo": modulo, "tipo": "hola", "version": h["version"]}
        if h["bateria_mv"] is not None:
            ev["bateria_mv"] = h["bateria_mv"]
        return ev
    if t.tipo == p.TARJETA:
        return {"modulo": modulo, "tipo": "tarjeta", "uid": aplicar_alias(p.leer_tarjeta(t.payload), alias)}
    if t.tipo == p.BOTON:
        b = p.leer_boton(t.payload)
        return {"modulo": modulo, "tipo": "boton", "boton": b["boton"], "estado": b["estado"]}
    if t.tipo == p.ESTADO:
        e = p.leer_estado(t.payload)
        return {"modulo": modulo, "tipo": "estado", **e}
    if t.tipo == p.ERROR:
        e = p.leer_error(t.payload)
        return {"modulo": modulo, "tipo": "error", "pieza": e["pieza"], "detalle": e["detalle"]}
    return None


# ── Servidor → módulo ────────────────────────────────────────────────────────────────────────────

def patron_de_led(color: str | None, modo: str | None) -> int:
    """Un solo LED: el color del servidor se vuelve patrón (PROTOCOLO.md)."""
    if modo == "fijo":
        return p.PATRONES["fijo"]
    if modo == "apagado":
        return p.PATRONES["apagado"]
    if modo == "parpadeo" and color == "naranjo":
        return p.PATRONES["parpadeo_rapido"]
    return p.PATRONES["parpadeo_lento"]


def tramas_de_respuesta(resp: dict) -> list[tuple[int, bytes]]:
    """(tipo, payload) por cada mensaje de la respuesta del servidor. `acuse` no se reenvía: el módulo ya sonó al apretar el botón."""
    salida: list[tuple[int, bytes]] = []
    for m in resp.get("mensajes") or []:
        tipo = m.get("tipo")
        if tipo == "rol":
            salida.append((p.ROL, p.armar_rol(bool(m.get("permitido")), m.get("cargo") or "", m.get("nombre") or "")))
        elif tipo == "led":
            salida.append((p.LED, p.armar_led(patron_de_led(m.get("color"), m.get("modo")))))
    return salida
