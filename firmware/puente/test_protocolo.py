"""Pruebas del protocolo v1 en Python:  python3 -I -m unittest firmware/puente/test_protocolo.py  (o `python3 -I test_protocolo.py`)."""
import os
import random
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import protocolo as p  # noqa: E402

VECTORES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "vectores-protocolo.txt")


def _hex(s: str) -> bytes:
    return b"" if s == "-" else bytes.fromhex(s)


def leer_vectores():
    crc, tramas, flujos = [], [], []
    with open(VECTORES, encoding="utf-8") as f:
        for linea in f:
            c = linea.split()
            if not c or c[0].startswith("#"):
                continue
            if c[0] == "crc":
                crc.append((c[1].encode(), int(c[2], 16)))
            elif c[0] == "trama":
                tramas.append((c[1], int(c[2], 16), int(c[3]), _hex(c[4]), _hex(c[5])))
            elif c[0] == "flujo":
                esperadas = [(int(t, 16), int(s), bytes.fromhex(pl)) for t, s, pl in (e.split(":") for e in c[3:])]
                flujos.append((c[1], _hex(c[2]), esperadas))
    return crc, tramas, flujos


CRC, TRAMAS, FLUJOS = leer_vectores()


def como_tuplas(lista):
    return [(t.tipo, t.seq, t.payload) for t in lista]


class Vectores(unittest.TestCase):
    def test_hay_vectores(self):
        self.assertGreaterEqual(len(TRAMAS), 15)
        self.assertGreaterEqual(len(FLUJOS), 15)

    def test_crc(self):
        for texto, esperado in CRC:
            self.assertEqual(p.crc16(texto), esperado)

    def test_codificar_igual_al_vector(self):
        for nombre, tipo, seq, payload, trama in TRAMAS:
            with self.subTest(nombre):
                self.assertEqual(p.codificar(tipo, seq, payload), trama)

    def test_decodificar_el_vector(self):
        for nombre, tipo, seq, payload, trama in TRAMAS:
            with self.subTest(nombre):
                self.assertEqual(como_tuplas(p.Parser().alimentar(trama)), [(tipo, seq, payload)])

    def test_flujos_enteros(self):
        for nombre, entrada, esperadas in FLUJOS:
            with self.subTest(nombre):
                self.assertEqual(como_tuplas(p.Parser().alimentar(entrada)), esperadas)

    def test_flujos_byte_a_byte(self):
        for nombre, entrada, esperadas in FLUJOS:
            with self.subTest(nombre):
                ps, salida = p.Parser(), []
                for b in entrada:
                    salida += ps.alimentar(bytes([b]))
                self.assertEqual(como_tuplas(salida), esperadas)


class Propiedades(unittest.TestCase):
    def test_ida_y_vuelta_aleatoria_en_trozos(self):
        rnd = random.Random(7)
        enviadas, flujo = [], bytearray()
        for i in range(300):
            tipo = rnd.choice(sorted(p.TIPOS_VALIDOS))
            pl = bytes(rnd.randrange(256) for _ in range(rnd.randrange(0, min(p.largo_maximo(tipo), 200) + 1)))
            enviadas.append((tipo, i & 0xFF, pl))
            flujo += p.codificar(tipo, i, pl)
        ps, salida, i = p.Parser(), [], 0
        while i < len(flujo):
            n = rnd.randrange(1, 70)
            salida += ps.alimentar(bytes(flujo[i:i + n])); i += n
        self.assertEqual(como_tuplas(salida), enviadas)
        self.assertEqual(ps.crc_malos + ps.largo_malo + ps.tipo_malo + ps.descartados, 0)

    def test_basura_aleatoria_no_revienta_ni_inventa_tramas_con_crc_valido_casi_nunca(self):
        rnd = random.Random(11)
        ps, tramas = p.Parser(), 0
        for _ in range(200):
            tramas += len(ps.alimentar(bytes(rnd.randrange(256) for _ in range(500))))
        self.assertLessEqual(tramas, 1)   # una trama falsa con CRC válido en 100 kB es posible pero rarísimo

    def test_una_trama_buena_sobrevive_a_un_choque_de_bytes_en_el_medio(self):
        buena = p.codificar(p.TARJETA, 1, bytes.fromhex("700AC212"))
        dañada = bytearray(p.codificar(p.AUDIO, 2, bytes(100))); dañada[50] ^= 0xFF
        self.assertEqual(como_tuplas(p.Parser().alimentar(bytes(dañada) + buena)), [(p.TARJETA, 1, bytes.fromhex("700AC212"))])

    def test_codificar_rechaza_lo_invalido(self):
        with self.assertRaises(ValueError): p.codificar(0x42, 0)
        with self.assertRaises(ValueError): p.codificar(p.AUDIO, 0, bytes(961))
        with self.assertRaises(ValueError): p.codificar(p.ROL, 0, bytes(129))


class Mensajes(unittest.TestCase):
    def test_leer_hola(self):
        h = p.leer_hola(bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2")
        self.assertEqual(h, {"proto": 1, "version": "0.1.0", "bateria_mv": None, "modulo": "RAD-2"})

    def test_uid_en_mayuscula_y_largo_valido(self):
        self.assertEqual(p.leer_tarjeta(bytes.fromhex("700ac212")), "700AC212".upper())
        with self.assertRaises(ValueError): p.leer_tarjeta(b"\x01\x02\x03")

    def test_boton_y_estado(self):
        self.assertEqual(p.leer_boton(bytes([1, 1])), {"boton": "consulta", "estado": "apretado"})
        e = p.leer_estado(bytes.fromhex("01842205007d00000000"))
        self.assertEqual((e["maquina"], e["heap"], e["uptime_s"], e["wifi_rssi"]), ("reposo", 336516, 125, None))

    def test_trocear_audio(self):
        bloques = p.trocear_audio(bytes(2001))
        self.assertEqual([len(b) for b in bloques], [960, 960, 80])
        self.assertTrue(all(len(b) % 2 == 0 for b in bloques))


if __name__ == "__main__":
    unittest.main(verbosity=1)
