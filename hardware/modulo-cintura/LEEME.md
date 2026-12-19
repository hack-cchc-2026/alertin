# Alertín · módulo de cintura (versión RC522) en 3D

Modelo completo del módulo que va al cinturón, hecho a partir de la doc de Martín del 15-dic
(`hardware/MATERIALES-Y-PINES.md`), del dibujo del módulo que trae esa página y de
`docs/contexto/ORGANIGRAMA-Y-ROLES.md` §6.5 (tarjeta física con el RC522 para la demo del 18). Si algo de acá choca con la
doc de Martín, manda la de Martín.

![Héroe](renders/alertin-modulo-heroe.png)

## Archivos

| Archivo | Qué es |
|---|---|
| `generar_modulo.py` | Script de Blender que arma todo desde cero: piezas, electrónica, STL, GLB, .blend, informe y renders |
| `modulo.blend` | Escena armada (se regenera con el script) |
| `modulo.glb` | Módulo armado, en metros, con Draco (≈ 248 KB) |
| `modulo-explotado.glb` | Mismo módulo con las piezas separadas, sin cables (≈ 183 KB) |
| `stl/alertin-modulo-tapa.stl` | Tapa (frente): micrófono, rótulos, zona NFC, bolsillo QR, 4 jefes con inserto M3 |
| `stl/alertin-modulo-cuerpo.stl` | Cuerpo (laterales y espalda): botones, LED, jack, USB-C, apoyos internos, tuercas del clip |
| `stl/alertin-modulo-clip.stl` | Clip de cinturón (cinturón de hasta 6 mm) |
| `stl/alertin-modulo-boton-consulta.stl` | Botón CONSULTA (un punto táctil) |
| `stl/alertin-modulo-boton-reporte.stl` | Botón REPORTE (dos puntos táctiles, se distingue con guante) |
| `renders/` | Héroe 3/4, frente, explotado con rótulos, en el cinturón e interior con la tapa abierta (1600 × 1100) |
| `informe.json` | Lo que mide el script: volumen y masa de cada pieza, aristas no manifold, choques entre piezas, medidas de la electrónica |
| `MEDIDAS.md` | Medida de cada módulo comercial con su fuente, y cómo se tradujo el dibujo de Martín |

## Las piezas

Son las **5 piezas en PETG** de la lista de Martín (m17): tapa, cuerpo, clip y dos botones.

- **Tapa (frente).** Lleva el micrófono en un bolsillo redondo detrás del agujero de sonido, el lector RC522 con la
  cara lisa contra la pared (guías en L en las 4 esquinas) y la zona NFC marcada alrededor de la etiqueta «QR obra».
  La tarjeta se lee a través de 2,2 mm de PETG. Tiene un labio de 2 mm que entra en el cuerpo y cierra la junta.
  Los 4 insertos térmicos M3 van en sus jefes (paso s8b de Martín).
- **Cuerpo.** Se cierra contra la tapa con 4 tornillos M3x12 avellanados que entran por la espalda y muerden los
  insertos. Adentro: repisa del cargador contra la ranura del USB-C, dos apoyos para la ESP32 parada en columna con
  los pines hacia atrás (cinta doble contacto, paso s8c), apoyos de la placa perforada y dos trampas de tuerca para el clip.
- **Clip.** En U, de 42 mm de ancho y 3,2 mm de grosor, con resalte para sujetar el cinturón y la punta abierta. Se
  atornilla al cuerpo con 2 M3x8 avellanados y tuercas (paso s8d); los agujeros de la lengüeta dejan pasar el destornillador.
- **Botones.** Tapas naranjas que pasan por la cara superior y apoyan sobre los pulsadores 12 × 12 × 7,3 de la placa
  perforada. Un ala por dentro evita que se salgan.

Electrónica modelada a escala: ESP32 del kit (45,6 × 22,9), RC522 (60 × 39), INMP441, PCM5102 colgando bajo la placa
de interfaz, LiPo 103450 con espuma contra la espalda, TP4056 USB-C, MT3608 pegado a la batería, placa perforada con
2 pulsadores, 2 LED de 3 mm y resistencias de 330 Ω, jack de panel con tuerca, tornillería y cableado simplificado.

## Cómo imprimir

Material **PETG** (Martín, m20b), boquilla 0,4, capa 0,2, 4 perímetros (las paredes de 2,2 mm quedan macizas),
20 % de relleno, sin soportes salvo donde se indica. Primero el clip, como prueba de medidas y material (paso s0c).

| Pieza | Orientación (el STL ya viene así) | Masa maciza | Tiempo estimado |
|---|---|---|---|
| Clip | De costado, con el perfil en U sobre la cama: las capas siguen la curva y no se abre por la capa. Con borde (brim) de 5 mm | 32,6 g | ~2,5 h |
| Tapa | Cara frontal sobre la cama (el frente queda liso; los rótulos y la zona NFC salen nítidos en las primeras capas) | 29,2 g | ~2,5 h |
| Cuerpo | Espalda sobre la cama, abierto hacia arriba. La ranura del USB-C y el agujero del jack son horizontales y puentean solos | 49,5 g | ~4 h |
| Botón CONSULTA y REPORTE | Ala sobre la cama, punto táctil arriba | 3,9 g c/u | ~0,4 h c/u |

Total ≈ 119 g macizo, unos 100 a 110 g impresos (Martín estima 90 a 110 g) y **~10 h de impresora**. Los tiempos
son estimados a ~12 g/h; el laminador del laboratorio da el número real. Con la electrónica (≈ 88 g: batería 38 g,
ESP32, lector, placas, tornillería y cables) el módulo queda en **~195 g**, en línea con los ~198 g de Martín.

Holguras FDM ya incluidas: 0,2 mm por lado en el labio de la tapa · 0,3 mm por lado en los botones (agujero
20,6 × 12,6 para botón de 20 × 12) · LED Ø3,2 para LED de 3 mm · jack Ø6,2 para rosca M6 · USB-C 9,8 × 4,0 para un
receptáculo de 8,94 × 3,26, con rebaje exterior de 13 × 7,2 × 1 para que entre la funda del enchufe · paso de
tornillo Ø3,4 · inserto Ø4,0 × 5,7 · tuerca en hexágono de 5,8 entre caras para tuerca M3 de 5,5.

Montaje (resumen de la etapa 8 de Martín): insertos en la tapa a ~220 °C · lector y micrófono en la tapa · ESP32,
batería, cargador, elevador, placa perforada con el DAC y jack con su tuerca en el cuerpo · tuercas del clip en sus
trampas · cerrar con los 4 M3x12 · atornillar el clip. Probar que el RC522 lea la tarjeta con la caja cerrada.

## Cómo regenerar

Desde la raíz del repo, con Blender 4.2 LTS (el del Mac):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
  -P conocimiento/hardware/modulo-cintura/generar_modulo.py -- --muestras=128
```

- `--sin-render`: solo geometría, STL, GLB, .blend e informe (≈ 6 s).
- `--solo=heroe,frente,interior,cinturon,explotado`: solo esos renders (Cycles con GPU Metal, ≈ 2 min los cinco a 128 muestras en un M4).
- Las cotas viven en el diccionario `P` al inicio del script y en cada función de componente. Si al medir el RC522
  sale distinto de 60 × 39, se cambian `rx0, rx1, rz0, rz1` en `carcasa()` y en `rc522()`.
- El script avisa en `informe.json` si una pieza deja de ser manifold o si dos piezas chocan sin estar previsto.

## Supuestos (donde la doc de Martín no da la medida)

1. **Envolvente.** La versión RC522 usa la envolvente publicada de la v5 (80 × 110 × 32,5); Martín no publicó otra.
2. **Qué es «tapa».** La tapa es el frente: ahí van el bolsillo del micrófono y los insertos (pasos s8b, s8c), y el
   lector «con la cara lisa contra la tapa» (s8f) lee la tarjeta por delante. La espalda es parte del cuerpo y lleva el clip.
3. **Lector acostado, no parado.** Martín dice «el RC522 parado al lado del USB-C, antena abajo». Parado
   (60 de alto) choca con el micrófono del centro del dibujo, así que va acostado en la mitad baja, detrás de la
   etiqueta QR, con los pines en el borde derecho. La zona NFC queda marcada justo ahí.
4. **Micrófono a 59 mm del suelo**, 2,7 mm más arriba que en el dibujo, para que su bolsillo no toque el lector.
5. **ESP32 parada en columna**, a la derecha y bajo el jack, con el módulo hacia el frente y los pines y jumpers
   hacia atrás. Con los jumpers (carcasa de 14,5 mm) ocupa casi todo el fondo: si no cabe, cortar los jumpers y soldar.
6. **DAC colgando bajo la placa de interfaz** («DAC en la placa de interfaz», s8c), con el audífono en el **jack de
   panel** de la pared derecha (s7c: salida del DAC con 220 Ω a punta y anillo, cuerpo a GND).
7. **LED en la cara superior**, naranjo adelante y azul atrás, leyendo el dibujo como una vista frontal en perspectiva.
8. **Botones a ±17 mm** del centro (el dibujo da ±18,5): así el ala no toca las columnas de los tornillos.
9. **RC522 de 60 × 39**, la cota que supone Martín; hay que medir la del profe antes de imprimir.
10. **Medidas de módulos genéricos** (INMP441, PCM5102, TP4056, MT3608, jack) tomadas de vendedores, con fuente en
    `MEDIDAS.md`. Varían ±1 mm.
11. **Sin interruptor**, como dice Martín: para apagar se desenchufa el JST de la batería por dentro.
12. **Sin prensaestopas PG7 ni conector GX12**: el cable a la radio HX210 es opcional y no entra en esta versión.
13. **La etiqueta «QR obra» del render es un relleno**, no un QR válido: cada obra pega el suyo.
14. **Cableado simplificado**: muestra qué va con qué, no el largo real de cada cable.
