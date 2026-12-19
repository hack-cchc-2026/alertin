// Clasificación por reglas (sin red): intención de una consulta y gravedad de un tramo de canal.
export const normalizar = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,;:«»"]/g, ' ').replace(/\s+/g, ' ').trim();

const NUMEROS = { uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14 };
const num = (s) => (/^\d+$/.test(s) ? Number(s) : NUMEROS[s] ?? null);

/** Lugar dicho en la frase: «losa 8», «piso ocho», «zona de acopio», «eje B». */
export function extraerLugar(texto) {
  const t = normalizar(texto);
  const p = t.match(/\b(losa|piso|nivel)\s+(\d{1,2}|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce)\b/);
  const z = t.match(/\bzona de ([a-z]+)/);
  // Subterráneos: «S-1», «S01», «subterráneo menos uno», «subterráneo 1». Piso negativo.
  const s = t.match(/\bs-?0?(\d)\b|\bsubterraneo (?:menos )?(\d|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve)\b/);
  const sub = s ? num(s[1] || s[2]) : null;
  const b = t.match(/\b(bodega|acopio|faena|comedor|bano|banos)\b/);
  const e = t.match(/\beje\s+([a-e])\b/);
  const piso = p ? num(p[2]) : sub ? -sub : null;
  const partes = [p ? `${p[1]} ${num(p[2])}` : null, sub && b && !z ? `la ${b[1]} del subterráneo ${sub}` : sub ? `subterráneo ${sub}` : null, z ? `zona de ${z[1]}` : (b && !sub ? b[1] : null), e ? `eje ${e[1].toUpperCase()}` : null].filter(Boolean);
  return { piso, zona: z ? z[1] : (b ? b[1] : null), eje: e ? e[1].toUpperCase() : null, texto: partes.join(', ') || null };
}

// Señales de gravedad (seguridad, C0). Cualquier señal grave → llamada al administrador.
const SENALES = [
  { id: 'sin_casco', etiqueta: 'persona sin casco', re: /\bsin (el )?casco\b/ },
  { id: 'carga_suspendida', etiqueta: 'gente bajo carga suspendida', re: /\b(abajo|bajo|debajo) (de )?(la |el )?(carga|balde|paquete)\b|carga (suspendida|colgando)|\bpendul/ },
  { id: 'marihuana', etiqueta: 'conversación sobre fumar marihuana', re: /\bfum\w*\b.{0,40}\b(pito|porro|cuete|marihuana)\b|\bmarihuana\b/ },
  { id: 'fumando', etiqueta: 'fumando en zona no habilitada', re: /\bfuma(n|r|mos|ndo|ste|ron)?\b|\bfumemos\b|cigarr|\bporro\b|marihuana|\bincendio\b|\bfuego\b|\bhumo\b/ },
  { id: 'caida', etiqueta: 'caída o riesgo de caída', re: /\bse cayo\b|\bcayo\b|\bcaida\b|\bcayendo\b|\bse va a caer\b/ },
  { id: 'sin_arnes', etiqueta: 'trabajo en altura sin arnés', re: /\bsin (el )?arnes\b|sin linea de vida/ },
  { id: 'viento', etiqueta: 'viento fuerte en maniobra', re: /\bviento (fuerte|muy fuerte)\b|(\bviento\b|\brafaga).{0,60}\b(carga|grua|izaje|izar|maniobra|pendul\w*|balde)\b|\b(carga|grua|izaje|maniobra|balde)\b.{0,60}(\bviento\b|\brafaga)/ },
  { id: 'herido', etiqueta: 'persona herida', re: /\bherid|\baccidente\b|\bsangr|\binconsciente\b|\blesionad/ },
  { id: 'electrico', etiqueta: 'riesgo eléctrico', re: /electrocut|cable pelado|descarga electrica/ },
  { id: 'derrumbe', etiqueta: 'derrumbe o colapso', re: /\bderrumb|\bcolaps|se vino abajo/ },
];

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
 * Orden: seguridad primero (C0 nunca se pierde), luego costo, proveedor, plano, bodega.
 */
export function clasificarIntencion(texto) {
  const t = normalizar(texto);
  const lugar = extraerLugar(texto);
  const g = clasificarGravedad(texto);
  if (g.grave) return { tipo: 'seguridad', args: { motivos: g.motivos, etiquetas: g.etiquetas, lugar: lugar.texto } };
  if (/\b(cuanto (cuesta|vale|sale|salio|cobran|se ha gastado|llevamos gastado)|costo|precio|presupuesto|monto|valor de)\b/.test(t)) {
    const partida = (t.match(/\b(enfierradura|fierro|moldaje|hormigonado|hormigon|cemento)\b/) || [])[1] || null;
    return { tipo: 'costo_directo', args: { partida, piso: lugar.piso } };
  }
  if (/\b(proveedor|avisale|avisa|correo|mail|escribele|reclamo)\b/.test(t) && /\b(proveedor|camion|despacho|hormigon|hormigonera|fierro|acero|moldaje|factura|atras\w*|demora\w*|tarde)\b/.test(t)) {
    const hora = (t.match(/\b(?:de las|a las)\s+(\d{1,2}|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)(?:[: ](\d{2}))?\b/) || []);
    const h = hora[1] ? (hora[1] === 'una' ? 1 : num(hora[1])) : null;
    return { tipo: 'aviso_proveedor', args: { texto: String(texto).slice(0, 300), hora: h ? `${String(h).padStart(2, '0')}:${hora[2] || '00'}` : null } };
  }
  if (/\b(plano|planos|lamina|detalle|armadura|corte|elevacion|planta)\b/.test(t)) {
    const lam = String(texto).toUpperCase().match(/\b([AEI])-?(\d{2})\b/) || (lugar.piso < 0 ? [null, 'S', String(-lugar.piso).padStart(2, '0')] : null);
    const especialidad = /\b(arquitectura|planta|tabique|shaft)\b/.test(t) ? 'arquitectura' : 'estructura';
    return { tipo: 'planos_vigentes', args: { lamina: lam ? (lam[1] === 'S' ? `S${lam[2]}` : `${lam[1]}-${lam[2]}`) : null, piso: lugar.piso, especialidad } };
  }
  if (/\b(bodega|stock|cuanto (hay|queda)|cuantos (sacos|quedan)|sacos|cemento|aditivo|separador)\b/.test(t)) {
    const material = (t.match(/\b(cemento|aditivo|ceramica|separador|fierro)\b/) || [])[1] || null;
    return { tipo: 'bodega', args: { material } };
  }
  return { tipo: null, args: {} };
}
