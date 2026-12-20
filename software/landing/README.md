# alertin.cl · la presentación del pitch

`alertin.cl` es la presentación del pitch (una sola página). Desde el 20-dic parte con **Alertín, el agente en obra**
(retrato a pantalla completa) y sigue con «Toda obra necesita una radio».

- «Entrar a la plataforma» (arriba a la derecha) y «Ir a la demo» (escena «Un día en la obra») abren el Resumen de la
  app en otra pestaña y dejan la presentación esperando en escalabilidad, para no repetir láminas al volver.
- Volver de la demo a mano: tecla **C** o `alertin.cl/?desde=demo`.
- La landing anterior sigue en [`/sitio/`](sitio/index.html).

## Configuración

Todo en el bloque `window.ALERTIN` al inicio de `index.html`:

| Clave | Qué hace | Hoy |
|---|---|---|
| `PLATAFORMA` | Destino de «Entrar a la plataforma» (landing) y de «Ir a la demo» (presentación): el **Resumen** de la app | `https://app.alertin.cl/` hasta que T3 confirme la URL del Resumen |
| `RETORNO` | Escena de la presentación a la que se vuelve después de la demo | `escala` |
| `CONECTORES` / `PORTAL` / `REPO` | Tarjetas del hub | conectores.alertin.cl · alertin-agente.vercel.app/portal · GitHub |
| `WHATSAPP` | Número sin «+» ni espacios para `wa.me`. **Vacío = la tarjeta no se muestra** | vacío |
| `ONEPAGER` | PDF del one-pager. Solo se muestra si la ruta responde un PDF | `/alertin-one-pager.pdf` (falta subirlo a esta carpeta) |

## Modos

| URL | Para quién | Qué cambia |
|---|---|---|
| `alertin.cl` | Público | Se recorre con scroll o toque; los videos de etapa van de fondo y el contenido se ve de inmediato |
| `alertin.cl/?presentar` | Pitch en vivo | Videos de entrada a pantalla completa y ayuda de teclas: ↑↓ escenas · V videos · N notas · T cronómetro · R repetir · B negro · F pantalla completa · Enter salta el video |
| `alertin.cl/?auto` | Pantalla de stand | Avanza sola cada 12 s cuando nadie toca |

## Archivos

- `index.html`: la presentación (19 escenas, con la apertura de Alertín; retrato en `img/alertin-heroe.webp`, guion v5.2 del 20-dic: dolor, solución, cuatro demos, monitor, escalabilidad, equipo y cierre; «Permisos» y «Cinco preguntas» quedan después del cierre como apoyo para preguntas). `img/`: fotos y render (créditos en `img/CREDITOS.md` y en
  `docs/estrategia/presentacion/README.md`), `img/modulo-glb.js` es el modelo del módulo en base64.
- `vid/*.mp4`: videos de etapa (HyperFrames, sin audio), se cargan al llegar a la escena anterior.
- `lib/three/`: three.js 0.160 (MIT) servido desde el propio sitio, sin CDN.
- `vercel.json`: cabeceras de seguridad y CSP (`'wasm-unsafe-eval'` por el decodificador meshopt del modelo 3D; `blob:`
  en `img-src`/`connect-src` por las texturas que GLTFLoader arma en memoria).

## Probar en local

```bash
cd software/landing && python3 -m http.server 8765
# http://localhost:8765/  ·  http://localhost:8765/?presentar  ·  http://localhost:8765/sitio/
```

Para cambiarla: edita, abre un PR a `dev` y, al mergear a `main`, Vercel publica.
