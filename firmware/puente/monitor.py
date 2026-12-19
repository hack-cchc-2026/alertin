"""Monitor web local del puente: estado del módulo, bitácora y botones para disparar a mano lo que falle.

Solo escucha en 127.0.0.1. Defensas (es un panel que manda tarjetas y consultas al servidor):
  - Host debe ser 127.0.0.1:<puerto> o localhost:<puerto> (contra DNS rebinding);
  - cada /api/* pide el token de esta corrida (viaja dentro de la página; otra página no lo conoce);
  - los POST solo aceptan application/json (el navegador no los manda entre sitios sin preflight, que aquí se niega).
"""
from __future__ import annotations

import json
import os
import secrets
import struct
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

import traduccion as tr

HTML = os.path.join(os.path.dirname(os.path.abspath(__file__)), "monitor.html")
TOPE_CUERPO = 4096


def wav_de(pcm: bytes) -> bytes:
    n = len(pcm)
    return (b"RIFF" + struct.pack("<I", 36 + n) + b"WAVEfmt " + struct.pack("<IHHIIHH", 16, 1, 1, 16000, 32000, 2, 16) +
            b"data" + struct.pack("<I", n) + pcm)


class Monitor:
    def __init__(self, puente, puerto: int = 8791):
        self.puente, self.puerto = puente, puerto
        self.token = secrets.token_urlsafe(24)
        self._servidor: ThreadingHTTPServer | None = None
        self._hilo: threading.Thread | None = None

    def _manejador(self):
        monitor = self

        class H(BaseHTTPRequestHandler):
            server_version = "AlertinMonitor"

            def log_message(self, *_):   # sin ruido en la terminal
                pass

            def _responder(self, codigo: int, cuerpo: bytes, tipo: str = "application/json; charset=utf-8") -> None:
                self.send_response(codigo)
                self.send_header("Content-Type", tipo)
                self.send_header("Content-Length", str(len(cuerpo)))
                self.send_header("Cache-Control", "no-store")
                self.send_header("X-Content-Type-Options", "nosniff")
                self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'")
                self.end_headers()
                self.wfile.write(cuerpo)

            def _json(self, codigo: int, obj) -> None:
                self._responder(codigo, json.dumps(obj, ensure_ascii=False).encode())

            def _host_ok(self) -> bool:
                return self.headers.get("Host", "") in (f"127.0.0.1:{monitor.puerto}", f"localhost:{monitor.puerto}")

            def _token_ok(self, q: dict) -> bool:
                dado = self.headers.get("X-Token") or (q.get("t") or [""])[0]
                return secrets.compare_digest(dado.encode(), monitor.token.encode())

            def do_GET(self):
                if not self._host_ok():
                    return self._json(403, {"error": "host no permitido"})
                u = urlparse(self.path)
                q = parse_qs(u.query)
                if u.path == "/":
                    with open(HTML, encoding="utf-8") as f:
                        pagina = f.read().replace("__TOKEN__", monitor.token).replace("__TARJETAS__", json.dumps(
                            [{"nombre": k, "etiqueta": v[1]} for k, v in tr.TARJETAS_DEMO.items()], ensure_ascii=False))
                    return self._responder(200, pagina.encode(), "text/html; charset=utf-8")
                if not u.path.startswith("/api/"):
                    return self._json(404, {"error": "no existe"})
                if not self._token_ok(q):
                    return self._json(401, {"error": "falta el token"})
                if u.path == "/api/estado":
                    return self._json(200, monitor.puente.instantanea())
                if u.path == "/api/eventos":
                    try:
                        desde = int((q.get("desde") or ["0"])[0])
                    except ValueError:
                        desde = 0
                    return self._json(200, monitor.puente.registro.desde(desde))
                if u.path == "/api/captura.wav":
                    pcm = monitor.puente.ultima_captura
                    if not pcm:
                        return self._json(404, {"error": "todavía no hay captura"})
                    return self._responder(200, wav_de(pcm), "audio/wav")
                return self._json(404, {"error": "no existe"})

            def do_POST(self):
                if not self._host_ok():
                    return self._json(403, {"error": "host no permitido"})
                u = urlparse(self.path)
                if u.path != "/api/accion":
                    return self._json(404, {"error": "no existe"})
                if not self._token_ok({}):
                    return self._json(401, {"error": "falta el token"})
                if not self.headers.get("Content-Type", "").startswith("application/json"):
                    return self._json(415, {"error": "se espera application/json"})
                try:
                    n = int(self.headers.get("Content-Length", "0"))
                except ValueError:
                    n = -1
                if not 0 < n <= TOPE_CUERPO:
                    return self._json(413, {"error": "cuerpo inválido o muy grande"})
                try:
                    cuerpo = json.loads(self.rfile.read(n).decode())
                except ValueError:
                    return self._json(400, {"error": "JSON inválido"})
                if not isinstance(cuerpo, dict):
                    return self._json(400, {"error": "se espera un objeto"})
                r = monitor.puente.accion(cuerpo)
                return self._json(200 if r.get("ok") else 400, r)

        return H

    def iniciar(self) -> None:
        self._servidor = ThreadingHTTPServer(("127.0.0.1", self.puerto), self._manejador())
        self.puerto = self._servidor.server_address[1]   # con puerto 0 el sistema elige uno (pruebas)
        self._hilo = threading.Thread(target=self._servidor.serve_forever, daemon=True, name="monitor")
        self._hilo.start()

    def detener(self) -> None:
        if self._servidor:
            self._servidor.shutdown()
            self._servidor.server_close()
