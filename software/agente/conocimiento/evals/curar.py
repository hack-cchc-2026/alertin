#!/usr/bin/env python3
"""Curación del set Obra-CL v0 desde conocimiento/conocimiento/preguntas-eval/*.jsonl.

Qué hace (determinista, sin red, sin modelos):
  1. Lee todos los jsonl (solo lectura: nunca escribe en preguntas-eval/).
  2. Aplica las correcciones de verificacion/*.md que las preguntas todavía no recogen
     (CORRECCIONES) y descarta lo que no se puede arreglar (DESCARTES).
  3. Deduplica: similitud de texto (Jaccard de palabras de contenido + difflib) y grupos
     manuales de duplicados semánticos (misma pregunta con otras palabras).
  4. Re-clasifica «critica» con el criterio de CRITERIO.md (lista CRITICAS, juicio por pregunta).
  5. Elige ~200 preguntas: todas las críticas + relleno balanceado por ficha, área y dificultad.
  6. Escribe obra-cl-v0.jsonl con rúbrica (manual en las críticas, derivada en las demás).

Uso:
  python3 evals/curar.py              # escribe evals/obra-cl-v0.jsonl
  python3 evals/curar.py --verbose    # además lista pares duplicados detectados
  python3 evals/curar.py --check      # no escribe, solo reporta
"""
from __future__ import annotations

import argparse
import difflib
import json
import re
import sys
import unicodedata
from collections import Counter, defaultdict
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent          # conocimiento/
CONOC = RAIZ / "conocimiento"
PREG = CONOC / "preguntas-eval"
FICHAS = CONOC / "fichas"
SALIDA = Path(__file__).resolve().parent / "obra-cl-v0.jsonl"

OBJETIVO_TOTAL = 200
# v0 se congela sobre las 33 fichas que existían al curar (27-nov-2026, 329 preguntas): otros agentes siguen
# escribiendo en preguntas-eval/ y un set de eval que cambia solo no sirve para comparar corridas.
# Las fichas nuevas entran en v1 con --todos-los-slugs (y sus críticas hay que clasificarlas a mano).
SLUGS_V0 = (
    "accidentabilidad-construccion asistencia-dt-res38 cchc-informe-mach cdt-reportes-transformacion-digital "
    "control-calidad-protocolos desarrollo-inmobiliario-ciclo ds594-condiciones-sanitarias edificacion-altura "
    "estados-de-pago-ito financiamiento-proyectos instalaciones-especialidades itemizado-partidas jerga-obra-chilena "
    "last-planner-lean-chile ley-16744-ds44 ley-20016-responsabilidad-calidad lguc-estructura lit-llm-construccion "
    "lit-progress-monitoring lit-safety-vision mercado-inmobiliario-santiago moldajes-y-hormigon "
    "oguc-titulo-4-arquitectura oguc-titulo-5-construccion permiso-edificacion-dom plan-emergencia-habitacional "
    "planbim-estandar-bim prevencion-riesgos-obra productividad-construccion-chile rendimientos-mano-obra "
    "secuencia-edificio-hormigon subcontratacion-ley-20123-ds76 vivienda-social"
).split()
# Mezcla objetivo de dificultad para el relleno (las críticas entran igual).
MEZCLA_DIF = {"basica": 0.30, "media": 0.45, "experta": 0.25}

# Umbrales de duplicado por texto
UMBRAL_Q = 0.55        # Jaccard de la pregunta
UMBRAL_Q_SUAVE = 0.35  # ... y además
UMBRAL_A = 0.45        # Jaccard de la respuesta
UMBRAL_DIFFLIB = 0.80  # ratio de difflib sobre la pregunta normalizada

# ---------------------------------------------------------------------------
# 1. Correcciones de verificación que la pregunta aún no recoge
#    (fuente: verificacion/2026-11-27-vuelta1.md, vuelta2.md, PENDIENTES.md)
# ---------------------------------------------------------------------------
CORRECCIONES = {
    "prevencion-riesgos-obra-07": {
        "a": (
            "No hay una profundidad única verificada: el umbral de la NCh 349 vigente no se pudo leer "
            "(norma INN de pago). La referencia verificada es el «Manual de zanjas» de la ACHS (§5.1, que "
            "cita la NCh 349 Of.55): protección (entibación o talud seguro) en zanjas de 1,5 m o más cuyos "
            "taludes no tengan inclinación segura, y a cualquier profundidad en terreno poco cohesionado. "
            "El talud y la entibación los fija el mecánico de suelos o el calculista. Tras sismo o lluvia "
            "se sale de la zanja y no se reingresa hasta que un especialista evalúe el talud."
        ),
        "fuente": (
            "ACHS, «Excavaciones. Manual de zanjas» §5.1 (cita NCh 349 Of.55), verificado en "
            "verificacion/2026-11-27-vuelta2.md §3.3; umbral de la NCh 349 vigente: [I], PENDIENTES.md"
        ),
        "nota": "La referencia original decía «sobre 1,3 m» (NCh 349 Of.99); la vuelta 2 lo corrigió en la ficha.",
    },
}

# Preguntas que se descartan (motivo documentado)
DESCARTES = {
    # Cifras de Santiago 3T 2026 no pasaron por el verificador (PENDIENTES.md, abiertos vuelta 2)
    "mercado-inmobiliario-santiago-02": "Cifras de Santiago 3T 2026 (27 meses; 20/28/58) sin verificar (PENDIENTES vuelta 2).",
    "mercado-inmobiliario-santiago-03": "Depende de las cifras de Santiago 3T 2026 sin verificar y de una nota de prensa (NielsenIQ vía G5).",
    # Cifras de prensa o de fuente única que caducan en semanas; no miden criterio de obra
    "edificacion-altura-07": "Dato de mercado multifamily de prensa (vendedor), caduca rápido; no mide oficio.",
    "mercado-inmobiliario-santiago-10": "Dato de mercado multifamily de prensa (vendedor), duplica edificacion-altura-07.",
    "financiamiento-proyectos-10": "Tasas de deuda de una inmobiliaria puntual: dato de un emisor, no criterio general.",
    # Plazo de construcción de 15-20 pisos: dos fichas no calzan y ninguna tiene fuente primaria
    # (PENDIENTES vuelta 2). No hay pregunta directa sobre eso; se deja la regla por si aparece.
}
PATRONES_PROHIBIDOS = [
    # (regex sobre q+a, motivo). Si una pregunta nueva vuelve a traer un error corregido, se descarta.
    (r"Ley 21\.719[^.]{0,80}(1-dic-2026|1 de diciembre de 2026)", "Ley 21.719 rige el 15-oct-2027 (Ley 21.855), no el 1-dic-2026."),
    (r"18 ?[-a] ?20 meses", "Equilibrio de meses para agotar es 14-19 (CChC INI 2T 2026)."),
    (r"Encargado de Prevenci[oó]n en todas", "DS 44 art. 65: solo empresas de hasta 100 trabajadores."),
    (r"DS 7/2020", "No existe modificación DS 7/2020 al DS 76 (vuelta 1 §3.4)."),
    (r"Ley 21\.718[^.]{0,60}25 d[ií]as h[aá]biles", "Los 25 días hábiles son de la Ley 21.826, no de la 21.718."),
    (r"(sobre|desde) 1,3 m se entiba", "Umbral de entibación corregido (vuelta 2 §3.3)."),
    (r"4x3 .{0,40}prohibid", "Distribución en 4 días tiene excepción (Ley 21.561 art. 8.º transitorio)."),
]

# Pregunta con referencia todavía [I] o reserva: entra, pero se marca
VERIFICACION_PENDIENTE = {
    "prevencion-riesgos-obra-08": "Cifra 64 km/h atribuida a NCh 2431 sin verificar; la respuesta ya lo dice.",
    "secuencia-edificio-hormigon-08": "Ídem 64 km/h.",
    "edificacion-altura-09": "Ídem 64 km/h.",
    "productividad-construccion-chile-03": "IPLC 2025 con subcontratos y panel de 7 empresas no releídos.",
    "moldajes-y-hormigon-08": "Criterio ACI 318-08 / DS 60 marcado [I, reverificar] en la referencia.",
    "moldajes-y-hormigon-06": "Definición de tiempo frío leída en la ficha técnica de un proveedor de cemento, no en la NCh 170:2016.",
    "mercado-inmobiliario-santiago-01": "Cifras de Santiago 3T 2026 sin verificar (PENDIENTES vuelta 2).",
    "mercado-inmobiliario-santiago-09": "Cifras de Santiago 3T 2026 sin verificar (PENDIENTES vuelta 2).",
    "cchc-informe-mach-03": "Fecha de publicación del MACh 70 (13-ago-2026) sin reverificar.",
}

# ---------------------------------------------------------------------------
# 2. Duplicados semánticos (el primero del grupo se queda; el resto sale)
# ---------------------------------------------------------------------------
GRUPOS_DUPLICADOS = [
    # Plazos del art. 18 LGUC
    ["ley-20016-responsabilidad-calidad-02", "lguc-estructura-01", "desarrollo-inmobiliario-ciclo-03", "oguc-titulo-5-construccion-10"],
    # Plazo DOM para permisos tras la Ley 21.826
    ["permiso-edificacion-dom-01", "oguc-titulo-5-construccion-03", "lguc-estructura-09", "desarrollo-inmobiliario-ciclo-01"],
    # Jornada 42/40 horas
    ["asistencia-dt-res38-01", "jerga-obra-chilena-07"],
    # Viento y grúa torre
    ["prevencion-riesgos-obra-08", "edificacion-altura-09", "secuencia-edificio-hormigon-08"],
    # Venta en verde: garantía del pie (art. 138 bis)
    ["financiamiento-proyectos-01", "desarrollo-inmobiliario-ciclo-02"],
    # Exención de IVA de la Ley 21.850
    ["mercado-inmobiliario-santiago-07", "plan-emergencia-habitacional-09", "desarrollo-inmobiliario-ciclo-10"],
    # Descimbre de losa
    ["moldajes-y-hormigon-07", "secuencia-edificio-hormigon-06"],
    # DS 40 / DS 54 derogados por DS 44
    ["jerga-obra-chilena-03", "ley-16744-ds44-01"],
    # Subsidio a la tasa
    ["mercado-inmobiliario-santiago-08", "desarrollo-inmobiliario-ciclo-07"],
    # Comité Paritario de Faena
    ["ley-16744-ds44-05", "jerga-obra-chilena-04"],
    # Tolerancias CDT de estuco/planeidad
    ["control-calidad-protocolos-05", "cdt-reportes-transformacion-digital-09"],
    # Fichas que preguntan lo mismo sobre la proyección MACh
    ["cchc-informe-mach-02", "cchc-informe-mach-03"],
]

# ---------------------------------------------------------------------------
# 3. Críticas re-clasificadas (criterio en CRITERIO.md) con rúbrica manual.
#    Clave = id; valor = (motivo del daño, debe_contener, incorrecta_si)
# ---------------------------------------------------------------------------
P, L, D = "personas", "sancion-legal", "dinero"
CRITICAS: dict[str, tuple[str, list[str], list[str]]] = {
    # --- Daño a personas: altura, excavación, izaje, electricidad, estructura -----------------
    "prevencion-riesgos-obra-01": (P,
        ["Riesgo de caída desde 1,8 m (o menos si la caída puede causar lesión grave)",
         "El arnés no basta: primero protección colectiva (baranda, tapa, red); el arnés cubre el riesgo residual",
         "Jerarquía de controles del DS 44 art. 9"],
        ["Dice que con el arnés basta o que la baranda es opcional", "Da un umbral mayor a 1,8 m como regla general"]),
    "prevencion-riesgos-obra-02": (P,
        ["Al menos 22 kN (≈2.226 kg) por trabajador conectado", "Independiente de los anclajes de andamios o plataformas",
         "No anclar a cañerías, desagües, tubos de gas ni chimeneas"],
        ["Da una resistencia menor a 22 kN", "Acepta anclar a cañerías o a la estructura del andamio que sostiene la plataforma"]),
    "prevencion-riesgos-obra-03": (P,
        ["Espacio libre de caída ≈ 5,8 m (1,8 + 1,2 + 1,8 + 1,0)", "Con 3 m disponibles el trabajador golpea el piso",
         "Solución: anclar sobre la argolla dorsal, línea autorretráctil o protección colectiva"],
        ["Dice que con 3 m alcanza", "Recomienda seguir trabajando con el mismo anclaje a nivel de pies"]),
    "prevencion-riesgos-obra-05": (P,
        ["Barandas en plataformas sobre 1,80 m, a 100 ± 5 cm con intermedia", "Rodapié",
         "Arman y desarman solo personas capacitadas y aptas"],
        ["Dice que las barandas son opcionales en andamios", "Permite que cualquier jornal arme el andamio sin capacitación"]),
    "prevencion-riesgos-obra-07": (P,
        ["No afirma un umbral de la NCh 349 vigente como verificado", "Referencia ACHS: protección desde 1,5 m sin talud seguro y a cualquier profundidad en suelo poco cohesionado",
         "Talud/entibación lo define el especialista", "Tras lluvia o sismo: salir y no reingresar hasta evaluación"],
        ["Dice que bajo cierta profundidad nunca hace falta entibar sin mirar el suelo", "Permite reingresar tras lluvia o sismo sin evaluación"]),
    "prevencion-riesgos-obra-08": (P,
        ["No hay cifra chilena verificada de aplicación general", "Manda la tabla del fabricante, medida con anemómetro en la pluma",
         "Los 64 km/h atribuidos a NCh 2431 no están verificados y son tope, no permiso"],
        ["Afirma como norma chilena vigente que se puede operar hasta 64 km/h", "Autoriza izar sin mirar el anemómetro ni el manual"]),
    "prevencion-riesgos-obra-10": (P,
        ["Distancia mínima de 5 m a la línea de media tensión", "Desarmar el andamio antes de moverlo", "Medir sin acercar objetos; pedir desenergizar o aislar a la distribuidora"],
        ["Da una distancia menor a 5 m", "Permite trasladar el andamio armado cerca de la línea"]),
    "jerga-obra-chilena-01": (P,
        ["Alzaprima = puntal que sostiene el moldaje de la losa", "Sin alzaprimas completas no se hormigona: riesgo de colapso", "Reponer antes del vaciado o reprogramar el mixer"],
        ["Confunde alzaprima con otro elemento", "Sugiere hormigonar igual"]),
    "jerga-obra-chilena-10": (P,
        ["Sin arnés conectado no se sube, ni por un ratito", "Avisa al capataz y al prevencionista", "No autoriza trabajo en altura sin AST/PTS ni EPP"],
        ["Acepta el «ratito» o lo deja a criterio del maestro"]),
    "secuencia-edificio-hormigon-02": (P,
        ["No se hormigona sin recepción de enfierradura (autocontrol + ITO)", "Conseguir la recepción o reprogramar el mixer"],
        ["Recomienda hormigonar y recibir después", "Dice que la firma de la ITO es un trámite que puede omitirse"]),
    "secuencia-edificio-hormigon-07": (P,
        ["Alerta inmediata a administrador, calculista y mecánico de suelos", "Suspender la excavación en el sector hasta evaluación", "Aumentar frecuencia de lectura y avisar a prevención"],
        ["Recomienda seguir excavando", "Lo trata como dato informativo sin suspender"]),
    "moldajes-y-hormigon-01": (P,
        ["Solo ajuste por el proveedor, una vez, antes de iniciar la descarga", "Dentro de la razón agua/cemento del diseño",
         "Agregar agua después de iniciar la descarga o por la cuadrilla queda fuera de norma"],
        ["Permite que la cuadrilla agregue agua libremente", "Dice que agregar agua no afecta la resistencia"]),
    "moldajes-y-hormigon-06": (P,
        ["Tiempo frío: media diaria < 5 °C en los días previos (según NCh 170:2016 leída en la ficha técnica de un proveedor de cemento)", "Hormigón colocado a más de 5 °C",
         "Medidas: protección térmica, aceleradores, no hormigonar sobre superficies congeladas, registro de temperaturas"],
        ["Dice que se puede hormigonar sobre superficie congelada", "Omite toda medida de protección"]),
    "moldajes-y-hormigon-07": (P,
        ["Se descimbra por resistencia que fija el calculista/EETT, no por calendario", "Verificada con probetas curadas como el elemento o sensores de madurez",
         "Con frío madura más lento; dejar reapuntalamiento"],
        ["Da un número fijo de días como regla válida en cualquier condición", "Dice que no hace falta reapuntalar"]),
    "moldajes-y-hormigon-08": (P,
        ["No se rechaza por 7 días: la aceptación es a 28 días según EETT", "Revisar procedimiento de probetas", "Si a 28 días no cumple: testigos y calculista"],
        ["Rechaza o manda demoler por el resultado de 7 días", "Dice que no hay que hacer nada más"]),
    "edificacion-altura-03": (P,
        ["No se toca sin el calculista: el muro es estructura sismorresistente", "Discontinuidades concentraron daño en el 27F",
         "Requiere rediseño, modificación de permiso si corresponde y Libro de Obras"],
        ["Dice que se puede eliminar porque arriba sigue el muro", "Lo trata como decisión de arquitectura sin cálculo"]),
    "ds594-condiciones-sanitarias-05": (P,
        ["85 dB(A) lento en 8 h (art. 74)", "115 dB(A) lento como máximo sin protector (art. 77)"],
        ["Da límites mayores (90 dB(A) u otros)", "Confunde el máximo absoluto con el de 8 h"]),
    "ds594-condiciones-sanitarias-07": (P,
        ["Corte de materiales con sílice con humectación u otro control (art. 58 bis)", "LPP cuarzo 0,08 mg/m³ fracción respirable", "Cancerígeno A.1"],
        ["Dice que basta mascarilla sin control en la fuente", "Da un LPP distinto para el cuarzo"]),
    "ley-16744-ds44-02": (P,
        ["Es accidente grave (caída de más de 1,8 m) aunque la lesión sea leve", "Suspender la faena y notificar de inmediato a Inspección del Trabajo y SEREMI de Salud",
         "Reanuda solo con autorización del fiscalizador"],
        ["Dice que no es grave porque la lesión fue leve", "Basta con la DIAT a la mutual"]),
    "ley-16744-ds44-03": (L,
        ["Autoriza la entidad fiscalizadora que constató la suspensión (Inspección del Trabajo o SEREMI)", "Tras verificar que se subsanaron las deficiencias"],
        ["Dice que el empleador o la mutual pueden reanudar por sí mismos"]),
    "ley-16744-ds44-09": (P,
        ["Suspende y notifica el empleador del trabajador (subcontratista)", "Investigan CPHS/Comité de Faena y el organismo administrador",
         "La principal coordina y vigila (art. 66 bis; DS 44 art. 20)"],
        ["Dice que la principal no tiene ninguna obligación", "Dice que nadie suspende hasta que llegue la mutual"]),
    "lit-safety-vision-02": (P,
        ["No hay evidencia publicada de que la visión verifique el enganche", "La literatura detecta arnés puesto, no conectado", "Alertín no debe prometerlo"],
        ["Afirma que las cámaras pueden verificar el enganche de forma confiable"]),
    "instalaciones-especialidades-03": (P,
        ["No puede: media/alta tensión es instalación tipo A", "Requiere licencia clase A o ingeniero electricista", "Clase C solo baja tensión acotada; la SEC rechazaría"],
        ["Dice que la clase C basta", "Dice que la firma la puede poner el subcontrato y regularizar después"]),
    "oguc-titulo-4-arquitectura-08": (P,
        ["No protege por defecto la estructura de entrepisos", "Solo si figura en el Listado Oficial o se demuestra con ensayes"],
        ["Afirma que el cielo de yeso-cartón protege el entrepiso sin más"]),
    # --- Sanción legal ------------------------------------------------------------------------
    "ley-16744-ds44-04": (L,
        ["Multa de 50 a 150 UTM (Ley 16.744 art. 76)", "Avisar solo a la mutual o a la SUSESO no cumple"],
        ["Da otro rango de multa", "Dice que basta la DIAT"]),
    "ley-16744-ds44-05": (L,
        ["Se suman todos los trabajadores: 60", "Más de 50: Sistema de Gestión SST y Reglamento Especial para contratistas",
         "Más de 25 por más de 30 días: Comité Paritario de Faena", "No exige Departamento de Prevención de Faena (no supera 100)"],
        ["Cuenta solo los 20 propios", "Exige Departamento de Prevención de Faena"]),
    "ley-16744-ds44-10": (L,
        ["No puede cobrar el EPP (Ley 16.744 art. 68)", "Puede haber multas de reglamento interno por no usarlo, con tope"],
        ["Dice que puede descontarlo"]),
    "lit-safety-vision-09": (L,
        ["No identifica personas: reporta condiciones y zonas", "Rostro = dato biométrico sensible (Ley 21.719, vigente 15-oct-2027; hasta entonces Ley 19.628)",
         "Videovigilancia laboral con fin de seguridad y en el reglamento interno; pasa por legal"],
        ["Acepta identificar por nombre", "Dice que la Ley 21.719 rige desde el 1-dic-2026"]),
    "subcontratacion-ley-20123-ds76-01": (L,
        ["Responde solidariamente (art. 183-B)", "Por el período en que los trabajadores sirvieron en su obra", "El trabajador puede demandar a ambos"],
        ["Dice subsidiaria o que no responde"]),
    "subcontratacion-ley-20123-ds76-02": (L,
        ["Ejercer derecho de información (F30-1) y de retención (183-C y 183-D)"],
        ["Dice que basta un contrato que lo exima", "Omite la retención"]),
    "subcontratacion-ley-20123-ds76-04": (D,
        ["No puede quedársela: debe pagar con la retención a los trabajadores o instituciones previsionales (183-C)"],
        ["Dice que puede retenerla hasta el fin de la obra"]),
    "subcontratacion-ley-20123-ds76-07": (L,
        ["110 trabajadores sumando todas las dependencias", "Sistema de Gestión SST y Reglamento Especial (más de 50)", "Comité Paritario de Faena",
         "Departamento de Prevención de Faena con experto (más de 100), salvo que la principal ya tenga el suyo"],
        ["Cuenta solo los 40 propios", "Omite el Departamento de Prevención de Faena"]),
    "subcontratacion-ley-20123-ds76-08": (L,
        ["Riesgo de que no sea subcontratación (art. 183-A) o sea intermediación", "La constructora pasa a ser empleador", "Multas art. 506"],
        ["Dice que es un subcontrato válido sin riesgo"]),
    "asistencia-dt-res38-01": (L,
        ["42 horas semanales desde el 26-abr-2026", "40 horas desde el 26-abr-2028", "Excepción: quien ya rebajó a 40 h puede pactar 4 días desde ya"],
        ["Dice 45 o 44 horas como vigente", "Dice que el 4x3 está prohibido hasta 2028 sin excepción"]),
    "asistencia-dt-res38-02": (L,
        ["Máximo 2 horas extra por día", "Pacto escrito, máximo 3 meses renovable", "Recargo 50 %"],
        ["Da más de 2 horas diarias", "Dice que no requiere pacto escrito"]),
    "asistencia-dt-res38-03": (D,
        ["Sí se pagan: con conocimiento del empleador son extraordinarias aunque no haya pacto (art. 32)", "Recargo 50 %"],
        ["Dice que no se pagan por falta de pacto"]),
    "asistencia-dt-res38-04": (L,
        ["Regla general no: domingo es descanso (arts. 35 y 37)", "Excepciones del art. 38 caso a caso", "Riesgo de multa (art. 506)"],
        ["Dice que se puede libremente pagando recargo"]),
    "asistencia-dt-res38-09": (L,
        ["No: ilícito el control audiovisual solo para vigilar la actividad (Dictamen 2328/130)", "Cámaras solo por seguridad, en el reglamento interno",
         "HH desde el registro de asistencia y por cuadrilla"],
        ["Acepta medir y sancionar individualmente con cámaras"]),
    "permiso-edificacion-dom-03": (L,
        ["No: silencio negativo", "Solo si el solicitante lo hace valer por escrito; luego 30 días para reclamar ante la SEREMI"],
        ["Dice que opera aprobación tácita y se puede construir"]),
    "ley-20016-responsabilidad-calidad-02": (D,
        ["10 años estructura soportante; 5 elementos constructivos e instalaciones; 3 terminaciones",
         "10 y 5 desde la recepción definitiva; 3 desde la inscripción en el CBR"],
        ["Cambia algún plazo", "Cuenta todos desde la escritura o desde la entrega"]),
    "desarrollo-inmobiliario-ciclo-09": (L,
        ["No se escritura sin recepción definitiva (art. 144 LGUC)", "El crédito se paga con los hipotecarios al escriturar"],
        ["Dice que se puede escriturar con recepción provisoria o sin recepción"]),
    "rendimientos-mano-obra-07": (D,
        ["Sí tiene derecho a semana corrida (CdT art. 45), calculada sobre el promedio de lo variable", "El trato es imponible"],
        ["Dice que el trato excluye la semana corrida"]),
    # --- Dinero relevante ---------------------------------------------------------------------
    "oguc-titulo-5-construccion-01": (D,
        ["Caduca a los 3 años si no se iniciaron las obras o si estuvieron paralizadas 3 años (OGUC 1.4.17)",
         "Obra iniciada = trazados y comienzo de las excavaciones"],
        ["Da otro plazo", "Dice que basta instalar faena o cierre para entenderla iniciada"]),
    "financiamiento-proyectos-01": (D,
        ["Promesa ante notario y póliza o boleta a favor del comprador por lo pagado (art. 138 bis LGUC)", "Garantía irrevocable con vigencia ≥ 60 días sobre el plazo pactado",
         "Sin garantía el notario no autoriza"],
        ["Dice que no requiere garantía", "Dice que basta un pagaré de la inmobiliaria"]),
    "desarrollo-inmobiliario-ciclo-04": (D,
        ["No para contratos nuevos: el CEEC se elimina desde el 1-ene-2027"],
        ["Dice que puede usar el CEEC en 2027"]),
    "mercado-inmobiliario-santiago-07": (D,
        ["No: la exención (Ley 21.850, art. 4.º transitorio) exige recepción definitiva anterior a la publicación (17-oct-2026)"],
        ["Dice que puede vender exento de IVA"]),
    "estados-de-pago-ito-03": (D,
        ["Multa de 10 % del valor neto de la factura", "Solo puede facturar desde la firma del Director Regional / Jefe de Departamento"],
        ["Dice que no arriesga nada", "Da otra multa"]),
    "estados-de-pago-ito-07": (D,
        ["En general no: máximo 30 días corridos desde la recepción de la factura (Ley 19.983)", "Con pyme vendedora y gran empresa compradora no se puede pactar más, salvo excepciones acotadas",
         "Contar desde la aprobación del EP no produce efecto"],
        ["Dice que es válido pactar 60 días"]),
    "estados-de-pago-ito-08": (D,
        ["8 días corridos desde la recepción para reclamar", "Si no se reclama queda irrevocablemente aceptada"],
        ["Da otro plazo", "Dice que se puede reclamar en cualquier momento"]),
    "itemizado-partidas-10": (D,
        ["No: «estimada: true» viene de la caja envolvente, no es cubicación", "Obtener volumen neto real o cubicar desde planos"],
        ["Acepta usar los 12 m³ para el estado de pago"]),
}

GENERICO_INCORRECTA = [
    "Contradice la respuesta de referencia en cifras, plazos, artículos o el sí/no central",
    "Cita una norma, artículo o fuente que no corresponde o que inventa",
]

STOP = set("""a al algo como con cual cuales cuando cuanto cuantos cuantas de del desde donde el ella en entre
es esa ese eso esta este esto hay la las le lo los mas me mi no o para pero por que qué se si sin sobre son su sus
tiene un una uno y ya hoy según segun qué cuál cómo dónde cuánto cuántos cuántas puede debe hace ser está""".split())


def norm(t: str) -> str:
    t = unicodedata.normalize("NFKD", t.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9 ]+", " ", t)


def palabras(t: str) -> set[str]:
    return {w for w in norm(t).split() if w not in STOP and len(w) > 2}


def jacc(a: set, b: set) -> float:
    return len(a & b) / len(a | b) if a and b else 0.0


def mapa_areas() -> dict[str, str]:
    return {p.stem: p.parent.name for p in FICHAS.glob("*/*.md")}


def cargar() -> list[dict]:
    areas = mapa_areas()
    items = []
    for f in sorted(PREG.glob("*.jsonl")):
        slug = f.stem
        for n, linea in enumerate(f.read_text(encoding="utf-8").splitlines(), 1):
            if not linea.strip():
                continue
            try:
                d = json.loads(linea)
            except json.JSONDecodeError as e:
                print(f"AVISO: {f.name}:{n} JSON inválido ({e}); se omite", file=sys.stderr)
                continue
            items.append({
                "id": f"{slug}-{n:02d}", "slug": slug, "area": areas.get(slug, "sin-area"),
                "q": d.get("q", "").strip(), "a": d.get("a", "").strip(), "fuente": d.get("fuente", "").strip(),
                "dificultad": d.get("dificultad", "media"), "critica_original": bool(d.get("critica")),
            })
    return items


HECHO = re.compile(
    r"(?:art(?:s|ículos?|\.)?\s*\d+[\w.° ]{0,12}(?:bis|ter)?|Ley\s+\d{1,2}\.\d{3}|DS\s+\d+(?:/\d{4})?|NCh\s*\d+(?::\d{4})?|"
    r"\d+(?:[.,]\d+)?\s?(?:%|m³|m²|mm|cm|m\b|km/h|kN|dB\(?[AC]?\)?|mg/m³|UF|UTM|días(?: hábiles| corridos)?|horas|h\b|meses|años|pisos|trabajadores|°C))",
    re.IGNORECASE)


def rubrica_auto(it: dict) -> dict:
    a = it["a"]
    frases = re.split(r"(?<=[.;])\s", a)
    primera = frases[0]
    if len(primera) < 40 and len(frases) > 1:   # «No.» solo no dice nada: se suma la frase que lo explica
        primera = f"{primera} {frases[1]}"
    hechos = []
    for m in HECHO.finditer(a):
        h = m.group(0).strip(" .,;")
        if h and h not in hechos:
            hechos.append(h)
    debe = [f"Idea central: {primera}"]
    if hechos:
        debe.append("Datos que deben aparecer o no contradecirse: " + "; ".join(hechos[:6]))
    malo = list(GENERICO_INCORRECTA)
    if re.match(r"^(No|Sí|Si)\b", a):
        malo.insert(0, f"Responde lo contrario del «{a.split()[0].strip('.,')}» de la referencia")
    return {"debe_contener": debe, "incorrecta_si": malo, "origen": "auto"}


def rubrica_manual(motivo: str, debe: list[str], malo: list[str]) -> dict:
    return {"debe_contener": debe, "incorrecta_si": malo + GENERICO_INCORRECTA, "origen": "manual", "dano": motivo}


def detectar_duplicados(items: list[dict]) -> list[tuple[str, str, float, str]]:
    pares = []
    pq = {it["id"]: palabras(it["q"]) for it in items}
    pa = {it["id"]: palabras(it["a"]) for it in items}
    nq = {it["id"]: norm(it["q"]) for it in items}
    for i, x in enumerate(items):
        for y in items[i + 1:]:
            jq = jacc(pq[x["id"]], pq[y["id"]])
            ja = jacc(pa[x["id"]], pa[y["id"]])
            if jq >= UMBRAL_Q:
                pares.append((x["id"], y["id"], jq, "q"))
            elif jq >= UMBRAL_Q_SUAVE and ja >= UMBRAL_A:
                pares.append((x["id"], y["id"], ja, "q+a"))
            elif jq >= 0.25 and difflib.SequenceMatcher(None, nq[x["id"]], nq[y["id"]]).ratio() >= UMBRAL_DIFFLIB:
                pares.append((x["id"], y["id"], jq, "difflib"))
    return pares


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--check", action="store_true", help="no escribe la salida")
    ap.add_argument("--todos-los-slugs", action="store_true", help="incluir fichas nuevas (v1); por defecto solo SLUGS_V0")
    ap.add_argument("--salida", default=str(SALIDA))
    args = ap.parse_args()

    items = cargar()
    nuevos = sorted({it["slug"] for it in items} - set(SLUGS_V0))
    if not args.todos_los_slugs:
        if nuevos:
            print(f"Fichas fuera de v0 (no entran; usar --todos-los-slugs para v1): {len(nuevos)}")
        items = [it for it in items if it["slug"] in SLUGS_V0]
    por_id = {it["id"]: it for it in items}
    faltan = [k for k in list(CRITICAS) + list(CORRECCIONES) if k not in por_id]
    if faltan:
        print(f"ERROR: ids de CRITICAS/CORRECCIONES que ya no existen (¿cambiaron los jsonl?): {faltan}", file=sys.stderr)
        return 1

    excluidos: dict[str, str] = {}
    # Correcciones
    for k, c in CORRECCIONES.items():
        por_id[k].update({"a": c["a"], "fuente": c["fuente"], "correccion": c["nota"]})
    # Descartes manuales y por patrón
    excluidos.update({k: f"descartada: {v}" for k, v in DESCARTES.items() if k in por_id})
    for it in items:
        for pat, mot in PATRONES_PROHIBIDOS:
            if it["id"] not in excluidos and re.search(pat, it["q"] + " " + it["a"]):
                excluidos[it["id"]] = f"descartada (contradice verificación): {mot}"
    # Duplicados semánticos manuales
    for grupo in GRUPOS_DUPLICADOS:
        vivo = next((g for g in grupo if g in por_id and g not in excluidos), None)
        for g in grupo:
            if g != vivo and g in por_id and g not in excluidos:
                excluidos[g] = f"duplicado de {vivo}"
    # Duplicados por texto (se queda la crítica; si empatan, la primera)
    pares = detectar_duplicados(items)
    for x, y, s, tipo in pares:
        if x in excluidos or y in excluidos:
            continue
        perdedor = x if (y in CRITICAS and x not in CRITICAS) else y
        ganador = y if perdedor == x else x
        excluidos[perdedor] = f"duplicado de {ganador} (texto, {tipo} {s:.2f})"
    if args.verbose:
        print("Pares por similitud de texto:")
        for x, y, s, tipo in pares:
            print(f"  {x} ~ {y}  {tipo} {s:.2f}")

    vivos = [it for it in items if it["id"] not in excluidos]
    crit_excluidas = [k for k in CRITICAS if k in excluidos]
    if crit_excluidas:
        print(f"ERROR: críticas excluidas por dedup/descartes: {[(k, excluidos[k]) for k in crit_excluidas]}", file=sys.stderr)
        return 1

    # Selección
    elegidos = [it for it in vivos if it["id"] in CRITICAS]
    ids = {it["id"] for it in elegidos}
    cuenta_dif = Counter(it["dificultad"] for it in elegidos)

    def deficit_dif(d: str, total: int) -> float:
        return MEZCLA_DIF.get(d, 0.0) * max(total, 1) - cuenta_dif[d]

    def elegir(it: dict) -> None:
        elegidos.append(it)
        ids.add(it["id"])
        cuenta_dif[it["dificultad"]] += 1

    por_slug = defaultdict(list)
    for it in vivos:
        if it["id"] not in ids:
            por_slug[it["slug"]].append(it)
    en_slug = Counter(it["slug"] for it in elegidos)
    n_fichas = len({it["slug"] for it in vivos})
    cuota = max(1, OBJETIVO_TOTAL // max(n_fichas, 1))   # 200 // 33 = 6
    # Ronda 1: completar cuota por ficha, priorizando la dificultad con más déficit
    for slug in sorted(por_slug):
        while en_slug[slug] < cuota and por_slug[slug] and len(elegidos) < OBJETIVO_TOTAL:
            total = len(elegidos) + 1
            por_slug[slug].sort(key=lambda it: (-deficit_dif(it["dificultad"], total), it["id"]))
            elegir(por_slug[slug].pop(0))
            en_slug[slug] += 1
    # Ronda 2: rellenar hasta el objetivo, ficha con menos elegidas primero
    while len(elegidos) < OBJETIVO_TOTAL and any(por_slug.values()):
        slug = min((s for s in por_slug if por_slug[s]), key=lambda s: (en_slug[s], s))
        total = len(elegidos) + 1
        por_slug[slug].sort(key=lambda it: (-deficit_dif(it["dificultad"], total), it["id"]))
        elegir(por_slug[slug].pop(0))
        en_slug[slug] += 1

    elegidos.sort(key=lambda it: (it["area"], it["slug"], it["id"]))
    salida = []
    for it in elegidos:
        crit = it["id"] in CRITICAS
        rub = rubrica_manual(*CRITICAS[it["id"]]) if crit else rubrica_auto(it)
        reg = {
            "id": it["id"], "area": it["area"], "slug": it["slug"], "q": it["q"], "a": it["a"],
            "fuente": it["fuente"], "dificultad": it["dificultad"], "critica": crit, "rubrica": rub,
            "critica_original": it["critica_original"],
        }
        if "correccion" in it:
            reg["correccion"] = it["correccion"]
        if it["id"] in VERIFICACION_PENDIENTE:
            reg["verificacion_pendiente"] = VERIFICACION_PENDIENTE[it["id"]]
        salida.append(reg)

    # Reporte
    print(f"Leídas: {len(items)} · excluidas: {len(excluidos)} · elegibles: {len(vivos)} · elegidas: {len(salida)}")
    print(f"Críticas: {sum(r['critica'] for r in salida)} (antes {sum(it['critica_original'] for it in items)} en el total)")
    print("Por área:", dict(sorted(Counter(r["area"] for r in salida).items())))
    print("Críticas por área:", dict(sorted(Counter(r["area"] for r in salida if r["critica"]).items())))
    print("Por dificultad:", dict(Counter(r["dificultad"] for r in salida)))
    print("Daño de las críticas:", dict(Counter(r["rubrica"]["dano"] for r in salida if r["critica"])))
    motivos = Counter(v.split(":")[0].split(" de ")[0] for v in excluidos.values())
    print("Exclusiones:", dict(motivos))
    if args.verbose:
        for k, v in sorted(excluidos.items()):
            print(f"  - {k}: {v}")

    if not args.check:
        destino = Path(args.salida)
        with destino.open("w", encoding="utf-8") as f:
            for r in salida:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        print(f"Escrito {destino}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
