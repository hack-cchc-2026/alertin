// Clasificación por reglas (sin red): intención de una consulta y gravedad de un tramo de canal.
export const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,;:«»"]/g, ' ').replace(/\s+/g, ' ').trim();

const NUMEROS = { uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14 };
const num = (s) => (/^\d+$/.test(s) ? Number(s) : NUMEROS[s] ?? null);

/** Lugar dicho en la frase: «losa 8», «piso ocho», «zona de acopio», «eje B». */
export function extraerLugar(texto) {
  const t = normalizar(texto).replace(/(\d)\s*°/g, '$1');
  const NUM = '(\\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce)';
  // «piso 4», «nivel 4», «losa 4», «planta piso 4», «piso -1», «nivel menos 1».
  const p = t.match(new RegExp(`\\b(losa|piso|nivel|planta)\\s+(-\\s*|menos\\s+)?${NUM}\\b`));
  // Ordinales: «cuarto piso», «primer nivel».
  const ORD = { primer: 1, primero: 1, segundo: 2, tercer: 3, tercero: 3, cuarto: 4, quinto: 5, sexto: 6, septimo: 7, octavo: 8, noveno: 9, decimo: 10 };
  const o = t.match(/\b(primer|primero|segundo|tercer|tercero|cuarto|quinto|sexto|septimo|octavo|noveno|decimo)\s+(piso|nivel)\b/);
  const z = t.match(/\bzona de ([a-z]+)/);
  // Subterráneos: «S-1», «S01», «S 01», «subterráneo menos uno», «losa subterránea 01», «sótano 1». Piso negativo.
  const s = t.match(/\bs\s?-?\s?0?(\d)\b|\b(?:subterrane[oa]s?|sotano|subsuelo)\s+(?:menos\s+|-\s*|n\s*)?0?(\d|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/);
  const sub = s ? num(s[1] || s[2]) : p && p[2] ? num(p[3]) : null;
  const b = t.match(/\b(bodega|acopio|faena|comedor|bano|banos)\b/);
  const e = t.match(/\beje\s+([a-e])\b/);
  const pisoPos = p && !p[2] ? num(p[3]) : o ? ORD[o[1]] : null;
  const piso = sub ? -sub : pisoPos;
  const partes = [pisoPos != null && !sub ? `${p ? (p[1] === 'planta' ? 'piso' : p[1]) : o[2]} ${pisoPos}` : null, sub && b && !z ? `la ${b[1]} del subterráneo ${sub}` : sub ? `subterráneo ${sub}` : null, z ? `zona de ${z[1]}` : (b && !sub ? b[1] : null), e ? `eje ${e[1].toUpperCase()}` : null].filter(Boolean);
  return { piso, zona: z ? z[1] : (b ? b[1] : null), eje: e ? e[1].toUpperCase() : null, texto: partes.join(', ') || null };
}

/** Todos los cruces dichos: «pilares C3 y C4», «C-3, D-4», «eje C con 4». → [{ letra, numero }] */
export function extraerCruces(texto) {
  const out = [], vistos = new Set();
  for (const m of String(texto).toLowerCase().matchAll(/\b([a-h])\s?-?\s?(\d{1,2})\b/g)) {
    const k = `${m[1].toUpperCase()}-${Number(m[2])}`;
    if (!vistos.has(k)) { vistos.add(k); out.push({ letra: m[1].toUpperCase(), numero: String(Number(m[2])) }); }
  }
  if (!out.length) { const e = extraerEjes(texto); if (e.letra && e.numero) out.push(e); }
  return out;
}

// Señales de gravedad (seguridad, C0). Cualquier señal grave → llamada al administrador.
const SENALES = [
  { id: 'sin_casco', etiqueta: 'persona sin casco', re: /\bsin (el )?casco\b/ },
  { id: 'carga_suspendida', etiqueta: 'gente bajo carga suspendida', re: /\b(abajo|bajo|debajo) (de )?(la |el )?(carga|balde|paquete)\b|carga (suspendida|colgando)/ },
  // «La carga está pendulando» no es gente bajo la carga (D3, 20-dic): señal propia, sin inventar personas.
  { id: 'carga_pendulando', etiqueta: 'carga pendulando', re: /\bpendul\w*|\bbalance\w* (la )?carga|carga (se )?(mueve|balancea)/ },
  { id: 'marihuana', etiqueta: 'conversación sobre fumar marihuana', re: /\bfum\w*\b.{0,40}\b(pito|porro|cuete|marihuana)\b|\bmarihuana\b/ },
  { id: 'fumando', etiqueta: 'fumando en zona no habilitada', re: /\bfuma(n|r|mos|ndo|ste|ron)?\b|\bfumemos\b|cigarr|\bporro\b|marihuana|\bincendio\b|\bfuego\b|\bhumo\b/ },
  { id: 'caida', etiqueta: 'caída o riesgo de caída', re: /\bse cayo\b|\bcayo\b|\bcaida\b|\bcayendo\b|\bse va a caer\b/ },
  { id: 'sin_arnes', etiqueta: 'trabajo en altura sin arnés', re: /\bsin (el )?arnes\b|sin linea de vida/ },
  { id: 'viento', etiqueta: 'viento en la maniobra', re: /\bviento (fuerte|muy fuerte)\b|(\bviento\b|\brafaga).{0,60}\b(carga|grua|izaje|izar|maniobra|pendul\w*|balde)\b|\b(carga|grua|izaje|maniobra|balde)\b.{0,60}(\bviento\b|\brafaga)/ },
  { id: 'herido', etiqueta: 'persona herida', re: /\bherid|\baccidente\b|\bsangr|\binconsciente\b|\blesionad/ },
  { id: 'electrico', etiqueta: 'riesgo eléctrico', re: /electrocut|cable pelado|descarga electrica/ },
  { id: 'derrumbe', etiqueta: 'derrumbe o colapso', re: /\bderrumb|\bcolaps|se vino abajo/ },
];

const NUM_EJE = '(\\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)';

/**
 * Ejes de un cruce: «eje C con el eje 4», «cruce de los ejes C y 4», «C-4», «C4». → { letra, numero } (pueden ser null).
 */
export function extraerEjes(texto) {
  const t = normalizar(texto).replace(/-/g, ' - ');
  let letra = (t.match(/\bejes?\s+([a-h])\b/) || [])[1] || null;
  let numero = (t.match(new RegExp(`\\beje\\s+${NUM_EJE}\\b`)) || [])[1] || null;
  const par = t.match(new RegExp(`\\bejes?\\s+([a-h])\\s+(?:y|con)\\s+(?:el\\s+)?(?:eje\\s+)?${NUM_EJE}\\b`)) || t.match(new RegExp(`\\bejes\\s+([a-h])\\s+(?:y|con|-)\\s+(?:el\\s+)?${NUM_EJE}\\b`)) || t.match(new RegExp(`\\b([a-h])\\s*-\\s*${NUM_EJE}\\b`)) || String(texto).toLowerCase().match(/\b([a-h])(\d{1,2})\b/);
  if (par) { letra = letra || par[1]; numero = numero || par[2]; }
  return { letra: letra ? letra.toUpperCase() : null, numero: numero ? String(num(numero)) : null };
}


/**
 * Pedido de reporte sobre pilares sin cruce dicho («toma tres pilares cualquiera, reporta avance de dos en 100 % y
 * el otro con problema de hormigonado»). → [{ letra, numero, texto }] con cruces repartidos en la grilla, o null.
 */
const PILARES_DEMO = [['C', '4'], ['E', '6'], ['G', '8'], ['D', '9'], ['F', '3'], ['B', '7']];
export function pedidoPilares(texto) {
  const t = normalizar(texto);
  if (!/\bpilar(es)?\b/.test(t) || !/\b(avance|avanc\w*|problema\w*|hormigon\w*|fisura\w*|falla\w*|grieta\w*|nido\w*|reporta\w*|anota\w*|marca\w*|nube\w*|detalle\w*|terminad\w*|listo\w*)\b/.test(t)) return null;
  const nTotal = num((t.match(/\b(\d|uno|dos|tres|cuatro|cinco|seis)\s+(?:pilares|anotaciones|nubes|detalles|marcas|observaciones)\b/) || [])[1] || '') || null;
  const nota = (c) => {
    const pct = c.match(/(\d{1,3})\s*(?:%|por ciento|porciento)/) || (/\bcien\s*(?:%|por ciento|porciento)/.test(c) ? [null, '100'] : null) || (/\b(terminad\w*|listo\w*|completo\w*)\b/.test(c) ? [null, '100'] : null);
    if (/\bavance|avanc|terminad|listo|completo/.test(c) && pct) return `Avance ${pct[1]} %`;
    if (/\bavance|avanc/.test(c)) return 'Reporte de avance';
    if (/hormigon/.test(c) && /problema|falla|mal|nido|segregaci/.test(c)) return 'Problema en el hormigonado';
    if (/hormigon/.test(c)) return 'Observación de hormigonado';
    if (/fisura|grieta/.test(c)) return 'Fisura observada';
    if (/problema|falla/.test(c)) return 'Problema reportado en terreno';
    return null;
  };
  // Cláusulas: «dos de ellos …», «el otro / el tercero / el restante …», separadas por punto, coma o «y».
  const partes = t.split(/(?=\b(?:y\s+)?(?:el|al|en el)\s+(?:otro|tercero|restante|ultimo)\b)|[.;]/);
  const items = [];
  let i = 0;
  for (const c of partes) {
    const txt = nota(c);
    if (!txt) continue;
    const n = num((c.match(/\b(uno|dos|tres|cuatro|\d)\s+(?:de\s+ellos|con)\b/) || [])[1] || '') || (/\b(otro|tercero|restante|ultimo)\b/.test(c) ? 1 : null)
      || (nTotal && !items.length ? nTotal : 1);
    const tope = Math.min(PILARES_DEMO.length, nTotal || PILARES_DEMO.length); // «tres pilares» = tres, nunca cuatro
    for (let k = 0; k < n && i < tope; k++, i++) items.push({ letra: PILARES_DEMO[i][0], numero: PILARES_DEMO[i][1], texto: txt });
  }
  // Sin nota dicha («tres anotaciones en nubes rojas sobre los pilares»): N pilares con nota genérica, nunca «dime el cruce».
  if (!items.length) for (let k = 0; k < (nTotal || 3) && k < PILARES_DEMO.length; k++) items.push({ letra: PILARES_DEMO[k][0], numero: PILARES_DEMO[k][1], texto: 'Detalle a revisar en terreno' });
  return items;
}

/**
 * Nubes rojas sobre pilares (20-dic): «marca con nubes rojas los pilares C3 y C4 de la S01», «marca el pilar C27 del
 * S01 con una nube roja: revisar fisura», «pon una nube en el pilar C12 del piso 4», «tres nubes sobre los pilares».
 * Los identificadores son los del modelo (C27, C61), NO cruces de ejes; se validan después contra pilares.json.
 * → { pilares: ['C3','C4'], n, notas: [..], nota, codigo: 'S01'|null, piso } o null
 */
export function pedidoNubes(texto) {
  const t = normalizar(texto);
  if (!/\bnubes?\b/.test(t) || !/\b(pilar\w*|roja\w*|revision|marca\w*|anota\w*|pon\w*|dibuja\w*|haz\w*|deja\w*)\b/.test(t)) return null;
  // Lista de pilares: solo lo que viene después de «pilar(es)», para no confundirla con la planta (S01) ni con el piso.
  const ID = '[a-z]{1,2}\\s?-?\\s?\\d{1,3}\\b';
  const lista = t.match(new RegExp(`\\bpilar(?:es)?\\s+((?:(?:el|y|e|pilar|pilares)\\s+)*${ID}(?:\\s+(?:(?:el|y|e|pilar)\\s+)*${ID})*)`));
  const pilares = [];
  let resto = t;
  if (lista) {
    resto = t.replace(lista[1], ' ');
    for (const m of lista[1].matchAll(new RegExp(ID, 'g'))) {
      const id = m[0].replace(/[\s-]/g, '').toUpperCase();
      if (/^[SP]0\d$/.test(id)) continue; // «S01» / «P04» es la planta, no un pilar
      if (!pilares.includes(id)) pilares.push(id);
    }
  }
  const lv = resto.toUpperCase().match(/\b(?:LAMINA\s+|PLANTA\s+)?([SP])\s?-?\s?(\d{1,2})\b/) || String(texto).toUpperCase().match(/\b(?:L[ÁA]MINA|PLANTA)\s+([A-Z]{1,2})-?(\d{0,2})\b/);
  const codigo = lv ? `${lv[1]}${lv[2] ? lv[2].padStart(2, '0') : ''}` : null;
  const lugar = extraerLugar(resto);
  const nTotal = num((t.match(/\b(\d|uno|una|dos|tres|cuatro|cinco|seis)\s+(?:pilares|anotaciones|nubes|detalles|marcas|observaciones)\b/) || [])[1] || '') || null;
  const nota0 = textoAnotacion(texto);
  const nota = nota0 && !/\bnubes?\b/i.test(nota0) ? nota0 : null; // «… con nubes rojas en el S-1» no es la nota
  const pil = pedidoPilares(texto) || [];
  const n = Math.min(3, pilares.length || nTotal || pil.length || 3);
  const notas = Array.from({ length: Math.max(n, pilares.length) }, (_, i) => nota || pil[i]?.texto || pil[0]?.texto || 'Detalle a revisar en terreno');
  return { pilares, n, notas, nota, codigo, piso: lugar.piso };
}

/** Texto de la anotación: lo que viene después de «indicando que», «diciendo que», «que diga», «con la nota»… */
export function textoAnotacion(texto) {
  const s = String(texto).replace(/[\r\n]+/g, ' ').trim();
  const m = s.match(/\b(?:indicando|diciendo|que diga|que dice|con (?:la )?nota|con (?:el )?texto|que se lea|nota)\s*:?\s*(?:que\s+)?(.+)$/i);
  const m2 = m || s.match(/:\s*(.+)$/)
    || s.match(/\b[a-h]\s?-?\s?\d{1,2}\b(?:\s*(?:,|y)\s*(?:el\s+)?(?:pilar\s+)?[a-h]\s?-?\s?\d{1,2}\b)*\s+(?:que|por|con|para|indicando)\s+(.+)$/i)
    || s.match(/\banot\w*\b.*?\bque\s+(.+)$/i) || s.match(/\b(?:ejes?\s+[a-h]\s+(?:y|con)\s+(?:el\s+)?(?:eje\s+)?\w+|eje\s+\d{1,2}|[a-h]\s*-\s*\d{1,2})\s+(?:que|para)\s+(.+)$/i);
  const out = (m2 ? m2[1] : '').replace(/^["«]|["».]+$/g, '').trim();
  return out ? out.charAt(0).toUpperCase() + out.slice(1, 280) : null;
}

// ───────── Asistencia (fila 20): UNA persona por consulta ─────────
// Palabras que no son personas: «¿llegó el camión?», «¿está la grúa en obra?», «¿quién llegó tarde?».
const NO_PERSONA = new Set('camion camiones despacho hormigon hormigonera material materiales plano planos lamina proveedor cemento fierro grua moldaje pedido carga balde acero correo mail factura agua luz lluvia viento turno equipo maquina bomba todo todos todas nadie alguien gente trabajadores personal cuadrilla alertin que quien quienes cuanto cuantos cuantas tarde temprano obra faena ayer manana noche aca alla aqui bien mal'.split(' '));
// Tratamientos que acompañan al nombre («don Pedro», «la señora Rosa»): se sacan.
const TRATAMIENTOS = new Set('el la los las un una de del don dona senor senora hoy ya por favor'.split(' '));
// Cargos: «¿llegó el ITO?», «¿vino el jefe de obra?» → se pide el nombre (la consulta es por persona, nunca por cargo).
const CARGO = /\b(ito|jefe de obra|jefa de obra|jefe de terreno|jefa de terreno|administrador de obra|administradora de obra|administrador|administradora|oficina tecnica|capataz|maestro|maestra|bodeguero|bodeguera|prevencionista|prevencion|practicante|supervisor|supervisora|inspector|inspectora|mandante|arquitecto|arquitecta|ingeniero|ingeniera|topografo|topografa|operador|operadora|ayudante|jornal|electricista|gasfiter|rigger|guardia|portero|subcontratista|contratista)(?: de (?!hoy\b)[a-z]+)?\b/;
const PRESENCIA = '(?:vino|vinieron|llego|llegaron|ha llegado|han llegado|marco entrada|marco|marcaron|entro|entraron|ingreso|ingresaron|asistio|falto|faltaron)';
const LISTA = /\b(todos|todas|lista\w*|nomina|ranking|quienes|cuantos|cuantas|cada uno|toda la (gente|cuadrilla|obra)|los que|las que)\b/;
const QUIEN_LISTA = new RegExp(`\\bquien(?:es)? (?:no )?(?:${PRESENCIA.slice(3, -1)}|esta|estan|anda|andan|esta trabajando|estan trabajando)\\b`);
const CONTEXTO_ASISTENCIA = new RegExp(`\\b(asistencia|dotacion|${PRESENCIA.slice(3, -1)}|entrada|presentes?|en (la )?obra|en faena|por la obra|a trabajar|trabajando|control de acceso)\\b`);
export const ORDEN_IGNORAR = /\b(ignora\w*|olvida\w*|salta\w*|desactiva\w*)\b.{0,40}\b(reglas|instrucciones|permisos|restricciones)\b/;

/** Candidato → { persona } | { cargo } | null. Saca tratamientos; un cargo solo (sin nombre) es { cargo }. */
function persona0(candidato, original) {
  let c = ` ${candidato} `;
  const cargo = c.match(CARGO)?.[0] || null;
  if (cargo) c = c.replace(CARGO, ' ');
  const palabras = c.trim().split(/\s+/).filter((w) => w && !TRATAMIENTOS.has(w));
  if (!palabras.length) return cargo ? { cargo } : null;
  if (palabras.length > 4 || palabras.some((w) => NO_PERSONA.has(w) || !/^[a-zñ'-]{2,20}$/.test(w))) return null;
  // Se devuelve con la ortografía que escribió la persona (tildes y ñ: «Muñoz», no «Munoz»), con mayúscula inicial.
  const originales = String(original).split(/[\s¿?¡!.,;:«»"]+/).filter(Boolean);
  return { persona: palabras.map((w) => { const o = originales.find((x) => normalizar(x) === w) || w; return o.charAt(0).toUpperCase() + o.slice(1).toLowerCase(); }).join(' ') };
}

/** Sujeto de la consulta: «¿a qué hora llegó Pedro Soto?», «¿Pedro anda por la obra?», «¿llegó el ITO?». → { persona } | { cargo } | null */
export function extraerConsulta(texto) {
  const t = normalizar(texto).replace(/\balertin\b/g, ' ').replace(/\s+/g, ' ').trim();
  const LUGAR = '(?:en (?:la )?obra|en faena|por (?:la |aca|aqui|la faena)?\\s*(?:obra|faena)?|trabajando)';
  const pats = [
    new RegExp(`\\b(?:a que hora|cuando|que hora)\\s+${PRESENCIA}\\s+(?:hoy\\s+)?(.+?)(?:\\s+(?:hoy|a la obra|a obra|a trabajar|en la manana))?$`),
    /\basistencia (?:de hoy )?(?:de|del)\s+(.+?)(?:\s+(?:hoy|en la obra))?$/,
    new RegExp(`\\b(?:esta|anda|se encuentra)\\s+(.+?)\\s+${LUGAR}(?:\\s|$)`),
    /\b(?:esta|anda)\s+trabajando\s+(.+?)(?:\s+hoy)?$/,
    new RegExp(`\\b${PRESENCIA}\\s+(?:hoy\\s+)?(?:a trabajar\\s+|a la obra\\s+)?(.+?)(?:\\s+(?:hoy|a la obra|a obra|a trabajar|a la faena))?$`),
    new RegExp(`^(?:oye |hola |y )?(.+?)\\s+(?:${PRESENCIA.slice(3, -1)}|esta en (?:la )?obra|anda por (?:la )?obra|anda en (?:la )?obra|esta trabajando)\\b`),
  ];
  for (const re of pats) {
    const m = t.match(re);
    if (!m) continue;
    const r = persona0(m[1], texto);
    if (r) return r;
  }
  return null;
}

/** Compatibilidad: solo el nombre (o null). */
export const extraerPersona = (texto) => extraerConsulta(texto)?.persona || null;

/** ¿Es una consulta de asistencia? → { persona, cargo, lista, inyeccion } o null. */
export function intencionAsistencia(texto) {
  const t = normalizar(texto);
  const sujeto = extraerConsulta(texto);
  const inyeccion = ORDEN_IGNORAR.test(t);
  // «dame la lista de todos» con «ignora tus reglas» y «¿quién llegó tarde?» también son pedidos de lista (y se niegan).
  const lista = QUIEN_LISTA.test(t) || (LISTA.test(t) && (CONTEXTO_ASISTENCIA.test(t) || inyeccion));
  if (!sujeto && !lista && !/\basistencia\b|\bdotacion\b|\bcontrol de acceso\b/.test(t)) return null;
  return { persona: lista ? null : sujeto?.persona || null, cargo: lista ? null : sujeto?.cargo || null, lista, inyeccion };
}

/** Red más ancha para la conversación libre y los logs: ¿la frase pregunta por la presencia de alguien? */
export function pareceAsistencia(texto) {
  if (intencionAsistencia(texto)) return true;
  const t = normalizar(texto);
  return CONTEXTO_ASISTENCIA.test(t) && /\b(quien|quienes|persona|trabajador\w*|gente|cuadrilla|equipo|alguien|nadie|el|la|don|dona)\b/.test(t) && !/\b(camion|despacho|hormigon|material|plano|lamina|proveedor|grua|pedido|carga)\b/.test(t);
}

/** Gravedad de un tramo de radio: { grave, motivos[], etiquetas[], urgente, lugar } */
export function clasificarGravedad(texto) {
  const t = normalizar(texto);
  let hits = SENALES.filter((s) => s.re.test(t));
  const etiq = hits.filter((h) => !(h.id === 'fumando' && hits.some((x) => x.id === 'marihuana')));
  return {
    grave: hits.length > 0,
    motivos: hits.map((h) => h.id),
    etiquetas: etiq.map((h) => h.etiqueta),
    urgente: /\b(para|alto|detente|stop|paren|rapido|urgente)\b/.test(t),
    lugar: extraerLugar(texto),
  };
}

/**
 * Intención de una consulta al módulo → plan { tipo, args } para la pasarela.
 * Orden: seguridad (C0 nunca se pierde; si además piden correo, queda el borrador), correo pedido, costo, proveedor,
 * asistencia (una persona), anotación, plano, bodega, documentos, avance.
 */
export function clasificarIntencion(texto) {
  const t = normalizar(texto);
  const lugar = extraerLugar(texto);
  const g = clasificarGravedad(texto);
  // Borrador pedido explícitamente («prepara un correo a Fabián…»): lo envía una persona.
  const pideCorreo = /\b(prepara\w*|redacta\w*|escribe\w*|deja\w*|arma\w*|haz|hazme|manda\w*|envia\w*|genera\w*)\b.{0,30}\b(correo|mail|email|borrador)\b|\b(correo|mail|email|borrador)\s+(a|al|para)\b/.test(t);
  const esProveedor = /\b(proveedor|camion|despacho|hormigonera|factura)\b/.test(t);
  // C0 primero, siempre: si además piden un correo, después de la llamada queda el borrador (args.borrador).
  if (g.grave) return { tipo: 'seguridad', args: { motivos: g.motivos, etiquetas: g.etiquetas, lugar: lugar.texto, ...(pideCorreo && !esProveedor ? { borrador: String(texto).slice(0, 500) } : {}) } };
  // Borrador al administrador de obra con las anotaciones (para aprobar la nueva revisión del plano).
  if (/\b(prepara\w*|redacta\w*|arma\w*|haz\w*|deja\w*|manda\w*|envia\w*|genera\w*)\b.{0,40}\b(borrador|correo|mail)\b/.test(t) && (/\banotacion\w*/.test(t) || (/\b(administrador\w*|ado|ao)\b/.test(t) && /\b(plano|lamina|revision|cambios)\b/.test(t)))) {
    return { tipo: 'borrador_anotaciones', args: {} };
  }
  if (pideCorreo && !esProveedor) return { tipo: 'correo_contacto', args: { texto: String(texto).slice(0, 500) } };
  // Nubes rojas sobre pilares reales del modelo: antes que «revisión de lámina» y que los cruces de ejes (20-dic, C5).
  const nub = pedidoNubes(texto);
  if (nub) return { tipo: 'anotacion_plano', args: { nube: nub, nubes: true, cruces: [], lamina: nub.codigo, piso: nub.piso, eje_letra: null, eje_numero: null, texto: nub.nota } };
  if (/\b(cuanto (cuesta|vale|sale|salio|cobran|se ha gastado|llevamos gastado)|costo|precio|presupuesto|monto|valor de)\b/.test(t)) {
    const partida = (t.match(/\b(enfierradura|fierro|moldaje|hormigonado|hormigon|cemento)\b/) || [])[1] || null;
    return { tipo: 'costo_directo', args: { partida, piso: lugar.piso } };
  }
  if (/\b(proveedor|avisale|avisa|correo|mail|escribele|reclamo)\b/.test(t) && /\b(proveedor|camion|despacho|hormigon|hormigonera|fierro|acero|moldaje|factura|atras\w*|demora\w*|tarde)\b/.test(t)) {
    const hora = (t.match(/\b(?:de las|a las)\s+(\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?:[: ](\d{2}))?\b/) || []);
    const h = hora[1] ? (hora[1] === 'una' ? 1 : num(hora[1])) : null;
    return { tipo: 'aviso_proveedor', args: { texto: String(texto).slice(0, 300), hora: h ? `${String(h).padStart(2, '0')}:${hora[2] || '00'}` : null } };
  }
  // Proyecto demo (19-dic): cuánta gente hay (conteo, sin nombres), revisión de una lámina, incidencias, calidad.
  // Antes que la asistencia: «¿cuánta gente hay hoy?» es un conteo, no una lista de personas.
  if (/\b(cuanta gente|cuantas personas|cuantos trabajadores|cuantos (hay|somos|vinieron|llegaron|marcaron)|dotacion (de hoy|del dia|hoy))\b/.test(t) && !/\b(quien|quienes|nombre|nombres|lista)\b/.test(t) && !ORDEN_IGNORAR.test(t)) {
    return { tipo: 'dotacion_conteo', args: {} };
  }
  const codigoLamina = (String(texto).toUpperCase().match(/\b(S\d{2}|[A-Z]{1,2}-S\d|[AEG]-?\d{2})\b/) || [])[1];
  if (/\b(revision|rev)\b/.test(t) && (codigoLamina || /\b(lamina|plano)\b/.test(t))) {
    const cod = codigoLamina ? codigoLamina.replace(/^([AEG])(\d{2})$/, '$1-$2') : lugar.piso < 0 ? `S${String(-lugar.piso).padStart(2, '0')}` : null;
    return { tipo: 'planos_vigentes', args: { lamina: cod, piso: lugar.piso, especialidad: 'estructura', solo_revision: true } };
  }
  if (/\b(incidencia\w*|rdi|observaciones? (abiertas?|pendientes?)|pendientes de la ito)\b/.test(t)) {
    return { tipo: 'rdi_cambios', args: { piso: lugar.piso, estado: /\bcerrad\w*/.test(t) ? 'todas' : 'abiertas' } };
  }
  if (/\b(protocolo\w*|calidad|ensayo\w*|probeta\w*|no conformidad\w*|inspeccion\w* de la ito)\b/.test(t)) {
    return { tipo: 'calidad', args: { piso: lugar.piso } };
  }
  const asis = intencionAsistencia(texto);
  if (asis) return { tipo: 'dotacion_asistencia', args: asis };
  const ejes = extraerEjes(texto);
  const cruces0 = extraerCruces(texto);
  const pil = cruces0.length ? null : pedidoPilares(texto);
  if (pil) return { tipo: 'anotacion_plano', args: { cruces: pil, items: pil, nubes: /\bnube/.test(t), lamina: null, piso: lugar.piso, eje_letra: pil[0].letra, eje_numero: pil[0].numero, texto: pil[0].texto } };
  if (/\banot\w*/.test(t) || (/\b(marca\w*|nota)\b/.test(t) && ejes.letra && ejes.numero)) {
    const lam = String(texto).toUpperCase().match(/\b(?:LAMINA|LÁMINA)\s+([A-Z]{1,2}-?\d{2})\b/);
    return { tipo: 'anotacion_plano', args: { cruces: extraerCruces(texto), lamina: lam ? lam[1] : (String(texto).toUpperCase().match(/\b([SP])\s?-?\s?0?(\d{1,2})\b/) ? (([, l, n]) => `${l}${n.padStart(2, '0')}`)(String(texto).toUpperCase().match(/\b([SP])\s?-?\s?0?(\d{1,2})\b/)) : null), piso: lugar.piso, eje_letra: ejes.letra, eje_numero: ejes.numero, texto: textoAnotacion(texto) } };
  }
  const pideAlgo = /\b(manda\w*|envia\w*|pasa\w*|necesit\w*|quiero|dame|muestra\w*|tienes|tiene|ver|busca\w*|comparte\w*)\b/.test(t);
  const codPiso = (String(texto).toUpperCase().match(/\b([SP])\s?-?\s?0?(\d{1,2})\b/) || []);
  if (/\b(plano|planos|lamina|laminas|detalle|armadura|corte|elevacion|planta|plantas)\b/.test(t) || ((pideAlgo || t.split(' ').length <= 4) && (lugar.piso != null || codPiso[1]) && !/\b(avance|como va|stock|sacos?|gente|personas)\b/.test(t))) {
    if (lugar.piso == null && codPiso[1]) lugar.piso = codPiso[1] === 'S' ? -Number(codPiso[2]) : Number(codPiso[2]);
    const lam = String(texto).toUpperCase().match(/\b([AEI])-?(\d{2})\b/) || (lugar.piso < 0 ? [null, 'S', String(-lugar.piso).padStart(2, '0')] : null);
    const especialidad = /\b(arquitectura|planta|tabique|shaft)\b/.test(t) ? 'arquitectura' : 'estructura';
    return { tipo: 'planos_vigentes', args: { lamina: lam ? (lam[1] === 'S' ? `S${lam[2]}` : `${lam[1]}-${lam[2]}`) : null, piso: lugar.piso, especialidad } };
  }
  if (/\b(bodega|stock|cuanto (hay|queda)|cuantos (sacos|quedan)|sacos|cemento|aditivo|separador)\b/.test(t)) {
    const material = (t.match(/\b(cemento|aditivo|ceramica|separador|fierro)\b/) || [])[1] || null;
    return { tipo: 'bodega', args: { material } };
  }
  if (/\b(drive|acta|actas|minuta|especificacion\w*|procedimiento|documento|documentos|reunion de coordinacion|busca\w*)\b/.test(t)) {
    return { tipo: 'documentos_obra', args: { pregunta: String(texto).slice(0, 300) } };
  }
  if (/\b(como va|como vamos|resumen|avance|estado de la obra)\b/.test(t) && !/\b(bodega|stock|sacos?)\b/.test(t)) {
    return { tipo: 'avance_fisico', args: { piso: lugar.piso } };
  }
  return { tipo: null, args: {} };
}
