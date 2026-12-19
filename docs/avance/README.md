# Avance real de Alertín · al 18-dic-2026

Bitácora con evidencia de lo que hicimos antes y durante el Hack 2026 CChC. Las fotos y los videos son propios y se
publicaron sin metadatos de ubicación.

## 1. El laboratorio: Colab 5.0 · Escuela de Construcción Civil UC

La Escuela de Construcción Civil de la Pontificia Universidad Católica de Chile nos habilitó el **laboratorio Colab
5.0** (Campus San Joaquín). Hoy lo usamos como profesionales y estudiantes y somos el equipo a cargo. Tiene
impresoras 3D, puestos de electrónica y pantallas, y con eso podemos prototipar el hardware de Alertín en vez de
mostrarlo solo en un render.

| | |
|---|---|
| ![El equipo trabajando en el Colab 5.0](fotos/lab-01-equipo-en-el-lab.jpg) | ![El espacio del Colab 5.0](fotos/lab-02-espacio-colab.jpg) |
| El equipo en el lab, 16-dic | El espacio del Colab 5.0 |
| ![Impresoras 3D del lab](fotos/lab-03-impresoras-3d.jpg) | ![ESP32, pantalla y componentes](fotos/lab-04-esp32-componentes.jpg) |
| Impresoras 3D para la carcasa | ESP32, NFC y componentes en la mesa |

Videos cortos del 16-dic (sin audio): [recorrido del lab](videos/lab-colab-8317.mp4) ·
[mesa de electrónica](videos/lab-colab-8318.mp4) · [impresoras y espacio](videos/lab-colab-8320.mp4).

## 2. El dispositivo: el módulo de consulta de Alertín

En el lab armamos el **primer prototipo del dispositivo de cintura** que va junto al walkie-talkie. Las
conversaciones por radio son uno de los inputs más importantes de una obra: ahí se dan la tarea del día, el avance,
las alertas y los cambios de plano. Este dispositivo es la puerta de entrada: el trabajador consulta o reporta por voz y Alertín lo
convierte en información útil. El módulo solo escucha mientras se aprieta CONSULTA o REPORTE. Aparte, el modo *oyente de
canal* escucha solo los canales declarados en la obra y únicamente genera alertas (decidido el 18-dic).

- **Placa:** ESP32 WROOM (USB-C), la del kit.
- **Identidad:** lector NFC RC522 + tarjeta por persona y cargo.
- **Voz:** micrófono I2S. Responde por audífono (DAC PCM5102 + jack 3,5 mm).
- **Botones:** CONSULTA (pregunta) y REPORTE (informa avance; una persona lo aprueba).
- **Energía:** LiPo 3,7 V 2.000 mAh + TP4056 + MT3608.
- **Carcasa:** impresa en 3D en el lab. Diseño y renders en [`hardware/`](../../hardware/).

El cableado completo, con los pines, está en [`hardware/MATERIALES-Y-PINES.md`](../../hardware/MATERIALES-Y-PINES.md).

## 3. Llegada al Hack · viernes 18-dic, Mesa 1

| | |
|---|---|
| ![Módulo en su caja en la Mesa 1](fotos/hack-01-modulo-en-caja.jpg) | ![Radios Motorola y kit](fotos/hack-02-radios-y-kit.jpg) |
| El módulo en su caja, con el lector NFC, en la Mesa 1 | Radios Motorola para la demo y el kit de electrónica |
| ![Sala del Hack](fotos/hack-03-sala-hack.jpg) | ![Mesa 1 del equipo](fotos/hack-04-mesa-1.jpg) |
| La sala del Hack 2026 | Nuestra mesa |

## 4. Qué está hecho y qué se construye en el evento

| Estado | Qué |
|---|---|
| ✅ Preparado y declarado | Kit de WhatsApp sobre Twilio (`software/agente/whatsapp/`) · investigación (10 informes, ~160 fichas de normativa y obra) · organigrama y matriz de permisos por cargo · arquitectura y seguridad · alertin.cl y conectores.alertin.cl (catálogo navegable de 107 plataformas, no funcional) · diseño 3D del módulo |
| ✅ Prototipado en el Colab 5.0 (16-dic) | Primer módulo: ESP32 + RC522 + micrófono I2S, esquema de cableado y carcasa impresa |
| 🔨 En el hack (commits con hora) | Firmware: ESP32 ↔ PC y monitor de señales · agente con permisos por cargo · WhatsApp con el plano · borrador de correo · llamada con voz ante una alerta grave · panel de demo con plan B |
| ⏳ Falta | Que todo el software funcione junto, y ensayar la demo completa seis veces |

La declaración de trabajo previo que enviamos a la organización está copiada en
[`docs/trabajo-previo/DECLARACION.md`](../trabajo-previo/DECLARACION.md).
