# 09 · Ojos y conexión para una obra: dispositivos, conectividad y presupuesto (torre de 22 pisos)

Área: hardware y conectividad · Fecha: 2026-11-27 · Autor: investigación de hardware asistida por IA · Pedido por: Rodrigo ·
Confianza: media-baja en precios (la mayoría son de lista internacional o snippets de tiendas chilenas; los planes de
datos empresa no se pudieron leer y van [I]); media en la arquitectura y en los volúmenes de datos (cálculo propio
sobre parámetros de guías de proveedor).

Convención: [V] leído en la fuente con fecha · [V snippet] leído solo en el resumen del buscador · [I] estimado,
inferido o práctica de obra · «(vendedor)» = cifra del propio fabricante. Tipo de cambio de trabajo: **USD 1 = CLP 950
[I]**, UF 27-nov-2026 = **$41.419,22** [V, SII, en `fichas/industria-chile/costos-construccion-indices.md`]. Importación
puesta en Chile = precio de lista × **1,35** (envío + IVA 19 % + arancel) [I]. Ningún precio de este documento sale a un
cliente sin reconfirmar el día de la cotización; el precio de un eventual servicio lo fija el equipo.

---

## 0. Resumen en 6 líneas

| Concepto | Monto | Base |
|---|---|---|
| **CAPEX dispositivos** (kit completo, reutilizable en la próxima obra salvo sondas y montajes) | **≈ CLP 12 M** (≈ USD 12.600); **CLP 16 M** si se pagan 2 curvas de madurez de laboratorio | §3.1 |
| **OPEX mensual pico** (meses 14-18: obra gruesa arriba + 5-8 pisos en terminaciones) | **≈ CLP 1,4 M/mes** (≈ CLP 1,0 M si la obra pone a quien camina con la 360) | §3.2 |
| **OPEX total** (32 meses) | **≈ CLP 30 M** | §3.2 |
| **Total proyecto** | **≈ CLP 42-46 M** (≈ 1.000-1.100 UF) | §3.3 |
| **Como % del costo de obra** (≈ 750.000 UF [I]) | **≈ 0,14-0,15 %** (rango 0,1-0,22 % según UF/m²) | §3.4 |
| Lo caro | personas que capturan, IA y mantención; **los datos móviles son < 5 % del OPEX** | §2.4 |

Fuera de este presupuesto: margen y licencia de software (precio por definir), instrumentación geotécnica del
especialista (inclinómetros, prismas, sismógrafos de vibración: ver `fichas/ciencia/monitoreo-salud-estructural-sensores-obra.md`),
asistencia legal DT y cualquier sistema certificado de anticolisión de grúas.

---

## 1. Caso tipo y calendario

| Parámetro | Valor | Marca |
|---|---|---|
| Planta tipo | 12 deptos × ~55 m² útiles + circulación y comunes ≈ **800 m²/planta** | [I] |
| Sobre rasante | 22 pisos × 800 m² ≈ **17.600 m²** | [I] |
| Subterráneos | 5 × ~1.400 m² ≈ **7.000 m²** | [I] |
| Total edificado | **≈ 24.600 m²** | [I] |
| Ciclo de piso | 5-7 días hábiles con moldaje de muros y losa por separado | [I, `oficio/secuencia-edificio-hormigon.md` §2] |
| Plazo total | 32 meses (rango de la ficha para 25-35 pisos con 3-5 subterráneos: 30-40 meses) | [I, `proyectos/edificacion-altura.md`] |

| Etapa | Meses | Duración | Qué se mira |
|---|---|---|---|
| **E1 · Excavación, socalzado, fundaciones y 5 subterráneos** | 1-11 | 11 m | perímetro, vecinos, excavación, grúa desde ~mes 5, hormigón de subterráneos |
| **E2 · Obra gruesa piso 1 a 22** | 12-18 | 7 m | 22 × 6 días hábiles ≈ 6,5 meses; grúa, losas, madurez |
| **E3 · Terminaciones e instalaciones** | 14-28 | 15 m (5 en paralelo con E2) | arrancan cuando la estructura va en piso ~5; van ~4 pisos detrás; luego 10 meses solas; grúa desmontada ~mes 20 |
| **E4 · Entrega y recepción** | 29-32 | 4 m | recorrido completo, observaciones, postventa |

**Pisos activos en terminaciones**: suben de 1 (mes 14) a ~5 (mes 18, estructura en cubierta) y llegan a **~8 frentes
simultáneos** (húmedas, secas, instalaciones, pintura) entre los meses 18 y 24 [I]. Ese número es el que escala el OPEX.

---

## 2. Arquitectura por dispositivo

### 2.0 Esquema

```
 Grúa (pluma y carro)          Pisos en terminaciones         Losas recién hormigonadas      Bodega
 cámara cenital + cámara       Insta360 en casco (2-3/sem)    sondas de temperatura         2 cámaras + ArUco
 de carro, solar + batería     WhatsApp de la obra            → nodo LoRaWAN                celdas de carga → LoRa/WiFi
        │ enlace WiFi punto a punto       │ sube al volver a la oficina      │ AU915                │
        └──────────────► GATEWAY DE BORDE en la oficina de faena ◄──────────┴───────────────────────┘
                         Jetson Orin Nano Super + NVMe + UPS + gateway LoRaWAN + router 4G/5G + fibra
                         (detecta en local, decide qué es alerta, guarda y sube en ráfaga)
                                        │ alertas al instante (KB) · imágenes en ráfaga (GB)
                                        ▼
                                 Nube de Alertín   (WhatsApp, avance contra BIM)
```

Regla de diseño: **lo que tiene que ser tiempo real se calcula en el borde**; a internet solo sube el aviso (kilobytes).
El volumen grande (fotos, 360) viaja en ráfaga y no compite con las alertas.

### 2.1 (a) Cámara bajo la grúa: obra gruesa y riesgos

Dos cámaras con dos preguntas distintas (research 02 §3 ya separa «cámara de gancho» de «cámara de avance»):

| Cámara | Dónde | Para qué | Tiempo |
|---|---|---|---|
| **A · Cenital de avance** | en la pluma, a media distancia, mirando hacia abajo | % de losa con moldaje / fierro / hormigonada vs planta BIM del nivel, foto cada 15 min de día, mosaico cuando la pluma barre | ráfaga |
| **B · Cámara de carro** | en el carro, sigue al gancho | personas bajo carga suspendida, persona en radio de giro con carga, borde de losa sin baranda con persona cerca | tiempo real en el borde |

| Ítem | Precio | Fuente |
|---|---|---|
| 2 × cámara 4K PoE con zoom 5× (Reolink RLC-811A) | USD 110-183 c/u → ≈ CLP 180.000 c/u puesta en Chile | [V] research 02 §3.3 (ameridroid, newegg) |
| Energía autónoma: panel 60-100 W + LiFePO4 40-60 Ah + controlador + switch PoE 12 V + caja IP65 | USD 300-700 por punto → tomo USD 500 ≈ CLP 640.000 | [I] research 02 §3.3, sin fuente |
| Enlace WiFi punto a punto grúa → oficina (par de antenas exteriores 5 GHz) | ≈ CLP 190.000 | [I] |
| Abrazaderas de acero inoxidable + cable de seguridad secundario por equipo | ≈ CLP 150.000 | [I] |
| Montaje y desmontaje por la empresa de la grúa (2 intervenciones) | ≈ CLP 300.000-600.000 | [I] |
| **Subtotal grúa** | **≈ CLP 2,0 M** | [I] |
| Referencia comercial: time-lapse OxBlue solar 4G | USD 200-900/mes por cámara | [V] oxblue.com (vendedor) |

- **Datos**: A = 48 fotos/día × 3 MB ≈ 4,5 GB/mes; B = video al borde por el enlace local (no usa internet), suben solo
  clips de evento de 10 s (~5 MB × ~20/día ≈ 3 GB/mes) [I, cálculo].
- **Energía**: cada cámara ~6-10 W; con solar no se toca el tablero de la grúa. Conectarse a la energía de la grúa es
  más barato pero exige permiso escrito del dueño y un instalador eléctrico autorizado SEC.
- **Quién instala**: **solo el personal de la empresa de la grúa** (montador o mantenedor), con la grúa detenida, en una
  mantención programada o en el montaje, con arnés y procedimiento de trabajo en altura. el equipo entrega el kit armado y
  probado en tierra; nunca sube. Nada se conecta al limitador de carga, al anemómetro ni al control de la grúa
  (`fichas/oficio/grua-torre-regulacion-operacion.md`).
- **Límite honesto**: la detección de personas o EPP rinde 92 % en su propio set y cae a 67 % fuera de él (research 02
  §2, PPE-YOLO). La alerta B es un **aviso complementario**; no reemplaza al rigger, al señalero ni a la zona de exclusión.

### 2.2 (b) Interiores en terminaciones: tres opciones

| Opción | CAPEX | Cobertura | Repetible para medir avance | Datos | Veredicto |
|---|---|---|---|---|---|
| **Cámaras fijas por piso** | ~5 cámaras por piso para ver 12 deptos × 8 pisos activos = 40 cámaras, que se mudan cada semana | baja: ve pasillo, no el interior de los deptos | sí, pero de un solo punto | alto | **No** (solo 1 cámara en acceso o montacarga si se quiere logística) |
| **360° en casco** (Insta360 X4, 8K) | **CLP 499.990** c/u [V snippet, Paris.cl, nov-2026]; 2 unidades (1 + repuesto) + casco, baterías, microSD ≈ **CLP 1,2 M** | alta: todo el piso en ~2 videos de ≤ 9 min | sí, con ruta fija (guías HoloBuilder/Multivista/Cintoo) | ver abajo | **Sí, base del avance de terminaciones** |
| **Teléfonos por WhatsApp** | CLP 0 | la que el equipo quiera | no: cada foto es de otro ángulo; WhatsApp borra el EXIF | ~0,5 MB por foto | **Sí, para incidencias y parte diario**, no para medir |

Protocolo de captura (de `fichas/ciencia/captura-360-protocolo-obra.md`): obra gruesa 1 vez por semana, terminaciones 2-3
por semana, **siempre antes de cerrar cielo o tabique**, un video por piso o sector, ≤ 9-10 min, 2-3 km/h, buena luz.

- **Datos del 360**: a 5,7K y 60 Mbps (guía Cintoo, vendedor) un video de 9 min pesa ~4 GB; un piso de 12 deptos son 2
  videos ≈ 8 GB en bruto. **No se sube el video**: el borde extrae cuadros (~600 cuadros × 2 MB ≈ 1,2 GB por
  piso-captura), difumina caras antes de guardar y borra el original [I, cálculo]. Con 8 pisos × 2,5 capturas × 4,3
  semanas ≈ **100 GB/mes** en el pico. Bajando a 4K ≈ 40 GB/mes.
- **Energía**: la cámara se carga en la oficina; cada batería da ~1 h de 360 [I].
- **Quién la usa**: una persona de la obra (ayudante de oficina técnica o encargado BIM). Tiempo: ~25 min por piso ×
  8 pisos × 2,5 vueltas ≈ **9 h/semana ≈ 0,25 jornada** [I]. Es el costo escondido del 360 y va en el OPEX.

### 2.3 (c) Temperatura y madurez del hormigón

| Opción | Precio | Para 28 niveles × 5 sondas = 140 puntos | Fuente |
|---|---|---|---|
| Comercial (Giatec SmartRock, inalámbrico, desechable) | ≈ USD 308/sensor (pack de 10 a USD 3.079,80 en un revendedor) | ≈ USD 43.000 ≈ **CLP 41 M** | [V snippet] certifiedmtp.com, nov-2026; Giatec cotiza a pedido |
| Ficha de sensores (rango genérico) | USD 50-150 por sensor desechable | CLP 9-27 M | [I] `monitoreo-salud-estructural` |
| **Hecho por el equipo**: sonda de temperatura sumergible (termistor o DS18B20, se pierde en la losa) + **nodo LoRaWAN reutilizable** (ESP32/RAK + 2 pilas AA) | sonda ~USD 5; nodo ~USD 60 | 140 sondas + 6 nodos ≈ **CLP 1,4 M** | [I] |

- **Lo que el sensor no hace solo**: la madurez estima resistencia **solo con la curva resistencia-madurez de esa mezcla**,
  con registrador verificado ±1 °C a 3 temperaturas y curva nueva si cambia cemento, árido, aditivo o la razón a/c en
  más de 0,05 [V, TxDOT Tex-426-A, en la ficha]. Curva de laboratorio: ≈ CLP 2 M por mezcla [I] × 2 mezclas (fundación
  y losas) = CLP 4 M opcional. **El descimbre lo autoriza el calculista**, Alertín informa.
- **Datos**: 1 lectura cada 15 min × ~20 bytes: despreciable. **Energía**: pilas AA, 1-2 años [I]. **Quién instala**: el
  jefe de obra amarra la sonda a la enfierradura antes de hormigonar; el equipo deja el instructivo y pareo del nodo.
- Alerta útil en casi tiempo real (15 min): **temperatura bajo 5 °C en las primeras 72 h** (helada en invierno de
  Santiago) o gradiente excesivo en losas gruesas [I].

### 2.4 (d) El «LiDAR de 40-50 mil pesos»: qué es y qué mide de verdad

CLP 40.000-50.000 ≈ USD 42-53. A ese precio el candidato es un **telémetro láser de un solo punto** (Benewake
**TF-Luna**, USD 30-40 de lista, o **TFmini-S/Plus**, ~USD 40-55) [V snippet, robotshop.com / waveshare.com, nov-2026].

| Sensor | Precio | Qué mide | Alcance | Sirve en obra para |
|---|---|---|---|---|
| **TF-Luna / TFmini** (ToF de 1 punto) | USD 30-55 (≈ CLP 40-70 mil puesto) | **una distancia** en una línea, ~100 veces por segundo | 0,2-8 m (Luna), 0,1-12 m (TFmini); exactitud de centímetros, empeora con sol directo [I, ficha de fabricante no releída hoy] | nivel de un acopio o silo, contar pasadas por una puerta de bodega, distancia a un camión en un andén |
| **RPLIDAR C1** (2D, gira 360°) | **CLP 120.000** en Falabella [V snippet, nov-2026]; USD 69-80 internacional [V snippet] | un **corte horizontal** del entorno (una línea de puntos a la altura del sensor) | ~12 m | investigación: «¿hay tabique en este eje?» con SLAM, no listo para obra |
| LiDAR del iPhone/iPad Pro | el teléfono | nube de puntos 3D de corto alcance | ~5 m [I] | levantar un depto puntual, no el avance semanal |
| Escáner láser terrestre | USD 20.000+ [I] | nube 3D precisa | decenas de m | control geométrico del especialista |

**Veredicto:** el sensor de 40-50 mil **no da una nube de puntos, no mide avance y no sirve bajo la grúa** (la losa queda
a 30-80 m y su alcance es 8-12 m). Se compra solo para casos de una distancia (acopios, puerta de bodega). Para avance:
cámara cenital + 360 contra BIM. Explorable: RPLIDAR C1 en un trípode de piso, como prueba de laboratorio.

### 2.5 (e) Gateway de borde y red

| Ítem | Precio | Fuente |
|---|---|---|
| NVIDIA Jetson Orin Nano Super Dev Kit | USD 249 lista; sin stock visto en Chile; puesto ≈ USD 350-450 → **CLP 380.000** | [V snippet] nvidia.com; [I] puesto, `hack-prep/DEMO-BODEGA.md` |
| Alternativa: Raspberry Pi 5 8 GB + AI HAT+ 2 | CLP 308.990 [V snippet, Falabella] + USD 200 [V, raspberrypi.com] | research 02 §3.3 |
| NVMe 1 TB + caja ventilada + UPS | ≈ CLP 260.000 | [I] |
| Gateway LoRaWAN AU915 (RAK WisGate Edge Lite 2, RAK7268V2) | USD 154-247 → **≈ CLP 250.000** | [V snippet] store.rakwireless.com, nov-2026 |
| Router industrial 4G/5G con SIM | CLP 200.000-400.000 | [I] |
| Switch PoE 8 puertas | CLP 120.000 | [I] |
| **Malla WiFi que sube por los pisos**: ~8 puntos de acceso exteriores en el núcleo de escaleras, uno cada 3 pisos, que se mueven con los frentes | ~CLP 120.000 c/u → CLP 960.000 + cables/extensores CLP 300.000 | [I] |
| **Subtotal borde y red** | **≈ CLP 2,8 M** | |

- **Energía**: Jetson ~15-25 W; todo el rack < 100 W, desde el empalme provisorio de faena con UPS.
- **Quién instala**: el equipo configura y deja funcionando el rack en la oficina; el tendido eléctrico y los enchufes nuevos los
  hace el **eléctrico de la obra (instalador autorizado SEC)**. Los AP de la malla los mueve la obra con instructivo.
- **LoRaWAN en un edificio de hormigón**: las losas atenúan; el gateway va en un punto alto exterior (techo de la oficina
  de faena o un piso alto del núcleo) y se reubica cada ~5-8 pisos [I]. AU915 es el plan de Chile [V, research 02].

### 2.6 (f) Bodega

Base: la demo del hack (`hack-prep/DEMO-BODEGA.md`): cámara fija + marcadores ArUco por ubicación + conteo por visión.

| Ítem | Precio | Fuente |
|---|---|---|
| 2 cámaras PoE 4K (RLC-811A) mirando estanterías y acopio | ≈ CLP 360.000 | [V] research 02 |
| Marcadores ArUco impresos y plastificados | ≈ CLP 20.000 | [I] |
| 2 tarimas con 4 celdas de 50 kg + HX711 + ESP32 (sacos de cemento, consumibles) | USD 15-30 c/u → ≈ CLP 80.000 | [I] research 02 §4 |
| Alternativa industrial: balanza de plataforma RS-485 | USD 300-800 | [I] |
| TF-Luna en la puerta (conteo de pasadas) | ≈ CLP 45.000 | §2.4 |
| **Subtotal bodega** | **≈ CLP 0,5-0,8 M** (hasta CLP 1,4 M con balanza industrial) | |

Datos: foto cada 10 min + eventos ≈ 1 GB/mes. Instala el equipo (cámaras con soporte a muro, sin altura).

### 2.7 Otros sensores baratos que suman

| Ítem | Precio | Uso | Fuente |
|---|---|---|---|
| Estación de clima / viento | USD 100-250 | aviso de lluvia y viento para hormigonado e izaje; la grúa ya trae su anemómetro y manda el de ella | [I] research 02 §4 |
| Acelerómetro MEMS + ESP32 | USD 5-60 | aviso de sismo local junto al feed del CSN; solo indicativo | [I] |
| 2 cámaras perimetrales (time-lapse y vecinos en E1) | ≈ CLP 460.000 con soportes | registro diario de excavación y deslindes | [V] precio cámara |

---

## 3. Conectividad

### 3.1 Tres modelos

| Modelo | Cómo | Bueno para | Malo para | Costo mensual |
|---|---|---|---|---|
| **(i) Siempre encendido** | fibra en la oficina de faena + router 4G/5G de respaldo + malla WiFi por pisos + enlace punto a punto a la grúa | alertas de seguridad, vista en vivo, subir 360 sin esperar | depende del tendido de la malla en una obra que cambia cada semana | fibra 600 Mb hogar CLP 9.990-15.990 [V snippet, cuantomecuesta.com, abr-2026, orientativo]; plan empresa con IP fija ~CLP 30.000-50.000 [I]; SIM de respaldo ~CLP 15.000-25.000 [I] |
| **(ii) Ráfagas** | cada equipo guarda en local y sube en una ventana (al volver la 360 a la oficina, a mediodía o de noche) | avance, time-lapse, cuadros 360, reportes | cualquier cosa que deba avisar en minutos | el mismo enlace; sin SIM por dispositivo |
| **(iii) LoRaWAN** | nodos a pila → gateway AU915 en la oficina | madurez, bodega, puerta, clima, polvo indicativo | imágenes (no le caben) | CLP 0 de radio (red propia); servidor de red en el gateway o TTN |

Planes chilenos: **no pude leer listas de precio de Entel, Movistar, WOM ni Claro empresa** (Entel Empresas solo publica
«Gestión Datos» con bolsa compartida y cupo extra mensual, sin precio [V snippet, empresas.entel.cl]); lo de arriba
queda [I] y se cotiza con el ejecutivo de empresa. Contexto: Entel lleva el 39,1 % del tráfico de datos móviles, WOM
26,2 %, Claro-VTR 18,7 %, Movistar 15,7 % [V snippet, Subtel vía InvestChile/Telesemana, abr-2026].

### 3.2 GB/mes por etapa

| Etapa | Grúa (A+B) | Perímetro | 360 (cuadros) | Bodega + WhatsApp + sensores | Vivo a pedido, actualizaciones | **Total** |
|---|---|---|---|---|---|---|
| E1 (grúa desde mes ~5) | 7,5 | 9 | 0 | 2 | 3 | **≈ 20 GB** |
| E2 sola (meses 12-13) | 7,5 | 4,5 | 0-12 | 2 | 5 | **≈ 20-30 GB** |
| E2 + E3 (meses 14-18, pico de obra gruesa) | 7,5 | 4,5 | 12-60 | 2 | 5 | **≈ 30-80 GB** |
| E3 sola (meses 19-28, pico de terminaciones) | 0 (grúa fuera ~mes 20) | 4,5 | ~100 | 2 | 3 | **≈ 110 GB** |
| E4 | 0 | 0 | ~35 (un recorrido completo de 27 niveles) | 1 | 2 | **≈ 40 GB** |

[I, cálculo con los supuestos de §2]. Con fibra, ese volumen no cambia el precio. Sin fibra, 110 GB/mes caben en uno o
dos planes con «gigas libres»; aun así los datos quedan **bajo CLP 60.000/mes**, menos del 5 % del OPEX pico.

### 3.3 Qué necesita tiempo real y qué basta en ráfaga

| Tiempo real (aviso en < 1 min, cálculo en el borde) | Casi real (≤ 15 min) | Ráfaga (diaria o semanal) |
|---|---|---|
| Persona bajo carga suspendida o en radio de giro con carga (cámara B) | Temperatura del hormigón bajo umbral en las primeras 72 h | % de losa por etapa (moldaje, fierro, hormigón) vs BIM |
| Persona cerca de borde de losa sin baranda o red | Bodega bajo punto de reposición | Avance de terminaciones por 360 vs BIM |
| Viento sobre umbral del manual de la grúa (aviso, la grúa tiene su propio corte) | Polvo indicativo alto en el deslinde (regar) | Time-lapse, cubicación para estado de pago |
| Sismo sobre umbral (feed CSN + MEMS) → protocolo post-sismo | Equipo sin dato (nodo o cámara caída) | Curvas de madurez y resistencia estimada para el calculista |

Consecuencia: el modelo recomendado es **(i) solo para el borde y los avisos** (fibra + SIM de respaldo + enlace a la
grúa), **(ii) para todo lo pesado** y **(iii) para todos los sensores**. La malla WiFi por pisos es opcional: si la 360
sube al volver a la oficina, la malla solo hace falta para cámaras fijas en pisos, que este diseño no usa.

---

## 4. Presupuesto

### 4.1 CAPEX (una obra; reutilizable salvo sondas y montajes)

| Bloque | CLP | Reutilizable |
|---|---|---|
| (a) Grúa: 2 cámaras + solar + enlace + soportes + montaje/desmontaje | 2.000.000 | ~70 % |
| (b) Interiores: 2 × Insta360 X4 + accesorios | 1.200.000 | sí |
| (c) Madurez hecha por el equipo: 6 nodos + 140 sondas | 1.400.000 | nodos sí, sondas no |
| (e) Borde y red: Jetson, NVMe, UPS, LoRaWAN, router, switch, malla | 2.800.000 | sí |
| (f) Bodega | 800.000 | sí |
| Perímetro (2 cámaras) + clima + MEMS + TF-Luna | 800.000 | sí |
| Instalación y configuración (~40 h técnico) + eléctrico SEC de la obra | 1.500.000 | no |
| Imprevistos 15 % | 1.600.000 | |
| **Total CAPEX** | **≈ 12.100.000** (≈ USD 12.700) | |
| Opcional: 2 curvas de madurez de laboratorio | +4.000.000 | por mezcla |
| Comparación: madurez con sensores comerciales en vez de propios | +≈ 40.000.000 | no |

### 4.2 OPEX mensual

| Partida | E1 | E2 sola | **Pico (E2+E3, meses 14-18)** | E3 sola | E4 | Marca |
|---|---|---|---|---|---|---|
| Conectividad (fibra + SIM respaldo) | 60.000 | 60.000 | 60.000 | 60.000 | 60.000 | [I] |
| Nube (almacenamiento ~2 TB al cierre, base de datos, cómputo) | 50.000 | 80.000 | 140.000 | 120.000 | 100.000 | [I] |
| IA (visión y modelo de lenguaje para avance, parte diario y avisos) | 120.000 | 250.000 | 380.000 | 300.000 | 150.000 | [I] |
| Mantención y soporte (visita mensual + remoto + reposición 10 %/año) | 250.000 | 350.000 | 400.000 | 350.000 | 250.000 | [I] |
| Persona que camina con la 360 (~39 h/mes en el pico) | 0 | 0 | 400.000 | 400.000 | 150.000 | [I] |
| WhatsApp Business (conversaciones) | 30.000 | 40.000 | 50.000 | 50.000 | 40.000 | [I] |
| **Total mensual** | **≈ 510.000** | **≈ 780.000** | **≈ 1.430.000** | **≈ 1.280.000** | **≈ 750.000** | |
| Meses | 11 | 2 | 5 | 10 | 4 | |
| **Subtotal etapa** | **5,6 M** | **1,6 M** | **7,2 M** | **12,8 M** | **3,0 M** | **OPEX ≈ CLP 30,2 M** |

**Escalado con los pisos activos** [I]: OPEX(mes) ≈ **CLP 0,5 M base + CLP 0,15 M si la grúa está activa + CLP 0,09 M por
piso en terminaciones**. Con 8 pisos activos y grúa: 0,5 + 0,15 + 0,72 ≈ CLP 1,37 M. Cada piso activo agrega ~12 GB/mes.

### 4.3 Total del proyecto

| | CLP | UF | USD [I] |
|---|---|---|---|
| CAPEX | 12,1 M (16,1 M con curvas) | 292-389 | 12.700-16.900 |
| OPEX 32 meses | 30,2 M | 729 | 31.800 |
| **Total** | **≈ 42-46 M** | **≈ 1.020-1.120** | **≈ 44.500-48.700** |

### 4.4 Contra el costo de la obra y contra el control a mano

**Costo de la obra** (orden de magnitud, [I]): la ficha `proyectos/edificacion-altura.md` da **~20-30 UF/m²** de costo
directo para residencial de hormigón en altura económico-medio y **30-45 UF/m²** medio-alto, sin fuente primaria pública
y «no se cita hacia afuera». No encontré hoy una cifra pública de costo de edificación por m² en Santiago (los resultados
son precios de venta: 83-84 UF/m² en el Gran Santiago, Toctoc/NielsenIQ 2026, que **no** son costo).

| Escenario | Sobre rasante | Subterráneos | Costo directo | Sistema / obra |
|---|---|---|---|---|
| Bajo | 17.600 m² × 20 UF | 7.000 m² × 25 UF | ≈ 527.000 UF | 0,19-0,21 % |
| **Central** | 17.600 × 30 UF | 7.000 × 32 UF | **≈ 752.000 UF ≈ CLP 31.000 M** | **0,14-0,15 %** |
| Alto | 17.600 × 45 UF | 7.000 × 40 UF | ≈ 1.072.000 UF | 0,10 % |

**Control de avance a mano** [I, sin fuente salarial verificada; la ficha `sueldos-profesionales-construccion` está
pendiente]: un ingeniero de oficina técnica cuesta a la empresa ≈ CLP 3-3,5 M/mes y dedica a medir avance y cubicar
estados de pago del orden de 30-50 % de su tiempo, más horas del jefe de terreno → **≈ CLP 1,2-1,8 M/mes ≈ CLP 38-58 M
en 32 meses**. El sistema completo cuesta del mismo orden que esa fracción de oficina técnica. **No afirmo que la
reemplace ni que ahorre**: no hay fuente de ahorro medida en obra chilena (research 01 y la ficha 360: ningún
proveedor publica precisión independiente). Lo defendible es: «registro diario y repetible del avance y avisos de
riesgo por ~0,15 % del costo directo».

---

## 5. Qué fabrica el equipo y qué compra

| Componente | El equipo fabrica / arma | Compra | Por qué |
|---|---|---|---|
| Kit cámara bajo grúa | **Arma**: caja IP65, soportes, cable de seguridad, energía solar 12 V, configuración y prueba en tierra | cámara, panel, batería LiFePO4 con BMS, controlador, antenas | el valor está en la integración y en que no toque la grúa; los componentes certificados se compran |
| Carcasas | **Imprime** en ASA o PETG con aditivo UV (PLA se deforma al sol) | | solo para nodos de baja tensión, nunca para algo a 220 V |
| Nodos de madurez y de bodega | **Fabrica**: ESP32/RAK + sonda + pilas + carcasa | sondas, módulos LoRa | 30 veces más barato que el comercial; exige calibración ±1 °C documentada |
| Gateway de borde | **Configura** (software Alertín, reglas, colas de subida) | Jetson, NVMe, UPS, gateway LoRa, router | |
| 360 y teléfonos | | se compran | |
| Software de detección | entrena y valida | licencias: YOLO es AGPL-3.0 incluso vía API; producto cerrado exige Enterprise (research 02 §2) | decisión de licencia pendiente |

**Riesgos**

| Riesgo | Qué dice | Cómo se gestiona | Dueño |
|---|---|---|---|
| **Certificación eléctrica SEC** | todo producto eléctrico que se comercializa en Chile requiere certificación SEC; toda instalación eléctrica la ejecuta un instalador autorizado [I, a confirmar con revisión legal] | Se arman solo equipos de **baja tensión DC** alimentados por fuentes y cargadores ya certificados; nada a 220 V hecho en casa; la conexión a la red de faena la hace el eléctrico SEC de la obra | Revisión legal + Rodrigo |
| **Radio** | módulos LoRa y antenas deben operar en AU915 y en potencias de equipo de baja potencia de Subtel [I] | comprar módulos con homologación; no subir potencia | Equipo (hardware) |
| **Montaje en altura con la grúa** | colgar hardware sin autorización del dueño ni accesorio certificado es riesgo de caída de objeto y de garantía (research 02 §7; ficha grúa: OGUC 5.1.3, DS 44 art. 10) | permiso escrito de la empresa de la grúa; instala solo su montador o mantenedor, grúa detenida, arnés; cable secundario en cada equipo; nada conectado a limitadores ni anemómetro; se declara peso y área | Rodrigo + constructora |
| **Privacidad de trabajadores** | Ord. DT **2328/130** (19-jul-2002): cámaras lícitas solo por seguridad o exigencias del proceso, en el reglamento interno, generales, panorámicas y conocidas; el control del trabajador debe ser accidental; usar grabaciones para sancionar fuera de esa finalidad es ilegítimo (CT art. 154 inc. final) [V, citado en `preguntas-eval`, dt.gob.cl leído 27-nov]. Ord. DT 408/2025 en el mismo sentido [V, ficha 360] | sin reconocimiento facial ni identificación; difuminado en el borde antes de guardar + muestreo humano (el de los proveedores tiene falsos negativos); reportes agregados por cuadrilla o partida; cámaras en el reglamento interno con aviso; hoy rige la Ley 19.628 y la 21.719 entra en vigencia el 15-oct-2027 por la Ley 21.855 [reverificar antes de citar] | `legal` antes de cualquier piloto |
| **Falsa confianza en la alerta** | la detección cae fuera de su set de entrenamiento | se vende como «aviso complementario», con medición de aciertos y falsos avisos en el piloto antes de cualquier cifra | Equipo |
| **Madurez mal usada** | curva de otra mezcla da resistencia falsa | Alertín muestra curva, versión y R²; el calculista decide | Alertín |
| **Robo y daño** | equipos en faena abierta | cámaras en altura, rack en oficina con llave, inventario | obra |

---

## 6. Tabla para el pitch

| Qué ve Alertín | Con qué | Cada cuánto | Aviso | Costo aproximado |
|---|---|---|---|---|
| Avance de losas (moldaje, fierro, hormigón) contra el BIM | cámara cenital en la pluma | cada 15 min, informe diario | ráfaga | kit grúa ≈ CLP 2 M |
| Personas bajo carga o junto a borde sin protección | cámara del carro + detección en la obra | continuo | **tiempo real** (complementa, no reemplaza al rigger) | incluido en kit grúa |
| Avance de terminaciones por depto contra el BIM | 360° en casco, ruta fija | 2-3 veces por semana | ráfaga | ≈ CLP 1,2 M + ~9 h/semana de captura |
| Resistencia estimada y heladas en losas | sondas en el hormigón + LoRaWAN | cada 15 min | casi real | ≈ CLP 1,4 M (+ curvas de laboratorio) |
| Stock de bodega y faltantes | 2 cámaras + marcadores + celdas de carga | continuo | casi real | ≈ CLP 0,8 M |
| Partes diarios e incidencias | WhatsApp del equipo | cuando pasa | n/a | CLP 0 |
| **Todo el sistema, 32 meses** | | | | **≈ CLP 42-46 M ≈ 0,15 % del costo directo [I]** |

Frases que se pueden decir: «Alertín ve la obra todos los días y avisa riesgos en el momento, por del orden de 0,15 % del
costo directo». Frases que **no**: «ahorra X %», «detecta el 100 % de los riesgos», «reemplaza a la oficina técnica»,
«mide con LiDAR», «certificado».

---

## Cierre

**Fuentes consultadas**: `research/02-vision-sensores-maquinas.md` (§2-§7) · `conocimiento/fichas/ciencia/monitoreo-salud-estructural-sensores-obra.md` ·
`ciencia/captura-360-protocolo-obra.md` · `oficio/grua-torre-regulacion-operacion.md` · `oficio/secuencia-edificio-hormigon.md` ·
`proyectos/edificacion-altura.md` · `industria-chile/costos-construccion-indices.md` · `inmobiliario/mercado-inmobiliario-santiago.md` ·
`hack-prep/DEMO-BODEGA.md` · `preguntas-eval/*.jsonl` (Ord. DT 2328/130). Web 27-nov-2026 (snippets de buscador):
[Paris.cl Insta360 X4](https://www.paris.cl/c-mara-de-acci-n-insta360-x4-8k-MK7JEOH0C2.html) ·
[RAK WisGate Edge Lite 2](https://store.rakwireless.com/products/wisgate-edge-lite-2-rak7268v2-rak7268cv2) ·
[Core Electronics RAK7268V2 AU915](https://core-electronics.com.au/rakwireless-wisgate-edge-lite-2-au915mhz-no-cellular.html) ·
[RobotShop TF-Luna](https://www.robotshop.com/es/products/benewake-tf-luna-8m-lidar-distance-sensor) ·
[Waveshare LiDAR](https://www.waveshare.com/product/robotics/drivers-sensors/lidar.htm) ·
[RobotShop RPLIDAR C1](https://www.robotshop.com/es/products/slamtec-rplidar-c1-360-dtof-laser-scanner) ·
[Certified MTP SmartRock](https://certifiedmtp.com/giatec-smartrock-long-range-wireless-concrete-monitor-sensors-1ft) ·
[Giatec FAQ](https://www.giatecscientific.com/faq/general/) ·
[Reolink Go PT Ultra Chile](https://reolink.com/cl/product/reolink-go-pt-ultra/) ·
[Entel Empresas Gestión Datos](https://empresas.entel.cl/guias-de-ayuda/preguntas-frecuentes-planes-empresa-gestion-datos) ·
[cuantomecuesta.com internet](https://cuantomecuesta.com/cl/internet/) ·
[Telesemana 5G Chile](https://www.telesemana.com/blog/2026/04/13/chile-supera-los-10-millones-de-conexiones-5g-y-se-consolida-como-referente-regional-en-fibra-optica/).

**No verificado**: planes de datos empresa de los 4 operadores (todo [I]); costo de edificación UF/m² (ficha propia [I],
sin fuente pública); sueldo de ingeniero de oficina técnica; precio puesto en Chile de Jetson, RPLIDAR por otra vía que
Falabella, cámaras Reolink en Chile; curva de madurez de laboratorio; potencia y homologación Subtel de LoRa; alcance
exacto de la certificación SEC para equipos de baja tensión; la tabla de valores unitarios MINVU 2026 (PDF comprimido,
no se pudo leer).

**Espera aprobación de Rodrigo (por separado)**: (1) si el servicio se ofrece con hardware propio armado o solo con
equipos comprados; (2) revisión legal sobre SEC, Subtel y cámaras en obra antes de un piloto; (3) precio de un eventual
servicio; (4) obra piloto y permiso de la empresa de la grúa.

**Delegaciones**: ninguna (precios buscados directo; la verificación fina de planes empresa queda pendiente).

**Siguiente paso**: el equipo cotiza con ejecutivos de empresa Entel/Movistar/WOM/Claro y una distribuidora chilena
de Jetson y RAK; revisión legal de §5; el equipo valida con un administrador de obra los supuestos de §1 (planta, plazo, pisos
activos).
