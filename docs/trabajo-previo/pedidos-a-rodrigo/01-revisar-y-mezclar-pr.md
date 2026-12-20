# 1 · Revisar y mezclar el PR de control remoto

**Qué te pido:** revisar los cambios que hice en `software/agente/servidor` (tu carpeta; lo hice con permiso de Vicente y haciendo `fetch` + merge de
`origin/dev` antes), y mezclar el PR a `dev` si estás de acuerdo. **Yo no hago merge.**

**Rama:** `vicente/firmware`. Los commits están locales; el PR se abre cuando Vicente confirme la prueba en la placa.

## Qué cambió en tu carpeta

| Archivo | Cambio |
|---|---|
| `src/firmware/control.mjs` | **Nuevo.** Configuración con versión (`volumen_pct` 0–60, `plazo_reinicio_s` 30–600) y cola de órdenes de lista cerrada (`ping`, `led`, `sonido`, `reiniciar`). |
| `src/firmware/rutas.mjs` | +20 líneas. `POST /firmware/api/config` y `POST /firmware/api/comando` (mismo acceso que el resto de `/firmware`); la respuesta a `POST /modulo/telemetria` suma `config` y `comandos` cuando corresponde. |
| `src/firmware/telemetria.mjs` | +3 líneas, solo exports (`cargarRegistro`, `guardarRegistro`, `eventoRegistro`). |
| `src/firmware/pagina.html` | Sección **Control** nueva en el panel. Solo sumé; modifiqué 3 líneas existentes sin cambiar lo que hacían. |
| `src/firmware/modulos.mjs`, `audio.mjs`, `.env.example` | Alias de tarjeta física: `MODULOS_TARJETAS=RAD-2=<UID real>><UID ficticio>`. |
| `test/firmware.test.mjs` | +5 pruebas de control, +2 de alias. 29/29. |

Detalle del contrato: [`FIRMWARE-SERVIDOR.md`](../../arquitectura/FIRMWARE-SERVIDOR.md), sección «Control remoto».

## Qué mirar con atención

1. **Nada transmite por radio ni mete audio al canal** (reglas 8 y 9): la lista de órdenes es cerrada y se valida en `control.mjs` **y otra vez en la placa**.
2. **El token del módulo no abre el panel.** Hay una prueba: el token de `RAD-2` recibe 403 en `/firmware/api/config` y `/comando`.
3. **Validación con `Object.hasOwn`.** Un tipo `constructor` o `__proto__` pasaba la lista; ya está corregido y probado.
4. **Una orden se entrega una sola vez y vence a los 30 s.** Así un `reiniciar` viejo no se ejecuta cuando el módulo vuelve. Si la respuesta se pierde queda `sin_resultado`.
5. **Alias de tarjeta:** el UID real viaja ahora al servidor (antes no salía del PC). Se cambia por el ficticio antes de procesar y **no se escribe en la bitácora**. Hay una prueba.
6. **Tope de 3 tarjetas distintas por minuto y módulo** (429). Es tuyo; lo dejo anotado porque lo choqué al probar con las 3 tarjetas físicas.

## Dos fallas que ya estaban en `dev` (no son de este PR)

Las verifiqué en un `origin/dev` limpio:
- `test/medios.test.mjs`: 14 pruebas **canceladas** («Promise resolution is still pending…»).
- `test/proyecto-demo.test.mjs`: falla `¿qué revisión es la S01? → la plataforma responde y la voz … se dice entera`.

Con `node --test test/*.test.mjs` en Node 22. Con `node --test test/` en Node 22 da un falso error (lo interpreta como archivo).

## Cómo probarlo tú

```bash
cd software/agente/servidor && npm ci --ignore-scripts      # Node 20 o más
node --test test/firmware.test.mjs                          # 29/29
bash ../../../firmware/pruebas-pc.sh                        # contrato con la traducción real de la placa; sale «TODO OK»
PORT=8790 npm start                                         # abre http://localhost:8790/firmware y mira la sección Control
```

## Cuando termines

Dime «mezclado» o lo que quieres cambiar. Si cambias algo del contrato (nombres de campos, rangos), avísame: el firmware tiene los mismos rangos en `firmware/esp32/lib/enlace_wifi/`.
