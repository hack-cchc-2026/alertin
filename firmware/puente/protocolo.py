"""Protocolo módulo ↔ PC v1 (ver firmware/PROTOCOLO.md). Referencia en Python; el firmware tiene el mismo código en C++.

Solo biblioteca estándar. Los dos lados pasan los vectores de firmware/vectores-protocolo.txt.
"""
from __future__ import annotations

import binascii
import struct
from dataclasses import dataclass

SYNC = 0xA5
CABECERA = 5          # SYNC, TIPO, SEQ, LEN(2)
PROTO = 1
MAX_AUDIO = 960       # bytes de PCM por trama (30 ms)
MAX_CONTROL = 128     # tramas que no son audio

# Módulo → PC
HOLA, TARJETA, BOTON, ESTADO, ERROR, AUDIO, AUDIO_FIN = 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07
# PC → módulo
ROL, LED, ACUSE, PING, AUDIO_BAJADA, AUDIO_FIN_BAJADA, FRASE, VOLUMEN = 0x81, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88

TIPOS_VALIDOS = frozenset({0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x81, 0x82, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88})


def largo_maximo(tipo: int) -> int:
    """Tope de LEN por tipo (0 = tipo desconocido). Acota cuánto puede retener una cabecera falsa."""
    if tipo not in TIPOS_VALIDOS:
        return 0
    return MAX_AUDIO if tipo in (AUDIO, AUDIO_BAJADA) else MAX_CONTROL


PIEZAS = {1: "nfc", 2: "mic", 3: "dac", 4: "wifi", 5: "sd", 6: "enlace", 7: "bateria"}
MAQUINA = {0: "arranque", 1: "reposo", 2: "con tarjeta", 3: "captando", 4: "esperando respuesta", 5: "hablando", 6: "error"}
PATRONES = {"apagado": 0, "fijo": 1, "parpadeo_lento": 2, "parpadeo_rapido": 3, "doble_destello": 4}
SONIDOS = {"te_escuche": 0, "error": 1, "tarjeta_aceptada": 2, "tarjeta_rechazada": 3}


def crc16(datos: bytes, inicial: int = 0xFFFF) -> int:
    """CRC-16/CCITT-FALSE. crc16(b'123456789') == 0x29B1."""
    return binascii.crc_hqx(datos, inicial)


@dataclass(frozen=True)
class Trama:
    tipo: int
    seq: int
    payload: bytes = b""


def codificar(tipo: int, seq: int, payload: bytes = b"") -> bytes:
    if tipo not in TIPOS_VALIDOS:
        raise ValueError(f"tipo desconocido 0x{tipo:02X}")
    if len(payload) > largo_maximo(tipo):
        raise ValueError(f"payload de {len(payload)} bytes (máximo {largo_maximo(tipo)} para 0x{tipo:02X})")
    cuerpo = struct.pack("<BBH", tipo, seq & 0xFF, len(payload)) + payload
    return bytes([SYNC]) + cuerpo + struct.pack("<H", crc16(cuerpo))


class Parser:
    """Receptor con resincronización. `alimentar(bytes)` devuelve las tramas completas que salieron.

    Mismo algoritmo que el C++: un búfer que empieza siempre en SYNC; si el largo o el CRC no cuadran, se descarta ese SYNC y se
    salta al siguiente 0xA5 de lo ya recibido (una trama válida detrás de una falsa no se pierde).
    """

    def __init__(self) -> None:
        self._buf = bytearray()
        self.descartados = 0      # bytes tirados
        self.crc_malos = 0        # tramas con CRC incorrecto
        self.largo_malo = 0       # cabeceras con LEN sobre el tope de su tipo
        self.tipo_malo = 0        # cabeceras con tipo desconocido

    def alimentar(self, datos: bytes) -> list[Trama]:
        salida: list[Trama] = []
        for b in datos:
            if not self._buf and b != SYNC:
                self.descartados += 1
                continue
            self._buf.append(b)
            self._avanzar(salida)
        return salida

    def _saltar_al_siguiente_sync(self) -> None:
        """Tira el primer byte del búfer (SYNC falso o basura) y todo hasta el siguiente 0xA5, o todo si no hay."""
        sig = self._buf.find(bytes([SYNC]), 1)
        quitar = len(self._buf) if sig < 0 else sig
        self.descartados += quitar
        del self._buf[:quitar]

    def _avanzar(self, salida: list[Trama]) -> None:
        while self._buf:
            if len(self._buf) >= 2 and largo_maximo(self._buf[1]) == 0:
                self.tipo_malo += 1
                self._saltar_al_siguiente_sync()
                continue
            if len(self._buf) < CABECERA:
                return
            largo = self._buf[3] | (self._buf[4] << 8)
            if largo > largo_maximo(self._buf[1]):
                self.largo_malo += 1
                self._saltar_al_siguiente_sync()
                continue
            total = CABECERA + largo + 2
            if len(self._buf) < total:
                return
            esperado = self._buf[total - 2] | (self._buf[total - 1] << 8)
            if crc16(bytes(self._buf[1:total - 2])) == esperado:
                salida.append(Trama(self._buf[1], self._buf[2], bytes(self._buf[CABECERA:total - 2])))
                del self._buf[:total]
                if self._buf and self._buf[0] != SYNC:
                    self._saltar_al_siguiente_sync()
            else:
                self.crc_malos += 1
                self._saltar_al_siguiente_sync()


# ── Mensajes del módulo (PC lee) ───────────────────────────────────────────────────────────────

def leer_hola(p: bytes) -> dict:
    if len(p) < 6:
        raise ValueError("HOLA corta")
    bat = struct.unpack_from("<H", p, 4)[0]
    return {"proto": p[0], "version": f"{p[1]}.{p[2]}.{p[3]}", "bateria_mv": None if bat == 0xFFFF else bat, "modulo": p[6:].decode("ascii", "replace")}


def leer_tarjeta(p: bytes) -> str:
    if len(p) not in (4, 7, 10):
        raise ValueError(f"UID de {len(p)} bytes")
    return p.hex().upper()


def leer_boton(p: bytes) -> dict:
    if len(p) != 2:
        raise ValueError("BOTON mal formado")
    return {"boton": {1: "consulta"}.get(p[0], f"desconocido_{p[0]}"), "estado": "apretado" if p[1] else "suelto"}


def leer_estado(p: bytes) -> dict:
    if len(p) != 10:
        raise ValueError("ESTADO mal formado")
    maquina, heap, uptime, rssi = struct.unpack("<BIIb", p)
    return {"maquina": MAQUINA.get(maquina, str(maquina)), "heap": heap, "uptime_s": uptime, "wifi_rssi": rssi or None}


def leer_error(p: bytes) -> dict:
    if len(p) < 2:
        raise ValueError("ERROR mal formado")
    return {"pieza": PIEZAS.get(p[0], str(p[0])), "codigo": p[1], "detalle": p[2:].decode("ascii", "replace")}


def leer_audio_fin(p: bytes) -> dict:
    if len(p) != 3:
        raise ValueError("AUDIO_FIN mal formado")
    return {"motivo": {0: "soltó", 1: "tope", 2: "error"}.get(p[0], str(p[0])), "duracion_ms": struct.unpack_from("<H", p, 1)[0]}


# ── Mensajes hacia el módulo (PC escribe) ──────────────────────────────────────────────────────

def _texto(s: str, tope: int = 60) -> bytes:
    return s.encode("utf-8")[:tope]


def armar_rol(permitido: bool, cargo: str = "", nombre: str = "") -> bytes:
    c, n = _texto(cargo), _texto(nombre)
    return bytes([1 if permitido else 0, len(c)]) + c + bytes([len(n)]) + n


def armar_led(patron: str | int) -> bytes:
    return bytes([PATRONES[patron] if isinstance(patron, str) else patron])


def armar_acuse(sonido: str | int = 0) -> bytes:
    return bytes([SONIDOS[sonido] if isinstance(sonido, str) else sonido])


def armar_volumen(pct: int) -> bytes:
    return bytes([max(0, min(100, pct))])


def trocear_audio(pcm: bytes, bloque: int = 960) -> list[bytes]:
    """Parte PCM s16 en bloques pares de hasta `bloque` bytes (30 ms a 16 kHz)."""
    if bloque % 2 or not 2 <= bloque <= 960:
        raise ValueError("bloque inválido")
    pcm = pcm[: len(pcm) - (len(pcm) % 2)]
    return [pcm[i:i + bloque] for i in range(0, len(pcm), bloque)]
