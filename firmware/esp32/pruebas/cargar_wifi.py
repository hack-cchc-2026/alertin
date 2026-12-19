# Script previo de PlatformIO (extra_scripts = pre:...). Lee de firmware/.env.local (ignorado por git) y genera include/wifi_local.h
# (también ignorado), así ninguna clave entra al repo ni se escribe en el código:
#   WIFI_SSID, WIFI_CLAVE            la red (solo 2,4 GHz)
#   SERVIDOR_IP                      solo para la prueba de wifi (servidor de prueba del PC)
#   SERVIDOR_URL, TOKEN_MODULO       el firmware del módulo por wifi: URL base del servidor del agente y el token de ESTE módulo
#   SERVIDOR_CA                      ruta a un archivo PEM con el certificado raíz del servidor (obligatorio si la URL es https)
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
url, token = valores.get("SERVIDOR_URL", "").rstrip("/"), valores.get("TOKEN_MODULO", "")
ruta_ca = valores.get("SERVIDOR_CA", "")
for nombre, v in (("WIFI_SSID", ssid), ("WIFI_CLAVE", clave), ("SERVIDOR_IP", ip), ("SERVIDOR_URL", url), ("TOKEN_MODULO", token), ("SERVIDOR_CA", ruta_ca)):
    if "\n" in v or "\r" in v:
        raise SystemExit(f"{nombre} tiene un salto de línea en {origen}")
if url and not url.startswith(("http://", "https://")):
    raise SystemExit(f"SERVIDOR_URL debe empezar con http:// o https:// (está en {origen})")
ca_pem = ""
if ruta_ca:
    ruta_ca = os.path.expanduser(ruta_ca)
    if not os.path.isabs(ruta_ca):
        ruta_ca = os.path.join(os.path.dirname(origen or proyecto), ruta_ca)
    try:
        ca_pem = open(ruta_ca, encoding="ascii").read().strip() + "\n"
    except (OSError, UnicodeDecodeError) as e:
        raise SystemExit(f"SERVIDOR_CA no se pudo leer ({ruta_ca}): {e}")
    if "BEGIN CERTIFICATE" not in ca_pem:
        raise SystemExit(f"SERVIDOR_CA {ruta_ca} no parece un certificado PEM")

contenido = (
    "// GENERADO por pruebas/cargar_wifi.py desde firmware/.env.local. NO se versiona ni se edita a mano.\n"
    "#pragma once\n"
    f"#define WIFI_SSID {literal_c(ssid)}\n"
    f"#define WIFI_CLAVE {literal_c(clave)}\n"
    f"#define SERVIDOR_IP_RESPALDO {literal_c(ip)}\n"
    f"#define SERVIDOR_URL {literal_c(url)}\n"
    f"#define TOKEN_MODULO {literal_c(token)}\n"
    f"#define SERVIDOR_CA_PEM {literal_c(ca_pem)}\n"
)
destino = os.path.join(proyecto, "include", "wifi_local.h")
actual = open(destino, encoding="utf-8").read() if os.path.isfile(destino) else None
if actual != contenido:
    with open(destino, "w", encoding="utf-8") as f:
        f.write(contenido)
print("[wifi] %s · red %s · clave %s · IP de respaldo %s · servidor %s · token %s · certificado %s" % (
    origen or "SIN firmware/.env.local", repr(ssid) if ssid else "(vacía)", "%d caracteres" % len(clave) if clave else "(vacía)", ip or "(ninguna)",
    url or "(ninguno)", "%d caracteres" % len(token) if token else "(vacío)", "sí" if ca_pem else "no"))
if token and len(token) < 24:
    print("[wifi] AVISO: el servidor exige tokens de 24 caracteres o más (openssl rand -hex 24)")
