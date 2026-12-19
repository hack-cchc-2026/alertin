# 6 · Actualizar el firmware a distancia (OTA) · BORRADOR

**Estado: no hay código.** Este archivo deja constancia de lo que se va a necesitar y de lo que hay que decidir, para que nadie lo descubra tarde. Se completa cuando se decida empezar.

**Depende de:** [tarea 2](02-servidor-del-modulo-en-la-nube.md) (nube con Blob y `https`) y [tarea 3](03-permisos-del-panel-de-control.md) (quién puede aprobar).

## Por qué es la parte más delicada

Una orden equivocada de LED se arregla sola. **Un firmware malo deja la placa inservible** y alguien tiene que ir con un cable. Por eso la OTA va al final y con cuidado.

## Lo que ya está preparado en la placa

- La tabla de particiones del entorno `modulo_wifi` (`min_spiffs.csv`) tiene **dos copias de la aplicación**, que es lo que permite actualizar sin borrar el firmware que funciona.
- El servidor ya registra versiones (`GET /firmware/api/estado` trae `versiones` y por módulo `estado_version`: al día, atrasado, adelantado).
- El módulo reporta su versión en cada telemetría.

## Lo que hay que decidir (con Rodrigo)

1. **¿Dónde se guarda el binario?** Propuesta: Vercel Blob privado, con una ruta `firmware/binarios/<version>.bin` y su hash SHA-256.
2. **¿Quién firma?** El módulo solo debe instalar imágenes firmadas. La clave privada **no va al repo**; la pública sí puede ir compilada en la placa. ¿Quién guarda la privada?
3. **¿Quién aprueba el despliegue?** Propuesta: la persona sube la versión, **otra persona (o la misma, explícitamente) pulsa «desplegar a RAD-2»**. Alertín propone, una persona decide (regla 7).
4. **Una versión a la vez y a un módulo a la vez**, nunca «a todos» al mismo tiempo.
5. **Reversión automática:** si la versión nueva no reporta bien en 60 s, la placa vuelve a la anterior sola.
6. **Anti-downgrade:** no aceptar una versión más vieja por error (ni por ataque).
7. **Solo por `https` con certificado**; nunca por `http`.

## Qué necesitaría de ti cuando llegue el momento

- Una ruta del servidor que entregue el binario a un módulo con su token (lo escribo yo, en `control.mjs`, con tu revisión).
- Un lugar del panel para subir una versión y desplegarla.
- La decisión 2 (quién guarda la clave de firma).

No hace falta que decidas nada de esto para la prueba de hoy ni para el hackathon si no se llega a OTA.
