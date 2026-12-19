---
name: alertin-servidor-demo
description: Dónde vive y cómo se prueba el servidor del agente de Alertín (Hack CChC dic-2026), y dos gotchas de herramientas locales
metadata:
  type: reference
---

Servidor del agente en `software/agente/servidor/` (PR hack-cchc-2026/alertin#5 a `dev`, 19-dic-2026). `npm test` sin red; `SIMULAR=todo npm start` → `/demo`.

- PNG desde SVG sin PIL en este Mac: `qlmanage -t -s 1600` recorta a cuadrado; dibujar el SVG cuadrado.
- Captura de una página con SSE: el headless shell de Playwright (`~/Library/Caches/ms-playwright/chromium_headless_shell-*/`) se cuelga sin `--timeout=3000`.
