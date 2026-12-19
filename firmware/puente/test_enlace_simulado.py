"""Comprueba el script probar_enlace.py contra una placa simulada (pseudo-terminal), sin hardware.
Sirve para saber que el script detecta pérdidas, daños y una placa muda. No prueba el cable real."""
import os, pty, select, struct, sys, threading, time, tty, unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import protocolo as p  # noqa: E402
import probar_enlace as pe  # noqa: E402

try:
    import serial
except ImportError:  # pragma: no cover
    serial = None


class PlacaSimulada(threading.Thread):
    """Hace lo mismo que prueba_enlace.cpp. `falla`: None | 'pierde_subida' | 'daña_subida' | 'pierde_bajada' | 'muda'."""

    def __init__(self, maestro, falla=None):
        super().__init__(daemon=True)
        self.m, self.falla, self.parar = maestro, falla, False
        self.ps, self.seq = p.Parser(), 0
        self.tx = self.rx = self.huecos = 0; self.sig = None; self.contador = 0; self.transmitiendo = False; self.fin = False

    def enviar(self, tipo, pl=b""):
        os.write(self.m, p.codificar(tipo, self.seq, pl)); self.seq = (self.seq + 1) & 0xFF

    def informe(self):
        t = f"rx={self.rx} huecos={self.huecos} crc={self.ps.crc_malos} desc={self.ps.descartados} tx={self.tx} lazo_max_us=1200"
        self.enviar(p.ERROR, bytes([6, 0]) + t.encode())

    def run(self):
        if self.falla == "muda": return
        os.write(self.m, b"ets Jun  8 2016\r\nrst:0x1 (POWERON_RESET)\r\n")
        self.enviar(p.HOLA, bytes([1, 0, 1, 0, 0xFF, 0xFF]) + b"RAD-2")
        proximo = informe = time.monotonic()
        while not self.parar:
            if select.select([self.m], [], [], 0.002)[0]:
                for t in self.ps.alimentar(os.read(self.m, 8192)):
                    if t.tipo == p.PING: self.transmitiendo = True; proximo = informe = time.monotonic()
                    elif t.tipo == p.AUDIO_BAJADA:
                        c = struct.unpack_from("<I", t.payload)[0]
                        if self.falla == "pierde_bajada" and c % 20 == 5: continue
                        if self.sig is not None and c != self.sig: self.huecos += max(1, c - self.sig)
                        self.sig = c + 1; self.rx += 1
                    elif t.tipo == p.AUDIO_FIN_BAJADA: self.transmitiendo = False; self.informe()
            ahora = time.monotonic()
            if self.transmitiendo and ahora >= proximo:
                proximo += 0.030
                pl = struct.pack("<I", self.contador) + bytes((i * 7 + self.contador) & 0xFF for i in range(4, 960))
                self.tx += 1
                if self.falla == "pierde_subida" and self.contador % 25 == 7: self.contador += 1; continue
                if self.falla == "daña_subida" and self.contador % 25 == 7:
                    b = bytearray(p.codificar(p.AUDIO, self.seq, pl)); b[100] ^= 0xFF; os.write(self.m, bytes(b)); self.seq = (self.seq + 1) & 0xFF
                else: self.enviar(p.AUDIO, pl)
                self.contador += 1
            if self.transmitiendo and ahora >= informe: informe += 1.0; self.informe()


@unittest.skipIf(serial is None, "falta pyserial")
class EnlaceSimulado(unittest.TestCase):
    def correr(self, falla=None, segundos=3):
        maestro, esclavo = pty.openpty(); tty.setraw(esclavo)
        placa = PlacaSimulada(maestro, falla)
        ser = serial.Serial(os.ttyname(esclavo), 921600, timeout=0)
        placa.start()   # la placa real se reinicia al abrir el puerto: su HOLA llega después de abrirlo
        try:
            res = pe.correr(ser, segundos=segundos, factor=1.0, log=lambda *_: None, espera_hola=3)
        finally:
            placa.parar = True; placa.join(2); ser.close(); os.close(maestro); os.close(esclavo)
        return res

    def test_sin_fallas_da_ok(self):
        r = self.correr()
        self.assertTrue(r["ok"], r.get("problemas") or r.get("motivo"))
        self.assertGreater(r["enviadas"], 80)
        self.assertEqual(r["enviadas"], r["final"]["rx"])

    def test_detecta_perdida_en_la_subida(self):
        r = self.correr("pierde_subida", 4); self.assertFalse(r["ok"]); self.assertGreater(r["huecos_subida"], 0)

    def test_detecta_trama_dañada_en_la_subida(self):
        r = self.correr("daña_subida", 4); self.assertFalse(r["ok"]); self.assertGreater(r["crc_pc"], 0)

    def test_detecta_perdida_en_la_bajada(self):
        r = self.correr("pierde_bajada", 4); self.assertFalse(r["ok"]); self.assertGreater(r["final"]["huecos"], 0)

    def test_placa_muda(self):
        maestro, esclavo = pty.openpty(); tty.setraw(esclavo)
        ser = serial.Serial(os.ttyname(esclavo), 921600, timeout=0)
        try:
            t0 = time.monotonic(); r = pe.correr(ser, segundos=1, log=lambda *_: None, espera_hola=1)
        finally:
            ser.close(); os.close(maestro); os.close(esclavo)
        self.assertFalse(r["ok"]); self.assertIn("HOLA", r["motivo"])


if __name__ == "__main__":
    unittest.main(verbosity=1)
