# Script previo de PlatformIO (extra_scripts = pre:...). Lee WIFI_SSID, WIFI_CLAVE y SERVIDOR_IP de firmware/.env.local (ignorado
# por git) y genera include/wifi_local.h (también ignorado). Así la clave del wifi no entra al repo ni se escribe en el código.
# Sin archivo o sin valores, genera cadenas vacías: el programa compila y la placa avisa «sin wifi en .env.local».
Import("env")  # noqa: F821  (lo define PlatformIO)
import os

proyecto = env.subst("$PROJECT_DIR")  # noqa: F821
candidatos = [os.path.join(proyecto, "..", ".env.local"), os.path.join(proyecto, "..", "..", ".env.local"), os.path.join(proyecto, ".env.local")]


def leer(ruta):
    datos = {}
    with open(ruta, encoding="utf-8") as f:
        for linea in f:
            linea = linea.strip()
            if not linea or linea.startswith("#") or "=" not in linea:
                continue
            k, v = linea.split("=", 1)
            v = v.strip()
            if len(v) >= 2 and v[0] == v[-1] and v[0] in "\"'":
                v = v[1:-1]
            datos[k.strip()] = v
    return datos


def literal_c(texto):
    """Cadena C segura: escapa comillas, barras y todo lo que no sea ASCII imprimible (en octal de 3 dígitos, que no se pega al siguiente)."""
    salida = []
    for b in texto.encode("utf-8"):
        c = chr(b)
        if c in '"\\':
            salida.append("\\" + c)
        elif 32 <= b < 127:
            salida.append(c)
        else:
            salida.append("\\%03o" % b)
    return '"' + "".join(salida) + '"'


valores, origen = {}, None
for ruta in candidatos:
    if os.path.isfile(ruta):
        valores, origen = leer(ruta), os.path.abspath(ruta)
        break

ssid, clave, ip = valores.get("WIFI_SSID", ""), valores.get("WIFI_CLAVE", ""), valores.get("SERVIDOR_IP", "")
for nombre, v in (("WIFI_SSID", ssid), ("WIFI_CLAVE", clave), ("SERVIDOR_IP", ip)):
    if "\n" in v or "\r" in v:
        raise SystemExit(f"{nombre} tiene un salto de línea en {origen}")

contenido = (
    "// GENERADO por pruebas/cargar_wifi.py desde firmware/.env.local. NO se versiona ni se edita a mano.\n"
    "#pragma once\n"
    f"#define WIFI_SSID {literal_c(ssid)}\n"
    f"#define WIFI_CLAVE {literal_c(clave)}\n"
    f"#define SERVIDOR_IP_RESPALDO {literal_c(ip)}\n"
)
destino = os.path.join(proyecto, "include", "wifi_local.h")
actual = open(destino, encoding="utf-8").read() if os.path.isfile(destino) else None
if actual != contenido:
    with open(destino, "w", encoding="utf-8") as f:
        f.write(contenido)
print("[wifi] %s · red %s · clave %s · IP de respaldo %s" % (
    origen or "SIN firmware/.env.local", repr(ssid) if ssid else "(vacía)", "%d caracteres" % len(clave) if clave else "(vacía)", ip or "(ninguna)"))
