# 2 · El servidor del módulo en la nube (Vercel)

**Para qué:** hoy el módulo habla con un servidor que corre en el PC de Vicente, por `http` y en la red local. Fuera del laboratorio tiene que hablar con el
servidor desplegado, por `https`. Esta tarea es mecánica: variables, almacenamiento y una URL.

**Depende de:** la [tarea 1](01-revisar-y-mezclar-pr.md) (el código del control remoto tiene que estar en `dev`).

## Qué necesito de ti

### A. Variables de entorno en el proyecto de Vercel del agente (`software/agente`)

| Variable | Valor | Cómo me lo pasas / te lo paso |
|---|---|---|
| `MODULOS_TOKENS` | `RAD-2=<token>` (≥ 24 caracteres) | **Te lo paso por privado.** Lo genero con `openssl rand -hex 24`; el mismo valor va en la placa (`TOKEN_MODULO`). Un token por módulo. |
| `MODULOS_TARJETAS` | `RAD-2=<UID real>><UID ficticio>\|…` | **Te lo paso por privado.** Son los UID reales de las 3 tarjetas de prueba. No van al repo. |
| `DEMO_TOKEN` | una llave larga | **Tuya.** Abre el panel `/firmware` en la nube (ver [tarea 3](03-permisos-del-panel-de-control.md)). Sin ella, en Vercel el panel queda cerrado (fail-closed). |
| `URL_PUBLICA` | la URL final | Tuya; ya existe en `.env.example`. |
| `BLOB_READ_WRITE_TOKEN` o `BLOB_STORE_ID` | del Blob del proyecto | Tuya. Ver B. |

### B. Que el almacenamiento persista

El registro de cada módulo (telemetría, versiones, **y ahora la configuración y la cola de órdenes**) se guarda por `src/almacen.mjs`. En Vercel eso
es **Vercel Blob privado**. Sin Blob, el sistema de archivos de una función no persiste: la configuración se perdería y las órdenes no llegarían.

Por favor confirma:
1. Que el proyecto tiene un Blob conectado (`almacen.mjs` lo detecta por `BLOB_READ_WRITE_TOKEN`, o `BLOB_STORE_ID` dentro de Vercel).
2. **La latencia.** Cada telemetría del módulo (cada 5 s) lee y puede escribir un objeto. Mide que `POST /modulo/telemetria` responda en bien menos de 1 s con Blob.
   Si no, avísame y bajo la frecuencia de escritura.
3. Que dos invocaciones seguidas no se pisen: una orden recién pedida desde el panel tiene que aparecer en la respuesta a la siguiente telemetría.

### C. Una URL fija con `https` y el certificado raíz

La placa **se niega** a mandar el token por `http` fuera de una red local, y por `https` solo acepta un certificado raíz cargado (no `setInsecure()`). Necesito:
1. **La URL base** definitiva, por ejemplo `https://<tu-dominio>` (sin barra final).
2. **El certificado raíz** de esa cadena en PEM. Con un dominio de Vercel (`*.vercel.app`) la cadena es la de Let's Encrypt. Con dominio propio, la de quien lo emita.
   Cómo sacarlo: `openssl s_client -showcerts -connect <dominio>:443 </dev/null`, y el **último** certificado de la cadena (o el emisor raíz publicado). Si no estás seguro, dime la URL y lo saco yo.
3. Que `GET /modulo/ping` desde fuera (con `Authorization: Bearer <token>`) responda 200.

## Qué hago yo cuando lo tengas

- Pongo `SERVIDOR_URL`, `SERVIDOR_CA` y `TOKEN_MODULO` en mi `firmware/.env.local` (ignorado por git), recompilo y grabo.
- Pruebo contra la nube: aparece en `/firmware`, config y órdenes, reinicio automático.

## Criterio de éxito

Con la placa en una red cualquiera con internet (hotspot del teléfono): en menos de 15 s aparece `RAD-2` en línea en `/firmware` de la nube, con `v0.1.0`, y una orden `ping`
desde el panel vuelve cumplida.

## Seguridad

- Los tokens se pasan por un canal privado y no se pegan en el chat del equipo, issues ni PR.
- Si un token se filtra: se cambia en `MODULOS_TOKENS` y el viejo deja de servir al instante, pero hay que volver a grabar la placa con el nuevo.
- Estado actual del servidor en la nube: **no sé si hoy corre ahí.** Si no está desplegado, esta tarea incluye desplegarlo.
