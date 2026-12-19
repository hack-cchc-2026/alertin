# Dibuja nubes de revisión sobre una COPIA de una lámina (PNG) y la guarda aparte. No toca la lámina original
# ni la plataforma de planos: es una propuesta de Alertín que una persona revisa.
#
# Uso: python marcar_plano.py '<json>'   con {"entrada": png, "salida": png, "papel_mm": 841,
#       "nubes": [{"x_mm":…, "y_mm":…, "etiqueta":"C12", "texto":"…"}], "pie": "…"}
import json, math, sys
from PIL import Image, ImageDraw, ImageFont

ROJO = (214, 31, 38)
cfg = json.loads(sys.argv[1])
im = Image.open(cfg['entrada']).convert('RGB')
d = ImageDraw.Draw(im)
k = im.width / float(cfg.get('papel_mm', 841))


def fuente(px):
    for f in ['/System/Library/Fonts/Supplemental/Arial Bold.ttf', '/System/Library/Fonts/Supplemental/Arial.ttf',
              '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf']:
        try:
            return ImageFont.truetype(f, px)
        except OSError:
            pass
    return ImageFont.load_default()


def nube(cx, cy, r, grosor):
    """Nube de revisión: arcos hacia afuera alrededor de un círculo de radio r."""
    n = 14
    for i in range(n):
        a0, a1 = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
        ax, ay = cx + r * math.cos(a0), cy + r * math.sin(a0)
        bx, by = cx + r * math.cos(a1), cy + r * math.sin(a1)
        mx, my, rr = (ax + bx) / 2, (ay + by) / 2, math.dist((ax, ay), (bx, by)) / 2
        ang = math.degrees(math.atan2(my - cy, mx - cx))
        d.arc([mx - rr, my - rr, mx + rr, my + rr], ang - 90, ang + 90, fill=ROJO, width=grosor)


f_txt, f_num = fuente(int(4.2 * k)), fuente(int(3.6 * k))
for i, n in enumerate(cfg['nubes'][:3], 1):
    cx, cy = n['x_mm'] * k, n['y_mm'] * k
    r = 9 * k
    nube(cx, cy, r, max(4, int(0.7 * k)))
    # llamada: línea hacia afuera y cuadro con el texto
    lado = -1 if cx > im.width * 0.2 else 1
    tx, ty = cx + lado * 30 * k, cy - 18 * k
    d.line([cx + lado * r * 0.75, cy - r * 0.75, tx, ty], fill=ROJO, width=max(3, int(0.5 * k)))
    texto = f"{i}. {n.get('etiqueta', '')}: {n.get('texto', '')}"[:90]
    caja = d.textbbox((0, 0), texto, font=f_txt)
    w, h = caja[2] - caja[0] + 4 * k, caja[3] - caja[1] + 3 * k
    x0 = tx if lado > 0 else tx - w
    d.rectangle([x0, ty - h, x0 + w, ty], fill=(255, 255, 255), outline=ROJO, width=max(3, int(0.5 * k)))
    d.text((x0 + 2 * k, ty - h + 1.2 * k), texto, fill=ROJO, font=f_txt)
    # triángulo de revisión con el número, como en una nube de obra
    t = 4 * k
    d.polygon([(cx + r, cy - r - t), (cx + r - t, cy - r + t * 0.7), (cx + r + t, cy - r + t * 0.7)], outline=ROJO, fill=(255, 255, 255), width=3)
    d.text((cx + r - 1.2 * k, cy - r - 1.6 * k), str(i), fill=ROJO, font=f_num)

pie = cfg.get('pie', '')
if pie:
    caja = d.textbbox((0, 0), pie, font=f_txt)
    w = caja[2] - caja[0] + 6 * k
    d.rectangle([12 * k, 12 * k, 12 * k + w, 21 * k], fill=ROJO)
    d.text((15 * k, 13.2 * k), pie, fill=(255, 255, 255), font=f_txt)
im.save(cfg['salida'], optimize=True)
print(cfg['salida'])
