# Software

**Lo lleva:** Rodrigo, con Vicente cuando termine el firmware · **Rama:** `rodrigo/software`

| Carpeta | Qué es | Se despliega en |
|---|---|---|
| [`agente/`](agente/) | Servidor del agente: recibe eventos del módulo, aplica permisos por cargo y actúa por WhatsApp, llamada o borrador de correo. Trae el panel de demo con el plan B | Notebook en la demo (Node) |
| [`plataforma/`](plataforma/) | App web: `frontend/` (consola de conectores y monitor) y `backend/` (Supabase: esquema, permisos y datos ficticios) | Vercel + Supabase |
| [`software/plataforma/frontend/`](landing/) | Sitio público alertin.cl | Vercel |

## Cómo se conecta todo

```
Módulo ESP32 ──▶ puente en el PC (firmware/monitor) ──▶ agente ──▶ pasarela de permisos ──▶ herramientas
                                                          │                                   ├─ planos (solo lectura)
Oyente de canal (radio) ──── transcripción ──────────────┘                                   ├─ WhatsApp (Twilio)
                                                                                              ├─ llamada (Twilio + ElevenLabs)
                                                                                              └─ borrador de correo (Gmail)
```

Variables de entorno: cada carpeta trae su `.env.example`. Los valores reales van en `.env.local`, que nunca se sube.
