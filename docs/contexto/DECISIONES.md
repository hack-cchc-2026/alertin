# Registro de decisiones · Alertín

Una fila por decisión, la más nueva arriba. Si dos chocan, manda la de fecha más reciente.

| Fecha | Decisión | Quién | Fuente |
|---|---|---|---|
| 17-dic | Organigrama: pirámide N1-N5, clases C0-C5, alcance empresa→obra→frente→cuadrilla→persona, filtro **antes** del modelo | Martín y Vicente | `docs/contexto/ORGANIGRAMA-Y-ROLES.md` |
| 17-dic | Demo con 3 cargos: maestro («¿qué hago hoy?»), capataz (pide costo y se le niega), jefe de terreno (recibe resumen) | Martín y Vicente | `docs/contexto/ORGANIGRAMA-Y-ROLES.md` |
| 17-dic | Identificación camino A (tarjeta física + RC522) para la demo; el notebook es el servidor. Camino C (Android HCE + PN532) después del hack | Martín | `docs/contexto/ORGANIGRAMA-Y-ROLES.md` |
| 17-dic | Un solo repo privado `alertin`; se trabaja en `dev`; `main` es lo que se presenta; código del evento en `software/` | Rodrigo | `README.md` |
| 16-dic | Placa: ESP32 clásica del kit (WROOM, USB-C) | Lab | `docs/contexto/DECISIONES.md` |
| 16-dic | Formato módulo de cintura con carcasa impresa; audífono de una oreja por DAC PCM5102 y jack 3,5 mm | Martín | `docs/contexto/DECISIONES.md` |
| 16-dic | Micrófono INMP441 I2S (lo compró el profe Felipe); RC522 dentro de la carcasa | Martín, profe Felipe | `docs/contexto/DECISIONES.md` |
| 16-dic | Red: wifi a un notebook que hace de gateway; cable a la radio opcional (GX12 + PC817) | Equipo | `docs/contexto/DECISIONES.md` |
| 15-dic | Pinout del módulo (mic 26/25/33, RC522 5/18/23/19/22, DAC 27/14/13, botones 32/4, LED 16/17) | Martín | `hardware/MATERIALES-Y-PINES.md` |
| 12-dic | WhatsApp por Twilio en **subcuenta propia «Alertín»**; sandbox como plan B; firma de Twilio siempre exigida | Rodrigo | `software/agente/whatsapp/README.md` |
| 12-dic | El agente no se escribe antes del evento: antes solo datos, modelos, evals, prompts e infraestructura, y se declaran | Equipo | Bases del hack |
| 8-dic | Alertín es la única voz; especialistas detrás. Portero (permisos) y escribano (bitácora) son código, no IA | Propuesta, decide el equipo | `ORQUESTACION-LANGGRAPH.md` |
| 8-dic | Por radio: router en código + 1 vuelta de herramientas, timeout 4 s → WhatsApp | Propuesta | `ORQUESTACION-LANGGRAPH.md` |
| 8-dic | Consola de conectores con logos reales + leyenda (no monogramas) | Rodrigo | `software/plataforma/frontend/` |
| 6-dic | Nombre **Alertín**; proyecto del equipo, sin marcas de empresas de los integrantes | Rodrigo | `CONTEXTO-EQUIPO.md` |
| 6-dic | Modelo: login → obra → conectores de solo lectura → especialistas → las personas los nutren → «Alertín propone, una persona decide» | Rodrigo | `CONTEXTO-EQUIPO.md` |
| 27-nov | El walkie-talkie es el canal principal de voz | Rodrigo | Investigación previa |
