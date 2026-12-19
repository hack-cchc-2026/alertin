# CLAUDE.md · plataforma

Aplica a `software/plataforma/`. Las reglas generales están en [`../../CLAUDE.md`](../../CLAUDE.md); no las repito.

1. Lee [`CONTEXTO.md`](CONTEXTO.md) antes de programar: cadena de datos, tablas, permisos, contrato con el agente y lo que sigue abierto.
2. Para cualquier otro dato: `python3 docs/contexto/rag/ctx.py buscar "<pregunta>"`. Si el resultado dice `reemplazado` o `archivo`,
   no lo uses sin confirmar. Sin resultado: «no lo sé»; pregunta.
3. **La base manda.** Permisos, cargo y obra los decide Postgres (RLS y funciones), nunca la app ni el navegador. La app lee con la
   sesión; la llave de servidor jamás entra a `app/`, a una variable `NEXT_PUBLIC_*` ni al repo.
4. Un cambio de esquema es una migración nueva con número mayor (`0004_…`); no se edita una ya aplicada. Si cambia la semilla:
   `npm run seed` y `npm test` en `backend/`.
5. Antes de decir que algo funciona, córrelo: `npm test` (backend), `npm run typecheck` y `npm run build` (app) y
   `python3 docs/contexto/rag/ctx.py verificar plataforma`. Si falla, muestra la salida real.
6. Solo datos ficticios rotulados. Nunca audio de personas, biometría ni métricas que rankeen personas. El UID de una tarjeta no se
   guarda ni se muestra completo: `****XX`.
7. Esta versión de Next.js tiene cambios respecto de lo que conoces: lee `app/AGENTS.md` y `node_modules/next/dist/docs/` antes de usar una API.
8. Alcance: no se edita `firmware/`, `hardware/` ni `software/agente/`. Si el contrato con el servidor cambia, se avisa a su dueño
   (firmware: Vicente · hardware: Martín · agente: Rodrigo).
9. La app y el servidor del agente piden Node 20.9 o más.
