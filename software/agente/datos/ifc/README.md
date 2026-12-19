# IFC de preparación · Hack CChC 2026

12-dic-2026 · preparación declarable el 15-dic como **«Preparado»** (modelos de datos, no código de la demo).
Lo hizo el especialista openBIM del equipo con IfcOpenShell. **Todo es FICTICIO o APROXIMADO.**

| Carpeta | Qué es | Rótulo |
|---|---|---|
| `obra-a-las-acacias/` | Obra ficticia A «Edificio Las Acacias», la de los guiones de radio y WhatsApp | **ficticio** |
| `cchc-interior/` | Interior del piso -1 de la sede CChC donde se hace el hack (y la platea del auditorio en el -2) | **aproximado · ficticio · sin planos oficiales** |
| `bsi-simple-scene-ifc4/` | Respaldo de buildingSMART (CC BY 4.0), sin cambios | de terceros |

El rótulo va también dentro de cada archivo: cabecera `FILE_DESCRIPTION`, `IfcProject.Description` y el pset
`Alertin_Rotulo` del edificio.

## ¿La CChC entrega un modelo para el hack?

**No.** Revisado el 12-dic en las Bases Generales v3 (3-dic-2026) y en `innovacion.cchc.cl/hack2026cchc`: no se
menciona ningún modelo BIM, IFC ni plano. El Anexo 1 lista como insumos «documentos públicos reales…, material
anonimizado que aportan las empresas, y datos propios del equipo con su origen declarado». Si una empresa socia aporta un
modelo el día del evento, se usa ese y estos quedan de respaldo. Estos dos IFC son «datos propios del equipo con su
origen declarado».

**Sede del evento:** las bases (Anexo 2) dicen **Av. Apoquindo 6750, piso -1, Las Condes**, no Marchant Pereira 10
(la sede antigua; BiT 98 cuenta que la CChC estuvo más de 20 años en Marchant Pereira antes de trasladarse a Las Condes).
Por eso se modeló el piso -1 de Apoquindo 6750.

## Contenido

| Modelo | Clases (IfcProduct) | Peso |
|---|---|---|
| `obra-a-las-acacias.ifc` | 13 IfcBuildingStorey (P1-P12 + Cubierta) · 192 IfcColumn · 192 IfcBeam · 117 IfcSlab · 72 IfcWall · 48 IfcWindow · 48 IfcOpeningElement · 13 IfcGrid · 1 IfcSpace «Bodega» | 2,3 MB |
| `cchc-interior.ifc` | 2 IfcBuildingStorey (-2, -1) · 23 IfcWall · 20 IfcDoor · 20 IfcOpeningElement · 14 IfcSpace · 12 IfcColumn · 8 IfcTransportElement (ascensores) · 6 IfcSlab · 2 IfcStair · 1 IfcGrid | 0,2 MB |

Los dos son IFC4, en metros, con:
- grilla `IfcGrid` A-D / 1-4;
- material `IfcMaterial` con estilo de superficie (color) en cada sólido;
- clasificación «Alertín Itemizado Demo 2026», un sistema propio para no depender de licencias de Uniclass u OmniClass
  (3.1 Losa HA, 3.2 Pilar HA, 3.3 Viga HA, 3.4 Muro HA, 3.5 Escalera HA, 4.1 Tabique, 6.1 Ventana, 6.2 Puerta, 7.1 Ascensor);
- `Qto_*BaseQuantities` calculados sobre la geometría con `ifc5d` 0.9.0;
- pset `Alertin_Ubicacion` (Piso, Eje, EjesQueToca) para que las consultas por eje y piso no dependan de la geometría;
- `IfcOwnerHistory` sin datos personales: organización «Equipo Alertín», persona = rol «Modelador», sin nombre ni correo;
- GlobalId deterministas (uuid5 sobre el nombre del elemento): regenerar da los mismos GUID y el mismo archivo.

### Obra A «Edificio Las Acacias» (ficticio)

Sigue `../PLAN-IFC-PROPIO.md` §3, adaptado a 12 pisos y a la grilla A-D × 1-4 de los guiones.

- Ejes A-D en X: 0, 6, 12 y 18 m. Ejes 1-4 en Y: 0, 5, 10 y 15 m. 2,70 m entre losas.
- Por piso: 16 pilares de 0,40 × 0,40, H30, más 9 paños de losa de 0,18. Cada paño es un `IfcSlab`, así que tiene GUID
  propio y el avance parcial no obliga a partir un GUID.
- Vigas de 0,25 × 0,50 (0,32 descolgada). Las de eje letra van continuas de 1 a 4 y se llaman `V-<eje><piso>`.
  Las de eje número van por vano.
- Muros de HA de 0,20 (H25) en las fachadas 1 y 4, con 4 ventanas por piso (`IfcOpeningElement` + `IfcWindow`).
- **Viga del eje B del piso 8 = `V-B8`**, ligada a la lámina **E-08** de dos maneras: la propiedad
  `Alertin_Documentacion.Lamina` y una `IfcDocumentReference` «E-08» (rev. B). Cada piso tiene su lámina, de E-01 a E-12,
  y la cubierta usa la E-13.
- Avance sembrado en el pset propio `Alertin_Avance` (Moldaje, Fierro, Hormigon: NO_INICIADO / EN_EJECUCION / EJECUTADO):
  - P1-P7: todo ejecutado.
  - P8, losa y vigas: moldaje listo salvo lo que toca el eje D, que sigue en ejecución. Así el reporte «avance eje D,
    moldaje listo» del guion tiene sentido. El fierro está en ejecución en el eje A y en el vano A-B, y el hormigón no
    se ha iniciado.
  - P9 en adelante, y los pilares y muros del P8: no iniciado.
- Bodega: `IfcSpace` B-01, LongName «Bodega», de 3 × 2 m, en el piso 1 entre los ejes A-B / 1-2.
- **No** trae `Alertin_ControlAvance.EstadoAvance`. Esa propiedad la escribe Alertín en vivo, así que P8 del IDS parte
  en 0 de M, como pide el plan.

### Sede CChC, piso -1 (aproximado)

| Medida o elemento | De dónde sale |
|---|---|
| Dirección y piso del evento (Apoquindo 6750, piso -1) | Bases Hack CChC 2026 v3, Anexo 2 · **verificado** 12-dic |
| Auditorio para 418 personas entre los niveles -1 y -2, con lobby, cafetería y salas de reuniones | Revista BiT 98, sept-2014, «Edificio corporativo de la CChC» · **verificado** en el texto, pero es de la etapa de proyecto |
| Marco perimetral de vigas y columnas con núcleo; muros perimetrales de HA en el subterráneo | BiT 98 (VMB Ingeniería Estructural) · proyecto 2014 |
| 4 ascensores de plantas bajas y 4 de plantas altas con parada en -2 y -1; escaleras presurizadas | BiT 98 · proyecto 2014 |
| 9 subterráneos en 28 m de profundidad → 4,0 m para el piso -1 | **inferido** (supuesto del equipo) |
| Grilla A-D cada 12 m × 1-4 cada 10 m, pilares de 0,80 × 0,80, losa de 0,25, muros de 0,30 | **inventado** |
| Distribución: auditorio en A-B, núcleo en B-C / 2-3, foyer, cafetería, pasillo, 3 salones de trabajo, baños, bodega (B-01, 27 m²) | **inventado** |
| Puertas, tabiques y escaleras de un tramo | **inventado**, simplificado |

Solo se modela un sector de unos 1.080 m² (36 × 30 m). El edificio real tiene 22 pisos y 9 subterráneos, que no se
modelan. No se encontraron planos públicos ni planos de evacuación del edificio. Por lo mismo, **este modelo no sirve
para evacuación, seguridad ni ninguna decisión sobre el edificio real**. Sirve para que Alertín responda «¿dónde está
la bodega?» en el lugar del evento.

## Validación (12-dic-2026)

- Los dos archivos abren con IfcOpenShell 0.9.0.post1 y con web-ifc 0.0.57 (el lector de la plataforma BIM de la obra).
  web-ifc dio 621 mallas en la obra A y 71 en la sede, todas con el color del archivo. Los `IfcSpace` no salen como
  malla en `StreamAllMeshes`, pero sus propiedades sí se leen.
- Cálculo a mano contra `ifc5d`:
  - `V-B8`: 0,25 × 0,32 × 15,4 = 1,232 m³ → `NetVolume` 1,232.
  - Paño de 6 × 5 × 0,18 = 5,40 m³ → 5,40.
  - Muro MN-LR: 10 × 0,20 × 4,0 = 8,0 m³, menos 4 puertas de 1,0 × 2,2 × 0,20 = 6,24 m³ → 6,24.
- `python -I validar_ids.py` (`../ids/avance-propio.ids`, válido contra el XSD de IDS 1.0) sobre la obra A:

  | Especificación | Aplica a | Cumplen |
  |---|---|---|
  | P1 GlobalId · P2 contenido en piso · P3 partida · P5 hormigón | 573 | 573 |
  | P4a muros / P4b losas / P4c pilares / P4d vigas con NetVolume | 72 / 117 / 192 / 192 | todos |
  | P6 bodega con NetFloorArea | 1 | 1 |
  | P7 sin proxies | 0 (prohibición) | pasa |
  | P8 estado de avance (lo escribe Alertín) | 573 | **0**, esperado |

- `python -I consultas_demo.py`: **13 de 13** consultas de los guiones encuentran su elemento. Por ejemplo:
  - «detalle viga eje B piso 8» → `V-B8`, lámina E-08 rev. B, con su GUID.
  - «avance eje D moldaje» → piso 8 (el piso en curso), 8 elementos de losa y vigas en ejecución.
  - «viga eje E piso 8» → «No encuentro viga en el eje E, piso 8. ¿Otro eje?».
  - «dónde está la bodega» → B-01, tanto en la obra A como en la sede.
  - El IDS no cubre la geometría, las interferencias ni el contenido de las láminas.

SHA-256 (regenerados el 12-dic; deben repetirse al regenerar):

```
737dd4699a62839b0c83b1addbda34e2a40510674471e94d32d20bd44d5290f1  obra-a-las-acacias/obra-a-las-acacias.ifc
305c6d780896bbed9828da3daa2d54e6338d55ae99da5a154501fc30da2bf78d  cchc-interior/cchc-interior.ifc
```

## Cómo regenerar

```bash
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt     # .venv/ está ignorado por git
.venv/bin/python -I obra-a-las-acacias/generar_las_acacias.py
.venv/bin/python -I cchc-interior/generar_cchc_interior.py
.venv/bin/python -I validar_ids.py
.venv/bin/python -I consultas_demo.py "detalle viga eje B piso 8"
```

`comun.py` trae las piezas compartidas: GUID deterministas, owner history, estilos, grilla y cantidades. Ningún
archivo pesa más de 20 MB, así que los .ifc se versionan.

## Licencia

Los dos modelos y los scripts son del Equipo Alertín. Se hicieron desde cero, sin copiar geometría de terceros. El
interior de la sede describe un edificio real solo a partir de datos publicados, citados arriba, y no reproduce planos
de la CChC ni de sus arquitectos (Borja Huidobro con Atelier A4, según BiT 98). Si la CChC lo pide, se retira.
`bsi-simple-scene-ifc4/` sigue con su CC BY 4.0 de buildingSMART International.

## Fuentes

- Bases Generales Hack CChC 2026 v3: https://cdn.prod.website-files.com/66e838bf0c96df9e55a46891/6b11cefc580f32b055d690fa_v2%20Bases%20Generales%20Hack%20CChC%202026.pdf (leído 12-dic)
- Página del hack: https://innovacion.cchc.cl/hack2026cchc (leído 12-dic)
- BiT 98, sept-2014, «Edificio corporativo de la CChC»: https://vmb.cl/wp-content/uploads/2023/07/Ver-Articulo-Completo.pdf (leído 12-dic)
