# Canales de radio de una obra en altura: actores, riesgos de comunicación y prioridad para Alertín (v2)

18-dic-2026 · Equipo Alertín · Hack CChC 2026, track «Agentes para la obra».
Reemplaza la sección B (mapa de canales v1) del consejo del 18-dic. Datos legibles por máquina: `canales.json`.

**Cómo leer las marcas.** [V] = verificado: leído en la fuente, con fecha de lectura. [I] = inferido: criterio del
equipo, dicho en la mentoría o en la reunión, o fuente débil (aviso, blog). **Todos los puntajes 1-5 son [I]**: son el
juicio del equipo con anclas explícitas, no una medición. Lo que sí se puede verificar son las cifras que sirven de ancla
(sección 6).

---

## 0. Titulares

1. **El puntaje v1 mezclaba tres cosas en «tiempo»**: cuántas veces se usa el canal, cuánta gente queda expuesta y qué
   tan rápido hay que reaccionar. En v2 se separan: la frecuencia y la gente van en **Exposición (E)**, y la rapidez
   de reacción va en **Capacidad de Alertín (A)**, porque define si Alertín llega a tiempo o no.
2. **Fórmula final**: `Riesgo = P × E × max(C$, Cs)` (1 a 125) y `Prioridad = Riesgo × A` (1 a 625). Es el método de
   Fine (riesgo = probabilidad × exposición × consecuencia), que los prevencionistas chilenos ya conocen, más un factor
   de capacidad de actuar [I].
3. **Top 5 por prioridad**: Grúa (400) · Prevención de riesgos (300) · Administración y jefe de terreno (240) ·
   Hormigonado (180) · Moldaje y carpintería (144) [I].
4. **Hormigonado baja del 1.º al 4.º lugar** porque solo se usa los días de vaciado (E = 3). Si la obra hormigona todos
   los días, sube a 240 y empata con administración [I].
5. **La demo sigue en el canal de la grúa**: es el canal de mayor riesgo y de mayor prioridad. Para el caso 3 (alerta
   grave → llamada) recomendamos el aviso de **persona sin casco bajo la carga suspendida** en ese canal [I].
6. **Nodo más crítico: el jefe de terreno.** Está en 9 de los 10 canales (todos menos bodega) y es el que retransmite: si entiende mal, la
   desinformación se reparte a todos los frentes [I].
7. **Cifras de ancla**: hormigón premezclado ~92-115 mil CLP/m³, o sea un camión rechazado ~0,55-0,9 M CLP [I, fuente
   débil] · arriendo de grúa ~5 M CLP/mes **no se pudo verificar** [I] · en EE. UU. hubo 297 muertes con grúas en
   2011-2017 [V] · en Chile murieron 225 personas trabajando en 2025, y construcción sumó 188 entre 2021 y 2025 [V].

---

## 1. Las escalas: qué es un 1 y qué es un 5

Cada canal se puntúa pensando en **una falla de comunicación** en ese canal: un malentendido, un mensaje que no llega,
una orden sin registro o ruido que tapa la voz. No se puntúa el riesgo de la faena en general.

### P · Probabilidad de que la comunicación falle

¿Cada cuánto falla la comunicación en ese canal, en una obra normal? Suben P el ruido, el viento, los canales
compartidos, la jerga, las órdenes cortas, la cadena de reenvíos (A le dice a B que le diga a C) y que no quede registro.

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Rara: menos de una vez al mes | Alguna vez al mes | Semanal | Varias veces por semana o diaria | Varias veces por jornada |

### E · Exposición: cuánta gente y cuánto tiempo depende de lo que se dice ahí

Mezcla dos preguntas: cuántas personas quedan expuestas a lo que se decide en ese canal y cuántas horas se usa.
Esto reemplaza la parte de «tiempo» que en realidad era frecuencia.

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| 1-2 personas, uso esporádico (pocos días al mes) | 2-5 personas, algunas horas a la semana | Una cuadrilla (5-15), o un canal muy intenso solo ciertos días | Varias cuadrillas, toda la jornada | Gran parte de la obra (más de 30 personas) bajo lo que se decide, toda la jornada |

### C$ · Consecuencia en plata de UNA falla

Costo directo de una falla típica: material perdido, horas paradas, retrabajo, multa.

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Menos de 100 mil CLP | 100 mil a 1 M CLP (ej.: un camión de hormigón rechazado, ~0,55-0,9 M [I]) | 1 a 10 M CLP (ej.: demoler y rehacer un elemento, picar una losa) | 10 a 100 M CLP (ej.: daño grave de equipo, frente detenido varios días) | Más de 100 M CLP o paralización de la obra por la autoridad |

Los tramos en pesos son [I]: los puso el equipo para que los saltos sean de un orden de magnitud.

### Cs · Consecuencia en seguridad de UNA falla

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Sin lesión posible | Primeros auxilios | Lesión con tiempo perdido | Lesión grave o incapacidad permanente | Una o más muertes |

### A · Capacidad de Alertín de actuar ahí

Aquí entra la otra mitad de «tiempo»: la **ventana de reacción**. Alertín tarda unos 5-10 s entre que oye una frase y
avisa (meta de la demo, sin medir [I]). Si la ventana es de segundos (una carga que ya pendula), Alertín no la para:
solo puede actuar sobre la siguiente maniobra. Si la ventana es de minutos u horas, Alertín llega a tiempo.

| 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|
| Alertín no debe actuar (el protocolo es humano) o el canal casi no pasa por radio | Solo registra (hora, secuencia) para después | Alerta a un cargo | Alerta y propone una acción que una persona aprueba (llamada, WhatsApp, correo) | Alerta, propone la acción y cierra el ciclo en un sistema con fuente, **dentro** de la ventana de reacción |

### La fórmula y por qué

```
Riesgo    = P × E × max(C$, Cs)        (1 a 125)   → dónde está el peligro
Prioridad = Riesgo × A                 (1 a 625)   → dónde Alertín aporta más
Empate: gana el que tenga mayor min(C$, Cs) (el que duele en plata Y en seguridad)
```

- **Por qué multiplicar.** Es el método de Fine (riesgo = consecuencia × exposición × probabilidad), que se usa en
  prevención de riesgos [I: referencia conocida, no releída hoy]. Multiplicar hace que un canal con probabilidad alta
  pero sin consecuencias no salga arriba, cosa que la suma de v1 sí permitía.
- **Por qué `max(C$, Cs)` y no la suma.** Plata y seguridad no se compensan: una muerte no se «paga» con que el canal
  sea barato. El máximo toma la peor de las dos. El desempate con el mínimo premia a los canales que duelen en las dos.
- **Por qué Riesgo y Prioridad por separado.** El riesgo dice dónde está el peligro (sirve para el pitch y para
  prevención); la prioridad dice dónde conviene poner a Alertín. Emergencia tiene riesgo alto (50) pero A = 2, porque
  ahí Alertín no debe meterse: baja a prioridad 100, y eso es correcto.
- **Qué se sacó de v1.** «Jerarquía» ya no suma puntos: el cargo de quien habla no hace más riesgosa una falla. La
  jerarquía se usa en otra parte: define quién puede pedir una acción (la tarjeta NFC y la matriz C0-C5).
- **Límite honesto.** Son escalas ordinales: un 400 no es «el doble» de un 200. Sirven para ordenar, no para decir
  «reduce el riesgo en un X %».

---

## 2. Los 10 canales

Actores = cargos de la tarjeta NFC (`equipo/ORGANIGRAMA-Y-ROLES.md`). Operador de grúa, rigger y operador de bomba no
son un cargo propio en la tarjeta: entran como maestro (N5) o como personal de subcontrato (N5) si el equipo se arrienda
con operador [I]. El proveedor de hormigón y los transportistas son externos y no tienen tarjeta.

### Tabla resumen (ordenada por prioridad)

| # | Canal | P | E | C$ | Cs | A | Riesgo | Prioridad | Qué hace Alertín |
|---|---|---|---|---|---|---|---|---|---|
| 1 | **Grúa** (operador ↔ rigger / señalero) | 4 | 5 | 4 | 5 | 4 | **100** | **400** | Llamada + alerta |
| 2 | **Prevención de riesgos** | 3 | 4 | 5 | 5 | 5 | 60 | **300** | Llamada + incidencia |
| 3 | **Administración y jefe de terreno** | 3 | 4 | 4 | 2 | 5 | 48 | **240** | WhatsApp + borrador de correo |
| 4 | **Hormigonado** | 4 | 3 | 3 | 3 | 5 | 36 | **180** | Borrador de correo / WhatsApp al proveedor |
| 5 | **Moldaje y carpintería** | 3 | 3 | 4 | 4 | 4 | 36 | **144** | Alerta + WhatsApp |
| 6 | Bodega y portería | 4 | 2 | 3 | 4 | 4 | 32 | 128 | Alerta + WhatsApp |
| 7 | Enfierradura | 3 | 3 | 3 | 3 | 4 | 27 | 108 | WhatsApp con plano |
| 8 | Emergencia | 2 | 5 | 5 | 5 | 2 | 50 | 100 | Nada en el canal; solo registra |
| 9 | Instalaciones (subcontratos) | 3 | 2 | 3 | 4 | 3 | 24 | 72 | Alerta + registro |
| 10 | Terminaciones (subcontratos) | 2 | 2 | 2 | 2 | 3 | 8 | 24 | Registro |

Todos los puntajes son [I].

### 2.1 Grúa · operador de grúa torre ↔ rigger / señalero

- **Actores:** operador de grúa (maestro N5 o subcontrato N5), rigger / señalero (maestro N5), capataz de obra gruesa
  (N4), jefe de terreno (N3).
- **Quién habla con quién:** rigger → operador (órdenes de maniobra); operador → rigger (avisos: viento, peso, «no veo»);
  capataz → rigger (qué subir y adónde); jefe de terreno → capataz (prioridades).
- **Contexto:** canal exclusivo, abierto toda la jornada, decenas de maniobras al día: fierro, moldajes, balde de
  hormigón, carga suspendida sobre frentes con gente. El operador a menudo no ve el punto de descarga y depende de la voz.
- **Riesgos de comunicación:**
  1. Orden corta malentendida con ruido o viento («baja» vs «para») con la carga arriba.
  2. Aviso de viento o de carga que pendula que no llega al capataz porque no está en el canal, y se sigue izando por
     presión de plazo.
  3. Gente bajo la carga suspendida (o sin casco) que se nombra por radio y nadie escala; la orden de seguir no queda
     registrada.
- **Puntaje:** P 4 · E 5 · C$ 4 · Cs 5 · A 4 → riesgo 100, prioridad 400.
- **Por qué A = 4 y no 5:** la ventana de reacción de una carga que pendula es de segundos; Alertín no la frena. Actúa
  sobre la siguiente maniobra: llama, propone suspender el izaje y avisa aguas abajo (hormigonado).
- **Alertín:** **llamada** al administrador y al jefe de terreno ante palabras de riesgo (viento, pendula, gente bajo la
  carga, sin casco); incidencia propuesta con hora y fuente; si se cae el vaciado, **borrador** al proveedor de hormigón.

### 2.2 Prevención de riesgos · prevencionista ↔ capataces ↔ jefe de terreno

- **Actores:** prevencionista de riesgos (N3), capataces (N4), jefe de terreno (N3), supervisor de subcontrato (N5),
  administrador de obra (N2).
- **Quién habla con quién:** prevencionista → capataces y subcontratos (detenciones, permisos); capataces → prevencionista
  (hallazgos); prevencionista → administrador (escalamiento).
- **Contexto:** uso medio todo el día, con picos ante hallazgos: falta baranda, fumar en zona no habilitada, sin casco,
  permisos de trabajo en altura.
- **Riesgos de comunicación:**
  1. La orden de detener una faena llega al capataz pero no al subcontrato que trabaja en el mismo frente.
  2. Hallazgo reportado por radio que nunca queda escrito: sin trazabilidad ante la fiscalización.
  3. Permiso de trabajo cerrado de palabra que se sigue usando.
- **Puntaje:** P 3 · E 4 · C$ 5 · Cs 5 · A 5 → riesgo 60, prioridad 300. C$ = 5 porque una falla grave puede terminar en
  paralización de la faena [I].
- **Alertín:** **llamada** al administrador y aviso al prevencionista ante un reporte grave; incidencia con hora y fuente;
  la información de seguridad (C0) llega a todos los del frente (regla 4 del repo).

### 2.3 Administración y jefe de terreno · administrador ↔ jefe de terreno ↔ oficina técnica ↔ capataces

- **Actores:** administrador de obra (N2), jefe de terreno (N3), jefe de oficina técnica (N3), encargado de calidad (N3),
  capataces (N4).
- **Quién habla con quién:** administrador → jefe de terreno (decisiones); jefe de terreno → capataces (órdenes del día);
  oficina técnica ↔ jefe de terreno (láminas y revisiones); calidad ↔ capataces (recepciones).
- **Contexto:** uso medio todo el día: cambios de secuencia, coordinación de subcontratos, visita de la ITO, «¿qué
  revisión tiene la lámina?». Mucho se completa por celular.
- **Riesgos de comunicación:**
  1. Orden que cambia el programa sin registro: dos días después nadie sabe quién la dio.
  2. Se ejecuta con una lámina de revisión anterior porque la nueva se avisó solo por radio.
  3. Encargo formal a un subcontrato, la ITO o un proveedor que se acordó de palabra y nunca se mandó por escrito.
- **Puntaje:** P 3 · E 4 · C$ 4 · Cs 2 · A 5 → riesgo 48, prioridad 240.
- **Alertín:** **WhatsApp** con el plano y su revisión; **borrador de correo** formal; bitácora con cargo y hora;
  «no tienes permiso» si alguien pide montos que su cargo no ve (caso 4 de la demo).

### 2.4 Hormigonado · capataz ↔ operador de bomba ↔ planta del proveedor

- **Actores:** capataz de obra gruesa / hormigón (N4), operador de bomba (subcontrato N5), jefe de terreno (N3),
  encargado de calidad (N3), proveedor de hormigón (externo, por teléfono).
- **Quién habla con quién:** capataz ↔ bomba (parar, seguir); capataz ↔ calidad (cono); jefe de terreno → proveedor
  (pedir o cancelar camiones, casi siempre por teléfono, fuera de la radio).
- **Contexto:** muy intenso los días de vaciado y casi nulo el resto. Camiones mixer cada 30-60 min (lo dijo el mentor
  de la industria [I]).
- **Riesgos de comunicación:**
  1. «Que no despachen más» se dice por radio en la obra, pero la planta no se entera y el camión sale igual.
  2. Camión esperando afuera sin que nadie lo reciba: pierde trabajabilidad y descuadra la frecuencia (dolor del mentor).
  3. Cono rechazado o junta fría sin registro: después nadie reconstruye qué pasó en esa losa.
- **Puntaje:** P 4 · E 3 · C$ 3 · Cs 3 · A 5 → riesgo 36, prioridad 180.
- **Sensibilidad:** con vaciados todos los días E sube a 4 → riesgo 48, prioridad 240 (empata con administración).
- **Alertín:** **borrador de correo** o WhatsApp al proveedor para reprogramar o cancelar (caso 2 de la demo, una
  persona aprueba); alerta si un camión lleva más de X minutos esperando; registro del rechazo.

### 2.5 Moldaje y carpintería · capataz de carpintería ↔ maestros ↔ jefe de terreno

- **Actores:** capataz de carpintería (N4), jefe de cuadrilla / maestro (N5), jefe de terreno (N3), encargado de calidad (N3).
- **Quién habla con quién:** capataz ↔ maestros; capataz → jefe de terreno («listo para hormigonar»); capataz → rigger
  (pedido de grúa).
- **Contexto:** uso medio. Libera el frente para hormigonar y decide cuándo se retira el alzaprimado.
- **Riesgos de comunicación:**
  1. Descimbre anticipado: se entiende «losa 6» por «losa 5» o se retira antes del plazo.
  2. «Moldaje listo» sin recepción de calidad, y se hormigona igual.
  3. Pedido de grúa que choca con otro frente y nadie prioriza.
- **Puntaje:** P 3 · E 3 · C$ 4 · Cs 4 · A 4 → riesgo 36, prioridad 144 (desempata sobre hormigonado en riesgo porque
  duele en plata y en seguridad).
- **Alertín:** alerta si se habla de descimbre antes del plazo registrado; WhatsApp con el protocolo de recepción;
  avance propuesto con aprobación.

### 2.6 Bodega y portería · bodeguero ↔ portería / guardia ↔ capataz

- **Actores:** bodeguero (N4), portero o guardia (subcontrato N5), capataz (N4); proveedores y transportistas (externos).
- **Contexto:** ingreso de camiones (mixer, fierro), despachos, dónde se descarga y dónde se bota el despunte. Bisagra
  entre proveedores y faena.
- **Riesgos de comunicación:**
  1. Despunte o excedente botado en una zona no designada. Caso contado en la mentoría: el terreno cedió y hubo que
     rehacer una etapa ya entregada [I].
  2. Llegada del mixer que no se avisa al capataz de hormigón.
  3. Maniobra de camión en el acceso sin señalero coordinado.
- **Puntaje:** P 4 · E 2 · C$ 3 · Cs 4 · A 4 → riesgo 32, prioridad 128.
- **Alertín:** alerta cuando se ordena descargar o botar en una zona no designada; aviso por WhatsApp al capataz.

### 2.7 Enfierradura · capataz de enfierradores ↔ jefe de terreno ↔ calidad

- **Actores:** capataz de enfierradores (N4, a menudo de subcontrato), maestros (N5), jefe de terreno (N3), encargado
  de calidad (N3).
- **Contexto:** «listo para recibir», «faltan estribos», «necesito la grúa para el fierro del muro».
- **Riesgos de comunicación:** armadura recibida de palabra sin protocolo · detalle de plano contestado de memoria ·
  pedido de grúa no coordinado con el canal de la grúa.
- **Puntaje:** P 3 · E 3 · C$ 3 · Cs 3 · A 4 → riesgo 27, prioridad 108.
- **Alertín:** **WhatsApp** con el detalle del plano y su revisión (caso 1 de la demo); protocolo de recepción a calidad.

### 2.8 Emergencia · canal prioritario de toda la obra

- **Actores:** todos los cargos activos; conduce el prevencionista (N3) o el jefe de terreno (N3); administrador (N2).
- **Contexto:** uso muy raro pero absoluto: accidente, evacuación, incendio.
- **Riesgos de comunicación:** saturación (todos hablan a la vez) · ubicación del accidentado mal dicha (piso, eje) ·
  nadie anota hora ni secuencia.
- **Puntaje:** P 2 · E 5 · C$ 5 · Cs 5 · A 2 → riesgo 50 (3.º en riesgo), prioridad 100.
- **Alertín:** **nada en el canal** (nunca habla ni aprieta el PTT, regla 9). Registra hora y secuencia y, si el
  administrador no está en el canal, lo llama en paralelo. Nunca reemplaza el protocolo.

### 2.9 Instalaciones (subcontratos)

- **Actores:** supervisor de subcontrato eléctrico, sanitario o clima (N5 para Alertín), jefe de terreno (N3), capataz (N4).
- **Contexto:** uso bajo a medio; mucho va por celular. Pasadas antes de hormigonar, cortes de energía o agua.
- **Riesgos de comunicación:** pasada olvidada (hay que picar la losa) · corte de energía no coordinado · acuerdo entre
  subcontratos sin registro.
- **Puntaje:** P 3 · E 2 · C$ 3 · Cs 4 · A 3 → riesgo 24, prioridad 72.
- **Alertín:** alerta al jefe de terreno si se anuncia un vaciado con pasadas pendientes; registro de cortes.

### 2.10 Terminaciones (subcontratos)

- **Actores:** supervisor de subcontrato (N5 para Alertín), capataz de terminaciones (N4), jefe de terreno (N3).
- **Contexto:** poco por radio; casi todo por celular o WhatsApp.
- **Riesgos de comunicación:** entrega de un departamento dada por hecha de palabra · faltante que no llega a bodega ·
  observación de posventa que se pierde.
- **Puntaje:** P 2 · E 2 · C$ 2 · Cs 2 · A 3 → riesgo 8, prioridad 24.
- **Alertín:** registro de entregas propuestas con aprobación.

---

## 3. Red de actores: quién habla con quién

Nodos = cargos. Aristas = canal por el que hablan. En rojo, el canal más crítico (grúa) y el nodo más crítico (jefe
de terreno).

```mermaid
graph LR
    ADM["Administrador de obra · N2"]
    OT["Jefe de oficina técnica · N3"]
    JT["JEFE DE TERRENO · N3<br/>nodo más crítico"]
    PR["Prevencionista · N3"]
    CAL["Encargado de calidad · N3"]
    BOD["Bodeguero · N4"]
    CAP["Capataz de obra gruesa · N4"]
    CAR["Capataz de carpintería · N4"]
    ENF["Capataz de enfierradores · N4"]
    OPG["Operador de grúa · N5"]
    RIG["Rigger / señalero · N5"]
    BOM["Operador de bomba · N5 subcontrato"]
    SUB["Supervisor de subcontrato · N5"]
    POR["Portería / guardia · N5"]
    PROV["Proveedor de hormigón<br/>externo, sin tarjeta"]

    OPG <-->|GRÚA| RIG
    RIG <-->|grúa| CAP
    CAP <-->|grúa| JT
    ADM <-->|administración| JT
    OT <-->|administración| JT
    CAL <-->|administración| CAP
    JT <-->|administración| CAP
    PR <-->|prevención| CAP
    PR <-->|prevención| SUB
    PR <-->|prevención| ADM
    CAP <-->|hormigonado| BOM
    CAP <-->|hormigonado| CAL
    JT -.->|teléfono, fuera de la radio| PROV
    CAR <-->|moldaje| JT
    CAR <-->|pide grúa| RIG
    ENF <-->|enfierradura| JT
    ENF <-->|enfierradura| CAL
    BOD <-->|bodega| POR
    POR <-->|bodega| CAP
    PROV -.->|llega a portería| POR
    SUB <-->|instalaciones / terminaciones| JT

    classDef critico fill:#ffdddd,stroke:#c00,stroke-width:3px;
    class JT critico;
    linkStyle 0 stroke:#c00,stroke-width:4px;
```

**Lectura.**
- **Canal más crítico: grúa (operador ↔ rigger).** Mayor riesgo (100) y mayor prioridad (400). Es la arista donde una
  palabra mal entendida tiene consecuencia 5 en segundos [I].
- **Nodo más crítico: jefe de terreno.** Aparece en 9 de los 10 canales (todos menos bodega) y es el único que une la línea de
  mando (administrador, oficina técnica) con los frentes y con el proveedor de hormigón. Es el gran
  **retransmisor**: lo que entiende mal lo reparte a todos los frentes. Es también el cargo que más gana con Alertín y el
  que confirma las acciones en la demo [I].
- **Segundo nodo de riesgo: capataz de obra gruesa.** Está en casi todos los canales de faena (grúa, hormigonado, moldaje, prevención,
  administración); en él se cruzan la grúa y el hormigonado, los dos canales de la demo. Su diferencia con el jefe
  de terreno: no conecta con la línea de mando ni con el proveedor [I].
- **Hueco de la red:** el proveedor de hormigón no está en la radio. Todo lo que se decide en el canal de hormigonado le
  llega por teléfono, tarde o nunca. Ahí calza el borrador de correo del caso 2 [I].

---

## 4. Top 5 y el canal de la demo

| # | Canal | Prioridad | Por qué está arriba |
|---|---|---|---|
| 1 | **Grúa** | 400 | Todos los días, toda la jornada; consecuencia de seguridad máxima; la comunicación operador-rigger es el control de la maniobra. Alertín no frena una carga en el aire, pero sí la siguiente maniobra. |
| 2 | **Prevención de riesgos** | 300 | Una orden de detención que no llega o un hallazgo sin registro puede terminar en accidente y en paralización. Ventana de minutos: Alertín llega a tiempo (A = 5). |
| 3 | **Administración y jefe de terreno** | 240 | Poca consecuencia en seguridad, pero aquí nacen las órdenes sin registro y las láminas viejas. Es donde más sirven WhatsApp, el borrador de correo y el «no tienes permiso». |
| 4 | **Hormigonado** | 180 | El dolor del mentor de la industria. Solo los días de vaciado, pero con plata inmediata y un actor externo (el proveedor) fuera de la radio. |
| 5 | **Moldaje y carpintería** | 144 | El descimbre anticipado duele en plata y en seguridad a la vez. |

**¿La demo va en la grúa? Sí, se confirma.** Es el canal 1 en riesgo y en prioridad, el jurado lo entiende en un
segundo y conecta con el hormigonado (si se para la grúa, se para el balde y hay que reprogramar el camión).

**Caso 3 (alerta grave por radio → llamada): recomendación.** En el canal de la grúa, el rigger dice: «Para, hay un
maestro sin casco abajo de la carga en la losa 8». Alertín detecta «sin casco» + «abajo de la carga» y, en 5-10 s,
**llama** al administrador de obra con voz: «Alerta en el canal de la grúa, losa 8: persona sin casco bajo la carga.
¿Suspendo los izajes y aviso al prevencionista?». Junta los dos canales del top 2 (grúa y prevención) en una escena.

**Por qué no «fumando en zona no habilitada».** Es un hallazgo del canal de prevención, de menor gravedad inmediata y
fuera del canal que el oyente escucha en la demo. Sirve como ejemplo hablado, no como escena.

**Mapa de los 4 casos de la demo a canales:**

| Caso | Canal de origen | Medio de Alertín |
|---|---|---|
| 1 · «Envíame el detalle del plano» | Enfierradura o administración (pedido con el módulo) | WhatsApp |
| 2 · Borrador al proveedor de hormigón por atraso | Hormigonado | Borrador de correo |
| 3 · Reporte grave por radio | **Grúa** | Llamada |
| 4 · Capataz pide lo que no le corresponde | Administración | «No tienes permiso» |

---

## 5. Qué significa para el equipo

- **Pitch:** decir «priorizamos con riesgo = probabilidad × exposición × consecuencia, el método que usan los
  prevencionistas», no «plata, jerarquía y tiempo».
- **Demo:** el caso 3 en la grúa con «sin casco bajo la carga» (dueño: Rodrigo en el guion; Vicente en las palabras de
  riesgo del detector).
- **No prometer:** que Alertín evita un accidente con la carga ya en el aire. Lo honesto: alerta y corta la siguiente
  maniobra.
- **Validar con gente de obra** (sábado, si hay mentor): los puntajes P y E de grúa y hormigonado, que son los que más
  mueven el orden.

---

## 6. Cifras de ancla

| Cifra | Marca | Fuente y fecha | Uso |
|---|---|---|---|
| Hormigón premezclado G20/G25 en mixer: 92.000-115.000 CLP/m³ con IVA, valores de referencia 2026 | [I] | modulor.cl/materiales/hormigon, «actualizado noviembre 2026», leído 18-dic. Es un sitio de referencia de precios, no una cotización de planta: fuente débil | Ancla de C$ = 2 |
| Camión rechazado: 6-8 m³ × 92-115 mil = **~0,55 a 0,92 M CLP** de material | [I] | Cálculo propio. El mínimo de 6 m³ por camión es del mismo sitio; los 8 m³ salieron en la mentoría | Ancla de C$ = 2 (sin contar bomba, cuadrilla parada ni junta fría) |
| Arriendo de grúa torre **~5 M CLP/mes** | [I] **no verificado** | Dicho en la reunión del 18-dic. En 3 búsquedas no apareció una tarifa publicada. Un aviso clasificado muestra 4 M CLP por grúas torre sin decir el período ni qué incluye; una oferta de trabajo paga 810 mil CLP/mes a un operador (las dos son fuentes débiles) | No decirlo como dato al jurado. Si se usa: «del orden de millones al mes, según cotización» |
| En EE. UU., **297 muertes con grúas en 2011-2017** (42 al año); más de la mitad por golpe de objeto o equipo; 43 % en construcción privada | [V] | U.S. Bureau of Labor Statistics, «Fatal occupational injuries involving cranes 2011-17», leído 18-dic | Ancla de Cs = 5 en grúa |
| **24 de 40 muertes por golpe de carga** en grúas de construcción se debieron a falla del rigging | [V] | NIOSH Science Bulletin «Lift Zone Safety», 12-abr-2021, leído 18-dic (cita un análisis de terceros) | Por qué la arista operador-rigger es la crítica |
| En 100 accidentes de construcción estudiados, problemas del trabajador o del **equipo de trabajo** aparecen en el **70 %** y fallas de gestión del riesgo en el 84 % | [V] | Haslam et al., «Contributing factors in construction accidents», Applied Ergonomics 36(4), 2005, resumen leído en PubMed 18-dic | La comunicación es un subfactor dentro del 70 %; **el % propio de comunicación no se leyó** [I] |
| Chile: **225 muertes en el trabajo en 2025** (+30 % frente a 2024); construcción sumó **188 muertes en 2021-2025**, 2.º rubro | [V] T2 | Emol, 22-oct-2026, informe del ISP con datos de SUSESO, leído 18-dic | Contexto para el pitch, citando la fuente |

**Lo que no hay:** no encontramos una cifra verificada de «X % de los accidentes en construcción se deben a
comunicación deficiente», ni en Chile ni afuera. No hay que decir un porcentaje así en el pitch. La frase que se
sostiene: «en un estudio de 100 accidentes, el 70 % involucró problemas del trabajador o del equipo de trabajo, donde
entra la comunicación» (Haslam, 2005).

**No citar:** NCh 2728 ni 72 km/h (no verificadas; 72 km/h es una norma extranjera).

---

## 7. Verificación adversarial

| Conclusión | Qué la contradice | Cómo se resuelve |
|---|---|---|
| Grúa es el canal 1 | v1 ponía hormigonado 1.º | v1 sumaba «tiempo» como urgencia. En v2 el hormigonado tiene E = 3 (solo días de vaciado). Con vaciado diario sube a 240, sigue debajo de la grúa (400) |
| A de grúa = 4 | La grúa es «el» caso de alerta temprana | Una carga que ya pendula se resuelve en segundos; Alertín tarda 5-10 s. Su valor real es cortar la siguiente maniobra y escalar. Si A = 5, la grúa sube a 500 y el orden no cambia |
| Emergencia baja a 8.º | Tiene riesgo 50 (3.º) | Es correcto: Alertín no debe intervenir en emergencias (regla 9). El riesgo se informa, la prioridad baja |
| Arriendo de grúa ~5 M/mes | Aviso de 4 M sin período | No se puede confirmar ni descartar: queda [I] y no se dice como dato |
| Los puntajes ordenan los canales | Son ordinales y del juicio del equipo | Se declaran [I], con anclas, y se pide validarlos con gente de obra |

## 8. Incertidumbres

- Todos los P, E y A son juicio del equipo; los de grúa y hormigonado son los que más mueven el orden.
- La latencia de 5-10 s de Alertín es meta, no medición.
- El número de canales y quién comparte canal cambia de obra en obra.
- Método de Fine: referencia conocida en prevención; no se releyó la fuente original hoy.

## Fuentes (leídas el 18-dic-2026)

1. U.S. Bureau of Labor Statistics. Fatal occupational injuries involving cranes, 2011-17.
   https://www.bls.gov/iif/factsheets/fatal-occupational-injuries-cranes-2011-17.htm
2. NIOSH. Preventing Struck-by Injuries in Construction: Lift Zone Safety. Science Bulletin, 12-abr-2021.
   https://www.cdc.gov/niosh/bulletin/2021/lift-zone-safety.html
3. Haslam R. A. et al. Contributing factors in construction accidents. Applied Ergonomics 36(4):401-415, 2005.
   PMID 15892935, doi:10.1016/j.apergo.2004.12.002. https://pubmed.ncbi.nlm.nih.gov/15892935/
4. Emol. Aumento de accidentes fatales en el trabajo (informe ISP con datos de SUSESO), 22-oct-2026.
   https://www.emol.com/noticias/Economia/2026/10/21/1214721/aumento-accidentes-fatales-laboral-isp.html
5. modulor.cl. Hormigón: valores de referencia 2026 (actualizado nov-2026). https://modulor.cl/materiales/hormigon/ (fuente débil)
6. Reunión estratégica del equipo, 18-dic-2026, y mentoría con un mentor de la industria, 18-dic-2026 (transcripciones
   internas): frecuencia de despacho de mixer, camión de 8 m³, caso del despunte, arriendo de grúa ~5 M CLP/mes.
7. `equipo/ORGANIGRAMA-Y-ROLES.md` v1.0 (17-dic-2026): cargos N1-N5 y clases C0-C5.
