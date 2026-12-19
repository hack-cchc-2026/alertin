// Invitaciones de onboarding: funciones PURAS (sin React ni red). Se prueban con `npm test` (invitacion.test.ts).
// En la demo el código solo lleva cargo, nombre y obra para pintar el flujo de la persona: NO da acceso real.
// Con la base conectada, el acceso lo darían la invitación guardada en Postgres y el login con Google, nunca este código.

import type { Area } from './demo/obra';

export const CARGOS_OBRA = [
  'Administrador de obra', 'Jefe de terreno', 'Oficina técnica', 'Calidad', 'Prevención de riesgos', 'Jefe de obra',
  'Bodega', 'Capataz', 'Maestro', 'Operador de grúa', 'Rigger', 'ITO', 'Practicante',
] as const;
export type CargoObra = (typeof CARGOS_OBRA)[number];

// Cargos de oficina: retrato sin casco.
export const OFICINA: readonly string[] = ['Administrador de obra', 'Oficina técnica', 'Calidad', 'ITO', 'Practicante'];

/** Área del retrato ilustrado según el cargo (casco y color). */
export const areaDe = (cargo: string): Area =>
  cargo === 'Operador de grúa' || cargo === 'Rigger' ? 'grua'
  : cargo === 'Prevención de riesgos' ? 'prevencion'
  : cargo === 'Bodega' ? 'bodega'
  : cargo === 'Capataz' || cargo === 'Maestro' ? 'partida'
  : OFICINA.includes(cargo) ? 'mando' : 'terreno';

export type Invitacion = { cargo: CargoObra; nombre: string; obra: string; codigo: string };

const OBRA_DEMO = 'CCHC';
const MAX_NOMBRE = 60;

const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

/** «capataz», «Operador de Grua», «JEFE DE TERRENO» → cargo canónico o null. */
export function cargoCanonico(s: string): CargoObra | null {
  const t = sinTildes(s);
  if (!t) return null;
  return CARGOS_OBRA.find((c) => sinTildes(c) === t) ?? null;
}

export const limpiarNombre = (s: string) => s.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_NOMBRE);

function aBase64Url(texto: string): string {
  const bytes = new TextEncoder().encode(texto);
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deBase64Url(s: string): string | null {
  if (!/^[A-Za-z0-9_-]{1,400}$/.test(s)) return null;
  try {
    const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

/** Arma el código de una invitación de demo. `azar` va aparte para poder probarlo. */
export function crearCodigo(cargo: CargoObra, nombre: string, azar: string): string {
  const n = limpiarNombre(nombre);
  return aBase64Url(JSON.stringify({ v: 1, c: CARGOS_OBRA.indexOf(cargo), n, o: OBRA_DEMO, r: azar.slice(0, 8) }));
}

/** Lee un código. Cualquier cosa rara → null (la página muestra «Invitación no válida»). */
export function leerCodigo(codigo: string): Invitacion | null {
  const json = deBase64Url(codigo);
  if (!json) return null;
  try {
    const d = JSON.parse(json) as { v?: unknown; c?: unknown; n?: unknown; o?: unknown };
    if (d.v !== 1 || typeof d.c !== 'number' || !Number.isInteger(d.c) || d.o !== OBRA_DEMO) return null;
    const cargo = CARGOS_OBRA[d.c];
    if (!cargo) return null;
    return { cargo, nombre: typeof d.n === 'string' ? limpiarNombre(d.n) : '', obra: OBRA_DEMO, codigo };
  } catch {
    return null;
  }
}

// ── Carga masiva (CSV: nombre, cargo, teléfono opcional) ──

export type FilaCsv = { linea: number; nombre: string; cargo: CargoObra | null; cargoTexto: string; telefono: string; errores: string[] };

export const PLANTILLA_CSV = 'nombre,cargo,telefono\nPedro Soto (ficticio),Capataz,912345678\nAna Fuentes (ficticio),Prevención de riesgos,\nLuis Vega (ficticio),Operador de grúa,987654321\n';

function partirLinea(linea: string, sep: string): string[] {
  const out: string[] = [];
  let actual = '';
  let comillas = false;
  for (let i = 0; i < linea.length; i++) {
    const ch = linea[i];
    if (ch === '"') {
      if (comillas && linea[i + 1] === '"') { actual += '"'; i++; } else comillas = !comillas;
    } else if (ch === sep && !comillas) { out.push(actual); actual = ''; }
    else actual += ch;
  }
  out.push(actual);
  return out.map((x) => x.trim());
}

/** Celular chileno: 9 dígitos que parten con 9 (acepta +56). Vacío = sin teléfono (es opcional). */
export function normalizarTelefono(s: string): { ok: boolean; valor: string } {
  const d = s.replace(/\D/g, '').replace(/^56(?=9\d{8}$)/, '');
  if (!d) return { ok: true, valor: '' };
  return /^9\d{8}$/.test(d) ? { ok: true, valor: d } : { ok: false, valor: s.trim() };
}

export const MAX_FILAS = 200;

export function leerCsv(texto: string): FilaCsv[] {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).map((l, i) => ({ l, i: i + 1 })).filter((x) => x.l.trim() !== '');
  if (!lineas.length) return [];
  const sep = (lineas[0].l.match(/;/g)?.length ?? 0) > (lineas[0].l.match(/,/g)?.length ?? 0) ? ';' : ',';
  const cab = partirLinea(lineas[0].l, sep).map(sinTildes);
  const tieneCab = cab.includes('nombre') || cab.includes('cargo');
  const idx = {
    nombre: tieneCab ? cab.indexOf('nombre') : 0,
    cargo: tieneCab ? cab.indexOf('cargo') : 1,
    telefono: tieneCab ? cab.findIndex((c) => c === 'telefono' || c === 'whatsapp' || c === 'celular') : 2,
  };
  return lineas.slice(tieneCab ? 1 : 0, (tieneCab ? 1 : 0) + MAX_FILAS).map(({ l, i }) => {
    const col = partirLinea(l, sep);
    const nombre = limpiarNombre(idx.nombre >= 0 ? col[idx.nombre] ?? '' : '');
    const cargoTexto = idx.cargo >= 0 ? (col[idx.cargo] ?? '').trim() : '';
    const tel = normalizarTelefono(idx.telefono >= 0 ? col[idx.telefono] ?? '' : '');
    const cargo = cargoCanonico(cargoTexto);
    const errores: string[] = [];
    if (nombre.length < 3) errores.push('Falta el nombre');
    if (!cargo) errores.push(cargoTexto ? `Cargo «${cargoTexto.slice(0, 30)}» no existe` : 'Falta el cargo');
    if (!tel.ok) errores.push('Teléfono no válido');
    return { linea: i, nombre, cargo, cargoTexto, telefono: tel.valor, errores };
  });
}

/** Texto del mensaje para compartir por WhatsApp (solo se abre wa.me; nada se envía solo). */
export function textoWhatsApp(nombre: string, enlace: string): string {
  const hola = nombre ? `Hola ${nombre.split(' ')[0]}` : 'Hola';
  return `${hola}, te invito a Alertín, el agente de la obra. Entra con tu cuenta de Google aquí: ${enlace}`;
}
