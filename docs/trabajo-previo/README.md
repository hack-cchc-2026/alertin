# Trabajo previo al evento

Lo que preparamos **antes del viernes 18-dic-2026** y declaramos en la ficha del Hack. Aquí está depurado y ordenado:
entra al repo con commits que empiezan con `previo:`. Lo que no aparece en esta lista se construye durante el evento y la
hora de cada commit lo prueba. La declaración enviada a la organización está en [`DECLARACION.md`](DECLARACION.md).

| Qué | Fecha | Dónde quedó |
|---|---|---|
| Investigación: estado del arte, normativa chilena, mercado, licencias, integraciones, dispositivos, identidad (10 informes) | nov-dic | [`docs/investigacion/`](../investigacion/) |
| Organigrama de obra y matriz de permisos por cargo (clases C0-C5) | 16-17 dic | [`docs/contexto/ORGANIGRAMA-Y-ROLES.md`](../contexto/ORGANIGRAMA-Y-ROLES.md), [`docs/arquitectura/PERMISOS.md`](../arquitectura/PERMISOS.md) |
| Arquitectura, stack y backlog | 16 dic | [`docs/arquitectura/`](../arquitectura/) |
| Diseño del agente, conector de planos (especificación) y orquestación | 8-12 dic | [`docs/arquitectura/agente/`](../arquitectura/agente/), [`docs/arquitectura/orquestacion/`](../arquitectura/orquestacion/) |
| Decisiones de un consejo de revisión (identidad, UX, demo) | 8 dic | [`docs/contexto/DECISIONES-CONSEJO-2026-12-08.md`](../contexto/DECISIONES-CONSEJO-2026-12-08.md) |
| Pitch, guion de demo y plan del hack (versiones anteriores) | 12 dic | [`docs/estrategia/previo/`](../estrategia/previo/) |
| Diseño 3D del módulo de cintura: STL, GLB, renders, medidas | 16 dic | [`hardware/modulo-cintura/`](../../hardware/modulo-cintura/) |
| Materiales, pines y armado del módulo | 13-15 dic | [`hardware/MATERIALES-Y-PINES.md`](../../hardware/MATERIALES-Y-PINES.md) |
| Prototipo físico en el laboratorio Colab 5.0 | 16 dic | [`docs/avance/`](../avance/) (fotos y videos) |
| Kit de WhatsApp sobre Twilio: servidor de prueba, envío, plantillas | 11 dic | [`software/agente/whatsapp/`](../../software/agente/whatsapp/) |
| Prompts v0, evaluaciones (30 preguntas por cargo, inyección) | 12 dic | [`software/agente/conocimiento/`](../../software/agente/conocimiento/) |
| Permisos de las API de 107 plataformas de obra (investigación) | 8 dic | [`software/agente/conocimiento/permisos-conectores/`](../../software/agente/conocimiento/permisos-conectores/) |
| Obras ficticias A y B, personas y tarjetas ficticias, modelos IFC de prueba | 12 dic | [`software/agente/datos/`](../../software/agente/datos/) |
| Consola de conectores (107 plataformas, navegable, sin backend) y prototipo de la app | 8 dic | [`software/plataforma/frontend/`](../../software/plataforma/frontend/) |
| Sitio alertin.cl | 12 dic | [`software/landing/`](../../software/landing/) |

## Lo que no se trajo

Quedaron fuera, porque no son parte de lo que se presenta: otros conceptos de dispositivo que se descartaron (cámara en
el walkie, lentes, cámara fija), el corpus legal en bruto, el video explicativo del hardware y las fichas de trabajo de la
investigación. La plataforma de planos que usamos en la demo la desarrolló antes del hack la empresa de un integrante del
equipo; aquí solo está la especificación del conector de solo lectura.
