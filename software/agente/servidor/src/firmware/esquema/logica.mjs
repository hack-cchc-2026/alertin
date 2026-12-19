// Lógica del esquema del módulo: CSV → cables con extremos y trazado, filtros y buscador.
// Sin dependencias ni imports: el servidor la incrusta tal cual en la página (quitando «export») y las pruebas la importan.

/** CSV con comillas dobles (campos con coma). → filas como objetos por encabezado. */
export function leerCsv(texto) {
  const filas = [];
  let campo = '', fila = [], comillas = false;
  const t = String(texto).replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fila.push(campo); campo = '';
      if (fila.some((x) => x.trim() !== '')) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((x) => x.trim() !== '')) filas.push(fila);
  const [cab, ...resto] = filas;
  return resto.map((f) => Object.fromEntries(cab.map((k, i) => [k.trim(), (f[i] ?? '').trim()])));
}

/** Normaliza para comparar: sin tildes, sin paréntesis, sin espacios, «−» como «-», mayúsculas. */
export const normPin = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[−–]/g, '-')
  .replace(/\([^)]*\)/g, '').replace(/\s+/g, '').toUpperCase();

/** Palabras para el buscador: sin tildes, minúsculas, separadas por todo lo que no sea letra o número. */
export const palabras = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .split(/[^a-z0-9.+\-/]+/).flatMap((w) => [w, ...w.split(/[-/]/)]).filter(Boolean);

/** Red de color a partir del texto «Red / bus» del CSV (o del ajuste por cable del layout). */
export function redDe(n, texto, layout) {
  const forzada = layout.red_por_cable?.[n];
  if (forzada) return forzada;
  const t = String(texto);
  if (/\(SPI\)/i.test(t)) return 'spi';
  if (/\(I2S\)/i.test(t)) return 'i2s';
  if (/^(Audio )?GND/i.test(t)) return 'gnd';
  if (/^3V3/i.test(t)) return '3v3';
  if (/^5V/i.test(t)) return '5v';
  if (/Bot[oó]n \/ LED/i.test(t)) return 'senal';
  if (/^Audio anal/i.test(t)) return 'audio';
  if (/^Salida parlante/i.test(t)) return 'parlante';
  return null;
}

const FILAS = ['a', 'b', 'c', 'd', 'e'];
/** Agujero de una protoboard: posición y nombre. Columna 1 abajo, fila a a la izquierda (protoboard girada). */
export function agujero(pb, col, fila) {
  const i = FILAS.indexOf(fila);
  if (i < 0 || col < 1 || col > 18) return null;
  return { id: `${pb.id}:${col}:${fila}`, tipo: 'agujero', pb: pb.id, col, fila, x: pb.colX[i], y: +(pb.fila1Y - (col - 1) * pb.paso).toFixed(1), corto: `${pb.titulo.replace('Protoboard', 'Protob.')} col ${col} fila ${fila}` };
}

/** Texto de un extremo del CSV → { tipo:'pin'|'agujero', id, x, y, dir, comp, … } o { error }. */
export function resolverExtremo(texto, zona, layout) {
  const t = String(texto).trim();
  const h = t.match(/^(?:(Protoboard [AB]),\s*)?Columna\s+(\d+),\s*Fila\s+([a-e])$/i);
  if (h) {
    const nombre = h[1] || zona;
    const pb = layout.protoboards.find((p) => p.zona.toLowerCase() === String(nombre).toLowerCase());
    if (!pb) return { error: `«${t}»: la zona «${nombre}» no es una protoboard` };
    return agujero(pb, Number(h[2]), h[3].toLowerCase()) || { error: `«${t}»: agujero fuera de la protoboard` };
  }
  let ref = layout.extremos?.[t];
  if (!ref) {
    const nombres = layout.componentes.flatMap((c) => c.nombres.map((n) => [n, c])).sort((a, b) => b[0].length - a[0].length);
    const hit = nombres.find(([n]) => t === n || t.startsWith(n + ' '));
    if (!hit) return { error: `«${t}»: no calza con ningún componente del layout` };
    const [n, comp] = hit;
    const resto = normPin(t.slice(n.length));
    const pin = comp.pines.find((p) => [p.id, p.etiqueta, ...(p.alias || [])].filter(Boolean).some((a) => normPin(a) === resto));
    if (!pin) return { error: `«${t}»: ${comp.titulo} no tiene el pin «${t.slice(n.length).trim()}»` };
    ref = `${comp.id}.${pin.id}`;
  }
  const [cid, ...pp] = ref.split('.');
  const comp = layout.componentes.find((c) => c.id === cid);
  const pin = comp?.pines.find((p) => p.id === pp.join('.'));
  if (!pin) return { error: `«${t}»: la referencia ${ref} no existe en el layout` };
  return { id: ref, tipo: 'pin', comp: comp.id, x: pin.x, y: pin.y, dir: pin.dir, corto: pin.corto || `${comp.corto} ${pin.etiqueta || pin.id}` };
}

const VEC = { izq: [-1, 0], der: [1, 0], arriba: [0, -1], abajo: [0, 1] };
const r1 = (n) => Math.round(n * 10) / 10;

/** Polilínea con esquinas redondeadas. */
export function polilinea(pts, radio = 10) {
  let d = `M${r1(pts[0][0])} ${r1(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], [cx, cy] = pts[i + 1];
    const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by);
    const r = Math.min(radio, l1 / 2, l2 / 2);
    if (!r) { d += ` L${r1(bx)} ${r1(by)}`; continue; }
    d += ` L${r1(bx - ((bx - ax) / l1) * r)} ${r1(by - ((by - ay) / l1) * r)} Q${r1(bx)} ${r1(by)} ${r1(bx + ((cx - bx) / l2) * r)} ${r1(by + ((cy - by) / l2) * r)}`;
  }
  const z = pts[pts.length - 1];
  return d + ` L${r1(z[0])} ${r1(z[1])}`;
}

/** Trazado de un cable: recto, por puntos (via) o curva que sale en la dirección de cada pin. */
export function trazado(p1, p2, { via, recto } = {}) {
  if (recto) return `M${r1(p1.x)} ${r1(p1.y)} L${r1(p2.x)} ${r1(p2.y)}`;
  if (via?.length) {
    // los puntos pueden venir escritos desde cualquiera de los dos extremos: se ordenan desde p1
    const lejos = (p, q) => Math.hypot(p.x - q[0], p.y - q[1]);
    const pts = lejos(p1, via[0]) <= lejos(p2, via[0]) ? via : [...via].reverse();
    return polilinea([[p1.x, p1.y], ...pts, [p2.x, p2.y]]);
  }
  const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
  const k = Math.max(30, Math.min(180, dist * 0.45));
  const dirDe = (p, o) => VEC[p.dir] || [Math.sign(o.x - p.x) || 1, 0];
  const [ax, ay] = dirDe(p1, p2), [bx, by] = dirDe(p2, p1);
  return `M${r1(p1.x)} ${r1(p1.y)} C${r1(p1.x + ax * k)} ${r1(p1.y + ay * k)} ${r1(p2.x + bx * k)} ${r1(p2.y + by * k)} ${r1(p2.x)} ${r1(p2.y)}`;
}

/** CSV + layout → { cables, errores, avisos }. Cada fila del CSV es un cable; si algo no calza, va a errores. */
export function construirModelo(csvTexto, layout) {
  const filas = leerCsv(csvTexto);
  const errores = [], avisos = [], usados = new Map();
  const ocultos = new Set(layout.ocultos || []), rectos = new Set(layout.rectos || []);
  const cables = filas.map((f) => {
    const n = f['N°'];
    const p1 = resolverExtremo(f.De, f.Zona, layout), p2 = resolverExtremo(f.A, f.Zona, layout);
    for (const p of [p1, p2]) {
      if (p.error) errores.push(`${n}: ${p.error}`);
      else { if (usados.has(p.id)) avisos.push(`${p.id} lo usan ${usados.get(p.id)} y ${n}`); usados.set(p.id, n); }
    }
    const red = redDe(n, f['Red / bus'], layout);
    if (!red) errores.push(`${n}: la red «${f['Red / bus']}» no tiene color en el layout`);
    const via = layout.via?.[n];
    const d = p1.error || p2.error ? '' : trazado(p1, p2, { via, recto: rectos.has(n) });
    const comps = [p1.comp, p2.comp, p1.pb, p2.pb].filter(Boolean);
    return {
      n, zona: f.Zona, de: f.De, a: f.A, redTexto: f['Red / bus'], red, notas: f.Notas || '',
      conectadoCsv: /✔|si|sí|x/i.test(f['Conectado (✔)'] || ''),
      p1, p2, d, oculto: ocultos.has(n), comps: [...new Set(comps)],
      busqueda: palabras([n, f.Zona, f.De, f.A, f['Red / bus'], f.Notas, p1.corto, p2.corto].join(' ')),
    };
  });
  for (const k of Object.keys(layout.via || {})) if (!cables.some((c) => c.n === k)) avisos.push(`via de ${k}: ese cable no está en el CSV`);
  for (const k of layout.ocultos || []) if (!cables.some((c) => c.n === k)) avisos.push(`oculto ${k}: ese cable no está en el CSV`);
  return { cables, errores, avisos };
}

/** ¿El cable calza con la búsqueda? Cada palabra de la consulta debe calzar: igual (pines cortos como D2) o como prefijo. */
export function coincide(cable, consulta) {
  const q = palabras(consulta);
  if (!q.length) return true;
  return q.every((w) => cable.busqueda.some((p) => p === w || (!/^[a-z]{1,2}\d{1,2}$/.test(w) && w.length >= 3 && p.startsWith(w))));
}

/** Cables visibles con el filtro de redes (Set vacío = todas) y la búsqueda. → Set de N°. */
export function filtrar(cables, { redes = new Set(), q = '' } = {}) {
  return new Set(cables.filter((c) => (!redes.size || redes.has(c.red)) && coincide(c, q)).map((c) => c.n));
}

/** Cables de un componente o protoboard (clic en el componente). */
export const cablesDe = (cables, compId) => new Set(cables.filter((c) => c.comps.includes(compId)).map((c) => c.n));
