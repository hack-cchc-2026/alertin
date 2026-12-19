"""Prueba del enlace USB con la placa (firmware/esp32/pruebas/prueba_enlace.cpp): ¿se pierde o se daña algo a 921.600 baudios?

    python3 -I firmware/puente/probar_enlace.py [--puerto /dev/ttyUSB0] [--segundos 60] [--factor 1.0]

Manda AUDIO de bajada (960 bytes cada 30 ms ÷ factor) con un contador, recibe el AUDIO de subida que genera la placa y cuenta huecos,
bytes dañados y tramas con CRC malo en los dos sentidos. `--factor 3` exige tres veces la velocidad del audio real.
Sale con 0 si no se perdió nada y con 1 si hubo pérdidas. Necesita pyserial (`apt install python3-serial`).
"""
from __future__ import annotations

import argparse
import os
import re
import struct
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import protocolo as p  # noqa: E402

PERIODO_S = 0.030


def _informe(detalle: str) -> dict:
    return {k: int(v) for k, v in re.findall(r"(\w+)=(\d+)", detalle)}


def _patron_ok(payload: bytes, contador: int) -> bool:
    return len(payload) == p.MAX_AUDIO and all(payload[i] == ((i * 7 + contador) & 0xFF) for i in range(4, len(payload)))


def correr(ser, segundos: float = 60.0, factor: float = 1.0, log=print, espera_hola: float = 8.0) -> dict:
    """Corre la prueba sobre un puerto ya abierto (con timeout=0). Devuelve las cifras y `ok`."""
    ps = p.Parser()
    seq = 0
    res = {"enviadas": 0, "recibidas": 0, "huecos_subida": 0, "patron_malo": 0, "informes": 0, "hola": None, "final": None}
    informes: list[dict] = []
    esperado_subida = None

    def procesar(tramas):
        nonlocal esperado_subida
        for t in tramas:
            if t.tipo == p.HOLA:
                res["hola"] = p.leer_hola(t.payload); res["descartados_antes"] = ps.descartados
            elif t.tipo == p.AUDIO and len(t.payload) >= 4:
                c = struct.unpack_from("<I", t.payload)[0]
                if esperado_subida is not None and c != esperado_subida:
                    res["huecos_subida"] += (c - esperado_subida) if c > esperado_subida else 1
                esperado_subida = c + 1
                res["recibidas"] += 1
                if not _patron_ok(t.payload, c): res["patron_malo"] += 1
            elif t.tipo == p.ERROR and t.payload[:1] == bytes([6]):
                informes.append(_informe(t.payload[2:].decode("ascii", "replace"))); res["informes"] += 1

    def leer():
        d = ser.read(8192)
        if d: procesar(ps.alimentar(d))

    log(f"Esperando HOLA de la placa (hasta {espera_hola:.0f} s)…")
    fin = time.monotonic() + espera_hola
    while res["hola"] is None and time.monotonic() < fin:
        leer(); time.sleep(0.005)
    if res["hola"] is None:
        res["ok"] = False; res["motivo"] = "la placa no mandó HOLA (¿está grabada con prueba_enlace y en este puerto?)"
        return res
    log(f"HOLA: {res['hola']}")
    base_descartados = ps.descartados

    ser.write(p.codificar(p.PING, seq)); seq = (seq + 1) & 0xFF
    t0 = time.monotonic(); proximo = t0; ultimo_log = t0; contador = 0
    paso = PERIODO_S / factor
    while time.monotonic() - t0 < segundos:
        ahora = time.monotonic()
        if ahora >= proximo:
            pl = struct.pack("<I", contador) + bytes((i * 7 + contador) & 0xFF for i in range(4, p.MAX_AUDIO))
            ser.write(p.codificar(p.AUDIO_BAJADA, seq, pl)); seq = (seq + 1) & 0xFF
            contador += 1; res["enviadas"] += 1; proximo += paso
        leer()
        if ahora - ultimo_log >= 5:
            ultimo_log = ahora
            log(f"  {ahora - t0:5.1f} s · enviadas {res['enviadas']} · recibidas {res['recibidas']} · huecos {res['huecos_subida']} · crc malos aquí {ps.crc_malos}")
        time.sleep(0.0005)

    previos = res["informes"]
    ser.write(p.codificar(p.AUDIO_FIN_BAJADA, seq))
    fin = time.monotonic() + 3
    while time.monotonic() < fin and res["informes"] == previos:
        leer(); time.sleep(0.005)
    drenar = time.monotonic() + 0.4
    while time.monotonic() < drenar:
        leer(); time.sleep(0.005)

    res["final"] = informes[-1] if informes else None
    res["crc_pc"] = ps.crc_malos
    res["descartados_pc"] = ps.descartados - base_descartados
    f = res["final"]
    problemas = []
    if f is None: problemas.append("la placa no entregó informe final")
    else:
        if f.get("rx") != res["enviadas"]: problemas.append(f"la placa recibió {f.get('rx')} de {res['enviadas']} tramas")
        if f.get("huecos"): problemas.append(f"la placa vio {f['huecos']} huecos")
        if f.get("crc"): problemas.append(f"la placa vio {f['crc']} tramas con CRC malo")
        if f.get("tx") != res["recibidas"]: problemas.append(f"la placa mandó {f.get('tx')} y llegaron {res['recibidas']}")
    if res["huecos_subida"]: problemas.append(f"{res['huecos_subida']} huecos en la subida")
    if res["patron_malo"]: problemas.append(f"{res['patron_malo']} tramas con el contenido alterado")
    if res["crc_pc"]: problemas.append(f"{res['crc_pc']} tramas con CRC malo en el PC")
    if res["descartados_pc"]: problemas.append(f"{res['descartados_pc']} bytes basura en el PC")
    res["problemas"] = problemas
    res["ok"] = not problemas
    res["duracion_s"] = round(time.monotonic() - t0, 1)
    return res


def imprimir(res: dict, log=print) -> None:
    log("\n== Resultado ==")
    if res.get("motivo"): log(res["motivo"])
    for k in ("duracion_s", "enviadas", "recibidas", "huecos_subida", "patron_malo", "crc_pc", "descartados_pc"):
        if k in res: log(f"  {k}: {res[k]}")
    if res.get("final"): log(f"  informe de la placa: {res['final']}")
    if res.get("final") and "lazo_max_us" in res["final"]:
        log(f"  peor vuelta del loop de la placa: {res['final']['lazo_max_us'] / 1000:.1f} ms")
    log("ENLACE OK: sin pérdidas ni daños" if res["ok"] else "ENLACE CON PROBLEMAS:\n  - " + "\n  - ".join(res.get("problemas") or [res.get("motivo", "?")]))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--puerto", default="/dev/ttyUSB0")
    ap.add_argument("--baudios", type=int, default=921600)
    ap.add_argument("--segundos", type=float, default=60)
    ap.add_argument("--factor", type=float, default=1.0, help="múltiplo de la velocidad real del audio (1 = 32 KB/s)")
    a = ap.parse_args()
    try:
        import serial
    except ImportError:
        print("Falta pyserial: sudo apt install python3-serial"); return 2
    ser = serial.Serial(a.puerto, a.baudios, timeout=0)
    # La placa manda HOLA solo al arrancar: se reinicia por EN (RTS) con GPIO0 en alto (DTR),
    # para que el HOLA llegue después de abrir el puerto. En un pty simulado no hace nada.
    try:
        ser.dtr = False
        ser.rts = True
        time.sleep(0.1)
        ser.rts = False
        ser.reset_input_buffer()
    except (OSError, serial.SerialException):
        pass
    try:
        res = correr(ser, a.segundos, a.factor)
    finally:
        ser.close()
    imprimir(res)
    return 0 if res["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
