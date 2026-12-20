# Pedidos de Vicente a Rodrigo

Vicente (firmware) programó el control remoto del módulo y deja listo todo lo que se puede hacer sin acceso a Vercel ni a Supabase.
Esta carpeta lista lo que **solo Rodrigo puede hacer** (tiene las cuentas), una tarea por archivo, para que se pueda hacer una sin esperar a las otras.

**Sin secretos en esta carpeta.** El repo es público. Donde haga falta un token o una llave, el archivo dice «te lo paso por privado» y nombra
la variable; los valores nunca van en el repo, ni en un commit, ni en un PR.

## Contexto en una frase

El módulo de cintura habla **solo con el servidor del agente** (`software/agente/servidor`) por wifi. La plataforma web es su único punto de contacto:
ahí se ve su estado, se cambia su configuración, se le mandan órdenes puntuales y, más adelante, se le actualiza el firmware. Si el módulo pierde el
enlace con esos servicios por 60 s, se reinicia solo. Contrato: [`docs/arquitectura/FIRMWARE-SERVIDOR.md`](../../arquitectura/FIRMWARE-SERVIDOR.md).

## Las tareas

| # | Archivo | Qué es | Bloquea a | Tipo de trabajo |
|---|---|---|---|---|
| 1 | [`01-revisar-y-mezclar-pr.md`](01-revisar-y-mezclar-pr.md) | Revisar mi código en `software/agente` y mezclarlo en `dev` | 2 a 6 | revisión |
| 2 | [`02-servidor-del-modulo-en-la-nube.md`](02-servidor-del-modulo-en-la-nube.md) | Variables, Blob y URL con `https` en Vercel | 5, 6 y el módulo fuera del laboratorio | mecánica |
| 3 | [`03-permisos-del-panel-de-control.md`](03-permisos-del-panel-de-control.md) | Quién puede configurar y mandar órdenes | 6 | decisión |
| 4 | [`04-supabase-y-front-de-la-plataforma.md`](04-supabase-y-front-de-la-plataforma.md) | Crear Supabase, migraciones, llamada desde el agente, dónde vive Control | nada de lo demás | cadena de pasos |
| 5 | [`05-voz-en-produccion.md`](05-voz-en-produccion.md) | ElevenLabs y límites de Vercel para la consulta por voz | — | mecánica |
| 6 | [`06-ota.md`](06-ota.md) | Borrador: actualizar el firmware a distancia | — | decisión |

Orden recomendado: **1 → 2** (con eso el módulo ya puede salir del laboratorio) y en paralelo **3** y **4**. La 5 puede ir en cuanto haya 2. La 6 es borrador:
no hay código todavía.

## Qué ya funciona (sin ayuda)

- El módulo real se conecta a un servidor local por wifi, aparece en `/firmware`, valida tarjetas por alias, y se reinicia solo si pierde el servidor.
  Probado en la placa el 19-dic.
- Control remoto (configuración y órdenes): probado con el servidor real y la traducción real de la placa en el PC (`bash firmware/pruebas-pc.sh`).
  Probado en la placa física el 20-dic: configuración (volumen y plazo) aplicada y confirmada en unos 8 s, órdenes `led`, `sonido` y `ping` cumplidas, `reiniciar` en reposo, y la configuración sobrevive al reinicio (leída del log de arranque). El LED físico no se pudo verificar (el patrón sí cambia en la telemetría); el sonido y el botón sí funcionan.

## Qué no sé (y no voy a adivinar)

- Si el repo ya está conectado a Vercel y despliega solo al hacer push.
- Si el proyecto de Vercel ya tiene Blob.
- Cómo quieres manejar el login del panel en producción.

Cada archivo dice dónde afecta eso.
