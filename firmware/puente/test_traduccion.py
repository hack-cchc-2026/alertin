"""Pruebas de la traducción trama ↔ evento (sin red) y de que la copia de datos ficticios no se desfase del servidor."""
import json
import os
import re
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import protocolo as p  # noqa: E402
import traduccion as tr  # noqa: E402

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SERVIDOR = os.path.join(RAIZ, "software", "agente", "servidor", "src")


def trama(tipo, payload=b""):
    return p.Trama(tipo, 0, payload)


class Pruebas(unittest.TestCase):
    ALIAS = {"DEADBEEF": "04D49C"}

    def test_tarjeta_con_alias_manda_el_ficticio(self):
        ev = tr.evento_de_trama(trama(p.TARJETA, bytes.fromhex("DEADBEEF")), "RAD-2", self.ALIAS)
        self.assertEqual(ev, {"modulo": "RAD-2", "tipo": "tarjeta", "uid": "04D49C"})

    def test_tarjeta_sin_alias_no_deja_salir_el_uid_real(self):
        ev = tr.evento_de_trama(trama(p.TARJETA, bytes.fromhex("0102030405060708")[:7]), "RAD-2", self.ALIAS)
        self.assertEqual(ev["uid"], tr.SIN_ALIAS)
        self.assertNotIn("01020304", json.dumps(ev))

    def test_alias_no_distingue_mayusculas(self):
        self.assertEqual(tr.aplicar_alias("deadbeef", self.ALIAS), "04D49C")

    def test_enmascarar(self):
        self.assertEqual(tr.enmascarar("DEADBEEF"), "****EF")
        self.assertEqual(tr.enmascarar(""), "(vacío)")

    def test_eventos_simples(self):
        hola = bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2"
        self.assertEqual(tr.evento_de_trama(trama(p.HOLA, hola), "RAD-2", {}), {"modulo": "RAD-2", "tipo": "hola", "version": "0.1.0"})
        self.assertEqual(tr.evento_de_trama(trama(p.BOTON, bytes([1, 1])), "RAD-2", {}),
                         {"modulo": "RAD-2", "tipo": "boton", "boton": "consulta", "estado": "apretado"})
        e = tr.evento_de_trama(trama(p.ERROR, bytes([1, 1]) + b"RC522"), "RAD-2", {})
        self.assertEqual((e["tipo"], e["pieza"], e["detalle"]), ("error", "nfc", "RC522"))

    def test_audio_no_se_reenvia(self):
        self.assertIsNone(tr.evento_de_trama(trama(p.AUDIO, bytes(960)), "RAD-2", {}))
        self.assertIsNone(tr.evento_de_trama(trama(p.AUDIO_FIN, bytes([0, 1, 0])), "RAD-2", {}))

    def test_led_color_a_patron(self):
        self.assertEqual(tr.patron_de_led("azul", "fijo"), p.PATRONES["fijo"])
        self.assertEqual(tr.patron_de_led("azul", "parpadeo"), p.PATRONES["parpadeo_lento"])
        self.assertEqual(tr.patron_de_led("naranjo", "parpadeo"), p.PATRONES["parpadeo_rapido"])
        self.assertEqual(tr.patron_de_led(None, "apagado"), p.PATRONES["apagado"])

    def test_respuesta_a_tramas(self):
        r = {"mensajes": [{"tipo": "rol", "cargo": "Maestro", "nombre": "Rosa", "permitido": True},
                          {"tipo": "led", "color": "azul", "modo": "fijo"}, {"tipo": "acuse"}]}
        t = tr.tramas_de_respuesta(r)
        self.assertEqual([x[0] for x in t], [p.ROL, p.LED])   # el acuse del servidor no se reenvía
        self.assertEqual(t[0][1], p.armar_rol(True, "Maestro", "Rosa"))
        denegado = tr.tramas_de_respuesta({"mensajes": [{"tipo": "rol", "cargo": None, "nombre": None, "permitido": False}]})
        self.assertEqual(denegado[0][1], bytes([0, 0, 0]))
        self.assertEqual(tr.tramas_de_respuesta({}), [])

    def test_cargar_alias(self):
        with tempfile.TemporaryDirectory() as d:
            ruta = os.path.join(d, "a.json")
            self.assertEqual(tr.cargar_alias(ruta), {})   # sin archivo: sin alias, no es error
            with open(ruta, "w") as a:
                json.dump({"_nota": "ficticio", "deadbeef": "04d49c"}, a)
            self.assertEqual(tr.cargar_alias(ruta), {"DEADBEEF": "04D49C"})
            with open(ruta, "w") as a:
                a.write("[1]")
            with self.assertRaises(ValueError):
                tr.cargar_alias(ruta)

    @unittest.skipUnless(os.path.exists(os.path.join(SERVIDOR, "servidor.mjs")), "no está el servidor")
    def test_tarjetas_demo_iguales_a_las_del_servidor(self):
        with open(os.path.join(SERVIDOR, "servidor.mjs"), encoding="utf-8") as a:
            fuente = a.read()
        bloque = re.search(r"TARJETAS_DEMO = \{(.*?)\n\};", fuente, re.S).group(1)
        del_servidor = {m.group(1): (m.group(2), m.group(3)) for m in re.finditer(r"(\w+): \{ uid: '([0-9A-F]+)', etiqueta: '([^']+)' \}", bloque)}
        self.assertEqual(tr.TARJETAS_DEMO, del_servidor, "TARJETAS_DEMO cambió en servidor.mjs: actualiza traduccion.py")

    @unittest.skipUnless(os.path.exists(os.path.join(SERVIDOR, "modulo.mjs")), "no está el servidor")
    def test_el_contrato_del_servidor_sigue_igual(self):
        with open(os.path.join(SERVIDOR, "modulo.mjs"), encoding="utf-8") as a:
            f = a.read()
        for pedazo in ("case 'hola':", "case 'tarjeta':", "case 'boton':", "case 'audio_fin':", "case 'consulta':",
                       "tipo: 'rol'", "tipo: 'led'", "tipo: 'acuse'", "modo: 'parpadeo'", "modo: 'fijo'", "color: 'naranjo'"):
            self.assertIn(pedazo, f, f"modulo.mjs ya no tiene «{pedazo}»: revisa el puente")


if __name__ == "__main__":
    unittest.main()
