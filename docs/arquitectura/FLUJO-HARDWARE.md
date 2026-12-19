# Flujo completo del hardware: del módulo de cintura a la plataforma

Versión 19-dic-2026. Un solo módulo conectado hoy (RAD-2), pensado para N: cada módulo tiene su token, sus tarjetas
asignadas y su monitor. Contrato de detalle: [`FIRMWARE-SERVIDOR.md`](FIRMWARE-SERVIDOR.md).

## 1. Quién habla con quién

```mermaid
flowchart LR
  subgraph Obra["En la obra"]
    T["Tarjeta NFC<br/>(posesión, no persona)"] --> M["Módulo de cintura<br/>ESP32 · RC522 · INMP441 · UDA1334A"]
    B["Botón CONSULTA"] --> M
    M -->|WAV de respuesta| P["Parlante"]
    M -.junto a.- W["Walkie-talkie<br/>(nunca transmite por él)"]
  end

  subgraph Servidor["Servidor del agente · alertin-agente.vercel.app"]
    E["/modulo/evento<br/>tarjeta → cargo"] --> G["Pasarela de permisos<br/>por cargo (antes del modelo)"]
    A["/modulo/audio"] --> STT["Voz a texto"] --> G --> IA["Agente"] --> TTS["Texto a voz"]
    TL["/modulo/telemetria<br/>cada 1 s"] --> MON["Estado por módulo<br/>versiones automáticas"]
  end

  M -->|token del módulo| E
  M -->|WAV 16 kHz · máx 15 s| A
  TTS -->|WAV 16 kHz| M
  M -->|telemetría| TL

  IA --> WA["WhatsApp<br/>plano, monto, datos"]
  IA --> LL["Llamada de alerta<br/>(C0)"]
  IA --> CO["Borrador de correo<br/>lo envía una persona"]

  subgraph Plataforma["Plataforma · app.alertin.cl"]
    D["Dispositivos<br/>lista de módulos"] --> MO["Monitor del módulo<br/>(solo lectura)"]
  end
  MON -->|token de monitor| D
  MON --> MO
```

## 2. Una consulta, paso a paso

```mermaid
sequenceDiagram
  autonumber
  participant P as Persona
  participant M as Módulo (ESP32)
  participant S as Servidor del agente
  participant X as WhatsApp / llamada / correo
  P->>M: Pasa la tarjeta
  M->>S: POST /modulo/evento {tarjeta}
  S-->>M: cargo + LED azul (turno de 30 min)
  P->>M: Aprieta CONSULTA y habla
  M->>S: POST /modulo/audio (WAV)
  S->>S: voz a texto → pasarela por cargo → agente → texto a voz
  S-->>M: WAV de respuesta (+ texto oído y respuesta en cabeceras)
  M->>P: Lo dice por el parlante (≤ 15 palabras)
  S->>X: Lo largo o sensible va por WhatsApp; la alerta, por llamada
```

## 3. Qué ve cada pantalla

| Pantalla | Dónde | Para quién | Qué muestra |
|---|---|---|---|
| Dispositivos | app.alertin.cl/dispositivos | Cargos con permiso de ver dispositivos | Módulos conectados: en línea, versión, wifi, última señal |
| Monitor del módulo | app.alertin.cl/dispositivos/RAD-2 | Ídem (token de solo lectura) | Firmware, sensores en tiempo real, voz (texto oído y respuesta), eventos, esquema |
| /firmware completo | alertin-agente.vercel.app/firmware | Equipo (token de demo) | Lo anterior + Control remoto (plan B de la demo), Probar, Contrato |
| Esquema | /firmware/esquema | Equipo | 48 cables del módulo, generados desde `firmware/plano-conexiones.csv` |

## 4. Agregar un módulo nuevo (escala a N)

1. Generar su token: `openssl rand -hex 24` → `MODULOS_TOKENS=RAD-2=…,RAD-3=…` en el servidor (nunca en el repo).
2. Asignarle tarjetas: `MODULOS_TARJETAS=RAD-3=04XXXX|04YYYY`.
3. Cargar el token en la ESP (`secretos.h`, fuera de git) y encenderla: con la primera telemetría aparece sola en
   Dispositivos, con su versión de firmware registrada.

## 5. Lo que no hace (y se dice en la obra)

- El módulo solo capta mientras se aprieta el botón; no escucha el canal de radio ni transmite por él.
- La tarjeta prueba posesión, no persona; sin biometría.
- El monitor de la plataforma es de solo lectura: no dispara escenas, no llama ni escribe.
