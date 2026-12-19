# Teléfono de Alertín

**Lo lleva:** Rodrigo. Llamada **conversacional** de la prueba 3: Alertín llama al administrador por el número de la
obra y la conversación la lleva un agente de voz (ElevenLabs sobre Twilio). Abre con la alerta y responde en tiempo
real «¿dónde están?» y «¿qué hago?». Por el canal nadie queda identificado, así que **nunca dice nombres** (regla 10).

| Archivo | Qué es |
|---|---|
| `llamar.mjs` | `llamarConversacional({ destino, alerta, canal, hora })`: inicia la llamada saliente. Si lanza error, el servidor cae a la llamada con mensaje fijo |
| `llamar.test.mjs` | Pruebas sin red (`node --test software/telefono/`) |

Se activa desde el servidor con `LLAMADA_MODO=conversacional` y estas variables en `software/agente/servidor/.env.local`:
`ELEVENLABS_API_KEY`, `ELEVENLABS_AGENT_ID`, `ELEVENLABS_PHONE_NUMBER_ID`, `LLAMADA_DESTINO`.

Llamadas **entrantes**: el mismo número contesta con el mismo agente («Hola, habla Alertín, el asistente de la obra…»).
Base de conocimiento del agente: obra Sede CChC (demo), con datos ficticios.
