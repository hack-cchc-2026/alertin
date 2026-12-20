#!/usr/bin/env python3
"""Buscador de contexto de Alertín: RAG simple, ranking de documentos, poda y grounding.

Solo librería estándar (Python 3.9+ con SQLite FTS5). Sin red, sin llaves, sin servicios.

  ctx.py indexar                 reconstruye el índice (.indice.sqlite, ignorado por git)
  ctx.py buscar "pregunta" [-n 6] [--tope 1200]
  ctx.py ranking                 documentos por autoridad, con estado y motivo
  ctx.py verificar [contexto]    grounding de los CONTEXTO.md (firmware, plataforma): citas, hechos con fuente, tamaño;
                                 firmware además revisa el pinout contra el plano; después, el ranking
  ctx.py evaluar                 mide el buscador con preguntas.json
"""
import argparse
import csv
import fnmatch
import io
import json
import math
import re
import sqlite3
import subprocess
import sys
import time
import unicodedata
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[2]
INDICE = AQUI / ".indice.sqlite"
RANKING = AQUI / "ranking.json"
PREGUNTAS = AQUI / "preguntas.json"
CONTEXTO = RAIZ / "firmware" / "CONTEXTO.md"
CONTEXTO_PLATAFORMA = RAIZ / "software" / "plataforma" / "CONTEXTO.md"
PLANO = RAIZ / "firmware" / "plano-conexiones.csv"
PINES_H = RAIZ / "firmware" / "esp32" / "include" / "pines.h"

TOPE_TOKENS = 1200          # tope de lo que devuelve `buscar`
TOPE_CONTEXTO = 1500        # tope de firmware/CONTEXTO.md
MAX_CHUNK = 1800            # caracteres por trozo
POR_DOC = 2                 # máximo de trozos por documento en una respuesta

ALIAS = {   # abreviaturas de las citas de CONTEXTO.md
    "plano": "firmware/plano-conexiones.csv", "proto": "firmware/PROTOCOLO.md",
    "mod": "software/agente/servidor/src/modulo.mjs", "srv": "software/agente/servidor/src/servidor.mjs",
    "cfg": "software/agente/servidor/src/config.mjs", "pas": "software/agente/servidor/src/pasarela.mjs",
    "dec": "docs/contexto/DECISIONES.md", "demo": "docs/estrategia/DEMO.md",
    "arq": "docs/arquitectura/ARQUITECTURA.md", "hw": "hardware/MATERIALES-Y-PINES.md",
    "contrib": "CONTRIBUTING.md", "claude": "CLAUDE.md", "fsrv": "docs/arquitectura/FIRMWARE-SERVIDOR.md",
    # plataforma (software/plataforma/)
    "esq": "software/plataforma/backend/supabase/migrations/0001_esquema.sql",
    "rls": "software/plataforma/backend/supabase/migrations/0002_rls.sql",
    "m3": "software/plataforma/backend/supabase/migrations/0003_modulo.sql",
    "rlst": "software/plataforma/backend/pruebas/rls.test.mjs", "sem": "software/plataforma/backend/scripts/generar_seed.py",
    "bkr": "software/plataforma/backend/README.md", "apr": "software/plataforma/app/README.md",
    "plr": "software/plataforma/README.md", "perm": "docs/arquitectura/PERMISOS.md",
    "mon": "software/plataforma/app/src/components/Monitor.tsx", "tip": "software/plataforma/app/src/lib/tipos.ts",
    "dat": "software/plataforma/app/src/lib/datos.ts", "eje": "software/plataforma/app/src/lib/ejemplo.ts",
    "adat": "software/agente/servidor/src/datos.mjs",
    "mdl": "software/plataforma/app/src/lib/modulo.ts", "umo": "software/plataforma/app/src/lib/useModulo.ts",
}
PARADAS = set("""de la el en y a los las un una que es por con para se su al lo como mas pero sus le ya o este si porque esta
entre cuando muy sin sobre tambien me hasta hay donde quien desde todo nos durante todos uno les ni contra otros ese eso ante
ellos e esto antes algunos que unos yo otro otras otra el tanto esa estos mucho quienes nada muchos cual poco ella estar estas
algunas algo nosotros cuanto cuantos cuantas donde como cuando quien del cuales hace hacen son fue ser tiene tienen va van""".split())


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s.lower())
    return "".join(c for c in s if not unicodedata.combining(c))


def tokens(s: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", norm(s))


def est_tokens(s: str) -> int:
    return math.ceil(len(s) / 3.3)


# ───────────────────────── ranking ─────────────────────────
def cargar_ranking() -> dict:
    return json.loads(RANKING.read_text(encoding="utf-8"))


def glob_re(g: str) -> re.Pattern:
    out, i = "", 0
    while i < len(g):
        if g.startswith("**/", i): out += "(?:.*/)?"; i += 3
        elif g.startswith("**", i): out += ".*"; i += 2
        elif g[i] == "*": out += "[^/]*"; i += 1
        elif g[i] == "?": out += "[^/]"; i += 1
        else: out += re.escape(g[i]); i += 1
    return re.compile("^" + out + "$")


class Ranking:
    def __init__(self) -> None:
        self.cfg = cargar_ranking()
        self.reglas = [(glob_re(d["ruta"]), d) for d in self.cfg["documentos"]]
        self.excluir = [glob_re(g) for g in self.cfg["excluir"]]
        self.extra = set(self.cfg.get("indexar_ademas", []))

    def excluido(self, ruta: str) -> bool:
        return any(p.match(ruta) for p in self.excluir)

    def de(self, ruta: str) -> dict:
        for pat, d in self.reglas:
            if pat.match(ruta):
                return d
        return {"estado": "sin_clasificar", "autoridad": self.cfg["peso_sin_clasificar"], "motivo": "sin regla en ranking.json"}


def archivos(rk: Ranking) -> list[str]:
    try:
        sal = subprocess.run(["git", "-C", str(RAIZ), "ls-files", "-co", "--exclude-standard"],
                             capture_output=True, text=True, check=True, timeout=15).stdout.split("\n")
    except Exception:
        sal = [str(p.relative_to(RAIZ)) for p in RAIZ.rglob("*") if p.is_file() and ".git" not in p.parts]
    out = []
    for r in sorted(set(x for x in sal if x)):
        if rk.excluido(r) or not (RAIZ / r).is_file():
            continue
        if r.endswith(".md") or r in rk.extra:
            out.append(r)
    return out


# ───────────────────────── trozos ─────────────────────────
def trozos_md(texto: str) -> list[tuple[int, str, str]]:
    """(línea inicial, título con migas, texto). Parte por encabezados y respeta bloques de código."""
    lineas, out, migas, buf, ini, fence = texto.split("\n"), [], [], [], 1, False

    def cerrar(fin_linea: int) -> None:
        cuerpo = "\n".join(buf).strip()
        if len(cuerpo) < 40:
            return
        titulo = " › ".join(m for _, m in migas) or "(inicio)"
        if len(cuerpo) <= MAX_CHUNK:
            out.append((ini, titulo, cuerpo)); return
        pedazo, desde = [], ini
        for k, l in enumerate(buf):
            pedazo.append(l)
            if sum(len(x) + 1 for x in pedazo) > MAX_CHUNK * 0.8 and not l.strip():
                out.append((desde, titulo, "\n".join(pedazo).strip())); pedazo, desde = [], ini + k + 1
        if "\n".join(pedazo).strip():
            out.append((desde, titulo, "\n".join(pedazo).strip()))

    for n, l in enumerate(lineas, 1):
        if l.lstrip().startswith("```"):
            fence = not fence
        m = None if fence else re.match(r"^(#{1,4})\s+(.*\S)\s*$", l)
        if m:
            cerrar(n - 1)
            nivel = len(m.group(1))
            migas = [x for x in migas if x[0] < nivel] + [(nivel, m.group(2))]
            buf, ini = [l], n
        else:
            buf.append(l)
    cerrar(len(lineas))
    return out


def trozos_lineas(texto: str, ventana: int, cabecera: str = "") -> list[tuple[int, str, str]]:
    ls, out = texto.split("\n"), []
    for i in range(0, len(ls), ventana):
        cuerpo = "\n".join(ls[i:i + ventana]).strip()
        if cuerpo:
            out.append((i + 1, "líneas %d-%d" % (i + 1, min(i + ventana, len(ls))), (cabecera + "\n" if i else "") + cuerpo))
    return out


# ───────────────────────── índice ─────────────────────────
def indexar() -> int:
    rk, t0 = Ranking(), time.time()
    if INDICE.exists():
        INDICE.unlink()
    db = sqlite3.connect(INDICE)
    db.executescript("""
      CREATE TABLE meta(clave TEXT PRIMARY KEY, valor TEXT);
      CREATE TABLE trozo(id INTEGER PRIMARY KEY, ruta TEXT, linea INTEGER, titulo TEXT, texto TEXT, estado TEXT, autoridad REAL, motivo TEXT, reemplazo TEXT);
      CREATE VIRTUAL TABLE fts USING fts5(titulo, ruta, texto, content='trozo', content_rowid='id', tokenize='unicode61 remove_diacritics 2');
    """)
    n = 0
    for ruta in archivos(rk):
        d = rk.de(ruta)
        txt = (RAIZ / ruta).read_text(encoding="utf-8", errors="replace")
        if ruta.endswith(".md"): partes = trozos_md(txt)
        elif ruta.endswith(".csv"): partes = trozos_lineas(txt, 14, txt.split("\n")[0])
        else: partes = trozos_lineas(txt, 40)
        for lin, tit, cuerpo in partes:
            db.execute("INSERT INTO trozo(ruta,linea,titulo,texto,estado,autoridad,motivo,reemplazo) VALUES(?,?,?,?,?,?,?,?)",
                       (ruta, lin, tit, cuerpo, d["estado"], d["autoridad"], d.get("motivo", ""), d.get("reemplazado_por", "")))
            n += 1
    db.execute("INSERT INTO fts(rowid,titulo,ruta,texto) SELECT id,titulo,ruta,texto FROM trozo")
    db.execute("INSERT INTO meta VALUES('hora',?)", (time.strftime("%d-%b %H:%M"),))
    db.commit(); db.close()
    print(f"índice: {n} trozos de {len(archivos(rk))} documentos en {time.time() - t0:.1f} s")
    return n


def fresco() -> bool:
    if not INDICE.exists():
        return False
    ref = INDICE.stat().st_mtime
    rk = Ranking()
    return all((RAIZ / r).stat().st_mtime <= ref for r in archivos(rk)) and RANKING.stat().st_mtime <= ref


# ───────────────────────── búsqueda ─────────────────────────
def consulta_fts(pregunta: str) -> str | None:
    toks, vistos = [t for t in tokens(pregunta) if t not in PARADAS and len(t) > 1], set()
    partes = []
    for t in toks:
        if t in vistos: continue
        vistos.add(t)
        raiz = t[: max(4, len(t) - 2)] if len(t) >= 6 else t
        partes.append(f'"{raiz}"*' if len(t) >= 5 else f'"{t}"')
    return " OR ".join(partes) if partes else None


def buscar(pregunta: str, n: int = 6, tope: int = TOPE_TOKENS, mostrar: bool = True) -> list[dict]:
    if not fresco():
        indexar()
    q = consulta_fts(pregunta)
    if not q:
        print("Pregunta sin términos útiles."); return []
    db = sqlite3.connect(INDICE); db.row_factory = sqlite3.Row
    filas = db.execute("""SELECT t.*, -bm25(fts, 4.0, 1.5, 1.0) AS bm, snippet(fts, 2, '«', '»', ' … ', 32) AS frag
                          FROM fts JOIN trozo t ON t.id = fts.rowid WHERE fts MATCH ? ORDER BY bm25(fts, 4.0, 1.5, 1.0) LIMIT 60""", (q,)).fetchall()
    hora = db.execute("SELECT valor FROM meta WHERE clave='hora'").fetchone()[0]
    db.close()
    cand = sorted(filas, key=lambda r: r["bm"] * r["autoridad"], reverse=True)
    elegidos, por_doc, firmas, usados, omitidos = [], {}, [], 0, 0
    for r in cand:
        firma = set(tokens(r["texto"][:400]))
        if por_doc.get(r["ruta"], 0) >= POR_DOC or any(len(firma & f) / max(1, len(firma | f)) > 0.6 for f in firmas):
            continue                                              # poda: duplicado o documento saturado
        linea = format_res(len(elegidos) + 1, r)
        costo = est_tokens(linea)
        if len(elegidos) >= n or usados + costo > tope:
            omitidos += 1; continue
        elegidos.append({**dict(r), "salida": linea}); firmas.append(firma)
        por_doc[r["ruta"]] = por_doc.get(r["ruta"], 0) + 1; usados += costo
    if mostrar:
        print(f"«{pregunta}» · {len(elegidos)} resultados · ≈{usados} tokens (tope {tope}) · índice {hora}")
        for e in elegidos:
            print(e["salida"])
        if omitidos:
            print(f"(+{omitidos} omitidos por el tope o por repetidos)")
        if not elegidos:
            print("Sin resultados: no está en el contexto. No lo inventes; pregunta.")
    return elegidos


def format_res(i: int, r) -> str:
    frag = re.sub(r"\s+", " ", r["frag"]).strip()
    marca = "" if r["estado"] in ("vigente", "codigo") else f" ⚠ {r['estado']}" + (f" → {r['reemplazo']}" if r["reemplazo"] else "")
    return f"{i}. {r['ruta']}:{r['linea']} · {r['titulo'][:70]} · {r['estado']} {r['autoridad']:.2f}{marca}\n   {frag}"


# ───────────────────────── ranking ─────────────────────────
def ver_ranking() -> None:
    rk = Ranking()
    docs = archivos(rk)
    filas = sorted(((rk.de(r), r) for r in docs), key=lambda x: (-x[0]["autoridad"], x[1]))
    print(f"{len(docs)} documentos indexables\n")
    for d, r in filas:
        extra = f" → {d['reemplazado_por']}" if d.get("reemplazado_por") else ""
        print(f"{d['autoridad']:.2f} {d['estado']:<14} {r}{extra}")
    huerfanas = [d["ruta"] for pat, d in rk.reglas if not any(pat.match(r) for r in docs) and not (RAIZ / d["ruta"]).exists()]
    sin = [r for d, r in filas if d["estado"] == "sin_clasificar"]
    if huerfanas: print("\nReglas sin archivo:", ", ".join(huerfanas))
    if sin: print("\nSin clasificar:", ", ".join(sin))


# ───────────────────────── grounding ─────────────────────────
CITA = re.compile(r"\[([A-Za-z0-9_./\-]+):(\d+)(?:-(\d+))? «([^»]+)»\]")


def pines_del_plano() -> dict[str, int]:
    """Señal → GPIO, leído del CSV. Es la única fuente del pinout."""
    filas = list(csv.DictReader(io.StringIO(PLANO.read_text(encoding="utf-8-sig"))))
    pines: dict[str, int] = {}
    por_bus = {"SCK (SPI)": "spi_sck", "MISO (SPI)": "spi_miso", "MOSI (SPI)": "spi_mosi",
               "BCLK / SCK (I2S)": "i2s_bclk", "LRC / WS (I2S)": "i2s_ws"}
    por_destino = {"MicroSD CS": "sd_cs", "RFID-RC522 SDA": "rc522_ss", "RFID-RC522 RST": "rc522_rst",
                   "INMP441 SD": "mic_datos", "UDA1334A DIN": "dac_din"}
    for f in filas:
        m = re.fullmatch(r"ESP32 D(\d+)", f["De"].strip())
        if not m: continue
        gpio = int(m.group(1))
        if f["Red / bus"] in por_bus: pines[por_bus[f["Red / bus"]]] = gpio
        elif f["A"] in por_destino: pines[por_destino[f["A"]]] = gpio
        elif f["A"].startswith("Botón"): pines["boton"] = gpio
        elif f["A"].startswith("LED ánodo"): pines["led"] = gpio
    return pines


FRASES_CONTEXTO = {   # cómo debe aparecer cada pin en CONTEXTO.md
    "spi_sck": "SCK {}", "spi_miso": "MISO {}", "spi_mosi": "MOSI {}", "sd_cs": "CS SD {}", "rc522_ss": "RC522 SDA {}",
    "rc522_rst": "RST {}", "i2s_bclk": "BCLK {}", "i2s_ws": "WS {}", "mic_datos": "datos {}", "dac_din": "DIN {}",
    "boton": "Botón único {}", "led": "LED único {}"}
NOMBRES_H = {"spi_sck": "PIN_SPI_SCK", "spi_miso": "PIN_SPI_MISO", "spi_mosi": "PIN_SPI_MOSI", "sd_cs": "PIN_SD_CS",
             "rc522_ss": "PIN_RC522_SS", "rc522_rst": "PIN_RC522_RST", "i2s_bclk": "PIN_I2S_BCLK", "i2s_ws": "PIN_I2S_WS",
             "mic_datos": "PIN_MIC_DIN", "dac_din": "PIN_DAC_DOUT", "boton": "PIN_BOTON", "led": "PIN_LED"}


CONTEXTOS = {   # nombre → (archivo, ¿lleva pinout que se compara con el plano?)
    "firmware": (CONTEXTO, True),
    "plataforma": (CONTEXTO_PLATAFORMA, False),
}


def verificar_uno(nombre: str) -> int:
    """Revisa un CONTEXTO.md y devuelve cuántas fallas tiene."""
    archivo, con_pinout = CONTEXTOS[nombre]
    etiqueta = archivo.relative_to(RAIZ)
    fallas, avisos, ok = [], [], 0
    texto = archivo.read_text(encoding="utf-8")
    # 1. citas
    citas = CITA.findall(texto)
    for alias, l1, l2, ancla in citas:
        ruta = ALIAS.get(alias, alias)
        p = RAIZ / ruta
        if not p.is_file():
            fallas.append(f"cita rota: {ruta} no existe"); continue
        ls = p.read_text(encoding="utf-8-sig", errors="replace").split("\n")
        a, b = int(l1), int(l2 or l1)
        if a > len(ls):
            fallas.append(f"cita rota: {ruta}:{a} pasa del final ({len(ls)} líneas)"); continue
        if ancla in "\n".join(ls[a - 1:b]):
            ok += 1
        elif ancla in "\n".join(ls[max(0, a - 6):b + 5]):
            avisos.append(f"desfase: «{ancla}» ya no está en {ruta}:{a} (está cerca); corrige el número"); ok += 1
        else:
            fallas.append(f"texto citado cambió o no existe: «{ancla}» en {ruta}:{a}")
    # 2. cada hecho (viñeta) tiene fuente o [I]
    for n, l in enumerate(texto.split("\n"), 1):
        if l.startswith("- ") and not CITA.search(l) and "[I]" not in l:
            fallas.append(f"{etiqueta}:{n} hecho sin fuente ni [I]: {l[:60]}…")
    # 3. pinout contra el plano (solo el contexto del firmware)
    pines: dict[str, int] = {}
    if con_pinout:
        pines = pines_del_plano()
        for clave, fr in FRASES_CONTEXTO.items():
            if clave not in pines:
                fallas.append(f"el plano no trae el pin «{clave}»")
            elif fr.format(pines[clave]) not in texto:
                fallas.append(f"pinout: {etiqueta} debe decir «{fr.format(pines[clave])}» (plano: {clave} = GPIO {pines[clave]})")
        # 4. pines.h, si ya existe
        if PINES_H.is_file():
            h = PINES_H.read_text(encoding="utf-8")
            for clave, nombre_h in NOMBRES_H.items():
                m = re.search(rf"#define\s+{nombre_h}\s+(\d+)", h) or re.search(rf"{nombre_h}\s*=\s*(\d+)", h)
                if not m: fallas.append(f"pines.h no define {nombre_h}")
                elif clave in pines and int(m.group(1)) != pines[clave]:
                    fallas.append(f"pines.h: {nombre_h} = {m.group(1)} pero el plano dice GPIO {pines[clave]}")
    # 5. tamaño
    t = est_tokens(texto)
    if t > TOPE_CONTEXTO: fallas.append(f"{etiqueta} pesa ≈{t} tokens (tope {TOPE_CONTEXTO})")
    pinout = f" · pinout: {len(pines)} pines del plano" if con_pinout else ""
    print(f"[{nombre}] citas: {ok}/{len(citas)} bien{pinout} · {etiqueta.name} ≈{t} tokens (tope {TOPE_CONTEXTO})")
    for a in avisos: print("AVISO ", a)
    for f in fallas: print("FALLA ", f)
    return len(fallas)


def verificar_ranking() -> list[str]:
    rk = Ranking()
    return [f"ranking.json: {d['ruta']} apunta a {d['reemplazado_por']}, que no existe"
            for d in rk.cfg["documentos"] if d.get("reemplazado_por") and not (RAIZ / d["reemplazado_por"]).exists()]


def verificar(que: str | None = None) -> int:
    """Sin argumento revisa todos los contextos que existan en esta rama; con nombre, ese (y exige que exista)."""
    total = 0
    for nombre in ([que] if que else list(CONTEXTOS)):
        archivo = CONTEXTOS[nombre][0]
        if not archivo.is_file():
            if que:
                print(f"FALLA  {archivo.relative_to(RAIZ)} no existe"); total += 1
            else:
                print(f"[{nombre}] sin {archivo.relative_to(RAIZ)} en esta rama: se omite")
            continue
        total += verificar_uno(nombre)
    for f in verificar_ranking():
        print("FALLA ", f); total += 1
    print("grounding:", "BIEN" if not total else f"{total} problemas")
    return 1 if total else 0


# ───────────────────────── evaluación ─────────────────────────
def evaluar() -> int:
    preguntas = json.loads(PREGUNTAS.read_text(encoding="utf-8"))["preguntas"]
    if not fresco(): indexar()
    bien, peor = 0, 0
    for p in preguntas:
        res = buscar(p["pregunta"], n=3, mostrar=False)
        rutas = [r["ruta"] for r in res]
        pos = next((i + 1 for i, r in enumerate(rutas) if r in p["esperado"]), None)
        bien += pos is not None
        grande = max([est_tokens(r["salida"]) for r in res] + [0])
        peor = max(peor, sum(est_tokens(r["salida"]) for r in res))
        print(("OK   " if pos else "FALLA"), f"#{pos or '-'}", p["pregunta"], "" if pos else f"→ salió {rutas[:3]}")
    print(f"\n{bien}/{len(preguntas)} con la fuente correcta entre los 3 primeros · salida máxima ≈{peor} tokens (tope {TOPE_TOKENS})")
    return 0 if bien >= len(preguntas) - 1 and peor <= TOPE_TOKENS else 1


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("indexar"); sp.add_parser("ranking"); sp.add_parser("evaluar")
    v = sp.add_parser("verificar"); v.add_argument("contexto", nargs="?", choices=list(CONTEXTOS))
    b = sp.add_parser("buscar"); b.add_argument("pregunta", nargs="+"); b.add_argument("-n", type=int, default=6); b.add_argument("--tope", type=int, default=TOPE_TOKENS)
    a = ap.parse_args()
    if a.cmd == "indexar": indexar()
    elif a.cmd == "buscar": buscar(" ".join(a.pregunta), a.n, a.tope)
    elif a.cmd == "ranking": ver_ranking()
    elif a.cmd == "verificar": sys.exit(verificar(a.contexto))
    elif a.cmd == "evaluar": sys.exit(evaluar())


if __name__ == "__main__":
    main()
