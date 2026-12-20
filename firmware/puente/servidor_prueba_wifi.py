#!/usr/bin/env python3
"""Servidor local para probar que la placa habla con el PC POR WIFI (no por USB). Solo biblioteca estándar.

  python3 -I firmware/puente/servidor_prueba_wifi.py            # puerto 5000 (HTTP) y 5001 (descubrimiento UDP)

La placa (programa `prueba_wifi`, ver firmware/esp32/pruebas/LEEME.md) hace tres cosas contra este servidor:
  GET  /ping?n=3&rssi=-61&up=12   -> «alertin ok». Se imprime cada ping con la IP de la placa, su señal y el hueco desde el anterior.
  POST /wav                       -> recibe un .wav, revisa la cabecera y los datos, y contesta
                                     «wav ok 1.00 s 16000 Hz 16 bit 1 canal ~500 Hz crc 9a8d6ad4» (la placa compara el CRC con el suyo).
  UDP 5001 «ALERTIN?»             -> contesta «ALERTIN:<ip del PC>» para que la placa encuentre el servidor sola.

No guarda audio ni nada en disco. Escucha en toda la red local sin contraseña: úsalo solo en una red de confianza y ciérralo al terminar.
"""
from __future__ import annotations

import argparse
import socket
import struct
import sys
import threading
import time
import zlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

PUERTO_HTTP = 5000
PUERTO_DESCUBRIMIENTO = 5001
MAX_WAV = 256 * 1024          # un .wav de prueba pesa 32 KB; más que esto se rechaza sin leerlo
PREGUNTA = b"ALERTIN?"


# ── Análisis del .wav (puro, sin red) ──────────────────────────────────────────────────────────────

def analizar_wav(d: bytes) -> dict:
    """Revisa un .wav PCM. Devuelve {'ok': True, ...datos} o {'ok': False, 'error': motivo}. Nunca lanza por datos malos."""
    if len(d) < 44:
        return {"ok": False, "error": f"muy corto ({len(d)} bytes)"}
    if d[0:4] != b"RIFF" or d[8:12] != b"WAVE":
        return {"ok": False, "error": "no es RIFF/WAVE"}
    declarado = struct.unpack_from("<I", d, 4)[0]
    if declarado + 8 != len(d):
        return {"ok": False, "error": f"RIFF declara {declarado + 8} bytes y llegaron {len(d)}"}
    fmt = None
    datos = None
    pos = 12
    while pos + 8 <= len(d):
        tipo = d[pos:pos + 4]
        largo = struct.unpack_from("<I", d, pos + 4)[0]
        cuerpo = pos + 8
        if tipo == b"fmt ":
            if largo < 16 or cuerpo + 16 > len(d):
                return {"ok": False, "error": "bloque fmt incompleto"}
            fmt = struct.unpack_from("<HHIIHH", d, cuerpo)
        elif tipo == b"data":
            if cuerpo + largo > len(d):
                return {"ok": False, "error": f"data declara {largo} bytes y solo hay {len(d) - cuerpo}"}
            datos = d[cuerpo:cuerpo + largo]
            break
        pos = cuerpo + largo + (largo & 1)      # los bloques van alineados a 2 bytes
    if fmt is None:
        return {"ok": False, "error": "falta el bloque fmt"}
    if datos is None:
        return {"ok": False, "error": "falta el bloque data"}
    formato, canales, rate, bytes_seg, alineacion, bits = fmt
    if formato != 1:
        return {"ok": False, "error": f"no es PCM (formato {formato})"}
    if bits != 16 or canales < 1 or alineacion != canales * 2 or bytes_seg != rate * alineacion or rate == 0:
        return {"ok": False, "error": f"fmt incoherente ({canales} canales, {rate} Hz, {bits} bits)"}
    n = len(datos) // alineacion
    if n == 0:
        return {"ok": False, "error": "sin muestras"}
    muestras = struct.unpack_from(f"<{n * canales}h", datos, 0)[::canales]      # primer canal
    rms = (sum(m * m for m in muestras) / n) ** 0.5
    cruces = 0                      # cambios de signo, ignorando las muestras que valen exactamente 0 (una señal puede pasar justo por el cero)
    signo = 0
    for m in muestras:
        if m:
            nuevo = 1 if m > 0 else -1
            if signo and nuevo != signo:
                cruces += 1
            signo = nuevo
    segundos = n / rate
    return {
        "ok": True, "rate": rate, "bits": bits, "canales": canales, "muestras": n, "segundos": segundos,
        "rms": rms, "hz": cruces / 2 / segundos, "crc": zlib.crc32(d) & 0xFFFFFFFF, "bytes": len(d),
    }


def texto_wav(r: dict) -> str:
    if not r["ok"]:
        return f"wav mal: {r['error']}"
    return (f"wav ok {r['segundos']:.2f} s {r['rate']} Hz {r['bits']} bit {r['canales']} canal"
            f"{'es' if r['canales'] != 1 else ''} ~{r['hz']:.0f} Hz crc {r['crc']:08x}")


# ── HTTP ───────────────────────────────────────────────────────────────────────────────────────────

class Estadisticas:
    def __init__(self) -> None:
        self.cerrojo = threading.Lock()
        self.pings = 0
        self.wavs_ok = 0
        self.wavs_mal = 0
        self.ultimo_ping: dict[str, float] = {}      # ip -> hora del último ping
        self.mayor_hueco = 0.0

    def ping(self, ip: str) -> float | None:
        ahora = time.monotonic()
        with self.cerrojo:
            self.pings += 1
            antes = self.ultimo_ping.get(ip)
            self.ultimo_ping[ip] = ahora
            if antes is not None:
                self.mayor_hueco = max(self.mayor_hueco, ahora - antes)
        return None if antes is None else ahora - antes


def _hora() -> str:
    return time.strftime("%H:%M:%S")


def crear_servidor(host: str, puerto: int, estadisticas: Estadisticas | None = None, salida=None) -> ThreadingHTTPServer:
    est = estadisticas or Estadisticas()
    imprimir = salida or (lambda t: print(t, flush=True))

    class Manejador(BaseHTTPRequestHandler):
        server_version = "alertin-prueba"
        sys_version = ""

        def log_message(self, *_):      # el log propio de abajo es más útil que el de http.server
            pass

        def _responder(self, codigo: int, texto: str) -> None:
            cuerpo = texto.encode("utf-8")
            self.send_response(codigo)
            self.send_header("Content-Type", "text/plain; charset=utf-8")
            self.send_header("Content-Length", str(len(cuerpo)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(cuerpo)

        def do_GET(self) -> None:
            url = urlparse(self.path)
            if url.path != "/ping":
                self._responder(404, "no existe")
                return
            q = parse_qs(url.query)
            ip = self.client_address[0]
            hueco = est.ping(ip)
            n = q.get("n", ["?"])[0][:8]
            rssi = q.get("rssi", ["?"])[0][:6]
            up = q.get("up", ["?"])[0][:8]
            extra = f" · hueco {hueco:.1f} s" if hueco is not None and hueco > 5 else ""
            imprimir(f"{_hora()}  PING #{n} desde {ip} · señal {rssi} dBm · placa encendida hace {up} s{extra}")
            self._responder(200, "alertin ok")

        def do_POST(self) -> None:
            if urlparse(self.path).path != "/wav":
                self._responder(404, "no existe")
                return
            ip = self.client_address[0]
            largo = self.headers.get("Content-Length")
            if largo is None or not largo.isdigit():
                self._responder(411, "falta Content-Length")
                return
            largo = int(largo)
            if largo > MAX_WAV:
                imprimir(f"{_hora()}  WAV de {ip} rechazado: {largo} bytes (máximo {MAX_WAV})")
                self._responder(413, f"muy grande ({largo} bytes)")
                return
            cuerpo = b""
            while len(cuerpo) < largo:
                trozo = self.rfile.read(largo - len(cuerpo))
                if not trozo:
                    break
                cuerpo += trozo
            if len(cuerpo) != largo:
                imprimir(f"{_hora()}  WAV de {ip} incompleto: llegaron {len(cuerpo)} de {largo} bytes")
                self._responder(400, f"incompleto ({len(cuerpo)} de {largo})")
                return
            r = analizar_wav(cuerpo)
            with est.cerrojo:
                if r["ok"]:
                    est.wavs_ok += 1
                else:
                    est.wavs_mal += 1
            imprimir(f"{_hora()}  WAV de {ip}: {texto_wav(r)}")
            self._responder(200 if r["ok"] else 422, texto_wav(r))

    srv = ThreadingHTTPServer((host, puerto), Manejador)
    srv.daemon_threads = True
    srv.estadisticas = est           # type: ignore[attr-defined]
    return srv


# ── Descubrimiento por UDP ─────────────────────────────────────────────────────────────────────────

def ip_hacia(destino: str) -> str:
    """La IP de este PC que usaría para hablar con `destino` (no manda nada: UDP connect solo elige la ruta)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect((destino, 9))
        return s.getsockname()[0]
    finally:
        s.close()


def crear_descubrimiento(host: str, puerto: int, imprimir=None) -> socket.socket:
    imprimir = imprimir or (lambda t: print(t, flush=True))
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind((host, puerto))

    def atender() -> None:
        while True:
            try:
                datos, origen = s.recvfrom(64)
            except OSError:
                return                                  # el socket se cerró
            if datos.strip() == PREGUNTA:
                mia = ip_hacia(origen[0])
                s.sendto(f"ALERTIN:{mia}".encode(), origen)
                imprimir(f"{_hora()}  DESCUBRIMIENTO: {origen[0]} preguntó; le dije {mia}")

    threading.Thread(target=atender, daemon=True).start()
    return s


def ips_locales() -> list[str]:
    visto = []
    for destino in ("10.255.255.255", "192.168.255.255", "172.16.255.255"):
        try:
            ip = ip_hacia(destino)
        except OSError:
            continue
        if ip not in visto and not ip.startswith("127."):
            visto.append(ip)
    return visto


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--host", default="0.0.0.0", help="dirección donde escuchar (por defecto toda la red local)")
    ap.add_argument("--puerto", type=int, default=PUERTO_HTTP)
    ap.add_argument("--puerto-descubrimiento", type=int, default=PUERTO_DESCUBRIMIENTO)
    a = ap.parse_args(argv)

    try:
        srv = crear_servidor(a.host, a.puerto)
        desc = crear_descubrimiento(a.host, a.puerto_descubrimiento)
    except OSError as e:
        print(f"No pude abrir los puertos {a.puerto}/{a.puerto_descubrimiento}: {e}", file=sys.stderr)
        return 1
    ips = ips_locales()
    print(f"Servidor de prueba de wifi · HTTP :{a.puerto} · descubrimiento UDP :{a.puerto_descubrimiento}")
    print("IP de este PC para la placa: " + (", ".join(ips) if ips else "(no encontré ninguna; mira `ip -4 addr`)"))
    print("Esperando a la placa… (Ctrl+C para cerrar)\n", flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        est = srv.estadisticas
        print(f"\nResumen: {est.pings} pings · {est.wavs_ok} .wav bien · {est.wavs_mal} .wav mal · mayor hueco entre pings {est.mayor_hueco:.1f} s")
        srv.server_close()
        desc.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
