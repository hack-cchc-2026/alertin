// Quién está activo en la obra ahora (organigrama «en verde»): funciones PURAS, se prueban con npm test (activos.test.ts).
// Fuente: GET {AGENTE}/firmware/api/activos (token del monitor, solo lectura): turnos abiertos con tarjeta NFC y el
// destinatario del último aviso en su idioma (demo 4). Solo nombre en obra, cargo y módulo: sin teléfonos ni UID.

export type Activo = { nodo: string; modulo: string | null; tipo: 'tarjeta' | 'aviso' };
export type AvisoIdioma = { nodo: string | null; idioma: string; texto_es: string; texto: string } | null;
export type LecturaActivos = { activos: Activo[]; aviso: AvisoIdioma };

const norm = (s: unknown) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*\(fictici[oa]\)\s*/g, '').trim().toLowerCase();

/** Nombre que devuelve el agente → id del nodo del organigrama (por nombre en obra). */
export function nodoDeNombre(nombre: unknown, nodos: { id: string; nombre: string }[]): string | null {
  const n = norm(nombre);
  if (!n) return null;
  return nodos.find((x) => norm(x.nombre) === n)?.id ?? null;
}

export function normalizarActivos(j: unknown, nodos: { id: string; nombre: string }[]): LecturaActivos {
  const o = (j && typeof j === 'object' ? j : {}) as { activos?: unknown; aviso?: unknown };
  const lista = Array.isArray(o.activos) ? o.activos : [];
  const activos: Activo[] = [];
  for (const a of lista) {
    const x = (a && typeof a === 'object' ? a : {}) as { nombre?: unknown; modulo?: unknown };
    const nodo = nodoDeNombre(x.nombre, nodos);
    if (nodo && !activos.some((y) => y.nodo === nodo)) activos.push({ nodo, modulo: typeof x.modulo === 'string' ? x.modulo.slice(0, 16) : null, tipo: 'tarjeta' });
  }
  let aviso: AvisoIdioma = null;
  const av = (o.aviso && typeof o.aviso === 'object' ? o.aviso : null) as { nombre?: unknown; idioma?: unknown; texto_es?: unknown; texto?: unknown; modulo?: unknown } | null;
  if (av && typeof av.texto === 'string') {
    const nodo = nodoDeNombre(av.nombre, nodos);
    aviso = { nodo, idioma: String(av.idioma ?? '').slice(0, 5), texto_es: String(av.texto_es ?? '').slice(0, 300), texto: av.texto.slice(0, 300) };
    if (nodo && !activos.some((y) => y.nodo === nodo)) activos.push({ nodo, modulo: typeof av.modulo === 'string' ? av.modulo : null, tipo: 'aviso' });
  }
  return { activos, aviso };
}
