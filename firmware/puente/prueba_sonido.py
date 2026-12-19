#!/usr/bin/env python3
"""Prueba guiada de TODO lo que hace ruido en el módulo, para correrla cuando se pueda hacer sonido (no de noche, no en la sala de todos).

Va paso a paso, te pregunta qué oíste y al final entrega un resumen. Necesita el firmware esp32dev grabado, el parlante conectado
y, para los pasos 4 a 6, el botón. Lo que no se pueda probar se salta con «omitir» o con Enter.

Pasos:  1 pitidos locales (ACUSE 0..3)   2 volumen (10, 25 y 50 %)   3 tarjeta aceptada y rechazada
        4 botón con tarjeta: pitido de «te escuché» y captura de voz (WAV y nivel)
        5 botón sin tarjeta: pitido de error y cero audio

Uso:  python3 -I firmware/puente/prueba_sonido.py [--puerto /dev/ttyUSB0] [--solo 1,2,3] [--volumen 25]
Antes baja el volumen de lo que tengas cerca: el parlante es de 5 W. Si algo suena a ruido, desconéctalo (pruebas/DIAGNOSTICO-PARLANTE.md).
Las capturas quedan en firmware/puente/capturas/ (voz propia, ignorada por git).
"""
from __future__ import annotations

import argparse
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import observar_modulo as om  # noqa: E402
import protocolo as p  # noqa: E402

NOMBRES_SONIDO = {0: "te escuché (un pitido corto, agudo)", 1: "error (dos pitidos graves)",
                  2: "tarjeta aceptada (dos notas que suben)", 3: "tarjeta rechazada (dos notas que bajan)"}
DURACION_S = {0: 0.12, 1: 0.35, 2: 0.21, 3: 0.32}   # firmware/esp32/lib/maquina/maquina.cpp, tonos()


class Prueba:
    def __init__(self, ser, preguntar=input, log=print, espera=1.0, carpeta=om.CARPETA):
        self.ser, self.preguntar, self.log, self.espera = ser, preguntar, log, espera
        self.o = om.Observador(ser, responder=False, log=log, carpeta=carpeta)
        self.resultados: list[tuple[str, str]] = []   # (nombre, ok | falla | omitido)

    # -- utilidades
    def pausa(self, s: float) -> None:
        fin = time.monotonic() + s * self.espera
        while time.monotonic() < fin:
            self.o.tramas()
            time.sleep(0.005)

    def esperar(self, condicion, timeout: float) -> bool:
        fin = time.monotonic() + timeout * max(self.espera, 0.05)
        while time.monotonic() < fin:
            self.o.tramas()
            if condicion():
                return True
            time.sleep(0.005)
        return False

    def si_no(self, pregunta: str) -> str:
        r = self.preguntar(f"  ¿{pregunta}? [s/n/omitir] ").strip().lower()
        return "ok" if r.startswith("s") else "falla" if r.startswith("n") else "omitido"

    def anotar(self, nombre: str, estado: str) -> None:
        self.resultados.append((nombre, estado))
        self.log(f"  → {nombre}: {estado}")

    def volumen(self, pct: int) -> None:
        self.o.enviar(p.VOLUMEN, p.armar_volumen(pct))
        self.pausa(0.2)

    # -- pasos
    def paso1_pitidos(self) -> None:
        self.log("\n1. Pitidos locales. El módulo suena cuando el PC se lo pide, sin esperar a nadie.")
        for s in range(4):
            self.preguntar(f"  Va el pitido «{NOMBRES_SONIDO[s]}». Enter para escucharlo ")
            self.o.enviar(p.ACUSE, p.armar_acuse(s))
            self.pausa(DURACION_S[s] + 0.5)
            self.anotar(f"pitido {s}", self.si_no(f"lo oíste claro y limpio, sin ruido ni chirrido"))

    def paso2_volumen(self) -> None:
        self.log("\n2. Volumen. Tres pitidos iguales a 10 %, 25 % y 50 %: cada uno debe sonar más fuerte que el anterior.")
        self.preguntar("  Enter para empezar ")
        for pct in (10, 25, 50):
            self.volumen(pct)
            self.o.enviar(p.ACUSE, p.armar_acuse(0))
            self.pausa(0.9)
        self.volumen(self.volumen_base)
        self.anotar("volumen", self.si_no("sonaron de más suave a más fuerte"))

    def paso3_tarjeta(self) -> None:
        self.log("\n3. Tarjeta. Pásala dos veces; la primera la aceptamos y la segunda la rechazamos (hace de servidor el script).")
        for permitido, esperado in ((True, "aceptada (dos notas que suben)"), (False, "rechazada (dos notas que bajan)")):
            self.o.ultima_tarjeta = ""
            self.preguntar(f"  Enter y pasa la tarjeta (debe sonar {esperado}) ")
            if not self.esperar(lambda: self.o.ultima_tarjeta != "", 30):
                self.anotar(f"tarjeta {esperado.split()[0]}", "omitido")
                self.log("  No llegó ninguna tarjeta en 30 s.")
                continue
            self.o.enviar(p.ROL, p.armar_rol(permitido, "cargo de prueba", "persona ficticia"))
            self.pausa(0.8)
            self.anotar(f"tarjeta {esperado.split()[0]}", self.si_no(f"sonó el pitido de {esperado}"))
            self.pausa(2.0)   # que la misma tarjeta pegada al lector no cuente como otra

    def paso4_captura(self) -> None:
        self.log("\n4. Botón con tarjeta. Pasa la tarjeta (se acepta), aprieta el botón, di «prueba uno dos tres» y suelta.")
        self.o.ultima_tarjeta = ""
        self.preguntar("  Enter, pasa la tarjeta y después aprieta y habla ")
        if not self.esperar(lambda: self.o.ultima_tarjeta != "", 30):
            self.anotar("captura", "omitido"); return
        self.o.enviar(p.ROL, p.armar_rol(True, "cargo de prueba", "persona ficticia"))
        n0 = self.o.n_capturas
        if not self.esperar(lambda: self.o.n_capturas > n0, 40):
            self.anotar("captura", "omitido")
            self.log("  No se vio ninguna captura (¿el botón está conectado?)")
            return
        self.anotar("pitido de «te escuché» al apretar", self.si_no("sonó un pitido corto justo al apretar, antes de que hablaras"))
        ultimo = self.o.ultimo_nivel
        if ultimo is None:
            self.anotar("nivel de la captura", "falla")
        else:
            pico, medio = ultimo
            self.log(f"  Nivel de tu voz: pico {pico:.1f} dBFS, medio {medio:.1f} dBFS (esperado: pico entre -35 y -3).")
            self.anotar("nivel de la captura", "ok" if -35 <= pico <= -3 else "falla")
        self.log("  Escucha el WAV más nuevo de firmware/puente/capturas/: tu voz debe oírse clara, sin el pitido al principio.")
        self.anotar("calidad del WAV", self.si_no("tu voz se oye clara en el WAV y sin el pitido"))

    def paso5_sin_tarjeta(self) -> None:
        self.log("\n5. Botón sin tarjeta vigente. El script rechaza la tarjeta y tú aprietas el botón: pitido de error y nada de audio.")
        self.o.ultima_tarjeta = ""
        self.preguntar("  Enter, pasa la tarjeta (se rechaza) y aprieta el botón ")
        if not self.esperar(lambda: self.o.ultima_tarjeta != "", 30):
            self.anotar("botón sin tarjeta", "omitido"); return
        self.o.enviar(p.ROL, p.armar_rol(False, "", ""))
        n0 = self.o.n_capturas
        self.pausa(10)
        self.anotar("botón sin tarjeta: sin audio", "ok" if self.o.n_capturas == n0 else "falla")
        self.anotar("pitido de error al apretar", self.si_no("sonaron dos pitidos graves al apretar"))

    # -- corrida
    def correr(self, pasos: list[int], volumen: int = 25, reiniciar: bool = True) -> bool:
        self.volumen_base = volumen
        if reiniciar:
            om.reiniciar_placa(self.ser)
        self.log("Esperando el HOLA de la placa…")
        if not self.esperar(lambda: self.o.hola_visto, 8):
            self.log("La placa no mandó HOLA. ¿Está grabada con esp32dev y en este puerto?")
            return False
        self.volumen(volumen)
        todos = {1: self.paso1_pitidos, 2: self.paso2_volumen, 3: self.paso3_tarjeta, 4: self.paso4_captura, 5: self.paso5_sin_tarjeta}
        for n in pasos:
            todos[n]()
        self.volumen(25)
        self.log("\n== Resumen ==")
        for nombre, estado in self.resultados:
            self.log(f"  {estado:8} {nombre}")
        fallas = [n for n, e in self.resultados if e == "falla"]
        omitidas = [n for n, e in self.resultados if e == "omitido"]
        self.log("TODO BIEN" if not fallas and not omitidas else f"FALLAS: {len(fallas)} · omitidas: {len(omitidas)}")
        return not fallas


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--puerto", default="/dev/ttyUSB0")
    ap.add_argument("--baudios", type=int, default=921600)
    ap.add_argument("--solo", default="1,2,3,4,5", help="pasos a correr, separados por coma")
    ap.add_argument("--volumen", type=int, default=25, help="volumen base en %% (0..100)")
    a = ap.parse_args()
    try:
        import serial
    except ImportError:
        print("Falta pyserial: sudo apt install python3-serial")
        return 2
    pasos = [int(x) for x in a.solo.split(",") if x.strip()]
    if any(n not in range(1, 6) for n in pasos):
        print("Los pasos van de 1 a 5")
        return 2
    ser = serial.Serial(a.puerto, a.baudios, timeout=0)
    try:
        ok = Prueba(ser).correr(pasos, a.volumen)
    except KeyboardInterrupt:
        ok = False
    finally:
        ser.close()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
