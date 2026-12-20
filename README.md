# Alertín

![Prototipo de walkie-talkie Alertín (ESP32, pantalla, lector NFC, batería)](docs/fotos/alertin-prototipo-walkie-talkie.jpg)


**La radio de la obra, con cerebro.** Equipo **Alertín** · Hack 2026 CChC (18 al 20 de diciembre de 2026) · track *Agentes para la obra*.

Alertín es un módulo que va en la cintura, junto al walkie-talkie. El trabajador pasa su tarjeta, aprieta un botón y pregunta
por voz. Un agente responde con lo que su cargo puede saber y, según lo que pase, **manda un WhatsApp, deja un borrador de
correo o llama por teléfono** a quien tiene que decidir. Alertín propone; una persona decide.

---

## Qué vamos a mostrar (demo de 5 minutos)

| # | Lo que se dice | Lo que hace Alertín | Por dónde |
|---|---|---|---|
| 0 | El maestro pasa su tarjeta | Lo reconoce y muestra su cargo en el monitor del módulo | Monitor del firmware |
| 1 | «Mándame la planta del subterráneo menos uno» | Busca la lámina vigente (S01, rev. R03) y se la envía | **WhatsApp** |
| 2 | El capataz: «Avísale al proveedor de hormigón que el camión de las 11 se atrasó» | Elige el contacto correcto y deja el correo escrito, sin enviarlo | **Borrador en Gmail** |
| 3 | Por el canal de prevención: «¿nos fumamos un pito en la bodega del S-1?» | Llama al administrador y conversa con él: qué se dijo, dónde y qué hacer (sin nombres: por el canal no se sabe quién habla) | **Llamada telefónica** |
| 4 | Un capataz pregunta cuánto cuesta una partida | «Eso no lo puedo contar con tu cargo»: la respuesta depende de la tarjeta | Voz y monitor |

Regla para elegir el canal: **grave o urgente → llamada**, **detalle o plano → WhatsApp**, **comunicación formal → borrador
de correo**. El guion completo, los tiempos y el plan B están en [`docs/estrategia/DEMO.md`](docs/estrategia/DEMO.md).

## Cómo está ordenado el repo

```
alertin/
├── hardware/      Módulo de cintura: piezas, medidas, modelo 3D y armado          → Martín
├── firmware/      ESP32: tarjeta NFC, botones, audio y conexión con el PC         → Vicente
├── software/                                                                     → Rodrigo (+ Vicente)
│   ├── agente/        Servidor del agente: permisos, WhatsApp, llamada, correo, panel de demo
│   ├── plataforma/    App web: frontend (consola de conectores, monitor) y backend (Supabase)
│   └── landing/       Sitio público alertin.cl
└── docs/
    ├── estrategia/    Demo, pitch, plan del fin de semana, canales de radio y riesgos
    ├── arquitectura/  Arquitectura, permisos por cargo, stack
    ├── contexto/      Decisiones, glosario, organigrama de obra, preguntas abiertas
    ├── investigacion/ Investigación de mercado, normativa y tecnología
    ├── avance/        Avance con fotos y videos
    └── trabajo-previo/ Qué se hizo antes del 18-dic y dónde quedó
```

Cada carpeta tiene su propio README con qué hay, cómo se corre y quién la lleva.

## Equipo y ramas

| Persona | Se encarga de | Rama de trabajo |
|---|---|---|
| Martín | Hardware: armado del módulo y piezas | `martin/hardware` |
| Vicente | Firmware: ESP32 ↔ PC, monitor de señales; después apoyo en software | `vicente/firmware` |
| Rodrigo | Software del agente (WhatsApp, llamada, correo, conectores) y pitch | `rodrigo/software` |

`main` es lo que se presenta. `dev` es donde se junta el trabajo. Cada uno trabaja en su rama y abre un PR a `dev`; cuando
`dev` funciona, se pasa a `main`. Detalle en [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Trabajo previo (declarado)

Antes del evento preparamos investigación, diseño del hardware, la matriz de permisos por cargo, la consola de conectores,
el sitio y un kit de WhatsApp sobre Twilio. Todo eso está declarado en la ficha del Hack y su lista completa, con fecha y
dónde quedó en este repo, está en [`docs/trabajo-previo/`](docs/trabajo-previo/README.md). Lo que se trajo de antes entra
en commits que empiezan con `previo:`; todo lo demás se escribe durante el evento y la hora del commit lo prueba.

## Principios

1. **Los permisos se deciden antes del modelo.** El agente solo recibe lo que el cargo de la tarjeta puede ver.
2. **Alertín propone; una persona decide.** Nada cambia la obra sin un «sí» de una persona.
3. **Lo que Alertín dice que hace es lo que hace.** Cuándo escucha y qué guarda se avisa en la obra.
4. **Solo datos ficticios** en este repo. Nada de llaves ni datos personales reales.

Stack: ESP32 · Node · Next.js en Vercel · Supabase · Twilio (WhatsApp y voz) · ElevenLabs (voz) · Claude.
