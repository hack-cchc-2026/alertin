# Consola de conectores de Alertín (frontend · trabajo previo)

Hoy publicada en conectores.alertin.cl. Sitio estático de una sola página: Alertín, el agente de obra, con la lista de conectores estilo Instinct y la sección «Cómo se conecta» (Google → obra → conectores por MCP → subagentes por especialidad).

## Archivos

| Archivo | Qué es |
|---|---|
| `src.html` | Fuente de la página (estilos y lógica). Lleva `__CONN__` donde se inyectan los conectores. |
| `conectores.json` | 107 conectores: las 79 fichas de Chile de mapacontech.cl más 28 plataformas fuera del mapa. Estado: `api` (API pública), `export` (por exportación), `acuerdo` (por acuerdo); `sv: 1` = estado por confirmar. |
| `build.py` | Arma `index.html` autocontenido: `python3 build.py` |
| `index.html` | Lo que se publica. No editar a mano: regenerar con `build.py`. |
| `vercel.json` | Cabeceras de seguridad y CSP (sin conexiones salientes salvo Google Fonts). |
| `.vercelignore` | Deja fuera la fuente y este README. |

## Reglas que no se rompen

- Alertín es EL agente de obra: crea subagentes por especialidad (fierro, moldaje, hormigón, tabiquería) que consultan las plataformas de la obra por MCP, en solo lectura. Ningún otro agente ni marca de terceros aparece en la página.
- «Cómo se conecta» es una ilustración: el botón «Continuar con Google» va dibujado, sin el logo oficial de Google, sin enlace y sin campos.

- El modal «Conectar» es una **demostración**: no tiene campos de usuario ni contraseña, no imita ningún login y no hace ninguna llamada. «Simular conexión» solo guarda el estado en `localStorage` del navegador.
- Nada se describe como «integrado»: el copy dice «conectable» o «en el roadmap».
- Monogramas de texto, nunca logos de terceros.

## Fuentes

- Fichas del Mapa ConTech: `https://www.mapacontech.cl/sitemap.xml` (79 URL `/soluciones/ch-*`, leídas el 6-dic-2026); la categoría es el campo «Servicios Asociados» de cada ficha.
- Estado de cada API: revisión de la documentación pública de cada proveedor (27-nov-2026), en la carpeta de investigación del equipo.

## Desplegar

Raíz del proyecto en Vercel = esta carpeta, sin build (framework «Other»). Regenerar `index.html` antes de cada deploy si cambió `src.html` o `conectores.json`.

## Pendiente

- **Falta un correo de contacto propio del equipo Alertín.** El cierre hoy dice «Nos vemos en el Hack 2026 CChC, 18 al 20 de diciembre» y no tiene mailto. Cuando exista el correo, agregarlo al cierre de `src.html` (y al de `../sitio/index.html`) y volver a correr `python3 build.py`.

## Prototipo de la app

`app/index.html` es el prototipo navegable de la app (datos ficticios, sin backend), hecho antes del evento como
referencia de comportamiento. Las pantallas están descritas en [`docs/arquitectura/REFERENCIA-PANTALLAS.md`](../../../docs/arquitectura/REFERENCIA-PANTALLAS.md).
