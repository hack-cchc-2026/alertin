"""Pruebas de la herramienta de firma del OTA. Corre con:  python3 -I firmware/herramientas/test_firmar_ota.py"""
import json
import os
import stat
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import firmar_ota as f  # noqa: E402
from cryptography.hazmat.primitives.asymmetric import ec  # noqa: E402


def imagen(n=200_000, marca=0):
    """Un «binario» de mentira con el primer byte de una imagen de ESP32."""
    return b"\xe9" + bytes((i * 31 + marca) % 256 for i in range(n - 1))


class PruebasFirma(unittest.TestCase):
    def setUp(self):
        self.k = ec.generate_private_key(ec.SECP256R1())
        self.pub = f.publica_hex_de(self.k)

    def test_ida_y_vuelta(self):
        b = imagen()
        m = f.firmar_bytes(self.k, "0.1.1", b)
        self.assertEqual(f.verificar_manifiesto(self.pub, m, b), (True, "ok"))
        self.assertEqual((m["placa"], m["version"], m["tam"]), (f.PLACA, "0.1.1", len(b)))
        self.assertEqual(len(bytes.fromhex(m["firma"])), 64)
        self.assertEqual(len(self.pub), 130)

    def test_mismo_texto_que_el_firmware(self):
        # El mismo caso que pruebas/nativas/test_ota.cpp (prueba_mensaje_firmado): versión 0.1.1, 1234567 bytes, sha = i*7+1.
        sha = bytes((i * 7 + 1) % 256 for i in range(32)).hex()
        esperado = ("alertin-ota-v1\nalertin-modulo-cintura-esp32\n0.1.1\n1234567\n" + sha).encode()
        self.assertEqual(f.mensaje("0.1.1", 1234567, sha), esperado)
        self.assertFalse(f.mensaje("0.1.1", 1234567, sha).endswith(b"\n"))

    def test_binario_alterado(self):
        b = imagen()
        m = f.firmar_bytes(self.k, "0.1.1", b)
        malo = bytearray(b); malo[5000] ^= 1
        self.assertEqual(f.verificar_manifiesto(self.pub, m, bytes(malo)), (False, "el hash del binario no coincide"))
        self.assertEqual(f.verificar_manifiesto(self.pub, m, b + b"\0"), (False, "el tamaño del binario no coincide"))

    def test_manifiesto_alterado(self):
        b = imagen()
        m = f.firmar_bytes(self.k, "0.1.1", b)
        for campo, valor in (("version", "0.1.2"), ("tam", m["tam"] + 1), ("sha256", "0" * 64)):
            x = dict(m); x[campo] = valor
            ok, motivo = f.verificar_manifiesto(self.pub, x, None)
            self.assertFalse(ok, campo)
        x = dict(m); x["placa"] = "otra-placa"
        self.assertEqual(f.verificar_manifiesto(self.pub, x), (False, "placa distinta"))
        x = dict(m); x["firma"] = ("00" * 64)
        self.assertFalse(f.verificar_manifiesto(self.pub, x)[0])
        x = dict(m); x["firma"] = m["firma"][:-2]
        self.assertFalse(f.verificar_manifiesto(self.pub, x)[0])
        x = dict(m); del x["firma"]
        self.assertFalse(f.verificar_manifiesto(self.pub, x)[0])

    def test_otra_clave(self):
        b = imagen()
        m = f.firmar_bytes(ec.generate_private_key(ec.SECP256R1()), "0.1.1", b)
        self.assertEqual(f.verificar_manifiesto(self.pub, m, b), (False, "firma no válida"))

    def test_rechaza_lo_que_no_es_un_firmware(self):
        with self.assertRaises(ValueError): f.firmar_bytes(self.k, "0.1", imagen())
        with self.assertRaises(ValueError): f.firmar_bytes(self.k, "0.1.256", imagen())
        with self.assertRaises(ValueError): f.firmar_bytes(self.k, "01.1.1", imagen())
        with self.assertRaises(ValueError): f.firmar_bytes(self.k, "0.1.1", imagen(f.TAM_MIN - 1))
        with self.assertRaises(ValueError): f.firmar_bytes(self.k, "0.1.1", imagen(f.TAM_MAX + 1))
        with self.assertRaises(ValueError): f.firmar_bytes(self.k, "0.1.1", b"\x00" + imagen()[1:])
        f.firmar_bytes(self.k, "0.1.1", imagen(f.TAM_MAX))     # justo en el tope sí
        f.firmar_bytes(self.k, "0.1.1", imagen(f.TAM_MIN))

    def test_version_valida_igual_que_la_placa(self):
        buenas = ["0.0.0", "0.1.0", "255.255.255", "10.20.30"]
        malas = ["", "1", "1.2", "1.2.3.4", "01.2.3", "256.0.0", "1.2.3 ", "1.2.x", "1.2.3-rc1", "1000.0.0", None]
        self.assertTrue(all(f.version_valida(v) for v in buenas))
        self.assertFalse(any(f.version_valida(v) for v in malas))


class PruebasClaves(unittest.TestCase):
    def test_generar_y_firmar_por_la_linea_de_comandos(self):
        with tempfile.TemporaryDirectory() as d:
            claves = os.path.join(d, "claves")
            f.main(["generar-clave", "--dir", claves])
            priv = os.path.join(claves, "clave-privada.pem")
            self.assertEqual(stat.S_IMODE(os.stat(priv).st_mode), 0o600, "la privada solo la lee su dueño")
            with self.assertRaises(SystemExit):
                f.main(["generar-clave", "--dir", claves])         # no sobrescribe
            self.assertEqual(open(priv, "rb").read(), open(priv, "rb").read())
            binario = os.path.join(d, "fw.bin")
            open(binario, "wb").write(imagen())
            f.main(["firmar", "--bin", binario, "--version", "0.1.1", "--clave", priv])
            man = json.load(open(binario + ".ota.json"))
            self.assertEqual(set(man), {"placa", "version", "tam", "sha256", "firma"})
            with self.assertRaises(SystemExit) as cm:
                f.main(["verificar", "--bin", binario, "--manifiesto", binario + ".ota.json", "--dir", claves])
            self.assertEqual(cm.exception.code, 0)
            open(binario, "ab").write(b"x")
            with self.assertRaises(SystemExit) as cm:
                f.main(["verificar", "--bin", binario, "--manifiesto", binario + ".ota.json", "--dir", claves])
            self.assertEqual(cm.exception.code, 1)


if __name__ == "__main__":
    unittest.main(verbosity=1)
