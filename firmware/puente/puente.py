#!/usr/bin/env python3
"""Puente módulo ↔ servidor del agente (hito 3).

Lee las tramas del módulo por USB (protocolo v1), las traduce a eventos de `POST /modulo/evento`
(software/agente/servidor/src/modulo.mjs) y escribe de vuelta las respuestas (ROL, LED). Además levanta el monitor web local
(http://127.0.0.1:8791) con botones para disparar a mano lo que falle (la demo manda: regla del repo).

Uso:  python3 -I firmware/puente/puente.py [--puerto /dev/ttyUSB0] [--servidor http://127.0.0.1:8790] [--monitor 8791]
Variables: ALERTIN_TOKEN (x-alertin-token si el servidor no es local), ALERTIN_ALIAS (archivo de alias de tarjetas, fuera de git).
Hoy NO hay voz: la transcripción (hito 4) y la voz de respuesta (hito 5) se enchufan en `Puente.stt` y `Puente.voz`.
Sin transcripción, cada captura se guarda en memoria para el monitor y la consulta se dispara a mano desde el panel.
"""
from __future__ import annotations

import argparse
import collections
import json
import os
import queue
import sys
import threading
import time
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import protocolo as p  # noqa: E402
import traduccion as tr  # noqa: E402

PERIODO_PING_S = 10.0     # el módulo pasa a «modo local» si el PC calla 30 s
TOPE_CAPTURA_BYTES = 15 * 32000 + 960


class Registro:
    """Bitácora corta en memoria para el monitor. Los UID van enmascarados antes de llegar aquí."""

    def __init__(self, tope: int = 1000, reloj=time.time):
        self._lock = threading.Lock()
        self._items: collections.deque = collections.deque(maxlen=tope)
        self._n = 0
        self._reloj = reloj

    def agregar(self, tipo: str, texto: str, **datos) -> None:
        with self._lock:
            self._n += 1
            self._items.append({"n": self._n, "t": self._reloj(), "tipo": tipo, "texto": texto, **datos})

    def desde(self, n: int = 0) -> list[dict]:
        with self._lock:
            return [x for x in self._items if x["n"] > n]


class ClienteServidor:
    def __init__(self, base: str, token: str | None = None, timeout: float = 7.0):
        self.base, self.token, self.timeout = base.rstrip("/"), token, timeout

    def enviar(self, evento: dict) -> dict:
        """POST /modulo/evento. Nunca lanza: si el servidor no contesta devuelve {'sin_servidor': motivo}."""
        cuerpo = json.dumps(evento).encode()
        cab = {"Content-Type": "application/json"}
        if self.token:
            cab["x-alertin-token"] = self.token
        req = urllib.request.Request(self.base + "/modulo/evento", cuerpo, cab, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as r:
                return json.loads(r.read().decode() or "{}")
        except urllib.error.HTTPError as e:
            try:
                return {"sin_servidor": f"HTTP {e.code}", **json.loads(e.read().decode() or "{}")}
            except ValueError:
                return {"sin_servidor": f"HTTP {e.code}"}
        except (urllib.error.URLError, TimeoutError, OSError, ValueError) as e:
            return {"sin_servidor": str(getattr(e, "reason", e))}


def abrir_serial(puerto: str, baudios: int = 921600):
    """Abre el puerto y reinicia la placa por EN (RTS) para recibir su HOLA de arranque."""
    import serial
    ser = serial.Serial(puerto, baudios, timeout=0)
    try:
        ser.dtr = False
        ser.rts = True
        time.sleep(0.1)
        ser.rts = False
        ser.reset_input_buffer()
    except OSError:
        pass
    return ser


class Puente:
    def __init__(self, abrir_enlace, servidor: ClienteServidor, modulo: str = "RAD-2", alias: dict | None = None,
                 registro: Registro | None = None, reloj=time.monotonic, periodo_ping: float = PERIODO_PING_S):
        self.abrir_enlace, self.servidor, self.modulo = abrir_enlace, servidor, modulo
        self.alias = alias or {}
        self.registro = registro or Registro()
        self.reloj = reloj
        self.periodo_ping = periodo_ping
        self.enlace = None
        self.parser = p.Parser()
        self.seq = 0
        self.salida: queue.Queue = queue.Queue()
        self.pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="servidor")
        self.stt = None     # hito 4: callable(pcm: bytes) -> str | None
        self.voz = None     # hito 5: callable(texto: str) -> None (manda AUDIO al módulo por `self.salida`)
        self._espera, self._proximo_intento, self._proximo_ping = 0.0, 0.0, 0.0
        self._captura = bytearray()
        self._capturando = False
        self.ultima_captura = b""
        self.estado = {"enlace": False, "servidor": None, "hola": None, "maquina": None, "heap": None, "uptime_s": None,
                       "latencia_tarjeta_ms": None, "ultimo_error": None, "ultima_voz": "", "capturas": 0, "tramas_malas": 0}

    # ── enlace ──────────────────────────────────────────────────────────────────────────────────
    def _conectar(self) -> None:
        ahora = self.reloj()
        if self.enlace is not None or ahora < self._proximo_intento:
            return
        try:
            self.enlace = self.abrir_enlace()
        except Exception as e:  # puerto ocupado, cable fuera, etc.: se reintenta con espera creciente (0,5 · 1 · 2 · 4 · 5 s)
            self._espera = min(5.0, max(0.5, self._espera * 2))
            self._proximo_intento = ahora + self._espera
            if self.estado["enlace"] is not False or self.estado["ultimo_error"] != f"enlace: {e}":
                self.registro.agregar("enlace", f"sin enlace con el módulo ({e}); reintento en {self._espera:g} s")
            self.estado["enlace"] = False
            self.estado["ultimo_error"] = f"enlace: {e}"
            return
        self._espera = 0.0
        self.parser = p.Parser()
        self._proximo_ping = ahora + 1.0
        self.estado["enlace"] = True
        self.estado["ultimo_error"] = None
        self.registro.agregar("enlace", "enlace abierto")

    def _perder_enlace(self, motivo: str) -> None:
        try:
            self.enlace.close()
        except Exception:
            pass
        self.enlace = None
        self.estado["enlace"] = False
        self._proximo_intento = self.reloj() + 0.5
        self.registro.agregar("enlace", f"se perdió el enlace: {motivo}")

    def escribir(self, tipo: int, payload: bytes = b"") -> None:
        """Pone una trama en la cola; solo el lazo principal escribe en el puerto."""
        self.salida.put((tipo, payload))

    # ── lazo ────────────────────────────────────────────────────────────────────────────────────
    def paso(self) -> None:
        self._conectar()
        if self.enlace is None:
            return
        try:
            datos = self.enlace.read(4096)
            for t in self.parser.alimentar(datos) if datos else []:
                self.atender(t)
            self.estado["tramas_malas"] = self.parser.crc_malos
            while True:
                try:
                    tipo, payload = self.salida.get_nowait()
                except queue.Empty:
                    break
                self.enlace.write(p.codificar(tipo, self.seq, payload))
                self.seq = (self.seq + 1) & 0xFF
        except (OSError, ValueError) as e:
            self._perder_enlace(str(e))
            return
        if self.reloj() >= self._proximo_ping:
            self._proximo_ping = self.reloj() + self.periodo_ping
            self.escribir(p.PING)

    def correr(self, segundos: float | None = None) -> None:
        fin = self.reloj() + segundos if segundos else None
        while fin is None or self.reloj() < fin:
            self.paso()
            time.sleep(0.005)

    def cerrar(self) -> None:
        self.pool.shutdown(wait=False, cancel_futures=True)
        if self.enlace is not None:
            try:
                self.enlace.close()
            except Exception:
                pass

    # ── tramas del módulo ───────────────────────────────────────────────────────────────────────
    def atender(self, t: p.Trama) -> None:
        t0 = self.reloj()
        if t.tipo == p.AUDIO:
            if self._capturando and len(self._captura) < TOPE_CAPTURA_BYTES:
                self._captura += t.payload
            return
        try:
            if t.tipo == p.HOLA:
                self.estado["hola"] = p.leer_hola(t.payload)
                self.registro.agregar("hola", f"módulo {self.estado['hola']['modulo']} · firmware {self.estado['hola']['version']}")
            elif t.tipo == p.TARJETA:
                self.registro.agregar("tarjeta", f"tarjeta {tr.enmascarar(p.leer_tarjeta(t.payload))}")
            elif t.tipo == p.BOTON:
                b = p.leer_boton(t.payload)
                self.registro.agregar("boton", f"botón {b['boton']} {b['estado']}")
                if b["estado"] == "apretado":
                    self._captura, self._capturando = bytearray(), True
            elif t.tipo == p.ESTADO:
                e = p.leer_estado(t.payload)
                self.estado.update(maquina=e["maquina"], heap=e["heap"], uptime_s=e["uptime_s"])
            elif t.tipo == p.ERROR:
                e = p.leer_error(t.payload)
                self.estado["ultimo_error"] = f"{e['pieza']}: {e['detalle']}"
                self.registro.agregar("error", f"falla en {e['pieza']}: {e['detalle']}")
            elif t.tipo == p.AUDIO_FIN:
                self._fin_de_captura(p.leer_audio_fin(t.payload))
                return
            ev = tr.evento_de_trama(t, self.modulo, self.alias)
        except ValueError as e:
            self.registro.agregar("error", f"trama 0x{t.tipo:02X} mal formada: {e}")
            return
        if ev is not None:
            self.pool.submit(self._al_servidor, ev, t0, t.tipo != p.ESTADO)   # el ESTADO de cada 5 s no ensucia la bitácora

    def _fin_de_captura(self, fin: dict) -> None:
        self._capturando = False
        pcm, self._captura = bytes(self._captura), bytearray()
        if not pcm or fin["duracion_ms"] == 0:
            self.registro.agregar("audio", "toque sin voz: no hay nada que preguntar")
            return
        self.ultima_captura = pcm
        self.estado["capturas"] += 1
        seg = len(pcm) / 32000
        self.registro.agregar("audio", f"captura de {seg:.1f} s ({fin['motivo']})")
        if self.stt is None:
            self.registro.agregar("aviso", "sin transcripción todavía (hito 4): escribe la consulta en el panel")
            self.escribir(p.AUDIO_FIN_BAJADA)   # el módulo no se queda 8 s esperando
            return
        self.pool.submit(self._transcribir_y_consultar, pcm)

    # ── servidor ────────────────────────────────────────────────────────────────────────────────
    def _al_servidor(self, ev: dict, t0: float, anotar: bool = True) -> dict:
        try:
            return self._al_servidor_sin_red(ev, t0, anotar)
        except Exception as e:   # una respuesta rara del servidor no debe matar al puente
            self.registro.agregar("error", f"respuesta del servidor que no entiendo ({type(e).__name__}: {e})")
            return {}

    def _al_servidor_sin_red(self, ev: dict, t0: float, anotar: bool) -> dict:
        resp = self.servidor.enviar(ev)
        if "sin_servidor" in resp:
            self.estado["servidor"] = False
            if anotar:
                self.registro.agregar("servidor", f"el servidor no respondió a «{ev['tipo']}»: {resp['sin_servidor']}")
            return resp
        self.estado["servidor"] = True
        if ev["tipo"] == "tarjeta":
            self.estado["latencia_tarjeta_ms"] = round((self.reloj() - t0) * 1000)
        for tipo, payload in tr.tramas_de_respuesta(resp):
            self.escribir(tipo, payload)
        self._anotar_respuesta(ev, resp)
        return resp

    def _anotar_respuesta(self, ev: dict, resp: dict) -> None:
        if ev["tipo"] == "tarjeta":
            ok = any(m.get("tipo") == "rol" and m.get("permitido") for m in resp.get("mensajes") or [])
            ctx = resp.get("ctx") or {}
            self.registro.agregar("servidor", f"tarjeta aceptada: {ctx.get('nombre', '?')} · {ctx.get('cargo', '?')}" if ok else "tarjeta rechazada")
        if resp.get("voz"):
            self.estado["ultima_voz"] = resp["voz"]
            self.registro.agregar("voz", resp["voz"])
            if self.voz:
                self.voz(resp["voz"])

    def _transcribir_y_consultar(self, pcm: bytes) -> None:
        try:
            texto = self.stt(pcm)
        except Exception as e:
            texto = None
            self.registro.agregar("error", f"falló la transcripción: {e}")
        if not texto:
            self.registro.agregar("aviso", "no se entendió el audio")
            self.escribir(p.AUDIO_FIN_BAJADA)
            return
        self.registro.agregar("consulta", f"«{texto}»")
        self._al_servidor({"modulo": self.modulo, "tipo": "consulta", "boton": "consulta", "texto": texto}, self.reloj())
        self.escribir(p.AUDIO_FIN_BAJADA)       # hito 5: tras la voz; hoy no hay voz que esperar

    # ── acciones a mano desde el monitor ────────────────────────────────────────────────────────
    def accion(self, a: dict) -> dict:
        tipo = a.get("accion")
        if tipo == "tarjeta":
            uid = a.get("uid") or dict(tr.TARJETAS_DEMO).get(a.get("nombre"), ("", ""))[0]
            if not isinstance(uid, str) or not uid.strip():
                return {"ok": False, "error": "falta la tarjeta"}
            self.registro.agregar("manual", f"tarjeta de prueba {tr.enmascarar(uid.upper())}")
            self.pool.submit(self._al_servidor, {"modulo": self.modulo, "tipo": "tarjeta", "uid": uid.strip().upper()}, self.reloj())
        elif tipo == "consulta":
            texto = str(a.get("texto") or "").strip()[:500]
            if not texto:
                return {"ok": False, "error": "escribe la consulta"}
            self.registro.agregar("manual", f"consulta a mano: «{texto}»")
            self.pool.submit(self._al_servidor, {"modulo": self.modulo, "tipo": "consulta", "boton": "consulta", "texto": texto}, self.reloj())
        elif tipo == "acuse" and a.get("sonido") in range(4):
            self.escribir(p.ACUSE, p.armar_acuse(a["sonido"]))
        elif tipo == "led" and a.get("patron") in range(5):
            self.escribir(p.LED, p.armar_led(a["patron"]))
        elif tipo == "volumen" and isinstance(a.get("pct"), int) and 0 <= a["pct"] <= 100:
            self.escribir(p.VOLUMEN, p.armar_volumen(a["pct"]))
        elif tipo == "ping":
            self.escribir(p.PING)
        else:
            return {"ok": False, "error": "acción no válida"}
        return {"ok": True}

    def instantanea(self) -> dict:
        return dict(self.estado)


def main() -> int:
    from monitor import Monitor
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--puerto", default="/dev/ttyUSB0")
    ap.add_argument("--baudios", type=int, default=921600)
    ap.add_argument("--servidor", default="http://127.0.0.1:8790")
    ap.add_argument("--monitor", type=int, default=8791, help="puerto del monitor web (solo 127.0.0.1)")
    ap.add_argument("--modulo", default="RAD-2")
    a = ap.parse_args()
    try:
        import serial  # noqa: F401
    except ImportError:
        print("Falta pyserial: sudo apt install python3-serial")
        return 2
    alias = tr.cargar_alias()
    puente = Puente(lambda: abrir_serial(a.puerto, a.baudios), ClienteServidor(a.servidor, os.environ.get("ALERTIN_TOKEN")), a.modulo, alias)
    monitor = Monitor(puente, a.monitor)
    monitor.iniciar()
    print(f"Puente en marcha · módulo {a.modulo} en {a.puerto} · servidor {a.servidor}")
    print(f"Monitor: http://127.0.0.1:{a.monitor}/   ({len(alias)} tarjetas con alias)   Ctrl+C para salir")
    try:
        puente.correr()
    except KeyboardInterrupt:
        pass
    finally:
        monitor.detener()
        puente.cerrar()
    return 0


if __name__ == "__main__":
    sys.exit(main())
