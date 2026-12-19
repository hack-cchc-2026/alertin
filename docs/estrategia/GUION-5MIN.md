# Guion de 5 minutos · demo en vivo

Versión 19-dic-2026, tarde. Ordena el pitch ([`PITCH.md`](PITCH.md)) alrededor de las **5 escenas** que corren en vivo
desde el servidor del agente. Si este guion choca con `PITCH.md` en una frase, manda la de `PITCH.md`. Si choca en el
orden de la demo, manda este.

## Lo que se proyecta

| Pantalla | Qué es | Dónde |
|---|---|---|
| **Mesa** (pantalla grande) | `/mesa`: 16:9 a 1920×1080. Izquierda, recuadro 9:16 negro para el teléfono (QuickTime o scrcpy **encima**). Centro, la lámina o el mensaje de cada acción. Derecha, cronómetro «reporte → acción» y lo que dijo Alertín. Abajo, tarjeta, cargo, botón y señal. Arriba, fijo: «Escucha solo con botón o canal declarado. Guarda texto, no audio.» | `http://localhost:8790/mesa` (nube: `/mesa?token=…`) |
| **Panel** (computador de Vicente, no se proyecta) | `/demo`: 5 botones grandes, uno por escena, con estado (listo, corriendo, ok, falló) y milisegundos, y «Reiniciar datos». Abajo, los casos sueltos de siempre. | `http://localhost:8790/demo` |
| **Presentación** (otro escritorio) | 15 escenas animadas. Cada una es el plan C de su prueba. | `presentacion/` |

Arranque, 15 minutos antes de subir:

```bash
cd software/agente/servidor
OBRA_DEMO=CCHC npm start          # con las llaves de .env.local: WhatsApp, voz y Gmail reales
# en el panel: «Reiniciar datos» → las 5 escenas en «listo»
```

## Escenas (dentro del pitch, de 1:25 a 4:00)

Regla de 8 segundos: si lo que se dijo no produce nada en pantalla en 8 s, Vicente aprieta el botón de esa escena en
el panel (plan B). Si el botón también falla (queda «✖ falló»), Rodrigo dice la frase de rescate y se pasa a la escena
animada (plan C). La falla no se explica en escena.

> Frase de rescate: «Esto pasa en obra todos los días: por eso Alertín nunca te deja en silencio.»

| Min | Escena | Quién | Frase exacta | Qué se ve en la mesa | Si falla |
|---|---|---|---|---|---|
| 1:25 | (entrada) | Rodrigo | «Martín es maestro en esta obra. Martín, tu radio.» | Franja: «sin tarjeta» · señal «en vivo» | Si la señal dice «sin red»: Vicente recarga la mesa (Cmd+R) |
| 1:30 | **1 · Lámina anotada y plano por WhatsApp** | Vicente (tarjeta de jefe de terreno), luego Martín (tarjeta de maestro) | Vicente: «Alertín, genera una anotación en la lámina S01, en el cruce del eje C con el eje 4, indicando que se actualizaron las medidas.» → Martín: «Alertín, mándame la planta del subterráneo menos uno.» · Rodrigo: «Lámina correcta, revisión vigente y con su fuente. El maestro no subió a la oficina técnica.» | Centro: la S01 con la nube de la anotación («propuesta»), después la planta S01 rev. R03. Cronómetro en verde. Teléfono: llega la imagen | Botón **1**. Si falla: escena animada 7. Plan B de la frase: «el detalle de la losa del piso 8» |
| 2:05 | **2 · Alerta y llamada** | Martín (sin botón, por el canal de prevención), Rodrigo | Martín: «Oye Martín, ¿nos fumamos un pito en la bodega del S-1?» (silencio; suena el teléfono de Rodrigo; altavoz) · Rodrigo: «¿Dónde exactamente?» y «¿Qué hago?» · Rodrigo, al jurado: «Nadie le pidió nada. Alertín escucha los canales que la obra declara, solo para alertar. Y cuando es grave, llama.» | Centro: tarjeta roja 🚨 con el lugar, después 📞 llamada. Cronómetro: reporte → llamada (meta ≤ 5 s) | Botón **2** (vuelve a llamar). Si el teléfono no suena en 10 s: escena animada 9 con su audio |
| 2:45 | **3 · Aprobación y correo al contacto correcto** | Vicente (tarjeta de jefe de terreno) | Vicente: «Sí, confirma lo último.» → «Prepara un correo a Fabián diciéndole que tiene que detener la faena de terminaciones del S-1 hasta recibir la lámina actualizada.» · Rodrigo: «Aprobó con su voz y con su tarjeta. Alertín eligió a Fabián en el directorio de la obra y dejó el borrador: no lo envía. Alertín propone, una persona decide.» | Voz: «Confirmado. Queda registrado y te llega al WhatsApp.» Centro: mensaje del borrador con destinatario y asunto. Gmail (en el teléfono o al lado): el borrador | Botón **3**. Si falla: escena animada 8 |
| 3:15 | **4 · Suplantación negada** | Martín (tarjeta de capataz), luego la tarjeta revocada | Martín, capataz: «Sí, confirma lo último.» → «Eso lo pidió otra tarjeta. Lo confirma jefe de terreno.» · Con la tarjeta revocada: «Alertín, cancela el camión de hormigón.» → rechazada · Rodrigo: «La que niega no es la IA, es el servidor. Sin la tarjeta correcta, Alertín no actúa.» | Pie del centro: «✖ Pasarela: aprobación … con otra tarjeta → denegada». Franja: tarjeta «rechazada» en rojo | Botón **4**. Si falla: escena animada 10 |
| 3:40 | **5 · Parte diario** | Rodrigo (tarjeta de administradora) | «Alertín, mándame el parte diario.» → «Hoy: N consultas, N alertas, N propuestas pendientes. Detalle al WhatsApp.» · Rodrigo: «Todo lo que vieron queda en el parte del día: consultas, alertas y lo que falta aprobar. Sin audio y sin nombres.» | Centro: el parte por WhatsApp (consultas, alertas, propuestas, asistencia de ejemplo en conteo) | Botón **5**. Si falla: se salta, se sigue con la escena 12 del pitch |
| 4:00 | (sigue el pitch) | Rodrigo | Escenas 12 a 15 de `PITCH.md`: cinco preguntas, hecho aquí, piloto, cierre | Mesa queda en el parte | Si vamos atrasados se corta la 11 (ya se cortó: «permisos» se dice en la escena 4) |

Notas de la escena 4: el capataz no puede aprobar lo del jefe de terreno, aunque su tarjeta sea válida; tampoco la
administradora. Solo aprueba la **misma tarjeta** que pidió la propuesta, y solo la última pendiente («confirma lo
último» nunca aprueba a ciegas una más antigua). Aprobar no envía el correo ni escribe en la plataforma de planos.

## Antes de cada ensayo (2 minutos)

- [ ] Panel: **Reiniciar datos** → las 5 escenas en «listo», franja «sin tarjeta».
- [ ] Mesa a pantalla completa (Cmd+Ctrl+F) y QuickTime/scrcpy encima del recuadro 9:16.
- [ ] Teléfono de Rodrigo: volumen al máximo, sin «no molestar».
- [ ] Gmail de la obra: borradores de ensayos anteriores borrados.
- [ ] Tarjetas en orden: jefe de terreno (Vicente) · maestro, capataz, revocada (Martín) · administradora (Rodrigo).
- [ ] Hotspot de respaldo probado.

## Ensayos (6, completos, con cronómetro, sin parar a arreglar)

Se anota el tiempo en el que **termina** cada escena (reloj del pitch) y el del cronómetro de la mesa (reporte → acción).
Lo que falla se anota y se arregla después del ensayo. Meta: escenas 1 a 5 entre 1:25 y 4:00; pitch total ≤ 5:00.

| # | Cuándo | Foco | E1 fin / mesa | E2 fin / mesa | E3 fin / mesa | E4 fin / mesa | E5 fin / mesa | Total | Plan B usados | Qué falló |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Sáb 19, 20:00 | Recorrido completo, con botones del panel si falta el módulo | | | | | | | | |
| 2 | Sáb 19, 21:00 | WhatsApp y correo reales | | | | | | | | |
| 3 | Sáb 19, 22:00 | Llamada real en altavoz | | | | | | | | |
| 4 | Dom 20, temprano | Todo en vivo, con ruido de fondo | | | | | | | | |
| 5 | Dom 20 | Fallo provocado: Vicente corta la red en la escena 1 → plan B y plan C | | | | | | | | |
| 6 | Dom 20, antes de subir | Ensayo general en la sala, con la pantalla real | | | | | | | | |

## Lo que no se dice

Lo mismo que en [`PITCH.md`](PITCH.md#lo-que-no-se-dice). Además: no decir que Alertín «aprueba» ni «envía»;
la persona aprueba y la persona envía.
