"""Pruebas del puente completo con una placa falsa y un servidor de mentira que copia el contrato de modulo.mjs."""
import json
import os
import sys
import threading
import time
import unittest
import urllib.request
from http.server import BaseHTTPRequestHandler, HTTPServer

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import monitor as mon  # noqa: E402
import protocolo as p  # noqa: E402
import puente as pu  # noqa: E402


class ServidorFalso:
    """Responde como software/agente/servidor/src/modulo.mjs (mismos mensajes). Anota lo que recibe."""

    def __init__(self, demora=0.0):
        self.recibidos, self.demora = [], demora
        yo = self

        class H(BaseHTTPRequestHandler):
            def log_message(self, *_): pass

            def do_POST(self):
                ev = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                yo.recibidos.append(ev)
                time.sleep(yo.demora)
                r = yo.responder(ev)
                cuerpo = json.dumps(r).encode()
                self.send_response(400 if r.get("error") else 200)
                self.send_header("Content-Length", str(len(cuerpo))); self.end_headers(); self.wfile.write(cuerpo)

        self.http = HTTPServer(("127.0.0.1", 0), H)
        self.url = f"http://127.0.0.1:{self.http.server_address[1]}"
        threading.Thread(target=self.http.serve_forever, daemon=True).start()

    def responder(self, ev):
        t = ev.get("tipo")
        if t == "hola":
            return {"mensajes": [{"tipo": "led", "color": "azul", "modo": "parpadeo"}]}
        if t == "tarjeta" and ev.get("uid") == "04D49C":
            return {"mensajes": [{"tipo": "rol", "cargo": "Maestro", "nombre": "Rosa Díaz", "permitido": True}, {"tipo": "led", "color": "azul", "modo": "fijo"}],
                    "ctx": {"nombre": "Rosa Díaz", "cargo": "Maestro", "obra": "Obra A"}}
        if t == "tarjeta":
            return {"mensajes": [{"tipo": "rol", "cargo": None, "nombre": None, "permitido": False}, {"tipo": "led", "color": "naranjo", "modo": "parpadeo"}],
                    "voz": "Tarjeta no reconocida."}
        if t == "boton":
            return {"mensajes": [{"tipo": "acuse"}]} if ev.get("estado") == "apretado" else {"mensajes": []}
        if t == "consulta":
            return {"mensajes": [{"tipo": "acuse"}], "voz": "Son las tres."}
        return {"mensajes": []}

    def cerrar(self):
        self.http.shutdown(); self.http.server_close()


class EnlaceFalso:
    def __init__(self):
        self.entrada, self.salida, self.cerrado, self.roto = bytearray(), bytearray(), False, False

    def read(self, n):
        if self.roto: raise OSError("cable fuera")
        d = bytes(self.entrada[:n]); del self.entrada[:n]; return d

    def write(self, b):
        if self.roto: raise OSError("cable fuera")
        self.salida += b

    def close(self): self.cerrado = True

    def poner(self, tipo, payload=b""): self.entrada += p.codificar(tipo, 0, payload)

    def enviadas(self):
        return [(t.tipo, t.payload) for t in p.Parser().alimentar(bytes(self.salida))]


def esperar(cond, s=3.0):
    fin = time.monotonic() + s
    while time.monotonic() < fin:
        if cond(): return True
        time.sleep(0.01)
    return False


class Base(unittest.TestCase):
    def setUp(self):
        self.srv = ServidorFalso()
        self.enlace = EnlaceFalso()
        self.puente = pu.Puente(lambda: self.enlace, pu.ClienteServidor(self.srv.url, timeout=2.0), "RAD-2", {"DEADBEEF": "04D49C"}, periodo_ping=999)
        self.addCleanup(self.srv.cerrar)
        self.addCleanup(self.puente.cerrar)

    def bombear(self, hasta, s=3.0):
        fin = time.monotonic() + s
        while time.monotonic() < fin:
            self.puente.paso()
            if hasta(): return True
            time.sleep(0.005)
        return False

    def tipos_enviados(self):
        return [t for t, _ in self.enlace.enviadas()]


class PruebasFlujo(Base):
    def test_hola_manda_led_de_vuelta(self):
        self.enlace.poner(p.HOLA, bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2")
        self.assertTrue(self.bombear(lambda: p.LED in self.tipos_enviados()))
        self.assertEqual(self.srv.recibidos[0], {"modulo": "RAD-2", "tipo": "hola", "version": "0.1.0"})
        self.assertEqual(self.puente.estado["hola"]["modulo"], "RAD-2")

    def test_tarjeta_conocida_da_rol_y_led_fijo_y_mide_la_latencia(self):
        self.enlace.poner(p.TARJETA, bytes.fromhex("DEADBEEF"))
        self.assertTrue(self.bombear(lambda: p.LED in self.tipos_enviados()))
        self.assertEqual(self.srv.recibidos[0]["uid"], "04D49C")   # al servidor llega el UID ficticio, nunca el real
        self.assertNotIn("DEADBEEF", json.dumps(self.srv.recibidos))
        env = dict(self.enlace.enviadas())
        self.assertEqual(env[p.ROL], p.armar_rol(True, "Maestro", "Rosa Díaz"))
        self.assertEqual(env[p.LED], p.armar_led("fijo"))
        self.assertLess(self.puente.estado["latencia_tarjeta_ms"], 1000)
        textos = " ".join(e["texto"] for e in self.puente.registro.desde(0))
        self.assertNotIn("DEADBEEF", textos)
        self.assertIn("****EF", textos)

    def test_tarjeta_rechazada_da_rol_cero_led_rapido_y_deja_la_voz_en_el_monitor(self):
        self.enlace.poner(p.TARJETA, bytes.fromhex("01020304"))
        self.assertTrue(self.bombear(lambda: p.LED in self.tipos_enviados()))
        self.assertEqual(self.srv.recibidos[0]["uid"], "SIN-ALIAS")
        env = dict(self.enlace.enviadas())
        self.assertEqual(env[p.ROL][0], 0)
        self.assertEqual(env[p.LED], p.armar_led("parpadeo_rapido"))
        self.assertEqual(self.puente.estado["ultima_voz"], "Tarjeta no reconocida.")

    def test_boton_va_al_servidor_y_su_acuse_no_vuelve_al_modulo(self):
        self.enlace.poner(p.BOTON, bytes([1, 1]))
        self.assertTrue(self.bombear(lambda: any(e["tipo"] == "boton" for e in self.srv.recibidos)))
        self.bombear(lambda: False, 0.3)
        self.assertNotIn(p.ACUSE, self.tipos_enviados())

    def test_captura_sin_stt_se_guarda_y_cierra_la_espera_del_modulo(self):
        self.enlace.poner(p.BOTON, bytes([1, 1]))
        for _ in range(10): self.enlace.poner(p.AUDIO, bytes(960))
        self.enlace.poner(p.BOTON, bytes([1, 0]))
        self.enlace.poner(p.AUDIO_FIN, bytes([0, 44, 1]))
        self.assertTrue(self.bombear(lambda: p.AUDIO_FIN_BAJADA in self.tipos_enviados()))
        self.assertEqual(len(self.puente.ultima_captura), 9600)
        self.assertEqual(self.puente.estado["capturas"], 1)
        self.assertFalse(any(e["tipo"] == "consulta" for e in self.srv.recibidos))   # sin STT no se inventa una consulta

    def test_toque_sin_voz_no_es_consulta(self):
        self.enlace.poner(p.BOTON, bytes([1, 1])); self.enlace.poner(p.BOTON, bytes([1, 0])); self.enlace.poner(p.AUDIO_FIN, bytes([0, 0, 0]))
        self.bombear(lambda: False, 0.3)
        self.assertEqual(self.puente.estado["capturas"], 0)
        self.assertNotIn(p.AUDIO_FIN_BAJADA, self.tipos_enviados())

    def test_con_stt_la_consulta_llega_al_servidor_y_la_voz_queda(self):
        self.puente.stt = lambda pcm: "qué hora es"
        self.enlace.poner(p.BOTON, bytes([1, 1]))
        for _ in range(5): self.enlace.poner(p.AUDIO, bytes(960))
        self.enlace.poner(p.AUDIO_FIN, bytes([0, 150, 0]))
        self.assertTrue(self.bombear(lambda: p.AUDIO_FIN_BAJADA in self.tipos_enviados()))
        consulta = [e for e in self.srv.recibidos if e["tipo"] == "consulta"][0]
        self.assertEqual((consulta["texto"], consulta["modulo"]), ("qué hora es", "RAD-2"))
        self.assertEqual(self.puente.estado["ultima_voz"], "Son las tres.")

    def test_stt_que_falla_no_deja_al_modulo_esperando(self):
        def malo(_): raise RuntimeError("sin red")
        self.puente.stt = malo
        self.enlace.poner(p.BOTON, bytes([1, 1])); self.enlace.poner(p.AUDIO, bytes(960)); self.enlace.poner(p.AUDIO_FIN, bytes([0, 30, 0]))
        self.assertTrue(self.bombear(lambda: p.AUDIO_FIN_BAJADA in self.tipos_enviados()))
        self.assertTrue(any("falló la transcripción" in e["texto"] for e in self.puente.registro.desde(0)))

    def test_ping_periodico_y_estado(self):
        self.puente.periodo_ping = 0.05
        self.enlace.poner(p.ESTADO, bytes([1]) + (123456).to_bytes(4, "little") + (7).to_bytes(4, "little") + bytes([0]))
        self.assertTrue(self.bombear(lambda: self.tipos_enviados().count(p.PING) >= 2))
        self.assertEqual((self.puente.estado["maquina"], self.puente.estado["heap"]), ("reposo", 123456))

    def test_trama_con_crc_malo_se_cuenta_y_no_rompe(self):
        mala = bytearray(p.codificar(p.TARJETA, 0, bytes.fromhex("DEADBEEF"))); mala[-1] ^= 0xFF
        self.enlace.entrada += mala
        self.enlace.poner(p.HOLA, bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2")
        self.assertTrue(self.bombear(lambda: self.puente.estado["hola"] is not None))
        self.assertEqual(self.puente.estado["tramas_malas"], 1)
        self.assertFalse(any(e["tipo"] == "tarjeta" for e in self.srv.recibidos))


class PruebasFallas(Base):
    def test_servidor_caido_lo_dice_y_sigue(self):
        self.srv.cerrar()
        self.enlace.poner(p.TARJETA, bytes.fromhex("DEADBEEF"))
        self.assertTrue(self.bombear(lambda: self.puente.estado["servidor"] is False))
        self.assertTrue(any("no respondió" in e["texto"] for e in self.puente.registro.desde(0)))
        self.enlace.poner(p.HOLA, bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2")
        self.assertTrue(self.bombear(lambda: self.puente.estado["hola"] is not None))

    def test_servidor_lento_no_frena_la_lectura(self):
        self.srv.demora = 1.0
        self.enlace.poner(p.TARJETA, bytes.fromhex("DEADBEEF"))
        self.bombear(lambda: False, 0.1)
        self.enlace.poner(p.HOLA, bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2")
        t0 = time.monotonic()
        self.assertTrue(self.bombear(lambda: self.puente.estado["hola"] is not None, 0.5))
        self.assertLess(time.monotonic() - t0, 0.5)

    def test_respuesta_rara_del_servidor_no_mata_nada(self):
        self.srv.responder = lambda ev: {"mensajes": [{"tipo": "rol", "cargo": "x" * 500, "permitido": True}, 5]}
        self.enlace.poner(p.TARJETA, bytes.fromhex("DEADBEEF"))
        self.assertTrue(self.bombear(lambda: any(e["tipo"] == "error" for e in self.puente.registro.desde(0))))

    def test_cable_fuera_reconecta_con_espera(self):
        intentos = []
        enlaces = [None, None, self.enlace]

        def abrir():
            intentos.append(time.monotonic())
            e = enlaces.pop(0) if enlaces else self.enlace
            if e is None: raise OSError("no existe /dev/ttyUSB0")
            return e
        self.puente.abrir_enlace = abrir
        self.assertTrue(self.bombear(lambda: self.puente.estado["enlace"], 4.0))
        self.assertEqual(len(intentos), 3)
        self.assertGreaterEqual(intentos[1] - intentos[0], 0.45)
        self.assertGreaterEqual(intentos[2] - intentos[1], 0.9)
        self.enlace.roto = True
        self.bombear(lambda: not self.puente.estado["enlace"], 1.0)
        self.assertFalse(self.puente.estado["enlace"])
        self.assertTrue(self.enlace.cerrado)
        self.enlace.roto = False
        self.assertTrue(self.bombear(lambda: self.puente.estado["enlace"], 3.0))


class PruebasMonitor(Base):
    def setUp(self):
        super().setUp()
        self.m = mon.Monitor(self.puente, 0)
        self.m.iniciar()
        self.addCleanup(self.m.detener)
        self.base = f"http://127.0.0.1:{self.m.puerto}"

    def pedir(self, ruta, metodo="GET", cuerpo=None, token=True, host=None, tipo="application/json"):
        cab = {"Content-Type": tipo} if cuerpo is not None else {}
        if token: cab["X-Token"] = self.m.token
        if host: cab["Host"] = host
        req = urllib.request.Request(self.base + ruta, None if cuerpo is None else json.dumps(cuerpo).encode(), cab, method=metodo)
        try:
            with urllib.request.urlopen(req, timeout=3) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()

    def test_la_pagina_trae_el_token_y_las_tarjetas_de_la_demo(self):
        c, cuerpo = self.pedir("/", token=False)
        self.assertEqual(c, 200)
        html = cuerpo.decode()
        self.assertIn(self.m.token, html)
        self.assertNotIn("__TOKEN__", html)
        self.assertIn("Rosa Díaz", html)

    def test_api_sin_token_no_pasa(self):
        for ruta in ("/api/estado", "/api/eventos", "/api/captura.wav"):
            self.assertEqual(self.pedir(ruta, token=False)[0], 401)
        self.assertEqual(self.pedir("/api/accion", "POST", {"accion": "ping"}, token=False)[0], 401)

    def test_host_ajeno_no_pasa(self):
        self.assertEqual(self.pedir("/", host="evil.example", token=False)[0], 403)
        self.assertEqual(self.pedir("/api/estado", host="evil.example:80")[0], 403)

    def test_post_solo_json(self):
        self.assertEqual(self.pedir("/api/accion", "POST", {"accion": "ping"}, tipo="text/plain")[0], 415)

    def test_acciones_llegan_al_modulo_y_al_servidor(self):
        for a in ({"accion": "ping"}, {"accion": "acuse", "sonido": 2}, {"accion": "led", "patron": 4}, {"accion": "volumen", "pct": 30}):
            self.assertEqual(self.pedir("/api/accion", "POST", a)[0], 200)
        self.bombear(lambda: len(self.enlace.enviadas()) >= 4)
        env = self.enlace.enviadas()
        self.assertEqual(env, [(p.PING, b""), (p.ACUSE, bytes([2])), (p.LED, bytes([4])), (p.VOLUMEN, bytes([30]))])
        self.assertEqual(self.pedir("/api/accion", "POST", {"accion": "tarjeta", "nombre": "maestro"})[0], 200)
        self.assertEqual(self.pedir("/api/accion", "POST", {"accion": "consulta", "texto": "hola"})[0], 200)
        self.assertTrue(esperar(lambda: len(self.srv.recibidos) == 2))
        self.assertEqual([e["tipo"] for e in self.srv.recibidos], ["tarjeta", "consulta"])
        self.assertEqual(self.srv.recibidos[0]["uid"], "04D49C")

    def test_acciones_invalidas(self):
        for a in ({"accion": "acuse", "sonido": 9}, {"accion": "led", "patron": -1}, {"accion": "volumen", "pct": 101},
                  {"accion": "volumen", "pct": "alto"}, {"accion": "consulta", "texto": "  "}, {"accion": "tarjeta"}, {"accion": "borrar"}, {}):
            self.assertEqual(self.pedir("/api/accion", "POST", a)[0], 400, a)
        self.assertEqual(self.pedir("/api/accion", "POST", [1, 2])[0], 400)

    def test_eventos_estado_y_captura(self):
        self.assertEqual(self.pedir("/api/captura.wav")[0], 404)
        self.puente.ultima_captura = bytes(3200)
        c, wav = self.pedir("/api/captura.wav")
        self.assertEqual((c, wav[:4], wav[8:12], len(wav)), (200, b"RIFF", b"WAVE", 44 + 3200))
        self.puente.registro.agregar("hola", "<img src=x onerror=alert(1)>")
        eventos = json.loads(self.pedir("/api/eventos?desde=0")[1])
        self.assertEqual(eventos[-1]["texto"], "<img src=x onerror=alert(1)>")   # el texto va crudo en JSON; la página lo pone con textContent
        self.assertEqual(json.loads(self.pedir(f"/api/eventos?desde={eventos[-1]['n']}")[1]), [])
        self.assertIn("enlace", json.loads(self.pedir("/api/estado")[1]))

    def test_la_pagina_no_usa_innerhtml(self):
        with open(mon.HTML, encoding="utf-8") as f:
            self.assertNotIn("innerHTML", f.read())


if __name__ == "__main__":
    unittest.main()
