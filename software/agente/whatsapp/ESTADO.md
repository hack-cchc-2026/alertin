# Estado del bot de WhatsApp y voz de Alertín · 19-dic-2026, 02:15

Cierre de la sesión de integraciones (WhatsApp, voz, planos). Lo que sigue se retoma desde otra terminal.

## Qué hace hoy

| Función | Cómo | Dónde |
|---|---|---|
| Conversa por WhatsApp con contexto de Alertín, el Hack y la obra | OpenRouter, Haiku 5.5 (respaldo Sonnet 5.5), documentos del repo por capas | `bot.mjs` |
| Permisos por cargo | El teléfono acreditado fija nombre y cargo (`personas.local.json`, fuera del repo). Visitante / acreditado / administrador | `bot.mjs` · `capa()` |
| Entiende audios | ElevenLabs Scribe; la respuesta abre con «🎙️ Escuché: …»; «cámara chill» → CChC | `transcribir()` |
| Entiende fotos | Visión del modelo, como dato; prioriza riesgos de seguridad | `leerAdjunto()` |
| «Leído» y «escribiendo…» al instante | Indicador de Twilio v2 (WhatsApp no deja reaccionar con 👂/✅ desde Twilio) | `escribiendo()` |
| Manda planos | 31 plantas del modelo BIM de la sede (S09…S01, P01…P22, PM, AZ, rev. R03) + E-07, E-08 rev. C, A-08 | `PLANOS`, `planos-bim/` |
| Nubes de revisión | Copia de la lámina con nube roja sobre un pilar del IFC + nota + franja de borrador | `marcar_plano.py`, `pilares.json` |
| Llamada de alerta | `POST /alerta` (solo desde el PC) → llama con Twilio, conversa con ElevenLabs, y avisa por WhatsApp | `llamarConAlerta()` |
| Contesta llamadas | El número entra a `/voz/entrante` → agente de voz | `twimlElevenLabs()` |
| Registro | Cada mensaje, audio, plano, nube, alerta y llamada (con transcripción literal) en `registro/*.jsonl` | `registrar()`, `historial.mjs` |
| Espejo en la plataforma de agentes | Vuelca el registro en organizaciones / contactos / conversaciones / mensajes / alertas, sin poder responder | `espejo-agents.mjs` |

Seguridad: `SEGURIDAD.md` (20+ amenazas con su defensa y los topes).

## Cómo se levanta

```bash
cd software/agente/whatsapp
node bot.mjs                       # escucha en 127.0.0.1:BOT_PORT
cloudflared tunnel --url http://localhost:8790   # túnel rápido: la URL cambia en cada arranque
```

Si cambia la URL del túnel hay que actualizar: `URL_PUBLICA` en `.env`, el webhook del sender de WhatsApp en Twilio
y la URL de voz del número (con `?k=VOZ_SECRETO`).

Archivos fuera del repo (en `.gitignore`): `.env`, `personas.local.json`, `planos-bim/` (PNG, `catalogo.json`,
`pilares.json`, `marcas/`), `registro/`.

Para regenerar los planos y los pilares desde el modelo: `preparar_planos_bim.py` y `extraer_pilares.py`
(IfcOpenShell 0.9 + Pillow), con `MODELO_SEDE_DIR` (carpeta del modelo) y `REEMPLAZOS_JSON` (textos del rótulo de origen → rótulo del equipo), ambos fuera del repo.

## Convive con

- **Servidor del agente** (`software/agente/servidor`): también usa el puerto 8790 por defecto. En el mismo PC, levántalo
  con otro `PORT` (o el bot con otro `BOT_PORT`).
- **Buscador de contexto del equipo** (`docs/contexto/rag/ctx.py`): este archivo, `SEGURIDAD.md` y `bot.mjs` están en su
  ranking. Para preguntar por el bot: `python3 docs/contexto/rag/ctx.py buscar "<pregunta>"`.
- **Plataforma de agentes**: `espejo-agents.mjs` ya cargó el historial (4 contactos, 59 mensajes, 7 alertas, 1 llamada).
  Es idempotente: se puede volver a correr después de `historial.mjs` para sumar lo nuevo.

## Pendiente, en orden

1. **Sincronizar solo el espejo** (hoy se corre a mano `historial.mjs` + `espejo-agents.mjs`): cada N minutos o al
   registrar un evento.
2. **Hospedaje fijo**: hoy corre en un PC con túnel rápido. Si se apaga, Alertín deja de responder.
3. **Entrenar la lectura de planos**: que Alertín responda preguntas sobre el contenido de la lámina (recintos,
   superficies, ejes, cotas) leyendo el manifiesto y el IFC, no solo mandar la imagen. Evaluar con preguntas reales.
4. **Firma de Twilio en voz** (hoy: secreto en la URL) y registro de auditoría persistente.
5. Rotar al cierre del evento: llave de OpenRouter, llave de voz de Twilio.
