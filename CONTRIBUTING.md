# Cómo trabajamos en este repo

## Ramas

```
main  ← lo que se presenta al jurado (solo entra desde dev)
 └── dev  ← donde se junta y se prueba todo
      ├── martin/hardware
      ├── vicente/firmware
      └── rodrigo/software
```

1. Antes de empezar: `git checkout <tu-rama> && git pull origin dev` para traer lo último.
2. Trabaja solo dentro de tu carpeta (`hardware/`, `firmware/` o `software/`). Si tienes que tocar la de otro, avísale.
3. Commits chicos y seguidos: la hora del commit es la prueba de que se hizo en el evento.
4. Cuando algo funciona: `git push` y abre un PR de tu rama a `dev`. Otro del equipo lo mira y lo aprueba.
5. Cuando `dev` funciona de punta a punta, se abre un PR de `dev` a `main`.

Si dos ramas tocan el mismo archivo hay un conflicto: se resuelve en el PR, con calma, mirando qué cambió cada uno.

## Mensajes de commit

`área: qué cambió`, en español. Ejemplos:

- `firmware: el ESP32 manda el UID de la tarjeta por serie`
- `software/agente: llamada por Twilio con voz de ElevenLabs`
- `hardware: medidas de la tapa v2`
- `previo: consola de conectores (hecha antes del evento)` ← solo para lo que viene de antes del 18-dic

## Lo que nunca se sube

Este repo es **público**.

- Llaves, tokens, contraseñas, números de teléfono reales: van en `.env.local`, que está en `.gitignore`. Usa `.env.example` para documentar qué variables hay.
- Datos personales reales: solo datos ficticios, rotulados como tales.
- Notas personales o tareas de una persona: van en tu cuaderno, no en el repo.
- Archivos pesados (videos largos, `.blend` de trabajo, binarios compilados) salvo que sean parte de la entrega.

## Despliegue

Cada carpeta se despliega por separado: Vercel solo mira `software/landing/` y `software/plataforma/`. Un cambio en
`firmware/` o `hardware/` no dispara ningún despliegue.
