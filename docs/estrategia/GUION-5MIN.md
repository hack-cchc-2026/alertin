# Guion de 5 minutos · demo en vivo

Versión 19-dic-2026, tarde. Ordena el pitch ([`PITCH.md`](PITCH.md)) alrededor de las **5 escenas** que corren en vivo
desde el servidor del agente. Si este guion choca con `PITCH.md` en una frase, manda la de `PITCH.md`. Si choca en el
orden de la demo, manda este.

## Dónde está el control

No se proyecta ninguna pantalla de control: la demo es la radio y el módulo funcionando en vivo. Si algo falla, Vicente
usa el **control remoto**, que es una pestaña de la página del firmware (mismo servidor del agente, en su notebook):

- **Dónde:** `http://localhost:8790/firmware#control` (en la nube, `/firmware?token=…#control`), pestaña «Control remoto».
- **Qué tiene:** un botón por escena con su estado (listo, corriendo, ok, falló) y los milisegundos, la frase que simula y
  lo que respondió Alertín; «Asistencia (extra)» como opción; «Reiniciar datos».
- **Qué falló:**
  - *La radio entera:* se aprieta la escena; Alertín hace la acción (WhatsApp, llamada, borrador) y la respuesta se ve en
    la pestaña y suena por el parlante del notebook.
  - *Solo la entrada (la salida del módulo funciona):* **pendiente.** Hoy el módulo solo recibe audio como respuesta a su
    propia consulta; para que el servidor le mande la frase, el firmware tiene que pedirle al servidor si hay algo para él.
    Mientras tanto se usa el modo anterior.

Antes de subir:

```bash
cd software/agente/servidor
OBRA_DEMO=CCHC npm start          # con las llaves de .env.local: WhatsApp, voz y Gmail reales
# en /firmware › Control remoto: «Reiniciar datos» → escenas en «listo»
```

## Escenas (dentro del pitch, de 1:25 a 4:00)

Regla de 8 segundos: si lo que se dijo no produce nada en pantalla en 8 s, Vicente aprieta el botón de esa escena en
el control remoto (plan B). Si el botón también falla (queda «✖ falló»), Rodrigo dice la frase de rescate y se pasa a la escena
animada (plan C). La falla no se explica en escena.

> Frase de rescate: «Esto pasa en obra todos los días: por eso Alertín nunca te deja en silencio.»

| Min | Escena | Quién | Frase exacta | Qué ve el jurado | Si falla |
|---|---|---|---|---|---|
| 1:25 | (entrada) | Rodrigo | «Yo soy el administrador de esta obra; Martín es el jefe de terreno. Martín, tu radio.» | Martín con la radio y el módulo | Si el módulo no conecta: Vicente tiene abierto el control remoto |
| 1:30 | **1 · Lámina anotada y plano por WhatsApp** | Martín (su tarjeta de jefe de terreno), luego Vicente (tarjeta de la maestra, Rosa Díaz, ficticia) | Martín: «Alertín, genera una anotación en la lámina S01, en el cruce del eje C con el eje 4, indicando que se actualizaron las medidas.» → Vicente: «Alertín, mándame la planta del subterráneo menos uno.» · Rodrigo: «Lámina correcta, revisión vigente y con su fuente. El maestro no subió a la oficina técnica.» | El teléfono recibe por WhatsApp la S01 anotada («propuesta») y la planta S01 rev. R03; el módulo lo dice por voz | Botón **1**. Si falla: escena animada 7. Plan B de la frase: «el detalle de la losa del piso 8» |
| 2:05 | **2 · Alerta y llamada** | Vicente (sin botón, por el canal de prevención), Rodrigo | Vicente: «Oye Martín, ¿nos fumamos un pito en la bodega del S-1?» (silencio; suena el teléfono de Rodrigo; altavoz) · Rodrigo: «¿Dónde exactamente?» y «¿Qué hago?» · Rodrigo, al jurado: «Nadie le pidió nada. Alertín escucha los canales que la obra declara, solo para alertar. Y cuando es grave, llama.» | Suena el teléfono de Rodrigo (meta ≤ 5 s desde la frase) y la llamada conversa en altavoz | Botón **2** (vuelve a llamar). Si el teléfono no suena en 10 s: escena animada 9 con su audio |
| 2:45 | **3 · Aprobación y correo al contacto correcto** | Martín (la misma tarjeta de jefe de terreno de la escena 1) | Martín: «Sí, confirma lo último.» → «Prepara un correo a Fabián diciéndole que tiene que detener la faena de terminaciones del S-1 hasta recibir la lámina actualizada.» · Rodrigo: «Aprobó con su voz y con su tarjeta. Alertín eligió a Fabián en el directorio de la obra y dejó el borrador: no lo envía. Alertín propone, una persona decide.» | El módulo dice «Confirmado. Queda registrado y te llega al WhatsApp.»; el borrador para Fabián aparece en Gmail, sin enviar | Botón **3**. Si falla: escena animada 8 |
| 3:15 | **4 · Traducción** | (la define la otra terminal) | (frase por definir) | — | Botón **4** del control remoto, cuando exista el caso. Hoy aparece «pendiente» |
| 3:40 | **5 · Parte diario** | Rodrigo (su tarjeta de administrador de obra) | «Alertín, mándame el parte diario.» → «Hoy: N consultas, N alertas, N propuestas pendientes. Detalle al WhatsApp.» · Rodrigo: «Todo lo que vieron queda en el parte del día: consultas, alertas y lo que falta aprobar. Sin audio y sin nombres.» | Llega el parte por WhatsApp (consultas, alertas, propuestas, asistencia de ejemplo en conteo) | Botón **5**. Si falla: se salta, se sigue con la escena 12 del pitch |
| 4:00 | (sigue el pitch) | Rodrigo | Escenas 12 a 15 de `PITCH.md`: cinco preguntas, hecho aquí, piloto, cierre | — | Si vamos atrasados se corta la 11 («permisos» ya se mostró en la escena 3: solo la misma tarjeta aprueba) |

La suplantación (otra tarjeta intenta aprobar, tarjeta revocada) salió del guion el 20-dic; sus casos siguen en el
panel `/demo` por si el jurado pregunta. La **asistencia** («¿A qué hora llegó Pedro Soto?») queda como extra en el control
remoto: no es parte del recorrido.

## Antes de cada ensayo (2 minutos)

- [ ] Control remoto (`/firmware#control`): **Reiniciar datos** → escenas en «listo».
- [ ] Teléfono de Rodrigo: volumen al máximo, sin «no molestar».
- [ ] Gmail de la obra: borradores de ensayos anteriores borrados.
- [ ] Tarjetas en orden: jefe de terreno (Martín) · maestra Rosa Díaz, ficticia (Vicente) · administrador de obra (Rodrigo).
- [ ] Hotspot de respaldo probado.

## Ensayos (6, completos, con cronómetro, sin parar a arreglar)

Se anota el tiempo en el que **termina** cada escena (reloj del pitch) y los milisegundos que muestra el control remoto si se usó.
Lo que falla se anota y se arregla después del ensayo. Meta: escenas 1 a 5 entre 1:25 y 4:00; pitch total ≤ 5:00.

| # | Cuándo | Foco | E1 fin | E2 fin | E3 fin | E4 fin | E5 fin | Total | Plan B usados | Qué falló |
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
