#!/usr/bin/env python3
"""Firma de actualizaciones remotas (OTA) del módulo de Alertín.

  python3 -I firmware/herramientas/firmar_ota.py generar-clave
  python3 -I firmware/herramientas/firmar_ota.py firmar --bin firmware.bin --version 0.1.1
  python3 -I firmware/herramientas/firmar_ota.py verificar --bin firmware.bin --manifiesto firmware.bin.ota.json

La clave PRIVADA se queda en ~/.alertin-ota/ (permisos 600, fuera del repo; *.pem está en .gitignore). Nunca se imprime ni se copia.
La clave PÚBLICA (65 bytes, 130 caracteres hex) no es secreta: va en firmware/.env.local como OTA_CLAVE_PUBLICA y en el servidor del agente.

Lo que se firma (ECDSA P-256 con SHA-256, firma cruda r||s de 64 bytes) es EXACTAMENTE el texto que arma lib/ota/ota_politica.h:
  alertin-ota-v1 \\n alertin-modulo-cintura-esp32 \\n <versión> \\n <tamaño> \\n <sha256 del binario, hex minúscula>
"""
import argparse
import hashlib
import json
import os
import re
import sys

PREFIJO = "alertin-ota-v1"
PLACA = "alertin-modulo-cintura-esp32"
TAM_MAX = 0x1E0000
TAM_MIN = 64 * 1024
DIR_CLAVES = os.path.expanduser("~/.alertin-ota")
VERSION_RE = re.compile(r"^(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]{0,2})$")


def _cripto():
    try:
        from cryptography.hazmat.primitives import hashes, serialization
        from cryptography.hazmat.primitives.asymmetric import ec
        from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature, encode_dss_signature
        from cryptography.exceptions import InvalidSignature
    except ImportError:
        sys.exit("Falta el paquete «cryptography» (pip install cryptography).")
    return hashes, serialization, ec, decode_dss_signature, encode_dss_signature, InvalidSignature


def version_valida(v):
    m = VERSION_RE.match(v or "")
    return bool(m) and all(int(x) <= 255 for x in m.groups())


def mensaje(version, tam, sha_hex):
    """El texto exacto que se firma. Sin salto de línea al final."""
    return f"{PREFIJO}\n{PLACA}\n{version}\n{tam}\n{sha_hex}".encode("ascii")


def firmar_bytes(clave_privada, version, binario):
    """Devuelve el manifiesto {placa, version, tam, sha256, firma} de un binario ya leído."""
    hashes, _, ec, decode_dss, _, _ = _cripto()
    if not version_valida(version):
        raise ValueError(f"versión inválida: {version!r} (MAYOR.MENOR.PARCHE, cada una de 0 a 255)")
    tam = len(binario)
    if not (TAM_MIN <= tam <= TAM_MAX):
        raise ValueError(f"tamaño {tam} fuera de rango ({TAM_MIN} a {TAM_MAX}): no cabe en el slot o no es un firmware")
    if binario[:1] != b"\xe9":
        raise ValueError("no parece una imagen de ESP32 (el primer byte debe ser 0xE9)")
    sha = hashlib.sha256(binario).hexdigest()
    der = clave_privada.sign(mensaje(version, tam, sha), ec.ECDSA(hashes.SHA256()))
    r, s = decode_dss(der)
    return {"placa": PLACA, "version": version, "tam": tam, "sha256": sha, "firma": (r.to_bytes(32, "big") + s.to_bytes(32, "big")).hex()}


def verificar_manifiesto(publica_hex, manifiesto, binario=None):
    """True si la firma del manifiesto es válida; con `binario`, además el tamaño y el hash coinciden. Devuelve (ok, motivo)."""
    hashes, _, ec, _, encode_dss, InvalidSignature = _cripto()
    try:
        pub = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), bytes.fromhex(publica_hex))
        if manifiesto.get("placa") != PLACA:
            return False, "placa distinta"
        version, tam, sha = manifiesto["version"], manifiesto["tam"], manifiesto["sha256"]
        if not version_valida(version) or not isinstance(tam, int) or not re.fullmatch(r"[0-9a-f]{64}", sha):
            return False, "manifiesto mal formado"
        firma = bytes.fromhex(manifiesto["firma"])
        if len(firma) != 64:
            return False, "firma de largo incorrecto"
        der = encode_dss(int.from_bytes(firma[:32], "big"), int.from_bytes(firma[32:], "big"))
        pub.verify(der, mensaje(version, tam, sha), ec.ECDSA(hashes.SHA256()))
    except InvalidSignature:
        return False, "firma no válida"
    except (KeyError, ValueError, TypeError):
        return False, "manifiesto mal formado"
    if binario is not None:
        if len(binario) != tam:
            return False, "el tamaño del binario no coincide"
        if hashlib.sha256(binario).hexdigest() != sha:
            return False, "el hash del binario no coincide"
    return True, "ok"


def publica_hex_de(clave_privada):
    _, serialization, *_ = _cripto()
    pub = clave_privada.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
    return pub.hex()


def cargar_privada(ruta):
    _, serialization, *_ = _cripto()
    with open(ruta, "rb") as f:
        return serialization.load_pem_private_key(f.read(), password=None)


def cmd_generar(a):
    _, serialization, ec, *_ = _cripto()
    d = os.path.expanduser(a.dir)
    os.makedirs(d, mode=0o700, exist_ok=True)
    priv, pub = os.path.join(d, "clave-privada.pem"), os.path.join(d, "clave-publica.hex")
    if os.path.exists(priv):
        sys.exit(f"Ya hay una clave en {priv}: no se sobrescribe (cambiarla deja a las placas sin poder actualizarse).")
    clave = ec.generate_private_key(ec.SECP256R1())
    pem = clave.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption())
    fd = os.open(priv, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(fd, "wb") as f:
        f.write(pem)
    with open(pub, "w") as f:
        f.write(publica_hex_de(clave) + "\n")
    print(f"Clave privada: {priv} (permisos 600; no la subas ni la copies)")
    print(f"Clave pública: {pub}")
    print("Agrega esta línea a firmware/.env.local (la pública no es secreta) y compila la placa de nuevo:")
    print(f"OTA_CLAVE_PUBLICA={publica_hex_de(clave)}")


def cmd_firmar(a):
    clave = cargar_privada(os.path.expanduser(a.clave))
    with open(a.bin, "rb") as f:
        binario = f.read()
    man = firmar_bytes(clave, a.version, binario)
    ok, motivo = verificar_manifiesto(publica_hex_de(clave), man, binario)
    if not ok:
        sys.exit(f"Autoverificación falló: {motivo}")
    salida = a.salida or a.bin + ".ota.json"
    with open(salida, "w") as f:
        json.dump(man, f, indent=2)
        f.write("\n")
    print(f"Firmado {a.bin}: versión {man['version']}, {man['tam']} bytes, sha256 {man['sha256'][:16]}…  →  {salida}")


def cmd_verificar(a):
    publica = a.publica or open(os.path.join(os.path.expanduser(a.dir), "clave-publica.hex")).read().strip()
    with open(a.manifiesto) as f:
        man = json.load(f)
    with open(a.bin, "rb") as f:
        binario = f.read()
    ok, motivo = verificar_manifiesto(publica, man, binario)
    print("OK" if ok else f"NO VÁLIDO: {motivo}")
    sys.exit(0 if ok else 1)


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="cmd", required=True)
    g = sub.add_parser("generar-clave"); g.add_argument("--dir", default=DIR_CLAVES); g.set_defaults(f=cmd_generar)
    f = sub.add_parser("firmar"); f.add_argument("--bin", required=True); f.add_argument("--version", required=True)
    f.add_argument("--clave", default=os.path.join(DIR_CLAVES, "clave-privada.pem")); f.add_argument("--salida"); f.set_defaults(f=cmd_firmar)
    v = sub.add_parser("verificar"); v.add_argument("--bin", required=True); v.add_argument("--manifiesto", required=True)
    v.add_argument("--publica"); v.add_argument("--dir", default=DIR_CLAVES); v.set_defaults(f=cmd_verificar)
    a = p.parse_args(argv)
    a.f(a)


if __name__ == "__main__":
    main()
