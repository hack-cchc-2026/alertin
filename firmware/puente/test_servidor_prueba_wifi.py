"""Pruebas del servidor de prueba de wifi: análisis del .wav, las rutas HTTP y el descubrimiento UDP (todo en 127.0.0.1, sin placa)."""
import http.client
import os
import re
import socket
import struct
import sys
import unittest
import zlib

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import servidor_prueba_wifi as sv  # noqa: E402

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
CABECERA_CPP = os.path.join(RAIZ, "firmware", "esp32", "lib", "prueba_wifi", "prueba_wifi.h")
CRC_WAV_PLACA = 0x9A8D6AD4        # el mismo valor que verifica test_prueba_wifi.cpp sobre los bytes que arma la placa


def tabla_cpp() -> list[int]:
    """La tabla del tono tal como está en la cabecera C++ de la placa."""
    with open(CABECERA_CPP, encoding="utf-8") as f:
        t = f.read()
    cuerpo = re.search(r"static const int16_t T\[32\] = \{([^}]*)\}", t).group(1)
    return [int(x) for x in cuerpo.replace("\n", " ").split(",")]


def wav_de_la_placa() -> bytes:
    """Los mismos bytes que construye pw::construirWav en la placa."""
    t = tabla_cpp()
    fs = 16000
    pcm = b"".join(struct.pack("<h", t[i % 32]) for i in range(fs))
    return (b"RIFF" + struct.pack("<I", 36 + len(pcm)) + b"WAVE" + b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, fs, fs * 2, 2, 16)
            + b"data" + struct.pack("<I", len(pcm)) + pcm)


def wav(muestras, rate=16000, canales=1, extra=b"") -> bytes:
    pcm = b"".join(struct.pack("<h", m) for m in muestras)
    fmt = b"fmt " + struct.pack("<IHHIIHH", 16, 1, canales, rate, rate * 2 * canales, 2 * canales, 16)
    cuerpo = b"WAVE" + fmt + extra + b"data" + struct.pack("<I", len(pcm)) + pcm
    return b"RIFF" + struct.pack("<I", len(cuerpo)) + cuerpo


class AnalisisWav(unittest.TestCase):
    def test_el_wav_de_la_placa_es_valido_y_tiene_el_crc_acordado(self):
        d = wav_de_la_placa()
        self.assertEqual(len(d), 32044)
        r = sv.analizar_wav(d)
        self.assertTrue(r["ok"], r)
        self.assertEqual((r["rate"], r["bits"], r["canales"], r["muestras"]), (16000, 16, 1, 16000))
        self.assertAlmostEqual(r["segundos"], 1.0)
        self.assertEqual(r["crc"], CRC_WAV_PLACA)
        self.assertEqual(zlib.crc32(d), CRC_WAV_PLACA)
        self.assertAlmostEqual(r["hz"], 500, delta=2)
        self.assertGreater(r["rms"], 5000)
        self.assertEqual(sv.texto_wav(r), "wav ok 1.00 s 16000 Hz 16 bit 1 canal ~500 Hz crc 9a8d6ad4")

    def test_la_tabla_python_y_la_cabecera_cpp_dicen_lo_mismo(self):
        self.assertEqual(len(tabla_cpp()), 32)
        self.assertEqual(tabla_cpp()[8], 8000)

    def test_acepta_un_bloque_extra_antes_de_data(self):
        d = wav([0, 100, 0, -100] * 100, extra=b"LIST" + struct.pack("<I", 4) + b"INFO")
        self.assertTrue(sv.analizar_wav(d)["ok"])

    def test_rechaza_con_motivo(self):
        bueno = wav_de_la_placa()
        casos = {
            "muy corto": b"RIFF",
            "no es RIFF/WAVE": b"X" * 100,
            "RIFF declara": bueno[:-10],                                  # cortado: llegan menos bytes que los declarados
            "no es PCM": bueno[:20] + struct.pack("<H", 3) + bueno[22:],
            "fmt incoherente": bueno[:34] + struct.pack("<H", 8) + bueno[36:],
            "sin muestras": wav([]),
        }
        for motivo, d in casos.items():
            r = sv.analizar_wav(d)
            self.assertFalse(r["ok"], motivo)
            self.assertIn(motivo, r["error"], motivo)

    def test_data_que_declara_mas_de_lo_que_hay(self):
        d = bytearray(wav_de_la_placa())
        struct.pack_into("<I", d, 40, 99999)
        r = sv.analizar_wav(bytes(d))
        self.assertFalse(r["ok"])
        self.assertIn("data declara", r["error"])

    def test_sin_bloque_data_o_fmt(self):
        fmt = b"fmt " + struct.pack("<IHHIIHH", 16, 1, 1, 16000, 32000, 2, 16)
        sin_data = b"RIFF" + struct.pack("<I", 4 + len(fmt) + 20) + b"WAVE" + fmt + b"\0" * 20
        self.assertIn("falta el bloque data", sv.analizar_wav(sin_data)["error"])
        sin_fmt = b"RIFF" + struct.pack("<I", 4 + 8 + 40) + b"WAVE" + b"data" + struct.pack("<I", 40) + b"\0" * 40
        self.assertIn("falta el bloque fmt", sv.analizar_wav(sin_fmt)["error"])

    def test_estereo_mira_el_primer_canal(self):
        d = wav([1000, 0, -1000, 0] * 200, canales=2)
        r = sv.analizar_wav(d)
        self.assertTrue(r["ok"])
        self.assertEqual(r["canales"], 2)
        self.assertIn("2 canales", sv.texto_wav(r))


class Http(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import threading
        cls.lineas: list[str] = []
        cls.srv = sv.crear_servidor("127.0.0.1", 0, salida=cls.lineas.append)
        cls.puerto = cls.srv.server_address[1]
        threading.Thread(target=cls.srv.serve_forever, daemon=True).start()

    @classmethod
    def tearDownClass(cls):
        cls.srv.shutdown()
        cls.srv.server_close()

    def pedir(self, metodo, ruta, cuerpo=None, cabeceras=None):
        c = http.client.HTTPConnection("127.0.0.1", self.puerto, timeout=5)
        c.request(metodo, ruta, body=cuerpo, headers=cabeceras or {})
        r = c.getresponse()
        texto = r.read().decode()
        c.close()
        return r.status, texto

    def test_ping(self):
        self.assertEqual(self.pedir("GET", "/ping"), (200, "alertin ok"))
        antes = len(self.lineas)
        self.assertEqual(self.pedir("GET", "/ping?n=7&rssi=-61&up=12"), (200, "alertin ok"))
        self.assertTrue(any("PING #7" in l and "-61 dBm" in l and "hace 12 s" in l for l in self.lineas[antes:]), self.lineas[antes:])

    def test_ping_no_se_deja_engañar_por_parametros_largos(self):
        self.pedir("GET", "/ping?n=" + "9" * 500)
        self.assertLess(max(len(l) for l in self.lineas), 200)

    def test_ruta_que_no_existe(self):
        self.assertEqual(self.pedir("GET", "/otra")[0], 404)
        self.assertEqual(self.pedir("POST", "/otra", b"x")[0], 404)

    def test_wav_bueno(self):
        estado, texto = self.pedir("POST", "/wav", wav_de_la_placa(), {"Content-Type": "audio/wav"})
        self.assertEqual(estado, 200)
        self.assertEqual(texto, "wav ok 1.00 s 16000 Hz 16 bit 1 canal ~500 Hz crc 9a8d6ad4")
        self.assertGreaterEqual(self.srv.estadisticas.wavs_ok, 1)

    def test_wav_malo_responde_422_con_el_motivo(self):
        estado, texto = self.pedir("POST", "/wav", b"esto no es un wav" * 10)
        self.assertEqual(estado, 422)
        self.assertTrue(texto.startswith("wav mal:"), texto)

    def test_wav_cortado_en_el_camino(self):
        """La placa dice que manda N bytes y se cae a la mitad: el servidor debe avisar, no colgarse."""
        s = socket.create_connection(("127.0.0.1", self.puerto), timeout=5)
        s.sendall(b"POST /wav HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n\r\n" + b"A" * 300)
        s.shutdown(socket.SHUT_WR)
        respuesta = b""
        while True:
            t = s.recv(4096)
            if not t:
                break
            respuesta += t
        s.close()
        self.assertIn(b" 400 ", respuesta.split(b"\r\n")[0])
        self.assertIn(b"incompleto (300 de 1000)", respuesta)

    def test_demasiado_grande_se_rechaza_sin_leerlo(self):
        s = socket.create_connection(("127.0.0.1", self.puerto), timeout=5)
        s.sendall(b"POST /wav HTTP/1.1\r\nHost: x\r\nContent-Length: 99999999\r\n\r\n")
        self.assertIn(b" 413 ", s.recv(4096).split(b"\r\n")[0])
        s.close()

    def test_sin_content_length(self):
        s = socket.create_connection(("127.0.0.1", self.puerto), timeout=5)
        s.sendall(b"POST /wav HTTP/1.1\r\nHost: x\r\n\r\n")
        self.assertIn(b" 411 ", s.recv(4096).split(b"\r\n")[0])
        s.close()


class Descubrimiento(unittest.TestCase):
    def test_contesta_la_ip_del_pc(self):
        import threading
        lineas = []
        s = sv.crear_descubrimiento("127.0.0.1", 0, imprimir=lineas.append)
        puerto = s.getsockname()[1]
        c = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        c.settimeout(3)
        c.sendto(b"ALERTIN?", ("127.0.0.1", puerto))
        datos, _ = c.recvfrom(64)
        self.assertEqual(datos, b"ALERTIN:127.0.0.1")
        # una pregunta rara no recibe respuesta
        c.sendto(b"hola", ("127.0.0.1", puerto))
        c.settimeout(0.4)
        with self.assertRaises(socket.timeout):
            c.recvfrom(64)
        c.close()
        s.close()
        self.assertTrue(any("DESCUBRIMIENTO" in l for l in lineas))


class Varios(unittest.TestCase):
    def test_estadisticas_miden_el_hueco_entre_pings(self):
        e = sv.Estadisticas()
        self.assertIsNone(e.ping("1.2.3.4"))
        self.assertIsNotNone(e.ping("1.2.3.4"))
        self.assertIsNone(e.ping("5.6.7.8"))       # otra placa: su propio contador
        self.assertEqual(e.pings, 3)


if __name__ == "__main__":
    unittest.main()
