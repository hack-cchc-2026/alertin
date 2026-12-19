# Medidas de los componentes del módulo de cintura

Cotas en mm, tal como entran en `generar_modulo.py`. Cada fila dice de dónde sale la medida. Si la doc de Martín
trae la medida, manda la de Martín. Los módulos genéricos varían ±1 mm entre vendedores: **medir con pie de metro
antes de imprimir**, sobre todo el RC522 y el PCM5102.

| Componente | Medida usada (largo × ancho × alto) | Fuente | Confianza |
|---|---|---|---|
| Envolvente (versión de referencia) | 80 × 110 × 32,5 | Martín, 15-dic: «PN532 v5, 80 x 110 x 32,5 mm». Se usa para la versión RC522 porque no hay otra cota publicada | Martín |
| ESP32 del kit (ESP-32 WROOM, USB-C) | 45,6 × 22,9; ~17,3 de alto con pines | Martín, 15-dic: «Medidas 45,6 x 22,9 mm; ~17,3 mm de alto con pines (medido por Martín)» | Medida |
| Módulo ESP32-WROOM-32 sobre la placa | 18 × 25,5 × 3,1 | Hoja de datos de Espressif (ESP32-WROOM-32) | Fabricante |
| Lector RFID RC522 (azul) | 60 × 39 × 1,6 (placa) | Martín, 15-dic: «La carcasa del RC522 supone una placa de 39 x 60 mm». Vendedores: 40 × 60 ([Robotshop](https://www.robotshop.com/uk/mifare-rc522-module-rfid-reader.html), [Joy-it](https://joy-it.net/en/products/SBC-RFID-RC522) 40 × 60 × 8) | Martín (por medir) |
| Micrófono I2S INMP441 (placa) | Ø14 × 1,0 | [Open-Electronics](https://oe2.open-electronics.org/?p=46708): placa redonda Ø14 × 2,2. Otras placas: 15 × 10 × 3 ([Cirkit Designer](https://docs.cirkitdesigner.com/component/ca31f272-5255-4523-86c6-a83d4e98e769/inmp441-i2s-microphone-module)) | Vendedor |
| Cápsula INMP441 | 4,72 × 3,76 × 1,0 | [TDK InvenSense INMP441](https://invensense.tdk.com/digital/inmp441) | Fabricante |
| DAC I2S PCM5102A (GY-PCM5102) | 32 × 20 × 1,6, con jack a bordo (~6 de alto) | [U-Electronics](https://uelectronics.com/producto/pcm5102a-dac-interfaz-i2s-para-reproductor-de-formato-phat/) 30 × 20; [Botland](https://botland.store/withdrawn-products/29246-pcm5102-dac-module-stereo-i2s-5v-with-35mm-audio-output.html) 32 × 17; [Adafruit](https://shop.pimoroni.com/en-us/products/adafruit-pcm5102-i2s-dac-with-line-level-output-112db-snr) 32,5 × 20,3 × 6,2 | Vendedor (varía) |
| Batería LiPo 103450 2.000 mAh | 50 × 34 × 10 (≈38 g) | Martín la compra como «103450» ([MaxElectrónica](https://maxelectronica.cl/fuentes-de-alimentacion/910-bateria-li-po-37v-74wh-2000mah-modelo-103450-con-conector-jst-ph20.html)); medidas en [Ameridroid](https://ameridroid.com/products/3-7v-lipo-rechargeablebattery) ≈10 × 34 × 50; peso en [UFine](https://www.ufinebattery.com/products/chinese-cell-factory-professional-custom-for-li-ion-battery-ufx-103450-37v-2000mah-rechargeable-battery) | Vendedor |
| Cargador TP4056 USB-C con protección | 28 × 17 × 1,6 (placa), ~4,8 con el USB-C | [Easyelecmodule](https://easyelecmodule.com/product/tp4056-1a-lithium-battery-protection-type-c-interface) 28 × 17; [Tinytronics](https://www.tinytronics.nl/en/power/bms-and-chargers/li-ion-and-li-po/with-protection-circuit/tp4056-usb-c-li-ion-charger-1a-with-li-ion-protection-circuit) 29 × 17 × 4 | Vendedor |
| Receptáculo USB-C | 8,94 × 7,35 × 3,26 | Estándar USB Type-C (receptáculo de montaje superficial) | Norma |
| Elevador MT3608 | 36 × 17 × ~6,3 | [Silicon Chip](https://www.siliconchip.com.au/Shop/7/4437) 36 × 17; vendedores 36 × 17 × 6,25 ([Components101](https://components101.com/modules/mt3608-2a-dc-dc-step-up-power-module)) | Vendedor |
| Pulsador táctil | 12 × 12 × 7,3 | Martín, lista de materiales (m7) | Martín |
| LED | Ø3 | Martín, lista de materiales (m8): «LED 3 mm azul y naranjo» | Martín |
| Placa perforada | 71 × 25 × 1,6, paso 2,54 | Cortada de la «placa perforada ~5 x 7 cm» de Martín (m9) | Supuesto |
| Jack 3,5 mm estéreo de panel con tuerca (tipo PJ-392) | rosca M6 × 0,75, cuerpo ~8 × 8 × 10, tuerca ~1,8 | [Tinytronics PJ-392](https://www.tinytronics.nl/shop/en/cables-and-connectors/connectors/audio/audio-jack-3.5mm-female-mount-pj-392) 8 × 8; plano SOFNG (rosca M6 × 0,75) | Vendedor |
| Insertos térmicos M3 | agujero Ø4,0 × 5,7 | Martín, lista (m18: 8 insertos M3); agujero típico para inserto M3 × 5,7 (Ø ext. 4,6-5,0) | Supuesto |
| Tornillos | M3x12 avellanados (tapa) · M3x8 + tuercas M3 (clip) | Martín, paso s8d | Martín |
| Carcasa hembra de cable jumper (Dupont) | 2,5 × 2,5 × 14,5 | Paso 2,54 estándar | Norma |

## Lo que dice el dibujo de Martín y cómo se tradujo

El dibujo SVG del módulo (viewBox 320 × 300, caja de 164 × 226 unidades) tiene la misma proporción que 80 × 110 mm
(0,726 contra 0,727), así que 1 unidad ≈ 0,488 mm.

| En el dibujo | En el modelo |
|---|---|
| Caja gris grafito `#3b4146`, esquinas rx 18 | PETG grafito, radio 8 mm en vista frontal |
| Panel interior `#353a3f` | rebaje de 0,6 mm en el frente, margen de 6,8 mm |
| Dos botones naranjos `#e8711a` arriba | botones CONSULTA (izquierda) y REPORTE (derecha) en la cara superior, x = ±17 mm |
| LED azul `#4fb3e8` y naranjo `#ffb066` entre los botones | LED de 3 mm en la cara superior: naranjo adelante, azul atrás |
| «audífono» a la derecha | jack 3,5 mm de panel en la pared derecha, z = 92,5 mm |
| «USB-C» a la izquierda | ranura del USB-C del TP4056 en la pared izquierda, z = 66 mm |
| Círculo al centro | puerto del micrófono: agujero Ø3 con avellanado Ø8,8, z = 59 mm |
| «QR obra» abajo | bolsillo de 35 × 19,6 × 0,5 mm para la etiqueta de la obra |
| Dos patitas bajo la caja | punta del clip partida en dos patas que asoman 5,9 mm bajo la caja |
