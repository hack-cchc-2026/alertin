// Vector de prueba de la verificación de firma: generado con herramientas/firmar_ota.py y una clave DESECHABLE (ya destruida).
// Nada de esto es secreto. Sirve para que la placa compruebe, al arrancar, que su ECDSA P-256 verifica lo que firma la herramienta del PC.
#pragma once
#include "ota_politica.h"
namespace ota {
constexpr const char* VECTOR_PUBLICA = "043478dff13488cf5ef13b19670f5b8a3421ac34517c1ab20dfc351de7a3f8912991a0d261e7dbd8132a7040311a8807763b5ac7838930c406022d5e72502bde92";
constexpr const char* VECTOR_VERSION = "9.9.9";
constexpr uint32_t VECTOR_TAM = 128001u;
constexpr const char* VECTOR_SHA256 = "83561495ee048026c9bc2423584de1c030d8655fa50256c10e6290f8da5b9620";
constexpr const char* VECTOR_FIRMA = "3a8cd23ea0c01cc4df6c42a06a890ef3c2c7af2b846d98605368c729da7ce835b5d05508a9521fe97dba710070bcccb7dfc4119a2264f443a24bb1e8a5107606";
}  // namespace ota
