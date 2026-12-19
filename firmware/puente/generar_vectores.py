"""Genera firmware/vectores-protocolo.txt con los casos que Python y C++ deben cumplir igual.

    python3 -I firmware/puente/generar_vectores.py

Formato (una línea por caso, `#` comenta):
    crc    <texto ascii> <crc hex>
    trama  <nombre> <tipo hex> <seq> <payload hex | -> <trama hex>      codificar(tipo,seq,payload) debe dar la trama y decodificarla devolver lo mismo
    flujo  <nombre> <entrada hex> [<tipo hex>:<seq>:<payload hex>]...   la entrada debe producir exactamente esas tramas, en ese orden,
                                                                       entera o byte a byte
"""
from __future__ import annotations

import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import protocolo as p  # noqa: E402

DESTINO = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "vectores-protocolo.txt")

hola = bytes([p.PROTO, 0, 1, 0]) + struct.pack("<H", 0xFFFF) + b"RAD-2"
estado = struct.pack("<BIIb", 1, 336516, 125, 0)
tramas = [
    ("hola", p.HOLA, 0, hola),
    ("tarjeta_4", p.TARJETA, 1, bytes.fromhex("700AC212")),
    ("tarjeta_7", p.TARJETA, 2, bytes.fromhex("04A2B91C5E6F70")),
    ("boton_apretado", p.BOTON, 3, bytes([1, 1])),
    ("boton_suelto", p.BOTON, 4, bytes([1, 0])),
    ("estado", p.ESTADO, 5, estado),
    ("error_mic", p.ERROR, 6, bytes([2, 1]) + b"sin datos"),
    ("audio_subida", p.AUDIO, 7, bytes([0x00, 0x00, 0xFF, 0x7F, 0x00, 0x80, 0x01, 0x00])),
    ("audio_fin", p.AUDIO_FIN, 8, bytes([0]) + struct.pack("<H", 3200)),
    ("rol_permitido", p.ROL, 0, p.armar_rol(True, "Jefe de obra", "Persona de prueba")),
    ("rol_rechazado", p.ROL, 1, p.armar_rol(False)),
    ("led_parpadeo_lento", p.LED, 2, p.armar_led("parpadeo_lento")),
    ("acuse", p.ACUSE, 3, p.armar_acuse("te_escuche")),
    ("ping_sin_payload", p.PING, 4, b""),
    ("audio_bajada", p.AUDIO_BAJADA, 5, bytes(range(32))),
    ("audio_fin_bajada", p.AUDIO_FIN_BAJADA, 6, b""),
    ("frase", p.FRASE, 7, bytes([3])),
    ("volumen", p.VOLUMEN, 255, p.armar_volumen(40)),
    ("audio_maximo_960", p.AUDIO, 9, bytes(i & 0xFF for i in range(960))),
]

B = {n: p.codificar(t, s, pl) for n, t, s, pl in tramas}
buena = B["boton_apretado"]
otra = B["tarjeta_4"]


def esp(t: int, s: int, pl: bytes) -> str:
    return f"{t:02X}:{s}:{pl.hex()}"


def mala_crc(tr: bytes) -> bytes:
    b = bytearray(tr); b[-1] ^= 0x01; return bytes(b)


lineas = [
    "# Vectores del protocolo módulo ↔ PC v1. Los genera firmware/puente/generar_vectores.py: no se editan a mano.",
    "# Los pasan firmware/puente/test_protocolo.py (Python) y firmware/esp32/pruebas/nativas/test_protocolo.cpp (C++).",
    "crc 123456789 29B1",
]
for n, t, s, pl in tramas:
    lineas.append(f"trama {n} {t:02X} {s} {pl.hex() or '-'} {B[n].hex()}")

# Casos de flujo: (nombre, bytes de entrada, tramas esperadas [(tipo, seq, payload)])
btn = (p.BOTON, 3, bytes([1, 1]))
tar = (p.TARJETA, 1, bytes.fromhex("700AC212"))
casos = [
    ("una_trama", B["boton_apretado"], [btn]),
    ("dos_seguidas", B["boton_apretado"] + B["tarjeta_4"], [btn, tar]),
    ("basura_antes", bytes([0x00, 0xFF, 0x13]) + B["boton_apretado"], [btn]),
    ("texto_de_arranque_rom", b"ets Jun  8 2016 00:22:57\r\nrst:0x1 (POWERON_RESET)\r\n" + B["tarjeta_4"], [tar]),
    ("basura_entre_tramas", B["boton_apretado"] + b"\x00\x01\x02ruido" + B["tarjeta_4"], [btn, tar]),
    ("crc_malo", mala_crc(B["boton_apretado"]), []),
    ("crc_malo_y_luego_buena", mala_crc(B["boton_apretado"]) + B["tarjeta_4"], [tar]),
    ("payload_alterado", B["tarjeta_4"][:6] + bytes([B["tarjeta_4"][6] ^ 0x80]) + B["tarjeta_4"][7:], []),
    ("truncada_y_luego_buena", B["tarjeta_4"][:-3] + B["boton_apretado"], [btn]),
    ("sync_suelto_antes", bytes([p.SYNC]) + B["boton_apretado"], [btn]),
    ("dos_sync_antes", bytes([p.SYNC, p.SYNC]) + B["tarjeta_4"], [tar]),
    ("tipo_desconocido_y_luego_buena", bytes([p.SYNC, 0x55, 0x00, 0x00, 0x00, 0x00, 0x00]) + B["boton_apretado"], [btn]),
    ("largo_sobre_el_tope", bytes([p.SYNC, p.BOTON, 0x00, 0xFF, 0xFF]) + B["boton_apretado"], [btn]),
    ("cabecera_falsa_con_trama_dentro", bytes([p.SYNC, p.HOLA, 0x00, 0x20, 0x00]) + B["boton_apretado"] + bytes(40), [btn]),
    ("audio_maximo", B["audio_maximo_960"], [(p.AUDIO, 9, bytes(i & 0xFF for i in range(960)))]),
    ("seq_da_la_vuelta", p.codificar(p.PING, 255) + p.codificar(p.PING, 0), [(p.PING, 255, b""), (p.PING, 0, b"")]),
    ("solo_basura", bytes(range(0, 64)) if p.SYNC not in range(0, 64) else b"", []),
]
for n, entrada, esperadas in casos:
    lineas.append(f"flujo {n} {entrada.hex() or '-'} " + " ".join(f"{t:02X}:{s}:{pl.hex()}" for t, s, pl in esperadas))

with open(DESTINO, "w", encoding="utf-8", newline="\n") as f:
    f.write("\n".join(l.rstrip() for l in lineas) + "\n")
print(f"{len(tramas)} tramas, {len(casos)} flujos → {os.path.normpath(DESTINO)}")
