// Portal de Alertín · vincular el WhatsApp de una persona a su cuenta.
//   1. Escribe su número → Alertín le manda un código de 6 dígitos por WhatsApp (3 envíos por hora por número).
//   2. Ingresa el código (10 min, un solo uso, 5 intentos) → queda teléfono → cuenta en el almacén.
//   3. El cargo en la obra demo lo fija un admin. Por defecto, el del número si ya estaba en WHATSAPP_ACREDITADOS.
// El agente consulta este vínculo al recibir un WhatsApp (resolverConPortal): así usa el Gmail y el Drive de quien habla.
import crypto from 'node:crypto';
import { claveSegura } from '../almacen.mjs';
import { datos, obraDemo } from '../datos.mjs';
import { acreditadosEnv, resolverTelefono } from '../pasarela.mjs';
import { esTelefonoFicticio } from '../config.mjs';
import { hashCodigo, codigoIgual, portalListo, permitido } from './sesion.mjs';
import * as A from './almacen-portal.mjs';

export const MAX_ENVIOS_HORA = 3;
export const VIGENCIA_CODIGO_MS = 10 * 60 * 1000;
export const MAX_INTENTOS = 5;
export const MAX_CODIGOS_USUARIO_HORA = 5;
export const TIMEOUT_VINCULO_MS = 800;

const digitos = (t) => String(t || '').replace(/^whatsapp:/i, '').replace(/[^0-9]/g, '');
/** Normaliza un número chileno o internacional a +<dígitos>. 9XXXXXXXX → +569XXXXXXXX. */
export function normalizarTelefono(entrada) {
  let d = digitos(entrada);
  if (/^9\d{8}$/.test(d)) d = `56${d}`;
  if (!/^\d{10,15}$/.test(d)) return null;
  return `+${d}`;
}
export const enmascarar = (t) => String(t || '').replace(/\d(?=\d{3})/g, '•');

/** Personas de la obra demo con membresía activa: las opciones de cargo que puede asignar un admin. */
export function cargosAsignables() {
  const d = datos(), obra = obraDemo() || 'A';
  return d.personas.membresias.filter((m) => m.obra_id === obra && m.estado === 'activa').map((m) => {
    const p = d.personas.personas.find((x) => x.id === m.persona_id);
    return { persona_id: m.persona_id, cargo: m.rol, cargo_nombre: d.politica.cargos[m.rol]?.nombre || m.rol, perfil: p?.nombre || m.persona_id };
  }).filter((c) => d.politica.cargos[c.cargo]);
}
export const cargoDe = (pid) => (pid ? cargosAsignables().find((c) => c.persona_id === pid) || null : null);

/** Paso 1: genera y envía el código. enviar = función que manda el WhatsApp ({ to, body }). */
export async function pedirCodigo(usuario, entrada, { enviar }) {
  const tel = normalizarTelefono(entrada);
  if (!tel) return { ok: false, status: 400, error: 'Ese número no parece válido. Escríbelo con código de país, por ejemplo +56 9 1234 5678.' };
  if (esTelefonoFicticio(tel)) return { ok: false, status: 400, error: 'Ese número es de los datos ficticios de la demo.' };
  const clave = claveSegura(tel);
  const hora = Math.floor(Date.now() / 3600_000);
  if (!(await A.reclamarCupo(`tel-${clave}-${hora}`, MAX_ENVIOS_HORA))) return { ok: false, status: 429, error: 'Ya pediste 3 códigos en la última hora para ese número. Espera un rato.' };
  if (!(await A.reclamarCupo(`usr-${usuario}-${hora}`, MAX_CODIGOS_USUARIO_HORA))) return { ok: false, status: 429, error: 'Pediste demasiados códigos en la última hora. Espera un rato.' };
  const codigo = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
  try {
    await enviar({ to: tel, body: `Tu código de Alertín es ${codigo}. Vence en 10 minutos. Si no lo pediste tú, ignóralo.` });
  } catch {
    // Fuera de la ventana de 24 h de WhatsApp el mensaje libre no llega: hay que escribirle primero a Alertín.
    return { ok: false, status: 502, error: 'No pude mandarte el código. Escríbele primero a Alertín por WhatsApp (cualquier mensaje) y vuelve a pedirlo.' };
  }
  // Sin el teléfono en claro: solo su clave HMAC, el número enmascarado y el cargo que tenía en WHATSAPP_ACREDITADOS.
  const pidEnv = acreditadosEnv().get(digitos(tel)) || null;
  await A.guardarCodigo(usuario, { hash: hashCodigo(codigo, usuario), clave, enmascarado: enmascarar(tel), pid_env: cargoDe(pidEnv) ? pidEnv : null, cid: crypto.randomBytes(8).toString('hex'), vence: Date.now() + VIGENCIA_CODIGO_MS });
  return { ok: true, enmascarado: enmascarar(tel) };
}

/** Paso 2: verifica el código y deja el vínculo. */
export async function verificarCodigo(usuario, codigo) {
  const c = await A.leerCodigo(usuario);
  if (!c || c.vence < Date.now()) { if (c) await A.borrarCodigo(usuario); return { ok: false, status: 400, error: 'El código venció o no lo pediste. Pide uno nuevo.' }; }
  // Cada intento reclama un cupo atómico: en paralelo tampoco se pasan de MAX_INTENTOS.
  if (!(await A.reclamarCupo(`int-${usuario}-${c.cid}`, MAX_INTENTOS))) { await A.borrarCodigo(usuario); return { ok: false, status: 400, error: 'Demasiados intentos. Pide un código nuevo.' }; }
  if (!/^\d{6}$/.test(String(codigo || '')) || !codigoIgual(hashCodigo(String(codigo), usuario), c.hash)) return { ok: false, status: 400, error: 'Código incorrecto.' };
  if (!(await A.reclamarCupo(`uso-${usuario}-${c.cid}`, 1))) return { ok: false, status: 400, error: 'El código venció o no lo pediste. Pide uno nuevo.' };
  await A.borrarCodigo(usuario); // un solo uso
  // Si la cuenta tenía otro teléfono, se suelta. Si el teléfono era de otra cuenta, pasa a esta (el código prueba posesión).
  const previo = await A.leerTelefonoDe(usuario);
  if (previo?.clave && previo.clave !== c.clave) { const v = await A.leerVinculo(previo.clave); if (v?.usuario === usuario) await A.borrarVinculo(previo.clave); }
  const anterior = await A.leerVinculo(c.clave);
  if (anterior?.usuario && anterior.usuario !== usuario) await A.borrarTelefonoDe(anterior.usuario);
  const persona_id = anterior?.usuario === usuario ? anterior.persona_id : c.pid_env;
  await A.guardarVinculo(c.clave, { usuario, persona_id, vinculado: new Date().toISOString(), cargo_por: persona_id ? (anterior?.cargo_por || 'acreditado') : null });
  await A.guardarTelefonoDe(usuario, { clave: c.clave, enmascarado: c.enmascarado, vinculado: new Date().toISOString() });
  return { ok: true, enmascarado: c.enmascarado, cargo: cargoDe(persona_id) };
}

export async function desvincular(usuario) {
  const tel = await A.leerTelefonoDe(usuario);
  if (tel?.clave) { const v = await A.leerVinculo(tel.clave); if (v?.usuario === usuario) await A.borrarVinculo(tel.clave); }
  await A.borrarTelefonoDe(usuario);
  return { ok: true };
}

/** Admin: asigna el cargo (persona de la obra demo) al teléfono vinculado de un usuario. */
export const SIN_CARGO = 'ninguno';
export async function asignarCargo(usuario, persona_id, admin) {
  // «Sin cargo» se guarda explícito: así no cae al cargo de WHATSAPP_ACREDITADOS que el admin quiso quitar.
  const pid = persona_id || SIN_CARGO;
  if (pid !== SIN_CARGO && !cargoDe(pid)) return { ok: false, status: 400, error: 'Cargo desconocido en la obra demo.' };
  const tel = await A.leerTelefonoDe(usuario);
  if (!tel?.clave) return { ok: false, status: 400, error: 'Ese usuario no tiene WhatsApp vinculado.' };
  const v = await A.leerVinculo(tel.clave);
  if (!v || v.usuario !== usuario) return { ok: false, status: 400, error: 'El vínculo ya no existe.' };
  const otra = await A.leerVinculo(tel.clave); // releer justo antes de escribir: si se revinculó, no se pisa
  if (!otra || otra.usuario !== usuario || otra.vinculado !== v.vinculado) return { ok: false, status: 409, error: 'El vínculo cambió. Recarga la página.' };
  await A.guardarVinculo(tel.clave, { ...v, persona_id: pid, cargo_por: `admin:${admin.slice(0, 12)}`, cargo_fecha: new Date().toISOString() });
  return { ok: true, cargo: cargoDe(pid) };
}

/**
 * WhatsApp entrante → contexto, mirando primero el vínculo del portal. Devuelve lo mismo que resolverTelefono, con
 * `usuario_portal` (id de la cuenta) si el número está vinculado. Si el almacén no responde, sigue como antes.
 */
let lectorVinculo = (clave) => A.leerVinculo(clave);
/** Para pruebas: simula un almacén lento o caído. */
export function _usarLectorVinculo(f) { lectorVinculo = f || ((clave) => A.leerVinculo(clave)); }

export async function resolverConPortal(from) {
  let v = null, perfil = null;
  const tel = normalizarTelefono(from);
  if (tel && portalListo()) {
    // Con tope de tiempo: un almacén lento nunca demora el acuse (regla 13). Si vence o falla, se sigue sin portal.
    const buscar = (async () => {
      const x = await lectorVinculo(claveSegura(tel));
      if (!x?.usuario) return { x: null };
      return { x, p: await A.leerPerfil(x.usuario) };
    })().catch(() => ({ x: null }));
    const r = await Promise.race([buscar, new Promise((ok) => setTimeout(() => ok({ x: null, vencido: true }), TIMEOUT_VINCULO_MS).unref())]);
    // La lista de acceso manda también aquí: si sacaron el correo de PORTAL_PERMITIDOS (o borró su cuenta), el vínculo no vale.
    if (r.x && r.p && permitido(r.p.email)) { v = r.x; perfil = r.p; }
  }
  if (v?.persona_id === SIN_CARGO) return { ok: false, motivo: 'vinculado_sin_cargo', texto: 'Tu número está vinculado a tu cuenta, pero no tienes cargo asignado en la obra. Habla con el administrador.' };
  const base = resolverTelefono(from, undefined, v?.persona_id ? { pid: v.persona_id } : undefined);
  if (!v?.usuario) return base;
  if (!base.ok) {
    if (base.motivo === 'telefono_no_acreditado') return { ...base, motivo: 'vinculado_sin_cargo', texto: 'Tu número está vinculado a tu cuenta, pero falta que un administrador te asigne el cargo en la obra.' };
    return base;
  }
  return { ok: true, ctx: Object.freeze({ ...base.ctx, usuario_portal: v.usuario, correo_portal: perfil.email || null, nombre_portal: perfil.nombre || null }) };
}
