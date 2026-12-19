// Interfaz común de un conector de Alertín. Conectar otro software = escribir un adaptador con estas 3 funciones y
// un manifiesto (ver docs/arquitectura/CONECTORES.md). La pasarela decide ANTES si el cargo puede usar el tipo de dato.
//
//   buscar(ctx, { texto, filtros })   → { ok, resultados[], fuente }       solo lectura
//   leer(ctx, { ref })                → { ok, dato, fuente }                solo lectura
//   proponer(ctx, { tipo, datos, idEvento }) → { ok, propuesta_id, estado:'pendiente_validacion' }   nunca escribe directo
//
// Reglas del adaptador: la obra sale de `ctx` (nunca del mensaje), timeout corto, credencial solo en variables de entorno,
// lo que vuelve es DATO (se delimita antes de dárselo a un modelo), y si falla responde { ok:false, motivo } sin lanzar.

/** Adaptador de un conector «por conectar»: responde honesto y no hace nada. */
export function adaptadorPorConectar(nombre) {
  const no = async () => ({ ok: false, motivo: 'por_conectar', texto: `${nombre} todavía no está conectado en esta obra.` });
  return { buscar: no, leer: no, proponer: no };
}

/** Valida que un adaptador cumpla la interfaz (lo usan las pruebas y el registro al cargar). */
export function cumpleInterfaz(a) {
  return Boolean(a) && ['buscar', 'leer', 'proponer'].every((f) => typeof a[f] === 'function');
}
