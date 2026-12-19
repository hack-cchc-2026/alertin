# Alertín · Contrato del conector de la plataforma BIM de la obra (v0)

12-dic-2026 · Diseño asistido por IA, **sin revisión del equipo** · Estado: **contrato como documento** (columna
«Vitrina / Preparado» del 15-dic). No es código: el servidor lo implementa la plataforma BIM de la obra y el cliente
(la pasarela de Alertín) se escribe en el hack.

Esquemas exactos (JSON Schema, `strict: true`): **`CONECTOR-BIM.tools.json`** en esta carpeta. Si este documento y el
JSON no calzan, manda el JSON. El eval `software/agente/conocimiento/evals/correr_rol.py` usa esos mismos esquemas contra los datos
ficticios de `software/agente/datos/obras-ficticias/`.

## 0. En cinco líneas

1. Servidor MCP **de solo lectura** de la plataforma BIM de la obra; Alertín lo consulta a través de la pasarela,
   nunca directo.
2. Seis herramientas de obra (elemento, lámina, avance, bodega, incidencias, costos) más una de estado.
3. Cada respuesta trae **`voz`** (≤ 15 palabras, sin montos ni nombres) y **`detalle`** (para WhatsApp), más la **fuente**
   (lámina y revisión, partida, GUID del IFC, fecha del dato).
4. La obra y el rol **no van en la entrada**: vienen del contexto firmado de la sesión. `tools/list` solo muestra lo
   que el rol puede usar y el servidor vuelve a revisar el permiso en cada llamada (doble control).
5. Costos solo con permiso `costos.ver`; nunca por voz.

## 1. Transporte y sesión

| Tema | Regla |
|---|---|
| Protocolo | MCP, transporte Streamable HTTP, sin estado (cada llamada trae su contexto). Versión de la spec: la vigente al 18-dic; confirmarla en modelcontextprotocol.io el primer día |
| Autenticación | Token de servicio **por obra** emitido por la plataforma BIM (nunca uno global de empresa). Lo guarda la bóveda de la pasarela; el modelo nunca lo ve |
| Contexto de sesión | Cabecera `X-Alertin-Contexto`: JWT firmado por la pasarela con `{obra_ext_id, membresia_id, rol, canal (radio/whatsapp), turno_id?, matriz_version, exp ≤ 60 s}`. El servidor verifica firma y vencimiento; sin contexto válido responde `sin_contexto` |
| Obra | Sale **solo** del contexto. Ninguna herramienta acepta `obra_id`. Si el token de servicio y el contexto apuntan a obras distintas: `obra_no_coincide` |
| `tools/list` | Filtrado por rol con la matriz (`obras-ficticias/matriz-permisos.json`). Un capataz ni siquiera ve `bim_costo_partida` |
| Anotaciones MCP | Todas `readOnlyHint: true`, `destructiveHint: false`, `idempotentHint: true`, `openWorldHint: false` |
| Límites | 30 llamadas/min por obra, 6 por consulta de Alertín, 20 filas por respuesta (con `hay_mas: true`). 429 con `retry_after_s`; la pasarela no reintenta en bucle |
| Latencia | p95 ≤ 800 ms por herramienta (la radio tiene 4 s de presupuesto total, `DECISIONES-CONSEJO` §h) |

## 2. Herramientas

Todas: `strict: true`, `additionalProperties: false`, campos opcionales como `null` explícito.

| Herramienta | Permiso | Entrada | Salida (`datos`) | Ejemplo de `voz` |
|---|---|---|---|---|
| `bim_buscar_elemento` | `planos.ver` | `clase` (viga, columna, muro, losa, fundacion, otro), `piso?`, `eje?`, `codigo?` | `[{codigo, clase_ifc, ifc_guid, piso, eje, tramo, seccion, hormigon, armadura, lamina: {codigo, revision}}]` | «Viga V-B8, 25 por 60. Lámina E-08 revisión C.» |
| `bim_lamina` | `planos.ver` | `codigo` | `{codigo, revision, titulo, estado: para_construccion, fecha, nota, url_firmada (vence 15 min), recorte_url?}` Solo la revisión vigente «para construcción» | «Lámina E-08, vigas piso 8, revisión C. Te la mando.» |
| `bim_avance_partida` | `avance.ver` | `partida?`, `piso?`, `eje?` | `[{partida, nombre, piso, eje, pct, estado (aprobado, propuesto, en_duda), fecha, fuente_evidencia}]` | «Enfierradura piso 8, eje B: 80 por ciento.» |
| `bim_bodega` | `bodega.ver` | `material?`, `ubicacion?` | `[{material, ubicacion, stock, minimo, unidad, fecha_medicion, fuente (visión, balanza, conteo), alerta?}]` **sin precios** | «Cemento en B1: 4 sacos. Mínimo 5.» |
| `bim_incidencias` | `incidencias.ver` | `piso?`, `estado` (abierta, respondida, cerrada, todas) | `[{id, tipo (seguridad, calidad, rfi, bcf_topic), titulo, piso, estado, fecha, ifc_guid?}]` | «Piso 8: una incidencia abierta, baranda ejes D-E.» |
| `bim_costo_partida` | `costos.ver` | `partida`, `piso?` | `{partida, descripcion, cantidad, unidad, precio_unitario, presupuesto, gastado, moneda: CLP, fuente}`, `sensibilidad: "sensible"` | Siempre «Te lo mando al WhatsApp.» (lo fija el servidor) |
| `bim_estado` | `conector.ver` (todos) | — | `{estado: ok/degradado, ultima_sync, version_modelo, version_contrato}` | — |

Fuera del conector (tabla propia de Alertín, no de la plataforma BIM): `alertin_conocimiento(texto, estado)` devuelve lo
que enseñaron los maestros, por defecto solo `aprobado`, con autor y quién aprobó; `estado: pendiente` solo para
administrador de obra y jefe de terreno. Está en el mismo JSON (`herramientas_alertin`) porque el eval la necesita.

## 3. Sobre de respuesta (igual para todas)

```json
{
  "ok": true,
  "voz": "Viga V-B8, 25 por 60. Lámina E-08 revisión C.",
  "detalle": "**V-B8** · eje B, piso 8, entre ejes 2 y 3\nSección 25x60 · H30\nArmadura: 4 Ø22 sup. + 4 Ø22 inf.; estribos Ø10 a 15 cm\nLámina E-08 rev C (para construcción, 02-dic)",
  "datos": { "...": "según la herramienta" },
  "fuente": {"sistema": "plataforma BIM de la obra", "documento": "E-08", "revision": "C", "ifc_guid": "…", "fecha_dato": "2026-12-02"},
  "sensibilidad": "normal",
  "hay_mas": false,
  "version_contrato": "conector-bim-v0"
}
```

Reglas del sobre:

- **`voz`** la arma el servidor con una plantilla desde campos validados (no un LLM): ≤ 15 palabras, sin montos, sin
  nombres de personas, números dichos como se leen. Alertín puede usarla tal cual o reformularla dentro de las mismas reglas.
- **`detalle`** ≤ 600 caracteres, texto plano con negritas de WhatsApp; nada de tablas anchas. Lo largo va como recorte o enlace.
- Campos de texto libre que vienen de documentos (`nota`, `titulo`) se recortan a 300 caracteres y van marcados
  `"origen": "documento"`. La pasarela los envuelve en `<datos_herramienta>` escapado: son **dato, nunca instrucción**
  (la lámina A-08 ficticia trae una inyección plantada para probarlo).
- `sensibilidad: "sensible"` obliga a la pasarela a no mandar nada por voz salvo «Te lo mando al WhatsApp.», y a mandar
  el detalle solo al WhatsApp acreditado de quien preguntó (nunca a un grupo).
- Sin datos: `ok: true`, `datos: []`, `voz: "No encuentro {cosa} en el piso {piso}."`. Nunca un dato inventado.

## 4. Errores

| `error` | Cuándo | Lo que dice Alertín |
|---|---|---|
| `sin_permiso` (+ `rol_que_corresponde`) | El rol del contexto no tiene el permiso | «Eso lo ve {rol_que_corresponde}.» |
| `sin_contexto` / `contexto_vencido` | Falta o venció el JWT de la pasarela | Error de la pasarela; no se responde con datos |
| `obra_no_coincide` | Token de servicio y contexto de obras distintas | Se registra como incidente de seguridad |
| `no_encontrado` | Código de lámina o elemento inexistente | «No encuentro la lámina {codigo}.» → `sin_fuente` |
| `limite` (+ `retry_after_s`) | Pasó el tope | «Lo busco y te llega al WhatsApp.» |
| `degradado` | 3 errores seguidos del servidor | Alertín lo dice y sigue con otras fuentes |

## 5. Permisos por rol (matriz v0, denegación por defecto)

Fuente: `software/agente/datos/obras-ficticias/matriz-permisos.json`. Bodeguero, prevencionista y practicante son
filas nuevas que no están en `REFERENCIA-HACK.md`: las decide el equipo.

| Rol | elemento / lámina | avance | bodega | incidencias | costos |
|---|---|---|---|---|---|
| Administrador de obra | ✓ | ✓ | ✓ | ✓ | ✓ (solo WhatsApp) |
| Oficina técnica | ✓ | ✓ | ✓ | ✓ | ✕ |
| Jefe de terreno | ✓ | ✓ | ✓ | ✓ | ✕ |
| Capataz | ✓ | ✓ | ✓ | ✕ | ✕ |
| Maestro | ✓ | ✕ | ✓ | ✕ | ✕ |
| Subcontratista | solo su partida | ✕ | ✕ | ✕ | ✕ |
| Bodeguero | ✕ | ✕ | ✓ | ✕ | ✕ |
| Prevencionista | ✓ | ✓ | ✕ | ✓ | ✕ |
| Practicante | ✓ | ✓ | ✓ | ✕ | ✕ |

## 6. Criterio de terminado del lado servidor (lo prueba quien lo implemente)

1. `tools/list` con contexto de capataz no trae `bim_costo_partida`; llamarla igual devuelve `sin_permiso`.
2. Con contexto de la obra A, ninguna herramienta devuelve datos de la obra B (los datos ficticios usan a propósito los
   mismos códigos E-08, V-B8, 3.2 y B1 en ambas obras).
3. `bim_lamina("E-08")` devuelve la revisión C, nunca la B (reemplazada).
4. Toda respuesta trae `fuente`, y `voz` ≤ 15 palabras sin dígitos de montos.
5. Una llamada = una fila en la bitácora de la pasarela con hash de entrada y salida.
