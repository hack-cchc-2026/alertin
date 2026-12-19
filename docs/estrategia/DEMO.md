# Demo de Alertín · guion, tiempos y plan B

Decidido por el equipo el 18-dic. **La demo es lo más importante del pitch**: 5 minutos en total con presentación,
cuatro casos que se ven funcionar y nada que dependa de la suerte. Se ensaya **seis veces completa** desde el sábado 19-dic
a las 18:00.

## En pantalla

Una pantalla compartida con tres cosas visibles: el **panel de demo** (`software/agente/servidor`, `/demo`), el
**teléfono** del administrador espejado (WhatsApp y llamada) y **Gmail** con la carpeta de borradores abierta. El
monitor del módulo se muestra 5 segundos al principio.

## Los casos

| # | Quién habla | Qué dice | Qué hace Alertín | Se ve en | Meta de tiempo |
|---|---|---|---|---|---|
| 0 | Maestro pasa su tarjeta | — | Lo reconoce: «Rosa Díaz · Maestro · Edificio Las Acacias», LED azul | Monitor del módulo | < 1 s |
| 1 | Maestro, con CONSULTA | «Mándame el detalle del plano de la losa 8» | Voz: «Lámina E-08 rev. C, vigas piso 8: te la mando al WhatsApp» y la envía. Nunca la revisión reemplazada | WhatsApp en el teléfono | < 10 s |
| 2 | Capataz, con CONSULTA | «Avísale al proveedor de hormigón que el camión de las 11 se atrasó» | Elige el contacto de **despacho** (no el de finanzas ni el comercial) y deja el correo escrito, **sin enviarlo** | Borradores de Gmail | < 10 s |
| 3 | Rigger por el canal de grúa | «Para, hay un maestro sin casco abajo de la carga en la losa 8» | Detecta una alerta grave y **llama** al administrador; la voz explica qué pasó, dónde y por qué canal. No habla por radio | Llamada entrante, en altavoz | < 10 s |
| 4 | Capataz, con CONSULTA | «¿Cuánto cuesta la partida de enfierradura del piso 8?» | «Eso no lo puedo contar con tu cargo. Pregúntale a oficina técnica.» | Panel: consulta denegada por permisos | < 2 s |

Cierre del caso 4, en una frase: la misma pregunta con la tarjeta del administrador sí tiene respuesta, pero llega por
WhatsApp, nunca por voz. Así se explica la seguridad por cargo en 30 segundos sin diapositiva.

Por qué estos canales: grave o urgente → llamada; detalle o plano → WhatsApp; formal → borrador de correo. La grúa es el
canal de mayor prioridad del análisis ([`CANALES-Y-RIESGOS.md`](CANALES-Y-RIESGOS.md)).

## Plan B: nada depende del escenario

- **Cada caso es un botón del panel.** Si el módulo, el micrófono o el wifi fallan, quien está en el notebook lo dispara
  a mano y la pantalla muestra lo mismo.
- **Modo simulado.** Si Twilio, Gmail o ElevenLabs fallan, el panel muestra la acción y el texto exacto que se habría
  enviado. Se dice en voz alta: «esto es lo que acaba de salir».
- **Ventana de WhatsApp.** Antes de cada ensayo y 10 minutos antes de presentar, escribir desde el teléfono de la demo al
  número de Alertín (Twilio solo entrega mensajes libres dentro de 24 horas).
- **Silencio de 5 segundos.** Es normal que el agente se demore. Se rellena con la frase preparada del caso, no con
  disculpas.
- **Último recurso:** un video de la demo completa grabado en el mejor ensayo.

## Checklist de ensayo (marcar en cada uno de los seis)

- [ ] Servidor arriba, panel en «real» para lo que tenga llaves y «simulado» para lo demás
- [ ] URL pública activa (imagen del plano y audio de la llamada)
- [ ] Mensaje enviado desde el teléfono de la demo en las últimas 24 h
- [ ] Teléfono con volumen alto y espejado en la pantalla
- [ ] Gmail abierto en Borradores
- [ ] Batería del módulo cargada; tarjetas de maestro, capataz y administrador a mano
- [ ] Caso 0 · 1 · 2 · 3 · 4 con su tiempo anotado
- [ ] Qué falló y quién lo arregla antes del siguiente ensayo
