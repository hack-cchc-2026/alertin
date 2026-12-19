# Plan del fin de semana · Hack 2026 CChC

Acordado en la reunión del equipo del viernes 18-dic en la noche.

## Cómo repartimos

| Persona | Qué | Hasta cuándo |
|---|---|---|
| **Martín** | Hardware: módulo armado, lectura NFC a través de la tapa, audífono funcionando | Sábado 19-dic, 18:00 |
| **Vicente** | Firmware: ESP32 ↔ PC por USB (mensaje de ida y vuelta) y monitor de señales; después, apoyo en software | Primera parte: 1-2 horas; luego software |
| **Rodrigo** | Software del agente (WhatsApp, borrador de correo, llamada, conectores) y el pitch, con no más del 20 % de su tiempo: un cuarto en lo visual y tres cuartos en practicar | Software listo para ensayar el sábado 18:00 |

## Hitos

| Cuándo | Qué |
|---|---|
| Viernes 18, noche | Repo ordenado, ramas por persona, servidor del agente con los 4 casos en simulado ✅ |
| Sábado 19, mañana | Firmware hablando con el PC; WhatsApp, llamada y borrador en real |
| Sábado 19, 18:00 | Módulo armado; **primer ensayo completo** de la demo |
| Sábado 19, noche | Ensayos 2 a 4; ajustar lo que falle |
| Domingo 20, mañana | Ensayos 5 y 6; grabar el video de respaldo; ficha del proyecto editable hasta las 09:00 |
| Domingo 20 | Presentación: 5 minutos con demo |

## Prioridades (en este orden)

1. Que los cuatro casos de [`DEMO.md`](DEMO.md) funcionen y se puedan disparar a mano.
2. Que el módulo real dispare al menos los casos 0, 1 y 4.
3. Que la llamada del caso 3 entre en vivo al teléfono.
4. Lo demás (avance de obra con REPORTE, más conectores, plataforma web conectada) solo si sobra tiempo.

Escalar, seguridad para miles de usuarios y arquitectura final: se cuentan en el pitch como visión, no se construyen
este fin de semana.

## Pitch (5 minutos con demo)

- Problema: lo que se dice por radio en una obra se pierde, y ahí se juega plata y seguridad (grúa, hormigonado, prevención).
- Demo: los cuatro casos.
- Seguridad en 30 segundos: cada tarjeta es un cargo y cada cargo ve solo lo suyo; se demuestra con el caso 4.
- Cierre: piloto de 30 días en una obra.
