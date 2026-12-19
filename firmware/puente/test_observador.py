"""Pruebas de observar_modulo.py con un puerto falso (sin placa): tramas del módulo entran, tramas del «servidor» salen."""
import os
import sys
import tempfile
import unittest
import wave

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import observar_modulo as om  # noqa: E402
import protocolo as p  # noqa: E402


class PuertoFalso:
    def __init__(self, entrada: bytes):
        self.entrada = bytearray(entrada)
        self.salida = bytearray()
        self.dtr = self.rts = None

    def read(self, n):
        d = bytes(self.entrada[:n]); del self.entrada[:n]
        return d

    def write(self, b):
        self.salida += b

    def reset_input_buffer(self):
        pass


def trama(tipo, payload=b"", seq=0):
    return p.codificar(tipo, seq, payload)


def lo_que_salio(ser):
    return [(t.tipo, t.payload) for t in p.Parser().alimentar(bytes(ser.salida))]


class PruebasObservador(unittest.TestCase):
    def consulta(self, ms=600, declarado=None):
        pcm = bytes((i * 31) & 0xFF for i in range(960))   # una trama de 30 ms, con algo de señal
        n = ms // 30
        return (trama(p.HOLA, bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2") + trama(p.TARJETA, bytes.fromhex("DEADBEEF")) +
                trama(p.BOTON, bytes([1, 1])) + b"".join(trama(p.AUDIO, pcm) for _ in range(n)) +
                trama(p.BOTON, bytes([1, 0])) + trama(p.AUDIO_FIN, bytes([0]) + (declarado or ms).to_bytes(2, "little")))

    def correr(self, entrada, responder=False, segundos=0.4):
        ser = PuertoFalso(entrada)
        textos = []
        with tempfile.TemporaryDirectory() as d:
            o = om.correr(ser, segundos, responder, reiniciar=False, log=textos.append, carpeta=d)
            wavs = sorted(os.listdir(d))
            datos = None
            if wavs:
                with wave.open(os.path.join(d, wavs[0])) as w:
                    datos = (w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes())
        return o, ser, textos, wavs, datos

    def test_guarda_la_captura_como_wav(self):
        o, ser, textos, wavs, datos = self.correr(self.consulta(600))
        self.assertEqual(len(wavs), 1)
        self.assertEqual(datos, (1, 2, 16000, 20 * 480))
        self.assertEqual(o.problemas, [])
        self.assertTrue(any("HOLA" in t and "RAD-2" in t for t in textos))

    def test_no_muestra_el_uid_completo(self):
        _, _, textos, _, _ = self.correr(self.consulta(300))
        self.assertFalse(any("DEADBEEF" in t for t in textos))

    def test_duracion_que_no_cuadra_es_problema(self):
        o, *_ = self.correr(self.consulta(600, declarado=1500))
        self.assertTrue(any("no cuadra" in x for x in o.problemas))

    def test_responder_manda_rol_led_y_respuesta(self):
        o, ser, *_ = self.correr(self.consulta(300), responder=True, segundos=2.2)
        tipos = [t for t, _ in lo_que_salio(ser)]
        self.assertEqual(tipos[:2], [p.ROL, p.LED])
        self.assertEqual(tipos.count(p.AUDIO_BAJADA), 20)
        self.assertEqual(tipos[-1], p.AUDIO_FIN_BAJADA)

    def test_sin_responder_no_manda_nada(self):
        _, ser, *_ = self.correr(self.consulta(300))
        self.assertEqual(bytes(ser.salida), b"")

    def test_error_de_pieza_es_problema_pero_modo_local_no(self):
        o, *_ = self.correr(trama(p.ERROR, bytes([p.P_ENLACE if hasattr(p, "P_ENLACE") else 6, 3]) + b"modo local"))
        self.assertEqual(o.problemas, [])
        o, *_ = self.correr(trama(p.ERROR, bytes([2, 3]) + b"no arranca el I2S"))
        self.assertEqual(len(o.problemas), 1)


if __name__ == "__main__":
    unittest.main()
