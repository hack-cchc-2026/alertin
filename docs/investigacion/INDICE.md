# Índice de la investigación · Alertín

Todo lo investigado entre el 27-nov y el 17-dic, en un solo mapa. El detalle vive en `conocimiento/`; el resumen de
hallazgos en [`RESUMEN.md`](RESUMEN.md).

## En el repo

| Tema | Dónde | Qué trae |
|---|---|---|
| Estado del arte de agentes en obra | `docs/investigacion/research/01` | Qué existe, qué falta |
| Visión, sensores y máquinas | `docs/investigacion/research/02` | Cámaras: medir zonas, no personas |
| Normativa y datos de Chile | `docs/investigacion/research/03` | Ley 21.719, DOM, NCh, fuentes con scraping prohibido |
| Mercado y competencia | `docs/investigacion/research/04` | Quién hace qué en Chile |
| Datasets de visión y licencias | `docs/investigacion/research/05`, `06` | Ningún dataset comercial etiqueta arnés |
| Licencia del IFC de ejemplo | `docs/investigacion/research/07` | Por qué se modeló un IFC propio |
| Mapa ConTech e integraciones | `docs/investigacion/research/08` | 79 soluciones, 17 API verificadas |
| Dispositivos, conectividad y presupuesto | `docs/investigacion/research/09` | Torre de 22 pisos ≈ 0,15 % del costo de obra |
| Identidad, radio y biometría | `docs/investigacion/research/10` | FRS legal, PMR446 no; NFC sí, biometría no |
| Base de conocimiento de obra | `conocimiento/conocimiento/` (341 fichas, `INDICE.md`, `PROTOCOLO.md`) | Normativa laboral, permisos, calidad, EPP, alertas, evidencia digital |
| Permisos de 107 software | `software/agente/conocimiento/permisos-conectores/lotes/lote-1..6.json` | Qué puede leer Alertín en cada uno, quién autoriza |
| Corpus legal | `conocimiento/corpus-legal/` | Artículos troceados con fuente |
| Evals | `software/agente/conocimiento/evals/` (`hack-30-por-rol.jsonl`, `inyeccion-v0.jsonl`) | 30 casos por cargo, inyección, aislamiento entre obras |
| Prompts | `software/agente/conocimiento/prompts/` | Radio y WhatsApp v0 |
| Obras ficticias e IFC | `conocimiento/hack-prep/` | Obra A «Las Acacias», obra B, personas y tarjetas ficticias |
| Hardware | `hardware/` | Radio inteligente, tres dispositivos, piezas imprimibles, módulo de cintura |
| Orquestación | `ORQUESTACION-LANGGRAPH.md`, `PROPUESTA-ORQUESTACION.md` | Caminos A y C, presupuesto de 6 s por radio |
| Consejo de 10 miradas | `DECISIONES-CONSEJO-2026-12-08.md` | Identidad, UX, demo, portal, textos de error, aviso de privacidad |
| Roles y permisos | `docs/contexto/ORGANIGRAMA-Y-ROLES.md` → `docs/arquitectura/PERMISOS.md` | Matriz de Martín, lista para programar |

## Registro de las sesiones de trabajo (Notion de Rodrigo)

Diez sesiones guardadas con todo el detalle. Piden acceso al Notion de Rodrigo.

| Fecha | Qué se hizo | Enlace |
|---|---|---|
| 27-nov | Base de conocimiento (121 fichas), consejos, investigación de mercado, presupuesto y normativa, landing y video | [sesión](https://www.notion.so/426a6b9434ae810d9ba6ed6632a757a6) |
| 28-nov | Radio en Blender (4 formatos, 26 piezas), cierre del loop de conocimiento (163 fichas) | [sesión](https://www.notion.so/426a6b9434ae8187ae16ff040e16a144) |
| 28-nov | Kit 3D: radio, cámara con mini-grúa y piezas para Bicho | [sesión](https://www.notion.so/426a6b9434ae81e0b2e3c9dcda964e71) |
| 6-dic | Nace Alertín: videos, alertin.cl, conectores, repo del equipo | [sesión](https://www.notion.so/42fa6b9434ae81e396eacd6183381347) |
| 8-dic | Consola de conectores, permisos de 107 software, consejo, prototipo | [sesión](https://www.notion.so/430a6b9434ae81bbb536eaf13b15e6d2) |
| 8-dic | Orquestación con LangGraph | [sesión](https://www.notion.so/430a6b9434ae81828f5cffeed0a383d5) |
| 12-dic | WhatsApp por Twilio (subcuenta, sandbox, webhook) | [sesión](https://www.notion.so/434a6b9434ae81499476d9b07f5f04eb) |
| 12-dic | IFC de la obra demo y de la sede del hack, evals | [sesión](https://www.notion.so/434a6b9434ae8178813fec26264ebd43) |
| 13-dic | Tres dispositivos, piezas 3D, interfaz glass, pitch, video de hardware | [sesión](https://www.notion.so/435a6b9434ae81c1908ccd8b78a20d20) |
| 13-dic | Plan de la demo: radio → plataforma BIM en < 5 s | [sesión](https://www.notion.so/435a6b9434ae8115b948e7a22508528b) |
