// Trabajo que sigue después de responder (la vía tardía de WhatsApp, el vaciado de la bitácora).
// En Vercel se registra con waitUntil (@vercel/functions): la función no se congela hasta que termina.
// En el PC basta con no perderla de vista. Ver https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package
import { EN_NUBE } from './config.mjs';

let waitUntil = null;
if (EN_NUBE) {
  try { ({ waitUntil } = await import('@vercel/functions')); } catch { waitUntil = null; }
}

export const pendientes = new Set();

/** Registra una promesa para que el proceso (o la función de Vercel) no termine antes. Nunca rechaza. */
export function enSegundoPlano(p) {
  const q = Promise.resolve(p).catch((e) => { if (process.env.NODE_ENV !== 'test') console.error('segundo plano:', e?.message || e); });
  pendientes.add(q); q.finally(() => pendientes.delete(q));
  if (waitUntil) { try { waitUntil(q); } catch { /* fuera de una invocación */ } }
  return q;
}

/** Para pruebas: espera todo lo pendiente. */
export async function esperarPendientes() { while (pendientes.size) await Promise.allSettled([...pendientes]); }
