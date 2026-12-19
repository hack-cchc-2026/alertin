# Backlog del hack · 36 horas

**Versión:** 16-dic-2026. **Base:** horas y dueños de [`DECISIONES-CONSEJO-2026-12-08.md`](../contexto/DECISIONES-CONSEJO-2026-12-08.md) §h,
[`ORQUESTACION-LANGGRAPH.md`](orquestacion/ORQUESTACION-LANGGRAPH.md) §11, criterios de terminado de
[`REFERENCIA-HACK.md`](REFERENCIA-PANTALLAS.md) y casos de [`PERMISOS.md`](PERMISOS.md) §8.
**Dueños sugeridos:** Martín hardware · Vicente pasarela y orquestación · Rodrigo conectores, WhatsApp y pitch. El reparto
lo acuerdan los tres.

| Prioridad | Significa |
|---|---|
| **P0** | Sin esto no hay demo. Termina antes del **sábado 14:00** (valla) |
| **P1** | Mejora la demo. Solo si P0 está verde y queda colchón |
| **P2** | Se diseña y se declara; se construye solo si sobra |

Capacidad: ≈ 48 h-persona de ≈ 60 útiles; 12 h de colchón. Ningún extra arranca si se gastó el colchón. Rodrigo sale del
código el sábado 18:00 (DECISIONES-CONSEJO §h).

---

## Hitos fijos

| Cuándo | Qué |
|---|---|
| Vie 18, 16:00 | Puertas. Repo `software/` con primer commit con hora. Medir wifi y 4G en el -1 |
| Vie 18, antes de 17:00 | Confirmar track |
| Sáb 19, 14:00 | **Valla:** el hilo radio → pasarela → respuesta pasa completo o se congela alcance |
| Sáb 19, antes del control | Plan B grabado con hora visible |
| Dom 20 | Solo ensayo y arreglos |

Fuente: [`docs/estrategia/previo/PLAN-HACK.md`](../estrategia/previo/PLAN-HACK.md) «Cronograma».

---

## E1 · Módulo de cintura (hardware y firmware) · Martín

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E1.1 | P0 | Como capataz, acerco mi tarjeta y el módulo sabe que tengo el turno | UID leído a través de la carcasa; tono + LED «hola»; UID enviado al gateway en < 300 ms [I] | 1,5 |
| E1.2 | P0 | Como capataz, aprieto CONSULTA, hablo y suelto | Audio I2S solo mientras el botón está apretado; llega completo al gateway; 0 bytes fuera del botón | 2 |
| E1.3 | P0 | Como capataz, escucho la respuesta en mi audífono | Audio por PCM5102 al jack 3,5 mm; acuse «Recibido» < 1 s tras soltar | 1,5 |
| E1.4 | P0 | Como equipo, sabemos que el módulo nunca transmite | Segunda radio escucha el canal: 0 transmisiones en 20 consultas | 0,5 |
| E1.5 | P1 | Como capataz, distingo escucho · pienso · en cola · negado | Un tono distinto por estado, no solo LED | 1 |
| E1.6 | P1 | Como capataz, aprieto REPORTE | Mismo flujo que E1.2 con `boton=reporte` | 0,5 |
| E1.7 | P1 | Módulo de respaldo emparejado en la mesa | Segundo módulo con turno abierto pasa E1.1-E1.3 | 1 |
| E1.8 | P2 | Si la batería muere, la radio sigue | 5 de 5 sin batería (aplica si hay cable a la radio) | 0,5 |

## E2 · Gateway y voz · Martín + Vicente

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E2.1 | P0 | El gateway recibe UID y audio por wifi y devuelve audio | Contrato de [`ARQUITECTURA.md`](ARQUITECTURA.md) §10 funcionando con el módulo real | 1,5 |
| E2.2 | P0 | Voz a texto en español con vocabulario de obra | 20 preguntas con ruido de betonera: medir aciertos; p50 y p95 anotados | 1,5 |
| E2.3 | P0 | Texto a voz en streaming | Primera palabra ≤ 0,5 s [I] tras el texto | 1 |
| E2.4 | P1 | Público oye la respuesta | Parlante bluetooth del laptop reproduce lo mismo que el audífono | 0,5 |

## E3 · Datos, identidad y turnos · Vicente

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E3.1 | P0 | Base con aislamiento por obra y obra B sembrada | Esquema de ARQUITECTURA §8; semillas de `obras-ficticias/`; P21 pasa | 2 |
| E3.2 | P0 | Tarjeta → turno con cargo por obra | P22, P23 y P26 pasan; el turno vence a los 30 min sin uso | 1,5 |
| E3.3 | P0 | Revocar corta todo en el momento | P24 pasa; revocar corta teléfono, tarjeta, turnos y cola | 1 |
| E3.4 | P1 | Oficina entra con Google | Correo sin invitación ve «Pedir acceso» | 2 |

## E4 · Pasarela (el portero) · Vicente

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E4.1 | P0 | Política v1 cargo × tipo × alcance como JSON versionado | `permisos-v1.json` cargado; cada consulta guarda la versión | 1 |
| E4.2 | P0 | Solo se ofrecen las herramientas del cargo | P01, P04, P10, P13, P15 pasan 5 de 5 | 1 |
| E4.3 | P0 | Filtro de filas y campos después de la herramienta y antes del modelo | P07, P17, P18, P20 pasan | 1 |
| E4.4 | P0 | C0 siempre pasa; C4 y C5 nunca por voz | P02, P11, P19, P30 pasan | 0,5 |
| E4.5 | P0 | Revalidar al entregar; voz ≤ 15 palabras sin montos | P24, P25, P29 pasan | 0,5 |
| E4.6 | P0 | Bitácora de cada consulta con fuente, decisión, costo y latencia | Toda respuesta aparece en `consultas` | 0,5 |

## E5 · Orquestación y modelo · Vicente + Rodrigo

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E5.1 | P0 | Grafo de radio: preparar → responder (timeout 4 s) → entregar → escribano | ≤ 6 s en 18 de 20; si pasa de 4 s, «Lo busco y te llega al WhatsApp» | 4 |
| E5.2 | P0 | Prompts `alertin-radio-v0` y `alertin-whatsapp-v0` copiados con versión; datos envueltos; respuesta solo por `responder` | P27 pasa 5 de 5 | 1 |
| E5.3 | P0 | Eval `hack-30-por-rol` contra la pasarela real | Las 20 negativas 5 de 5 antes del ensayo | 1,5 |
| E5.4 | P1 | Grafo de WhatsApp con especialistas en paralelo | Pregunta que toca fierro, moldaje y hormigón responde con 3 fuentes | 3 |

## E6 · Conectores de solo lectura · Rodrigo

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E6.1 | P0 | Servidor MCP sobre obra A/B ficticias con las herramientas de `CONECTOR-BIM.tools.json` | `bim_lamina` devuelve solo la revisión vigente con fuente | 2 |
| E6.2 | P0 | Lectura de IFC abierto con GUID real | V-B8 con su `ifc_guid` copiado del IFC | 1 |
| E6.3 | P1 | Herramientas de Alertín que pide la matriz: `alertin_plan_del_dia`, `alertin_seguridad`, `alertin_tratos` | P05, P06, P08, P11 pasan | 1,5 |
| E6.4 | P2 | Un MCP oficial de solo lectura (OnStageObra o Kraaft) | Una llamada en vivo con token por obra | 2 |

## E7 · WhatsApp · Rodrigo

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E7.1 | P0 | Acreditación en 3 toques con código atado | Teléfono invitado entra; número distinto rechazado; código vence a los 10 min | 2 |
| E7.2 | P0 | Detalle de una respuesta de radio llega al WhatsApp | Monto de P02 llega solo al WhatsApp del administrador | 1 |
| E7.3 | P0 | Aprobación con botones reanuda el grafo | Botón [Sí] del jefe de terreno confirma la propuesta | 2 |
| E7.4 | P1 | Notas de voz por WhatsApp al mismo backend (plan B de la radio) | Nota de voz → respuesta con el cargo del teléfono | 1 |

## E8 · Propuestas y «el maestro enseña» · Rodrigo

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E8.1 | P0 | Reporte por voz queda propuesto y se aprueba | Diagrama de ARQUITECTURA §5 completo con dos «sí» | 2 |
| E8.2 | P1 | El maestro enseña una vez | Lo enseñado no se usa hasta que JT aprueba; después se cita con autor (P28 pasa) | 3 |

## E9 · Portal · Vicente

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E9.1 | P0 | Aprobaciones y bitácora | Lista de propuestas con Aprobar/Rechazar y consultas con fuente | 2 |
| E9.2 | P0 | Botón Pausar Alertín | P25 pasa en radio y WhatsApp | 0,5 |
| E9.3 | P1 | Personas: invitar, asignar tarjeta, revocar | E3.3 desde la pantalla | 2 |
| E9.4 | P2 | Obra en vivo y Conectores | Métricas de la obra, nunca de personas | 2 |

## E10 · Demo y pitch · Rodrigo (los tres en ensayo)

| ID | P | Historia | Terminado cuando | h |
|---|---|---|---|---|
| E10.1 | P0 | «Misma pregunta, dos tarjetas» ensayado | 20 ensayos; P01 y P02 en vivo | 1 |
| E10.2 | P0 | Plan B grabado con hora visible | Video del recorrido antes del control del sábado | 1 |
| E10.3 | P0 | Las cinco preguntas de las bases en una lámina | Dueño, cuándo actúa, hasta dónde llega, cómo se corrige, qué necesita | 0,5 |
| E10.4 | P0 | Pitch ajustado a la activación decidida | Respuesta «¿Cuándo actúa?» calza con el firmware real | 0,5 |
| E10.5 | P1 | Control de avance: commits con hora y bitácora | Lista de lo construido en el evento | 0,5 |

## P2 que se declaran (no se construyen salvo que sobre)

| Pieza | Fuente |
|---|---|
| Alertín como servidor MCP para otros agentes y Agent Card A2A | DECISIONES-CONSEJO §f |
| Cámara (CAPTURA) y lentes en vivo | [`docs/estrategia/previo/GUION-DEMO.md`](../estrategia/previo/GUION-DEMO.md) §2; el hardware del 15-dic no trae cámara |
| Visor BIM con marcadores | PLAN-HACK pregunta 2 |
| Camino C de identificación (Android HCE + PN532) | [`docs/contexto/ORGANIGRAMA-Y-ROLES.md`](../contexto/ORGANIGRAMA-Y-ROLES.md) §6.5 |

---

## Suma de horas P0

| Dueño | P0 (h) |
|---|---|
| Martín | E1.1-E1.4 + mitad de E2.1-E2.3 ≈ 7,5 |
| Vicente | E3.1-E3.3 + E4 + mitad de E5.1 y E5.3 + mitad de E2 + E9.1-E9.2 ≈ 16 |
| Rodrigo | mitad de E5.1 y E5.3 + E5.2 + E6.1-E6.2 + E7.1-E7.3 + E8.1 + E10 ≈ 18 |

Si Vicente o Rodrigo pasan de 20 h de P0, se recorta E8.1 a un solo «sí» antes de tocar la pasarela.
