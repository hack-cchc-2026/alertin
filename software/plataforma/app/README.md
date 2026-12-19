# App web de la plataforma · Next.js (código del evento)

**La llevan:** Rodrigo y Vicente · **Escrita el 18-dic-2026 en el Hack** (ver la hora de cada commit).

| Ruta | Qué muestra |
|---|---|
| `/` | **Monitor en vivo** (lo que se proyecta en la demo): cargo de la última tarjeta, eventos del módulo, consultas y alertas del oyente de canal, con Supabase Realtime |
| `/bitacora` | Consultas con su decisión, clase, herramienta, fuente y costo; acciones (WhatsApp, llamada, borrador de correo) |
| `/propuestas` | Lo reportado con REPORTE, con **Aprobar / Rechazar** (decide la base, no el navegador) |
| `/conectores` | La consola de conectores estática de [`../frontend/`](../frontend/) (trabajo previo), servida **tal cual** |
| `/entrar` | Login de oficina con Google (Supabase Auth). Terreno no entra aquí: usa la tarjeta o WhatsApp |

Con varias obras, `?obra=B` cambia de obra (solo las que RLS te deja ver).

## Correr

```bash
cd software/plataforma/app
npm install
npm run dev          # http://localhost:3000
npm run build        # lo mismo que corre Vercel
```

**Sin Supabase configurado la app no se bloquea:** corre en **modo ejemplo**, con los datos ficticios de la semilla y
una franja amarilla que dice «MODO EJEMPLO». En el monitor aparece «Simular tarjeta (ejemplo)» para ensayar sin módulo.
Aprobar o rechazar en modo ejemplo no se guarda.

**Con Supabase:** copia `.env.example` a `.env.local` y completa `NEXT_PUBLIC_SUPABASE_URL` y
`NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Toda página pide sesión y lee con **la sesión del usuario**: la base (RLS) decide
qué ve cada cargo. La app **no usa ni necesita** la llave de servidor.

## Cómo se arma

- `src/lib/datos.ts`: todas las lecturas. Con Supabase usa la sesión; sin Supabase, `src/lib/ejemplo.ts`.
- `src/proxy.ts`: refresca la sesión y manda a `/entrar` a quien no la tiene (Next 16 renombró `middleware` a `proxy`).
- `src/components/Monitor.tsx`: se suscribe a `eventos_modulo`, `consultas` y `alertas_canal` de la obra.
- `scripts/copiar-conectores.mjs`: copia `../frontend/index.html` y `../frontend/logos/` a `public/conectores/` antes
  de `dev` y `build`. La copia no se versiona.
- `next.config.ts`: cabeceras de seguridad y CSP; `/conectores` conserva la CSP de su propio `vercel.json`.

## Vercel (lo hace Rodrigo)

1. Proyecto nuevo en Vercel, en la cuenta **del equipo**, conectado a `hack-cchc-2026/alertin`.
2. **Root Directory = `software/plataforma/app`** (Settings → Build and Deployment). El framework se detecta solo
   (`vercel.json` lo fija en `nextjs`).
3. Dejar activado **«Include files outside the Root Directory in the Build Step»**: la copia de la consola lee
   `../frontend/`. Si se apaga, `/conectores` queda vacío (el build avisa y sigue).
4. Variables (Production y Preview): `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Nada más.
5. Agregar la URL de Vercel en Supabase → Authentication → URL Configuration (ver [`../backend/README.md`](../backend/README.md)).
