# Declaración de trabajo previo · Hack 2026 CChC

Texto cargado en la plataforma del Hack el 18-dic-2026, revisado por el consejo (borrador; se envía una sola vez, antes de las 21:00).

Traemos trabajo previo, preparado entre el 27-nov y el 17-dic de 2026. Todo está en el repositorio privado del equipo (rama dev) y lo mostramos al jurado si lo pide.

1. Investigación y conocimiento: 10 informes (agentes en construcción, mercado y competencia en Chile, normativa, mapa ConTech y APIs, dispositivos, identidad y biometría), unas 160 fichas de normativa chilena y buenas prácticas de obra (DS 594, DS 44, OGUC, Ley 21.442, entre otras), glosario de jerga de obra y conjuntos de preguntas para evaluar al agente.

2. Diseño del producto: organigrama de obra con matriz de permisos por cargo, clase de información y alcance; arquitectura (dispositivo, gateway, pasarela, conectores MCP, bitácora) y propuesta de seguridad; propuesta de orquestación con subagentes por especialidad; guion de demo y estructura del pitch.

3. Web y prototipo no funcional: landing alertin.cl y conectores.alertin.cl, con un catálogo de 107 plataformas ConTech y un prototipo navegable con un modal de demostración que no llama a ningún servicio. No es la demo: la demo se construye en el hack.

4. Hardware: diseño 3D del dispositivo de cintura (renders y piezas imprimibles). El 16-dic, en el laboratorio Colab 5.0 de la Escuela de Construcción Civil UC (Campus San Joaquín), que la Escuela nos habilitó y del que somos el equipo a cargo, armamos un primer prototipo: ESP32, lector NFC RC522, micrófono I2S, esquema de cableado y carcasa impresa en 3D. Componentes aportados por el profesor guía y por el equipo; radios Motorola propias.

5. Plataformas existentes que reutilizamos como servicios externos, no desarrolladas en el hack: una plataforma BIM y de gestión documental de planos desarrollada antes del hack por la empresa de un integrante del equipo (la usamos como fuente de planos y modelo IFC vía API), el servicio de WhatsApp de Twilio, modelos de lenguaje comerciales y modelos IFC de prueba de buildingSMART con licencia abierta y modelos IFC ficticios generados por el equipo desde fuentes públicas (incluida la sede CChC), además de prompts v0 y la especificación del conector BIM. Código previo: kit de envío por WhatsApp sobre Twilio (servidor de prueba, envío y plantillas; carpeta whatsapp/) y número configurado antes del hack. Se declara como preexistente.

Lo que se escribe en el hack, con commits con hora en un repositorio y una carpeta nuevos: firmware del dispositivo, gateway local, pasarela de permisos, conectores MCP de la demo, respuesta por voz y WhatsApp, flujo de reporte con aprobación humana y bitácora.
