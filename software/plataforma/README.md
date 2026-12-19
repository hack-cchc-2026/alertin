# Plataforma web de Alertín

**La llevan:** Rodrigo y Vicente · **Rama de trabajo:** `rodrigo/software` (o una rama por persona) → PR a `dev`.

| Carpeta | Qué es | Cuándo se hizo | Dónde corre |
|---|---|---|---|
| [`frontend/`](frontend/) | Consola de conectores estática (107 conectores) y prototipo navegable `frontend/app/` | **Trabajo previo** (antes del 18-dic, commits `previo:`) | conectores.alertin.cl · también dentro de la app en `/conectores` |
| [`app/`](app/) | App web del evento: monitor en vivo, bitácora, propuestas, login con Google | **Evento** (18-dic en adelante) | Vercel, Root Directory `software/plataforma/app` |
| [`backend/`](backend/) | Supabase: esquema, permisos por obra y cargo (RLS), semilla ficticia y pruebas | **Evento** | Supabase (proyecto por crear) o local con `supabase start` |

## Cómo correr todo

```bash
# Base: pruebas de permisos en memoria (no necesita Supabase ni Docker)
cd software/plataforma/backend && npm install && npm test

# App: sin variables corre en modo ejemplo con datos ficticios
cd ../app && npm install && npm run dev      # http://localhost:3000
```

Para conectarla a un Supabase de verdad: [`backend/README.md`](backend/README.md) (crear proyecto, migraciones, Google,
URLs) y [`app/README.md`](app/README.md) (variables y Vercel).

## Cómo encaja con el resto

```
Módulo ESP32 ─▶ puente en el PC ─▶ servidor del agente (software/agente) ──escribe con llave de servidor──▶ Supabase
                                                                                                         │
                                       app web (esta carpeta) ◀── lee con la sesión del usuario (RLS) ────┘
                                       monitor · bitácora · propuestas
```

- El servidor del agente **escribe** la bitácora (eventos, consultas, alertas, acciones, propuestas).
- La app web **solo lee** con la sesión de quien entró, y decide propuestas por la RPC `decidir_propuesta`.
- Contrato de escritura del agente: [`backend/README.md`](backend/README.md) §«Cómo escribe el agente».

## Reglas que esta carpeta cumple

Permisos antes que nada y denegación por defecto · la obra y el cargo los fija el servidor · C0 pasa siempre · la llave
de servidor nunca llega al navegador · solo datos ficticios rotulados · la bitácora no rankea personas
([`CLAUDE.md`](../../CLAUDE.md)).
