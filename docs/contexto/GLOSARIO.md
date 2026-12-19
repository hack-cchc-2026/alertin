# Glosario

Términos de obra y técnicos que aparecen en el repo. Para la obra, hay un glosario más largo en
[`conocimiento/conocimiento/glosario/`](../trabajo-previo/README.md/).

## Obra

| Término | Qué es |
|---|---|
| **Administrador de obra (AO)** | Máxima autoridad de la constructora en la obra. Dueño de Alertín en esa obra. En algunas empresas se llama «jefe de obra» |
| **APU** | Análisis de precio unitario: costo de una partida por unidad. Dato C4 |
| **Avance físico** | Cuánto de una partida está ejecutado, en % o en unidades |
| **Betonera** | Mezcladora de hormigón. Referencia de ruido: 85 dB en el ensayo |
| **Bodega** | Lugar y registro de materiales y herramientas: stock, quién pidió qué, ubicación |
| **Capataz** | Supervisor de primera línea: planifica el día y la semana de su frente y controla a su cuadrilla |
| **Comité paritario** | Comité de higiene y seguridad. Obligatorio por faena sobre 25 trabajadores con subcontratos (DS 76) |
| **Cuadrilla** | Grupo de trabajadores con un jefe de cuadrilla que ejecuta una partida |
| **Cubicación** | Cálculo de cantidades (m³ de hormigón, m² de moldaje, kg de fierro). Dato C2 |
| **Descimbre** | Retirar el moldaje o puntales después de que el hormigón alcanza resistencia |
| **EP (estado de pago)** | Cobro periódico de la constructora al mandante según avance. Dato C4 |
| **EPP** | Elementos de protección personal: casco, arnés, lentes, guantes |
| **Eje / nivel** | Coordenadas del plano: «eje B, piso 8» |
| **Enfierradura / fierro** | Armadura de acero del hormigón armado |
| **Frente** | Sector de la obra donde trabaja un grupo (p. ej., «piso 8 norte») |
| **Hormigonado** | Vaciado del hormigón en el moldaje |
| **ITO** | Inspección técnica de obra: revisa por el mandante que se cumplan planos y normas |
| **Jefe de terreno (JT)** | Dirige la ejecución diaria; aprueba avance y lo que enseña un maestro. Ve cantidades y tratos, ningún precio |
| **Lámina** | Hoja de un plano (p. ej., E-08). Tiene revisión (rev C) |
| **Libro de obra** | Registro oficial de la obra. Alertín nunca escribe en él; propone el texto |
| **Mandante** | Dueño del proyecto. En suma alzada no ve costos internos de la constructora |
| **Moldaje** | Encofrado que da forma al hormigón |
| **Oficina técnica (OT)** | Cubicaciones, costos, EP, programación, planos y consultas al proyectista |
| **Partida** | Ítem de trabajo del presupuesto (p. ej., «3.2 moldaje losa piso 8») |
| **Prevencionista (PR)** | Gestiona seguridad y salud en el trabajo |
| **«Para construcción»** | Estado de una revisión de plano apta para ejecutar. Alertín solo responde desde estas |
| **RDI / RFI** | Consulta técnica al proyectista |
| **Revisión** | Versión de una lámina. Una revisión reemplazada no se usa |
| **RIOHS** | Reglamento interno de orden, higiene y seguridad |
| **Subcontrato** | Empresa contratada por la constructora para una especialidad |
| **Suma alzada** | Contrato a precio fijo. Caso base de Alertín |
| **Tabiquería** | Muros livianos interiores |
| **Trato / destajo** | Pago a una cuadrilla por cantidad ejecutada. C4 con alcance de cuadrilla |
| **Traslapo** | Longitud en que se superponen dos barras de fierro |

## Normas chilenas citadas

| Norma | Para qué importa |
|---|---|
| **Ley 16.744** | Seguro de accidentes del trabajo y enfermedades profesionales |
| **DS 44/2024** | Reglamento de gestión preventiva. Art. 15: cada trabajador recibe la información de sus riesgos antes de empezar → C0 llega a todos |
| **DS 76** | Empresa principal con subcontratos: sistema de gestión SST, reglamento especial, comité paritario de faena |
| **DS 594** | Condiciones sanitarias y ambientales básicas en los lugares de trabajo |
| **Código del Trabajo art. 183-C** | La empresa principal puede exigir que los contratistas acrediten pago de sueldos y cotizaciones |
| **Ley 21.719** | Protección de datos personales. Voz y huella son biometría. Fecha de vigencia con choque entre fuentes: ver [`DECISIONES.md`](DECISIONES.md) |
| **OGUC / LGUC** | Ordenanza y Ley General de Urbanismo y Construcciones |
| **Subtel** | Regula las radios. FRS de 22 canales a ≤ 0,5 W es legal sin licencia |

## Alertín

| Término | Qué es |
|---|---|
| **Alertín** | El agente de obra: módulo de cintura + agente que conversa. «Alertín propone; una persona decide» |
| **CONSULTA / REPORTE** | Botones del módulo. Solo se capta audio mientras uno está apretado |
| **Clase C0-C5** | Etiqueta de cada dato: seguridad, operación del día, técnico, gestión, comercial, personal |
| **Nivel N1-N5** | Altura del cargo en la pirámide de información |
| **Alcance** | `empresa → obra → frente → cuadrilla → persona` |
| **Pasarela / portero** | Código que decide qué ve cada cargo antes del modelo. No es IA |
| **Escribano** | Bitácora que solo agrega. No es IA |
| **Aprendiz** | IA que convierte lo que enseña un maestro en ficha con autor |
| **Fábrica** | IA que propone especialistas para una obra nueva |
| **Especialista / subagente** | Fierro, moldaje, hormigón, tabiquería. En radio es alcance de herramientas, no otra llamada |
| **Membresía** | Persona + obra + cargo. El cargo es por obra |
| **Turno** | Quién tiene el módulo ahora. Se abre con tarjeta; vence a los 30 min sin uso |
| **Acreditación** | Probar que un WhatsApp es de la persona invitada (código de 10 min) |
| **Propuesta** | Lo que Alertín deja esperando un «sí»: avance, compra, conocimiento, alerta |
| **Obra A / obra B** | Obras ficticias: «Edificio Las Acacias» y «Bodegas Quilicura» (aislamiento) |
| **Misma pregunta, dos tarjetas** | El momento central de la demo |
| **Valla** | Corte del sábado 14:00 |
| **Declaración del 15-dic** | Lo que existía antes del evento, entregado a la organización |

## Técnico

| Término | Qué es |
|---|---|
| **ESP32 WROOM** | Placa con wifi del kit. La del módulo desde el 15-dic |
| **I2S** | Bus de audio digital (micrófono INMP441 y DAC PCM5102) |
| **INMP441** | Micrófono digital I2S |
| **PCM5102** | DAC I2S que saca audio al jack 3,5 mm |
| **RC522** | Lector NFC por SPI. Lee MIFARE Classic; no habla con teléfonos |
| **PN532** | Lector NFC que sí habla con Android (HCE). Opcional |
| **MIFARE Classic** | Tarjeta NFC barata; se clona en segundos. Sirve para demo, no para obra real |
| **NTAG 213/215/424** | Stickers NFC. El 424 DNA firma cada toque |
| **HCE** | Emulación de tarjeta en Android. UID aleatorio: se identifica por APDU |
| **UID** | Identificador de la tarjeta NFC |
| **PTT** | Botón de transmitir de la radio. Alertín no lo aprieta |
| **Kenwood 2 pines / GX12** | Conectores de micrófono de radio |
| **TP4056 / MT3608** | Cargador LiPo y elevador a 5 V |
| **Gateway** | Laptop que recibe del módulo por wifi y corre el backend en la demo |
| **MCP** | Model Context Protocol: cómo Alertín lee software de obra |
| **A2A / Agent Card** | Protocolo y ficha para que otros agentes conozcan a Alertín |
| **LangGraph** | Librería de grafos de agentes (MIT). Camino C |
| **`interrupt()`** | Pausa de un grafo hasta un «sí»; el nodo se re-ejecuta al reanudar |
| **Checkpointer / Store** | Estado técnico de un hilo / saber aprobado. No reemplazan la bitácora |
| **RLS** | Row Level Security de Postgres: filtra por obra |
| **STT / TTS** | Voz a texto / texto a voz |
| **p50 / p95** | Latencia mediana y del 95 % |
| **WABA** | WhatsApp Business Account. Twilio admite uno por cuenta o subcuenta |
| **Plantilla UTILITY** | Mensaje aprobado por Meta para escribir fuera de la ventana de 24 h |
| **Sandbox** | WhatsApp de prueba de Twilio; plan B |
| **`X-Twilio-Signature`** | Firma del webhook. Si `PUBLIC_URL` no calza, 403 |
| **Canario** | Texto secreto en el prompt para detectar fuga |
| **IFC / IDS / BCF** | Modelo BIM abierto / requisitos de información / incidencias. Estándares buildingSMART |
| **GUID** | Identificador de un elemento IFC. No es estable entre exportaciones |
| **GLB** | Formato 3D para el visor web |
