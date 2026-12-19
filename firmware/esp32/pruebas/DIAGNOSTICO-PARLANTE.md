# Diagnóstico: el parlante suena a ruido

Guía para encontrar qué falla en la cadena **ESP32 → UDA1334A → HW-104 (PAM8403) → parlante 8 Ω**. Se avanza en orden y se
anota qué se oyó en cada paso. El programa es [`prueba_grabar_reproducir.cpp`](prueba_grabar_reproducir.cpp) (ver [`LEEME.md`](LEEME.md)).

## Qué sabemos (19-dic)

- Con la prueba de audio, el parlante sonó «como descompuesto» y se desconectó.
- En las fases en que el DAC recibía **silencio digital**, el micrófono midió entre -14 y -37 dBFS. Con un parlante callado
  habría medido cerca de -85. El nivel de continua (DC) además saltaba entre -57.000 y +285.000 cuentas. Es lo que se mediría
  con mucho ruido de baja frecuencia saliendo del parlante.
- Al desconectar el parlante, la placa **dejó de aparecer por USB** en el notebook. Causa sin confirmar: puede ser que se
  desenchufó o que el puerto cortó por consumo.
- Sí funciona: el reloj I2S compartido (sin errores en 3 ciclos), el micrófono captando voz, y el parlante emitiendo un tono
  que el micrófono detectó 46 a 59 dB sobre el silencio.

## Reglas durante las pruebas

1. **Todo el cableado con la placa sin energía.**
2. Volumen del programa en 25 % o menos. Si el HW-104 tiene perilla de volumen, parte en el mínimo.
3. Si el sonido es feo, **desconecta el parlante** antes de seguir buscando. Un amplificador inestable puede dañar el parlante o el módulo.
4. No mezcles dos fuentes de 5 V en el mismo punto. Una fuente externa para el HW-104 solo comparte **GND** con la ESP32.

## Paso 0 · Con el tester, sin energía

| Medir | Debe dar |
|---|---|
| **L− del HW-104 contra GND** | Abierto (sin continuidad). El plano dice «no unir L− con GND» |
| L+ del HW-104 contra GND | Abierto |
| Entre los dos terminales del parlante | Unos 6 a 8 Ω |
| 5V+ contra G del HW-104 | Sin cortocircuito (varios kΩ o más) |
| GND de la ESP32, GND del UDA1334A y G del HW-104 | Continuidad entre los tres (masa común) |

Anota además: de dónde sale el 5 V del HW-104 y del UDA1334A (¿pin VIN de la ESP32?), y a qué puerto USB va la placa.

## Paso 1 · El amplificador solo

1. Desconecta los tres cables de audio entre el UDA1334A y el HW-104 (L, GND y R).
2. En el HW-104, une su entrada **L con su G** con un cable corto. El parlante sigue conectado a L+ y L−.
3. Energiza por USB.

**Debe quedar en silencio**, o con un siseo muy leve.
- **Ruido, zumbido, chillido o «pum-pum-pum»:** el problema es la alimentación, el amplificador o el cableado del parlante, no el audio digital. Ve a *Alimentación*.
- **Silencio:** sigue al paso 2.

## Paso 2 · El DAC sin reloj

Reconecta los cables de audio. Con `prueba_grabar_reproducir`, envía **`x`** (detiene el I2S) y escucha.
- Ruido solo ahora: el UDA1334A o su entrada flotan sin reloj. Revisa que GND y L estén firmes.
- Silencio: sigue.

## Paso 3 · Reloj con silencio digital

Envía **`i`**. El monitor imprime `reposo: …` cada segundo. Escucha el parlante.
- **Silencio:** bien.
- **Aparece zumbido o siseo al arrancar el reloj:** el BCLK (~1 MHz) se acopla a la señal analógica. Acorta los cables I2S,
  sepáralos de los de audio, trenza el cable L con su G y deja la masa común lo más corta posible.

## Paso 4 · Tono a volumen bajo

Envía **`-`** hasta 10 % y luego **`t`**.
- **Tono limpio que se ensucia al subir el volumen:** la alimentación cae con la corriente del amplificador. Ve a *Alimentación*.
- **Ya sucio a volumen bajo:** apunta a masa o a la señal. Anota cómo suena (áspero, con zumbido, entrecortado) y avísame.

## Paso 5 · Micrófono, con el parlante desconectado

Mira la línea `reposo:` en una sala callada.
- **Bajo -60 dBFS (lo normal es -85 a -70):** el micrófono está bien.
- **Mucho más alto con el parlante desconectado:** el problema está en el micrófono: cable de datos largo, 3V3 ruidoso,
  L/R sin firme a GND, o BCLK y WS cruzados.
- Aplaude: el nivel debe subir al menos 20 dB.

## Paso 6 · Grabar y reproducir

Con el parlante a más de 30 cm del micrófono: **`g`**, habla 4 s y compara. El mensaje `Grabado: pico …` debe dar entre -25 y -6 dBFS.
Más bajo: acércate; si dice «saturó»: aléjate.

## Alimentación (si falla el paso 1 o el ruido cambia con el volumen)

El PAM8403 puede pedir cerca de 1 A en picos. Un puerto USB 2.0 da 500 mA y la ESP32 ya usa 150 a 250 mA. Síntomas: ruido que
empeora al subir el volumen, reinicios y el USB que se cae.

1. Prueba otro puerto USB, un hub con alimentación o un cargador de 5 V 2 A para el HW-104, con **GND común** con la ESP32.
2. Capacitor electrolítico de 470 a 1000 µF entre 5V+ y G del HW-104, pegado al módulo y con la polaridad correcta.
3. Volumen del programa en 40 % o menos.
4. Cambia el módulo HW-104 por otro si hay: un PAM8403 con el chip dañado también chilla.

## Síntomas y causa probable

| Se oye | Causa probable |
|---|---|
| Ruido ya en el paso 1 | Alimentación, parlante mal cableado o amplificador dañado |
| «Pum-pum-pum» grave | Alimentación insuficiente (el amplificador oscila) |
| Zumbido parejo de 50 Hz | Bucle de masa o masa común mal hecha |
| Siseo que aparece al arrancar el reloj | Acople del BCLK a los cables de audio |
| Distorsión solo a volumen alto | Fuente que se hunde o parlante mal conectado |
| Silencio total | Falta 5 V en el HW-104 o el UDA1334A, o L− y L+ sin conectar |

## Qué mandarme

Para cada paso: qué se oyó. Además, las líneas `reposo:` del paso 5, una foto del cableado del UDA1334A y del HW-104
y cómo se alimenta cada uno.
