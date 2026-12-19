# Proyecto demo · Obra Sede CChC (demo)

> Una sola obra, completa y consultable en vivo, para la demo del domingo 20-dic-2026.
> **Todo es ficticio**, salvo la geometría del edificio: el modelo de referencia es el del edificio donde se hace el Hack, no el as-built.
> Las empresas y personas son inventadas y están rotuladas «(ficticia)».

## Qué es

- **El edificio:** torre de oficinas de 22 pisos más 9 subterráneos, tratada como obra en construcción.
- **Frentes de la semana:**
  - Obra gruesa en los pisos 8 y 9.
  - Terminaciones e instalaciones en el S-1 y el S-2.
  - La bodega de obra queda en el S-1, sector oriente.
- **La historia de la semana:**

| Día | Qué pasa |
|---|---|
| Vie 18-dic | Se hormigona la losa del piso 8, sector norte. |
| Sáb 19-dic | No hay faena. |
| **Dom 20-dic** | **Jornada extraordinaria:** se hormigona la losa del piso 8, sector sur. Hay camiones a las 9:00, 11:00 y 13:00, y el de las 11 se atrasa (prueba 2). |

- **Las empresas, todas ficticias:**
  - Constructora Andes.
  - Inmobiliaria Ejemplo, el mandante.
  - Inspección Ejemplo, la ITO.
  - Hormigonera Ejemplo, con un acero y un moldaje de ejemplo.

**El mensaje:** Alertín no es la plataforma de planos. Se conecta a una plataforma de planos como la de cualquier obra, a
través de su API: una credencial por obra, de solo lectura, que además puede proponer anotaciones. Si la plataforma cae,
Alertín responde con un respaldo local y lo dice.

## Qué datos tiene

| Módulo | Qué hay | Lo sirve |
|---|---|---|
| Planos y revisiones | 11 láminas de 6 especialidades. La S01 está en rev R03 (12-dic) y antes tuvo R01 y R02. La E-08 está en rev C (2-dic) y la B quedó reemplazada. Las anotaciones de terreno quedan como R03-A1, A2…, pendientes de validar. | Plataforma de planos |
| Avance | 19 filas por partida y por piso, con el % real y el programado. La obra va en 36 % real contra 38 % programado. | Plataforma de planos |
| Calidad | 12 protocolos, 3 inspecciones de la ITO y 2 no conformidades. | Plataforma de planos |
| Incidencias | 10 incidencias y RDI, abiertas y cerradas. El S-1 tiene 4 abiertas y una de ellas es alta. | Plataforma de planos |
| Dotación | Conteo por cargo y por día, del 14 al 20-dic. Hay 142 personas contratadas. El domingo 20 llegan 42, y 38 de ellas antes de las 8:00. | Plataforma de Alertín |
| Asistencia | Si UNA persona marcó entrada y a qué hora. Usa las 16 personas del organigrama de la app. | Plataforma de Alertín |
| Contactos | Proveedores (hormigonera, acero, moldaje) y un directorio con ITO, fabricante y eléctrico. | Agente (borradores de correo) |

**Fuente única:** `software/agente/datos/proyecto-demo/generar.py`. El script genera dos copias idénticas:

- una para el agente;
- otra en `software/plataforma/app/src/lib/demo/`.

La plataforma de planos lleva el mismo subconjunto en `api/_datos/cchc-obra-demo.js`, sin asistencia ni dotación.

## Qué preguntas responde (en vivo)

| Pregunta | Quién puede | Respuesta |
|---|---|---|
| ¿Qué revisión es la S01? | Todos los que ven planos | «La S01 está en la revisión R03, del 12 de diciembre…». Si hay anotaciones, avisa que hay R03-A1 por validar. |
| Mándame la planta del S-1 (o del piso 8, o de cualquiera de los 33 niveles) | Ídem | Llega por WhatsApp la imagen de la planta, rev R03. |
| (Oficina técnica sube la S01 R04 en el gestor de planos) → ¿Qué revisión es la S01? | Ídem | «La S01 está en la revisión R04, del …». Si la R04 se subió «para revisión», responde con la R03 vigente y avisa que la R04 está en revisión. |
| Anota en el cruce C-4 que se actualizaron las medidas | AO, OT, JT, capataz | Se crea la nueva revisión R03-A1, pendiente de validar, y **queda guardada en la plataforma**. |
| ¿Qué incidencias tiene el S-1? | AO, OT, JT, prevención, capataz | «4 incidencias abiertas, una alta: humedad en el muro perimetral poniente». El detalle va por WhatsApp. |
| ¿Cómo van los protocolos del piso 8? | AO, OT, JT, capataz | «3 protocolos aprobados. Sin no conformidades abiertas». |
| ¿Cómo va el avance del S-1? | AO, OT, JT, prevención, capataz | «Tabiquería 85 %, cielos falsos 40 % atrasado…». |
| ¿Cuánta gente hay hoy? | AO, JT, prevención | «Hoy hay 42 personas en obra, 38 antes de las ocho». El detalle por cargo va por WhatsApp, **sin nombres**. |
| ¿Llegó Pedro Soto? | AO, JT, prevención | Por radio responde «Te lo mando al WhatsApp». El dato de UNA persona llega solo por WhatsApp. |

Lo que un cargo no puede ver, la pasarela lo niega **antes** de que intervenga el modelo. Por ejemplo, al maestro que pregunta
por incidencias le responde «Pregúntale al jefe de terreno».

La app de Alertín muestra todo esto en la página **Obra**:

- lo lee en vivo de la plataforma de planos;
- si la plataforma no responde, muestra el respaldo rotulado.

## Solo esta obra

- Con `OBRA_DEMO=CCHC`, el agente no atiende tarjetas ni WhatsApp de otra obra.
- Con `ALERTIN_OBRAS=cchc`, la API de la plataforma de planos solo responde para esta obra.
- En modo ejemplo, la app de Alertín muestra solo esta obra.

## Cuidado de datos (ley 21.719)

- No hay RUT, teléfonos reales ni sueldos.
- La dotación es un conteo por cargo y la asistencia, de una persona a la vez. Nunca hay listas ni rankings.
- La bitácora guarda «asistencia · 1 persona», no el nombre.
- La credencial de la plataforma de planos es de **una sola obra**.
- Con `OBRA_DEMO=CCHC`, el agente atiende **solo** esta obra: una tarjeta o un WhatsApp de otra obra no entra.

## Pendiente de alinear

- `docs/contexto/KB-OBRA-SEDE-CCHC.md` usa otra lista de personas. La app y este proyecto usan el organigrama de la app (`software/plataforma/app/src/lib/demo/obra.ts`).
- La credencial de Alertín para `cchc` en la plataforma de planos de producción la genera una persona del equipo.
