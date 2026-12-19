// Portal de Alertín · qué se guarda y dónde (mismo almacén del agente: Vercel Blob privado en la nube).
//   portal/usuarios/<sha256(correo)>/perfil.json    correo, nombre, primer y último ingreso
//   portal/usuarios/<u>/google.json                 refresh token CIFRADO, qué servicio, carpeta de Drive
//   portal/usuarios/<u>/telefono.json               clave del teléfono (HMAC) y el número enmascarado
//   portal/telefonos/<claveSegura(tel)>.json        usuario + persona de la obra (cargo) que fija el admin
//   portal/codigos/<u>.json                         código de vinculación (HMAC), 10 min, un uso
//   portal/limites/<claveSegura(tel)>.json          envíos de código de la última hora
//   portal/solicitudes/<u>-<conector>.json          «Solicitar conexión» de un conector por conectar
// Nunca un teléfono ni un correo en una clave.
import { almacen, leerSeguro } from '../almacen.mjs';

const U = /^[0-9a-f]{64}$/;
const T = /^[0-9a-f]{20}$/;
const u = (x) => { if (!U.test(String(x))) throw new Error('usuario inválido'); return x; };
const t = (x) => { if (!T.test(String(x))) throw new Error('clave de teléfono inválida'); return x; };

export const leerPerfil = (x) => leerSeguro(`portal/usuarios/${u(x)}/perfil.json`);
export const guardarPerfil = (x, p) => almacen.escribir(`portal/usuarios/${u(x)}/perfil.json`, p);
export const leerGoogle = (x) => leerSeguro(`portal/usuarios/${u(x)}/google.json`);
export const guardarGoogle = (x, g) => almacen.escribir(`portal/usuarios/${u(x)}/google.json`, g);
export const borrarGoogle = (x) => almacen.borrar(`portal/usuarios/${u(x)}/google.json`);
export const leerTelefonoDe = (x) => leerSeguro(`portal/usuarios/${u(x)}/telefono.json`);
export const guardarTelefonoDe = (x, v) => almacen.escribir(`portal/usuarios/${u(x)}/telefono.json`, v);
export const borrarTelefonoDe = (x) => almacen.borrar(`portal/usuarios/${u(x)}/telefono.json`);
export const leerVinculo = (clave) => leerSeguro(`portal/telefonos/${t(clave)}.json`);
export const guardarVinculo = (clave, v) => almacen.escribir(`portal/telefonos/${t(clave)}.json`, v);
export const borrarVinculo = (clave) => almacen.borrar(`portal/telefonos/${t(clave)}.json`);
export const leerCodigo = (x) => leerSeguro(`portal/codigos/${u(x)}.json`);
export const guardarCodigo = (x, c) => almacen.escribir(`portal/codigos/${u(x)}.json`, c, { ttlDias: 1 });
export const borrarCodigo = (x) => almacen.borrar(`portal/codigos/${u(x)}.json`);
/**
 * Cupos atómicos sin transacciones: cada uso reclama una clave nueva con soloSiNoExiste (el almacén garantiza que solo
 * una escritura gana). Así N peticiones en paralelo no pueden pasarse del tope (intentos de código, envíos por hora).
 */
export async function reclamarCupo(base, tope) {
  if (!/^[a-z0-9][a-z0-9_-]{0,150}$/.test(base)) throw new Error('cupo inválido');
  for (let n = 1; n <= tope; n++) {
    if (await almacen.escribir(`portal/cupos/${base}-${n}.json`, { t: Date.now() }, { ttlDias: 1, soloSiNoExiste: true })) return n;
  }
  return 0;
}
const sol = (x, c) => `portal/solicitudes/${u(x)}-${String(c).replace(/[^a-z0-9-]/g, '').slice(0, 40)}.json`;
export const guardarSolicitud = (x, conector, s) => almacen.escribir(sol(x, conector), s);
export const leerSolicitud = (x, conector) => leerSeguro(sol(x, conector));

/** Ids de usuario con perfil. */
export async function listarUsuarios() {
  const l = await almacen.listar('portal/usuarios/').catch(() => []);
  return [...new Set(l.map((b) => (b.clave.match(/^portal\/usuarios\/([0-9a-f]{64})\/perfil\.json$/) || [])[1]).filter(Boolean))];
}
export async function listarSolicitudes() {
  const l = await almacen.listar('portal/solicitudes/').catch(() => []);
  const out = [];
  for (const b of l) { const s = await leerSeguro(b.clave); if (s) out.push(s); }
  return out.sort((a, b) => String(b.fecha).localeCompare(String(a.fecha)));
}
/** Borra todo lo del usuario (Ley 21.719: derecho de supresión). La revocación en Google la hace quien llama antes. */
export async function borrarTodo(x) {
  u(x);
  const tel = await leerTelefonoDe(x);
  if (tel?.clave) { const v = await leerVinculo(tel.clave); if (v?.usuario === x) await borrarVinculo(tel.clave); }
  const propias = await almacen.listar(`portal/usuarios/${x}/`).catch(() => []);
  const sols = (await almacen.listar('portal/solicitudes/').catch(() => [])).filter((b) => b.clave.startsWith(`portal/solicitudes/${x}-`));
  for (const b of [...propias, ...sols]) await almacen.borrar(b.clave);
  await almacen.borrar(`portal/codigos/${x}.json`);
  for (const b of (await almacen.listar('portal/cupos/').catch(() => [])).filter((b) => b.clave.includes(x))) await almacen.borrar(b.clave);
}
