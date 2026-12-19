"""Prueba de prueba_sonido.py con una placa falsa: que mande lo que debe, cuente bien y no se cuelgue sin botón."""
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import prueba_sonido as ps  # noqa: E402
import protocolo as p  # noqa: E402


def tr(tipo, payload=b""):
    return p.codificar(tipo, 0, payload)


class PlacaFalsa:
    def __init__(self):
        self.entrada = bytearray(tr(p.HOLA, bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2"))
        self.salida = bytearray()
        self.dtr = self.rts = None

    def read(self, n):
        d = bytes(self.entrada[:n]); del self.entrada[:n]; return d

    def write(self, b): self.salida += b
    def reset_input_buffer(self): pass

    def enviadas(self):
        return [(t.tipo, t.payload) for t in p.Parser().alimentar(bytes(self.salida))]


def voz(fuerte=False):
    if fuerte:   # onda cuadrada al tope: satura
        muestras = [32000 if i % 2 else -32000 for i in range(480)]
    else:        # pico de 4000: unos -18 dBFS
        muestras = [(i % 200 - 100) * 40 for i in range(480)]
    pcm = b"".join(m.to_bytes(2, "little", signed=True) for m in muestras)
    return b"".join(tr(p.AUDIO, pcm) for _ in range(10))


class Pruebas(unittest.TestCase):
    def correr(self, pasos, respuestas, con_tarjeta=True, con_boton=True, fuerte=False):
        placa = PlacaFalsa()
        resp = list(respuestas)
        visto = []

        def preguntar(texto):
            visto.append(texto)
            if "pasa la tarjeta" in texto and con_tarjeta:
                placa.entrada += tr(p.TARJETA, bytes.fromhex("DEADBEEF"))
            if "aprieta y habla" in texto and con_boton:
                placa.entrada += tr(p.BOTON, bytes([1, 1])) + voz(fuerte) + tr(p.BOTON, bytes([1, 0])) + tr(p.AUDIO_FIN, bytes([0, 44, 1]))
            return resp.pop(0) if resp else ""

        with tempfile.TemporaryDirectory() as d:
            prueba = ps.Prueba(placa, preguntar=preguntar, log=lambda *_: None, espera=0.0, carpeta=d)
            ok = prueba.correr(pasos, 25, reiniciar=False)
        return ok, prueba, placa, visto

    def test_pitidos_mandan_los_cuatro_acuses_en_orden(self):
        ok, prueba, placa, _ = self.correr([1], ["", "s", "", "s", "", "s", "", "s"])
        acuses = [pl[0] for t, pl in placa.enviadas() if t == p.ACUSE]
        self.assertEqual(acuses, [0, 1, 2, 3])
        self.assertTrue(ok)
        self.assertEqual([e for _, e in prueba.resultados], ["ok"] * 4)

    def test_una_respuesta_negativa_da_falla(self):
        ok, prueba, *_ = self.correr([1], ["", "s", "", "n", "", "s", "", "s"])
        self.assertFalse(ok)
        self.assertEqual(prueba.resultados[1], ("pitido 1", "falla"))

    def test_volumen_sube_10_25_50_y_termina_en_25(self):
        _, _, placa, _ = self.correr([2], ["", "s"])
        vols = [pl[0] for t, pl in placa.enviadas() if t == p.VOLUMEN]
        self.assertEqual(vols, [25, 10, 25, 50, 25, 25])

    def test_tarjeta_manda_rol_aceptado_y_luego_rechazado(self):
        _, _, placa, _ = self.correr([3], ["", "s", "", "s"])
        roles = [pl[0] for t, pl in placa.enviadas() if t == p.ROL]
        self.assertEqual(roles, [1, 0])

    def test_captura_mide_el_nivel_y_deja_un_wav(self):
        ok, prueba, *_ = self.correr([4], ["", "s", "s"])
        estados = dict(prueba.resultados)
        self.assertEqual(estados["nivel de la captura"], "ok")
        self.assertEqual(estados["calidad del WAV"], "ok")

    def test_captura_saturada_da_falla(self):
        _, prueba, *_ = self.correr([4], ["", "s", "s"], fuerte=True)
        self.assertEqual(dict(prueba.resultados)["nivel de la captura"], "falla")

    def test_sin_tarjeta_se_omite_y_no_se_cuelga(self):
        ok, prueba, *_ = self.correr([3, 4, 5], ["", "", "", ""], con_tarjeta=False)
        self.assertTrue(all(e == "omitido" for _, e in prueba.resultados))
        self.assertTrue(ok)   # omitir no es fallar

    def test_sin_hola_no_sigue(self):
        placa = PlacaFalsa(); placa.entrada.clear()
        prueba = ps.Prueba(placa, preguntar=lambda *_: "", log=lambda *_: None, espera=0.0)
        self.assertFalse(prueba.correr([1], reiniciar=False))
        self.assertEqual(placa.enviadas(), [])


if __name__ == "__main__":
    unittest.main()
