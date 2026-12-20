"""Prueba de contrato: el traductor de la placa (lib/enlace_wifi, compilado con g++) contra el servidor REAL del agente.

Qué comprueba: que los JSON que armaría la placa son aceptados por software/agente/servidor (token, tarjetas, telemetría) y que sus
respuestas se leen bien con el mismo código que corre en la placa. No usa la placa ni la red: el servidor corre en 127.0.0.1.

Necesita: g++, ArduinoJson (pio pkg install -e modulo_wifi), Node 20+ y `npm ci` hecho en software/agente/servidor.
Si falta algo de eso sale con código 77 y lo dice (pruebas-pc.sh lo marca como OMITIDA, no como verde).
Con `python3 -I`: no importa nada del directorio actual.
"""
import glob
import json
import os
import re
import secrets
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import unittest
import urllib.error
import urllib.request

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.abspath(os.path.join(AQUI, "..", "..", "..", ".."))
SERVIDOR = os.path.join(RAIZ, "software", "agente", "servidor")
LIB = os.path.join(AQUI, "..", "..", "lib")


def omitir(motivo):
    print("OMITIDA prueba de contrato con el servidor real: " + motivo, file=sys.stderr)
    sys.exit(77)


def buscar_node():
    candidatos = [os.environ.get("NODE", "")] + sorted(glob.glob(os.path.expanduser("~/.nvm/versions/node/v*/bin/node")), reverse=True) + [shutil.which("node") or ""]
    for c in candidatos:
        if not c or not os.path.isfile(c):
            continue
        v = subprocess.run([c, "--version"], capture_output=True, text=True).stdout.strip()
        m = re.match(r"v(\d+)\.", v)
        if m and int(m.group(1)) >= 20:
            return c
    return None


def puerto_libre():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Contrato(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        node = buscar_node()
        if not node:
            omitir("falta Node 20 o más (nvm install 22)")
        if not os.path.isdir(os.path.join(SERVIDOR, "node_modules")):
            omitir("falta `npm ci --ignore-scripts` en software/agente/servidor")
        json_src = os.environ.get("ARDUINOJSON_SRC") or next(iter(glob.glob(os.path.join(AQUI, "..", "..", ".pio", "libdeps", "*", "ArduinoJson", "src"))), "")
        if not os.path.isfile(os.path.join(json_src, "ArduinoJson.h")):
            omitir("falta ArduinoJson (cd firmware/esp32 && pio pkg install -e modulo_wifi)")
        cls.tmp = tempfile.mkdtemp(prefix="alertin-contrato-")
        cls.cli = os.path.join(cls.tmp, "ew_cli")
        r = subprocess.run(["g++", "-std=c++17", "-O1", "-Wno-maybe-uninitialized", "-I", os.path.join(LIB, "protocolo"), "-I", os.path.join(LIB, "enlace_wifi"), "-I", os.path.join(LIB, "ota"),
                            "-isystem", json_src, os.path.join(AQUI, "ew_cli.cpp"), os.path.join(LIB, "protocolo", "protocolo.cpp"), "-o", cls.cli],
                           capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError("no compila ew_cli:\n" + r.stderr[-1500:])
        cls.token = secrets.token_hex(24)
        cls.puerto = puerto_libre()
        cls.base = "http://127.0.0.1:%d" % cls.puerto
        env = {"PATH": os.environ.get("PATH", ""), "HOME": cls.tmp, "PORT": str(cls.puerto),
               "MODULOS_TOKENS": "RAD-2=" + cls.token, "MODULOS_TARJETAS": "RAD-2=04D49C|049901"}
        cls.log = open(os.path.join(cls.tmp, "servidor.log"), "w")
        cls.proc = subprocess.Popen([node, "src/servidor.mjs"], cwd=SERVIDOR, env=env, stdout=cls.log, stderr=subprocess.STDOUT)
        for _ in range(100):
            try:
                if cls.pedir("GET", "/modulo/ping")[0] == 200:
                    return
            except OSError:
                pass
            if cls.proc.poll() is not None:
                break
            time.sleep(0.1)
        raise RuntimeError("el servidor no arrancó:\n" + open(os.path.join(cls.tmp, "servidor.log")).read()[-1500:])

    @classmethod
    def tearDownClass(cls):
        if getattr(cls, "proc", None):
            cls.proc.terminate()          # solo el servidor que inició esta prueba
            try:
                cls.proc.wait(5)
            except subprocess.TimeoutExpired:
                cls.proc.kill()
        if getattr(cls, "log", None):
            cls.log.close()
        shutil.rmtree(getattr(cls, "tmp", ""), ignore_errors=True)

    @classmethod
    def pedir(cls, metodo, ruta, cuerpo=None, token="__bueno__"):
        cab = {"Content-Type": "application/json"}
        t = cls.token if token == "__bueno__" else token
        if t:
            cab["Authorization"] = "Bearer " + t
        req = urllib.request.Request(cls.base + ruta, data=cuerpo.encode() if cuerpo is not None else None, headers=cab, method=metodo)
        try:
            with urllib.request.urlopen(req, timeout=8) as r:
                return r.status, r.read().decode()
        except urllib.error.HTTPError as e:
            return e.code, e.read().decode()

    def cli_salida(self, *args, entrada=None):
        return subprocess.run([self.cli, *args], input=entrada, capture_output=True, text=True, check=True).stdout.strip()

    def evento(self, tipo_hex, payload_hex):
        j = self.cli_salida("evento", tipo_hex, payload_hex)
        self.assertTrue(j, "la placa no reenvía esta trama")
        return self.pedir("POST", "/modulo/evento", j)

    # ── autenticación ──────────────────────────────────────────────────────────────────────────
    def test_01_token(self):
        self.assertEqual(self.pedir("GET", "/modulo/ping")[0], 200)
        # Desde 127.0.0.1 una petición SIN token cuenta como el panel de demo (por diseño del servidor): no es el módulo, es «PANEL»
        c, cuerpo = self.pedir("GET", "/modulo/ping", token=None)
        self.assertEqual((c, json.loads(cuerpo)["modulo"]), (200, "PANEL"))
        self.assertEqual(self.pedir("GET", "/modulo/ping", token="x" * 48)[0], 401)
        self.assertEqual(self.pedir("POST", "/modulo/evento", '{"tipo":"hola"}', token="x" * 48)[0], 401)

    # ── lo que la placa manda y lo que el servidor contesta ────────────────────────────────────
    def test_02_hola_y_telemetria_registran_la_version(self):
        c, _ = self.evento("01", "010001" + "00" + "ffff" + "5241442d32")        # HOLA v0.1.0 sin batería
        self.assertEqual(c, 200)
        c, cuerpo = self.pedir("POST", "/modulo/telemetria", self.cli_salida("telemetria", "1"))
        self.assertEqual(c, 200, cuerpo)
        d = json.loads(cuerpo)
        self.assertEqual(d["modulo"], "RAD-2")                 # lo fija el token, no el cuerpo
        self.assertEqual(self.cli_salida("intervalo", entrada=cuerpo), "5")
        self.assertEqual(d["version_registrada"], "0.1.0")
        c, est = self.pedir("GET", "/firmware/api/estado", token=None)
        self.assertEqual(c, 200)
        self.assertIn("0.1.0", est)

    def test_03_telemetria_muy_seguida_da_429(self):
        self.cli_salida("telemetria", "2")
        time.sleep(1.1)
        self.assertEqual(self.pedir("POST", "/modulo/telemetria", self.cli_salida("telemetria", "3"))[0], 200)
        self.assertEqual(self.pedir("POST", "/modulo/telemetria", self.cli_salida("telemetria", "4"))[0], 429)

    def tramas_de(self, cuerpo):
        return self.cli_salida("respuesta", entrada=cuerpo).splitlines()

    def test_04_tarjeta_de_la_demo_abre_turno(self):
        # Los UID ficticios de la demo tienen 3 bytes (04D49C…) y una tarjeta MIFARE real manda 4, 7 o 10: la placa nunca los armaría.
        # Por eso aquí el JSON va a mano: se prueba la RESPUESTA del servidor y que la placa la lea bien.
        c, cuerpo = self.pedir("POST", "/modulo/evento", '{"tipo":"tarjeta","uid":"04D49C"}')
        self.assertEqual(c, 200, cuerpo)
        tramas = self.tramas_de(cuerpo)
        self.assertEqual(len(tramas), 2, tramas)
        self.assertTrue(tramas[0].startswith("81:01"), tramas[0])    # ROL permitido
        self.assertTrue(tramas[1].startswith("82:"), tramas[1])      # LED
        self.assertIn("Maestro".encode().hex(), tramas[0])

    def test_05_tarjeta_no_asignada_revocada_o_desconocida_se_rechaza(self):
        # El servidor deja 3 tarjetas DISTINTAS por minuto y por módulo (anti-adivinar UID): esta prueba usa 3 en total (04D49C, 049901 y a1b2c3d4).
        c, cuerpo = self.pedir("POST", "/modulo/evento", '{"tipo":"tarjeta","uid":"049901"}')      # asignada al módulo pero revocada
        self.assertEqual(c, 200, cuerpo)
        tramas = self.tramas_de(cuerpo)
        self.assertTrue(tramas and tramas[0].startswith("81:00"), tramas)                        # ROL no permitido
        # Lo que de verdad arma la placa: UID de 4 bytes. No está asignado a este módulo ni en los datos: se rechaza
        c, cuerpo = self.pedir("POST", "/modulo/evento", self.cli_salida("evento", "02", "a1b2c3d4"))
        self.assertEqual(c, 200, cuerpo)
        tramas = self.tramas_de(cuerpo)
        self.assertTrue(tramas and tramas[0].startswith("81:00"), tramas)
        self.assertIn("82:03", tramas)                                               # LED naranjo → parpadeo rápido

    def test_06_boton_y_error(self):
        c, cuerpo = self.evento("03", "0101")                    # CONSULTA apretado
        self.assertEqual(c, 200, cuerpo)
        self.assertEqual(self.cli_salida("respuesta", entrada=cuerpo), "")          # el acuse no se reenvía a la placa
        c, cuerpo = self.evento("05", "0101" + b"RC522 no responde".hex())
        self.assertEqual(c, 200, cuerpo)

    def test_07_respuesta_rara_no_rompe_a_la_placa(self):
        self.assertEqual(self.cli_salida("respuesta", entrada="<html>502 Bad Gateway</html>"), "JSON-MALO")
        self.assertEqual(self.cli_salida("intervalo", entrada="<html>502</html>"), "0")

    # ── control remoto: lo que el panel pide llega a la placa y lo que la placa confirma vuelve al panel ──
    def test_08_configuracion_y_comandos_de_punta_a_punta(self):
        time.sleep(1.2)                                                       # 1 telemetría por segundo
        c, cuerpo = self.pedir("POST", "/firmware/api/config", json.dumps({"modulo": "RAD-2", "volumen_pct": 40, "plazo_reinicio_s": 120}), token=None)
        self.assertEqual(c, 200, cuerpo)
        c, cuerpo = self.pedir("POST", "/firmware/api/comando", json.dumps({"modulo": "RAD-2", "tipo": "led", "param": "parpadeo_rapido"}), token=None)
        self.assertEqual(c, 200, cuerpo)
        cmd_id = json.loads(cuerpo)["comando"]["id"]
        # La placa dice que tiene la versión 0: el servidor le manda la 1 y el comando; la placa los entiende
        c, resp = self.pedir("POST", "/modulo/telemetria", self.cli_salida("telemetria", "10", "0"))
        self.assertEqual(c, 200, resp)
        self.assertRegex(self.cli_salida("config", entrada=resp), r"^v=1 vol=40 plazo=120$")
        lineas = self.cli_salida("comandos", entrada=resp).splitlines()
        self.assertEqual(len(lineas), 1)
        self.assertEqual(lineas[0].split(), [cmd_id, "2", "3"])             # CMD_LED, parpadeo_rapido
        # La placa confirma la versión y entrega el resultado: el panel lo ve, y no se repite nada
        time.sleep(1.2)
        c, resp = self.pedir("POST", "/modulo/telemetria", self.cli_salida("telemetria", "11", "1", cmd_id + ":ok"))
        self.assertEqual(c, 200, resp)
        self.assertEqual(self.cli_salida("config", entrada=resp), "NINGUNA")
        self.assertEqual(self.cli_salida("comandos", entrada=resp), "")
        c, est = self.pedir("GET", "/firmware/api/estado", token=None)
        ctl = [m for m in json.loads(est)["modulos"] if m["modulo"] == "RAD-2"][0]["control"]
        self.assertEqual(ctl["aplicada_version"], 1)
        self.assertEqual([x["estado"] for x in ctl["comandos"] if x["id"] == cmd_id], ["ok"])

    def test_09_comando_fuera_de_la_lista_no_llega_a_la_placa(self):
        # Aunque el servidor lo dejara pasar (no lo deja), la placa descarta lo que no conoce
        crudo = json.dumps({"ok": True, "comandos": [{"id": "ab12", "tipo": "ptt"}, {"id": "ab13", "tipo": "led", "param": "rojo"}], "config": {"version": 9, "volumen_pct": 99}})
        self.assertEqual(self.cli_salida("comandos", entrada=crudo), "")
        self.assertEqual(self.cli_salida("config", entrada=crudo), "NINGUNA")


if __name__ == "__main__":
    unittest.main(verbosity=2)
