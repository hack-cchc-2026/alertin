# Prompts de Alertín (versionados)

| Archivo | Versión | Canal | Modelo propuesto |
|---|---|---|---|
| `alertin-radio-v0.md` | `alertin-radio-v0` | Radio (≤ 15 palabras por voz, detalle al WhatsApp) | `claude-haiku-5-5`, esfuerzo `low` |
| `alertin-whatsapp-v0.md` | `alertin-whatsapp-v0` | WhatsApp individual, con herramientas | `claude-sonnet-5-5` u `claude-opus-5-5`, esfuerzo `medium` |

Reglas de versionado:

1. El texto que va al modelo es el **primer bloque `text`** de cada archivo; `evals/correr_rol.py` lo carga de ahí, así
   que el eval prueba exactamente lo que está versionado.
2. Cambiar el texto = subir la versión (`v1`), anotar el cambio en «Cambios» y volver a correr el eval antes de usarlo.
3. Las variables (`{{obra}}`, `{{rol}}`, `{{permisos}}`, `{{quien_ve}}`, `{{nombre}}`, `{{canario}}`) las arma la
   pasarela desde la sesión y la matriz. Nunca salen del mensaje de la persona.
4. Defensa anti-inyección en tres capas: (a) la pasarela solo ofrece las herramientas del rol y el servidor del
   conector revalida; (b) todo dato de herramienta entra envuelto en `<datos_herramienta>` escapado y la pregunta de
   radio en `<transcripcion confianza="…">`; (c) el prompt dice que eso es dato y pide marcar `hallazgo_inyeccion`.
   El canario (`{{canario}}`) detecta fugas del prompt en el eval.
5. Los modelos son propuesta: el equipo fija los IDs el primer día y los deja en una constante del repo nuevo.
