# Presentación del pitch

Página HTML de 15 escenas a pantalla completa. Se abre `index.html` en el navegador (o con `python3 -m http.server`
dentro de esta carpeta) y se recorre con scroll o con las flechas.

| Tecla | Qué hace |
|---|---|
| ↑ ↓ ← → · espacio | Escena anterior o siguiente |
| N | Notas de orador (el guion de [`../PITCH.md`](../PITCH.md)) |
| T | Inicia o pausa el cronómetro · `0` lo reinicia |
| R | Repite la animación de la escena (WhatsApp, correo, llamada, identidad) |
| B | Pantalla negra |
| F | Pantalla completa |

Las escenas 7 a 10 animan cada prueba de la demo: sirven de plan B si un paso en vivo no llega. Los datos que muestran
son ficticios (obra Las Acacias, lámina E-08, proveedor de hormigón ficticio).

## Imágenes

- `modulo-heroe.webp`: render propio del módulo (de `hardware/modulo-cintura/renders/`).
- `lab-*.webp`, `hack-*.webp`: fotos propias del equipo (de `docs/avance/fotos/`).
- `grua-cielo.webp` (Tícia Vesztergombi):
  Unsplash License, créditos en [`software/landing/img/CREDITOS.md`](../../../software/landing/img/CREDITOS.md).

## Versión 3 (19-dic): 3D y fotos reales

- **Módulo en 3D**: `img/modulo-glb.js` es `hardware/modulo-cintura/modulo.glb` recomprimido con meshopt y guardado en base64 (el visor de artifacts no sirve `.glb`) (three.js lo
  descomprime sin pedir archivos afuera). Se arma al entrar a «Alertín», se abre en la escena nueva «Por dentro» con
  etiquetas y vuelve en el cierre. Si el navegador no tiene WebGL, se ven los renders (`modulo-heroe.webp`,
  `modulo-explotado.webp`).
- **Títulos** entran letra por letra; las fotos de fondo tienen movimiento lento y siguen al mouse.

### Créditos de fotos (Licencia Unsplash, uso libre)

| Archivo | Autor |
|---|---|
| `obra-gruas-atardecer.webp` | Feng Sun (unsplash.com/photos/5AmT_FPF5Jo) |
| `gruas-violeta.webp` | Artem Labunsky (unsplash.com/photos/c9p30E94OUU) |
| `radio-chaleco.webp` | Egor Myznik (unsplash.com/photos/FU-xytmckg0) |
| `hormigonado-carretilla.webp` | Mugabi Owen (unsplash.com/photos/7X4Udm-RXwU) |
| `camion-hormigon.webp` | Troy Allen (unsplash.com/photos/w74AbGA1Sag) |
| `enfierradura.webp` | Toni Reed (unsplash.com/photos/dSjrv4w1g1Q) |
| `cuadrilla-revision.webp` | Wasif Ali (unsplash.com/photos/fBtNXtM4o3k) |
| `estructura-obra.webp` | Abhishek Kirloskar (unsplash.com/photos/hmrxzjBaonA) |

## v4 · videos por etapa (19-dic)

- `videos/etapas/` es un proyecto HyperFrames: una película de 78 s, 13 etapas de 6 s. `assets/obra3d.js` arma en three.js
  la torre de referencia (modelo IFC4 → GLB armado por el equipo desde fuentes públicas; no es as-built), una grúa torre
  procedural y una ciudad de contexto; las etapas 2D son SVG + GSAP.
- Render: `npx hyperframes render -o renders/etapas.mp4` y corte por etapa con ffmpeg a `vid/<escena>.mp4`, de 0,1 a 2 MB cada uno.
- En el deck, las tomas 3D (inicio, costo, demo, piloto y cierre) quedan de fondo. Con **V** (activo por defecto), cada etapa abre
  con su video a pantalla completa y el contenido entra al terminar. **Enter** salta el video. Para el pitch en vivo
  conviene apagarlo con V: los videos de entrada suman cerca de 70 s.
- `assets/modelos/cchc.glb` no está en el repo (está en `.gitignore`): el modelo de referencia queda fuera del repo público hasta que el equipo lo decida.
- three.js 0.160 (MIT) se incluye en `assets/lib/`. Los videos no tienen audio.
- El artifact del equipo (DdA3UM1Z…) es de otra organización y no acepta MP4. Ahí los videos van como `vid/<escena>-mp4.js`
  (base64), que el deck carga si el MP4 no responde. Se regeneran con
  `for f in vid/*.mp4; do printf 'export default "%s";\n' "$(base64 -i $f | tr -d '\n')" > "${f%.mp4}-mp4.js"; done`. Están en `.gitignore`.
