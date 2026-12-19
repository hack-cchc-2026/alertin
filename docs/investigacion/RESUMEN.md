# Lo que aprendimos · resumen

Lo que hay que saber antes de programar o pitchear. [V] verificado con fuente, [I] inferido.

## Producto y mercado

- La diferencia no es la cámara (ya hay quien pone cámara en la grúa): es **juntar varias fuentes, preguntar por radio o
  WhatsApp y cerrar en una propuesta que aprueba una persona**.
- El Mapa ConTech de la CChC lista 79 soluciones chilenas; 17 con API verificada; Calidad Cloud la más abierta [V].
- MCP oficiales que existen: OnStageObra (OAuth 2.1, 5 scopes de lectura) y Kraaft [V].
- Casi ningún proveedor tiene permisos por recurso: lo que acota a Alertín es una **cuenta de servicio de solo lectura**.
  Excepciones: Microsoft Graph (`Sites.Selected`) y Maturix (llave por proyecto) [V].
- Rúbrica del hack: demostración 30 %, pertinencia 25 %, decisiones técnicas 25 %, valor de uso 20 % [V].

## Legal y normativa

- Ley 21.719 de datos personales: vigencia en disputa (1-dic-2026 o 15-oct-2027 por Ley 21.855). Diseñar como si
  rigiera hoy.
- Radio: FRS 462/467 MHz es legal (≤ 0,5 W); **PMR446 no es legal en Chile** [V].
- Cámaras en faena: medir zonas, no personas (DT 2328/130) [V].
- Biometría: no. La tarjeta NFC prueba posesión, no persona.
- Evidencia: una bitácora con hash prueba integridad, **no fecha**. Para fecha hace falta sello de tiempo de un
  prestador acreditado (Ley 19.799) [V].
- El libro de obra de obra privada sigue en papel. Alertín no escribe en él.
- Prohibido hacer scraping de Diario Oficial, Contraloría, cdt.cl y el buscador del INN (robots.txt) [V].

## Técnica

- Por radio, la consulta tiene que caber en ~6 s: router en código + 1 vuelta de herramientas = 2 llamadas al modelo
  (subagentes como herramientas serían 4) [V doc oficial].
- En LangGraph, al reanudar tras `interrupt()` el nodo corre de nuevo desde el principio: nada de efectos antes de la
  pausa [V].
- Twilio: 1 cuenta de WhatsApp Business por cuenta o subcuenta → Alertín va en subcuenta propia [V].
- Una foto de WhatsApp enviada como imagen pierde el EXIF: pedirla «como documento» [V].
- El GlobalId de un IFC no está garantizado entre exportaciones [V].
- ESP32 clásica no comprime Opus con holgura → PCM 16 kHz mono al gateway [I].

## Hardware

- Una placa sirvió de referencia para tres dispositivos (XIAO ESP32-S3 Sense); en el lab se decidió la **ESP32 clásica
  del kit** (16-dic).
- El micrófono y el PTT de la radio quedan cableados directo a la radio: **por cableado el módulo nunca puede
  transmitir**.
- Alertas propuestas: crítica por radio (sin respuesta en 2 min → llamada; 5 min → cadena), urgente por WhatsApp,
  informativa al resumen de las 07:30. Topes por turno según cargo.

## Lo que se descartó y por qué

- Escaneo LiDAR y bodega por visión: no caben en 36 horas.
- Grúa impresa completa: 1,7-1,9 kg de PETG y 90-140 h de impresora [I].
- Datasets de EPP con licencia no comercial: no se usan.
- IFC de ejemplo con licencia dudosa: se modeló uno propio.
