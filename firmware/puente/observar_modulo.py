#!/usr/bin/env python3
"""Mira lo que hace el módulo por USB (protocolo v1) y, si se pide, hace de servidor de mentira.

Sirve para probar la placa con el firmware de verdad (`pio run -t upload`, entorno esp32dev) sin el puente completo:
  - imprime cada trama en lenguaje humano (tarjeta, botón, estado, error, audio);
  - guarda cada captura de voz (botón apretado → AUDIO … → AUDIO_FIN) como WAV en `capturas/` (carpeta ignorada por git);
  - con --responder contesta como el servidor: ROL permitido + LED fijo al pasar una tarjeta, y una respuesta sin voz tras cada consulta.

Uso:  python3 -I firmware/puente/observar_modulo.py [--puerto /dev/ttyUSB0] [--responder] [--segundos 0]
      --acuse N  --led N  --volumen N   mandan eso al arrancar (0..3, 0..4, 0..100) para probar pitido, LED y parlante.
Cierra antes cualquier otro programa que use el puerto. Ctrl+C termina. Sale con 0 si no hubo problemas de enlace.
"""
from __future__ import annotations

import argparse
import math
import os
import struct
import sys
import time
import wave

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import protocolo as p  # noqa: E402

CARPETA = os.path.join(os.path.dirname(os.path.abspath(__file__)), "capturas")


def dbfs(x: float) -> float:
    return -120.0 if x <= 1e-9 else 20 * math.log10(x / 32768.0)


def nivel(pcm: bytes) -> tuple[float, float]:
    n = len(pcm) // 2
    if n == 0:
        return -120.0, -120.0
    m = struct.unpack(f"<{n}h", pcm[: 2 * n])
    return dbfs(max(abs(v) for v in m)), dbfs(math.sqrt(sum(v * v for v in m) / n))


class Observador:
    def __init__(self, ser, responder: bool, log=print, carpeta: str = CARPETA):
        self.ser, self.responder, self.log, self.carpeta = ser, responder, log, carpeta
        self.parser = p.Parser()
        self.seq = 0
        self.t0 = time.monotonic()
        self.captura = bytearray()
        self.n_capturas = 0
        self.problemas: list[str] = []
        self.pendientes: list[tuple[float, int, bytes]] = []   # (cuándo, tipo, payload) de la respuesta de mentira
        self.ultima_tarjeta = ""
        self.hola_visto = False
        self.ultimo_nivel: tuple[float, float] | None = None

    def enviar(self, tipo: int, payload: bytes = b"") -> None:
        self.ser.write(p.codificar(tipo, self.seq, payload))
        self.seq = (self.seq + 1) & 0xFF

    def decir(self, texto: str) -> None:
        self.log(f"{time.monotonic() - self.t0:7.2f} s  {texto}")

    def tramas(self) -> None:
        datos = self.ser.read(4096)
        if datos:
            for t in self.parser.alimentar(datos):
                self.atender(t)
        ahora = time.monotonic()
        for item in [x for x in self.pendientes if x[0] <= ahora]:
            self.pendientes.remove(item)
            self.enviar(item[1], item[2])

    def programar(self, retraso: float, tipo: int, payload: bytes = b"") -> None:
        self.pendientes.append((time.monotonic() + retraso, tipo, payload))

    def atender(self, t: p.Trama) -> None:
        if t.tipo == p.HOLA:
            h = p.leer_hola(t.payload)
            self.hola_visto = True
            self.decir(f"HOLA  módulo {h['modulo']} · firmware {h['version']} · protocolo {h['proto']}")
        elif t.tipo == p.TARJETA:
            self.ultima_tarjeta = p.leer_tarjeta(t.payload)
            self.decir(f"TARJETA  UID de {len(t.payload)} bytes (no se muestra completo): ****{self.ultima_tarjeta[-2:]}")
            if self.responder:
                self.enviar(p.ROL, p.armar_rol(True, "cargo de prueba", "persona ficticia"))
                self.enviar(p.LED, p.armar_led("fijo"))
        elif t.tipo == p.BOTON:
            b = p.leer_boton(t.payload)
            self.decir(f"BOTON  {b['boton']} {b['estado']}")
            if b["estado"] == "apretado":
                self.captura = bytearray()
        elif t.tipo == p.ESTADO:
            e = p.leer_estado(t.payload)
            self.decir(f"ESTADO  máquina «{e['maquina']}» · heap {e['heap']} · uptime {e['uptime_s']} s")
        elif t.tipo == p.ERROR:
            e = p.leer_error(t.payload)
            self.decir(f"ERROR  pieza {e['pieza']} código {e['codigo']}: {e['detalle']}")
            if e["pieza"] != "enlace" or e["codigo"] != 3:
                self.problemas.append(f"{e['pieza']}/{e['codigo']}: {e['detalle']}")
        elif t.tipo == p.AUDIO:
            self.captura += t.payload
        elif t.tipo == p.AUDIO_FIN:
            self.fin_de_captura(p.leer_audio_fin(t.payload))
        else:
            self.decir(f"trama inesperada 0x{t.tipo:02X}")
            self.problemas.append(f"trama inesperada 0x{t.tipo:02X}")

    def fin_de_captura(self, f: dict) -> None:
        pcm = bytes(self.captura)
        seg = len(pcm) / 2 / 16000
        pico, medio = nivel(pcm)
        self.decir(f"AUDIO_FIN  motivo {f['motivo']} · {f['duracion_ms']} ms declarados · {seg:.2f} s recibidos · pico {pico:.1f} dBFS · medio {medio:.1f} dBFS")
        if abs(seg * 1000 - f["duracion_ms"]) > 40:
            self.problemas.append(f"la duración declarada ({f['duracion_ms']} ms) no cuadra con el audio recibido ({seg * 1000:.0f} ms)")
        if pcm:
            self.ultimo_nivel = (pico, medio)
            os.makedirs(self.carpeta, exist_ok=True)
            self.n_capturas += 1
            ruta = os.path.join(self.carpeta, f"captura-{time.strftime('%H%M%S')}-{self.n_capturas}.wav")
            with wave.open(ruta, "wb") as w:
                w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(pcm)
            self.decir(f"guardado {os.path.relpath(ruta)}  (voz propia: no la subas al repo)")
            if self.responder:   # respuesta de mentira: 0,6 s de silencio y el fin, para recorrer «hablando»
                for i in range(20):
                    self.programar(1.0 + i * 0.03, p.AUDIO_BAJADA, bytes(960))
                self.programar(1.7, p.AUDIO_FIN_BAJADA)
        self.captura = bytearray()


def reiniciar_placa(ser) -> None:
    """La placa manda HOLA solo al arrancar: se reinicia por EN (RTS) con GPIO0 en alto (DTR) para verlo."""
    try:
        ser.dtr = False
        ser.rts = True
        time.sleep(0.1)
        ser.rts = False
        ser.reset_input_buffer()
    except OSError:
        pass


def correr(ser, segundos: float = 0.0, responder: bool = False, reiniciar: bool = True, inicio=None, log=print, carpeta: str = CARPETA) -> Observador:
    o = Observador(ser, responder, log, carpeta)
    if reiniciar:
        reiniciar_placa(ser)
    if inicio:
        time.sleep(1.5)
        for tipo, payload in inicio:
            o.enviar(tipo, payload)
    fin = time.monotonic() + segundos if segundos else None
    try:
        while fin is None or time.monotonic() < fin:
            o.tramas()
            time.sleep(0.005)
    except KeyboardInterrupt:
        pass
    if o.parser.crc_malos or o.parser.descartados > 4000:   # la basura del arranque de la ROM son unos cientos de bytes
        o.problemas.append(f"el PC vio {o.parser.crc_malos} CRC malos y {o.parser.descartados} bytes descartados")
    return o


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--puerto", default="/dev/ttyUSB0")
    ap.add_argument("--baudios", type=int, default=921600)
    ap.add_argument("--segundos", type=float, default=0, help="0 = hasta Ctrl+C")
    ap.add_argument("--responder", action="store_true", help="hacer de servidor: ROL permitido, LED y respuesta sin voz")
    ap.add_argument("--acuse", type=int, choices=range(4))
    ap.add_argument("--led", type=int, choices=range(5))
    ap.add_argument("--volumen", type=int)
    ap.add_argument("--sin-reinicio", action="store_true", help="no reiniciar la placa al abrir el puerto")
    a = ap.parse_args()
    try:
        import serial
    except ImportError:
        print("Falta pyserial: sudo apt install python3-serial")
        return 2
    inicio = []
    if a.volumen is not None:
        inicio.append((p.VOLUMEN, p.armar_volumen(a.volumen)))
    if a.led is not None:
        inicio.append((p.LED, p.armar_led(a.led)))
    if a.acuse is not None:
        inicio.append((p.ACUSE, p.armar_acuse(a.acuse)))
    ser = serial.Serial(a.puerto, a.baudios, timeout=0)
    try:
        o = correr(ser, a.segundos, a.responder, not a.sin_reinicio, inicio)
    finally:
        ser.close()
    if o.problemas:
        print("\nPROBLEMAS:")
        for x in o.problemas:
            print("  -", x)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
