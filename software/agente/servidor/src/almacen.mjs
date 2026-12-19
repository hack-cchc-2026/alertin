// Almacén del estado del agente: lo que antes vivía en la memoria del proceso o en salida/ del PC.
//   local  → archivos en salida/estado/ (como siempre; `npm start` en el PC)
//   nube   → Vercel Blob PRIVADO del proyecto (BLOB_READ_WRITE_TOKEN, o BLOB_STORE_ID + OIDC dentro de Vercel)
//   memoria → solo para pruebas (ALMACEN=memoria)
// Claves cortas tipo «memoria/conversacion/ab12cd.json». Nunca un teléfono en una clave: se usa claveSegura().
// Nada de esto es público: las rutas que sirven binarios (/anotaciones, /audio) validan el id antes de pedirlo aquí.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { cfg, EN_NUBE } from './config.mjs';

const PREFIJO = 'alertin/';
const CLAVE_OK = /^[a-z0-9][a-z0-9/_.-]{0,200}$/;
const validar = (k) => {
  const c = String(k || '');
  if (!CLAVE_OK.test(c) || c.includes('..') || c.includes('//')) throw new Error(`clave de almacén inválida: ${c.slice(0, 40)}`);
  return c;
};

/** Hash corto y estable para usar un teléfono u otro dato personal como clave, sin guardarlo. */
export function claveSegura(valor) {
  const sal = (process.env.ALMACEN_SAL || '').trim();
  // En la nube la sal es obligatoria y larga: el AccountSid viaja en cada webhook y no sirve de secreto.
  if (EN_NUBE && sal.length < 32) throw new Error('falta ALMACEN_SAL (≥ 32 caracteres) en la nube');
  if (!sal) return crypto.createHmac('sha256', (process.env.TWILIO_ACCOUNT_SID || 'alertin').trim()).update(String(valor || '')).digest('hex').slice(0, 20);
  return crypto.createHmac('sha256', sal).update(String(valor || '')).digest('hex').slice(0, 20);
}

export function tipoAlmacen() {
  const v = (process.env.ALMACEN || '').trim();
  if (v === 'memoria' || v === 'local' || v === 'nube') return v;
  if ((process.env.BLOB_READ_WRITE_TOKEN || '').trim() || (EN_NUBE && (process.env.BLOB_STORE_ID || '').trim())) return 'nube';
  return 'local';
}

// ── memoria (pruebas) ──
const enMemoria = new Map();
const memoria = {
  async leer(k) { const v = enMemoria.get(validar(k)); return v && (!v.vence || v.vence > Date.now()) ? JSON.parse(v.d) : null; },
  async escribir(k, obj, { ttlDias, soloSiNoExiste } = {}) {
    validar(k);
    if (soloSiNoExiste && enMemoria.has(k) && (!enMemoria.get(k).vence || enMemoria.get(k).vence > Date.now())) return false;
    enMemoria.set(k, { d: JSON.stringify(obj), vence: ttlDias ? Date.now() + ttlDias * 864e5 : 0, t: Date.now() });
    return true;
  },
  async leerBinario(k) { const v = enMemoria.get(validar(k)); return v?.b || null; },
  async escribirBinario(k, buf) { enMemoria.set(validar(k), { b: Buffer.from(buf), t: Date.now() }); return true; },
  async borrar(k) { enMemoria.delete(validar(k)); },
  async listar(prefijo) { return [...enMemoria.entries()].filter(([k]) => k.startsWith(prefijo)).map(([k, v]) => ({ clave: k, fecha: new Date(v.t).toISOString() })); },
};

// ── local (archivos en salida/estado) ──
const base = () => path.join(cfg.dirSalida, 'estado');
const archivo = (k) => path.join(base(), validar(k));
const local = {
  async leer(k) {
    try {
      const v = JSON.parse(fs.readFileSync(archivo(k), 'utf8'));
      if (v && v.__vence && v.__vence < Date.now()) { fs.rmSync(archivo(k), { force: true }); return null; }
      return v?.__dato !== undefined ? v.__dato : v;
    } catch { return null; }
  },
  async escribir(k, obj, { ttlDias, soloSiNoExiste } = {}) {
    const f = archivo(k);
    fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
    const cuerpo = JSON.stringify({ __dato: obj, __vence: ttlDias ? Date.now() + ttlDias * 864e5 : 0 });
    try { fs.writeFileSync(f, cuerpo, { mode: 0o600, flag: soloSiNoExiste ? 'wx' : 'w' }); return true; }
    catch (e) { if (e.code === 'EEXIST') return false; throw e; }
  },
  async leerBinario(k) { try { return fs.readFileSync(archivo(k)); } catch { return null; } },
  async escribirBinario(k, buf) { const f = archivo(k); fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 }); fs.writeFileSync(f, buf, { mode: 0o600 }); return true; },
  async borrar(k) { fs.rmSync(archivo(k), { force: true }); },
  async listar(prefijo) {
    const dir = path.join(base(), validar(prefijo.replace(/\/$/, '') || 'x'));
    const out = [];
    const recorrer = (d) => { if (!fs.existsSync(d)) return; for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) recorrer(p); else out.push({ clave: path.relative(base(), p).split(path.sep).join('/'), fecha: fs.statSync(p).mtime.toISOString() }); } };
    recorrer(dir);
    return out;
  },
};

// ── nube (Vercel Blob privado) ──
let blob;
const sdk = async () => (blob ||= await import('@vercel/blob'));
const nube = {
  async leer(k) {
    const { get } = await sdk();
    const r = await get(PREFIJO + validar(k), { access: 'private', useCache: false }).catch((e) => { if (/not.?found/i.test(e?.name || e?.message || '')) return null; throw e; });
    if (!r || r.statusCode !== 200) return null;
    return JSON.parse(await new Response(r.stream).text());
  },
  async escribir(k, obj, { ttlDias, soloSiNoExiste } = {}) {
    const { put } = await sdk();
    const op = { access: 'private', addRandomSuffix: false, allowOverwrite: !soloSiNoExiste, contentType: 'application/json', cacheControlMaxAge: 60 };
    if (ttlDias) op.ttlDays = ttlDias;
    try { await put(PREFIJO + validar(k), JSON.stringify(obj), op); return true; }
    catch (e) {
      if (soloSiNoExiste && /exist|already|precondition/i.test(`${e?.name} ${e?.message}`)) return false;
      if (op.ttlDays && /ttl/i.test(String(e?.message))) { delete op.ttlDays; await put(PREFIJO + k, JSON.stringify(obj), op); return true; }
      throw e;
    }
  },
  async leerBinario(k) {
    const { get } = await sdk();
    const r = await get(PREFIJO + validar(k), { access: 'private' }).catch(() => null);
    if (!r || r.statusCode !== 200) return null;
    return Buffer.from(await new Response(r.stream).arrayBuffer());
  },
  async escribirBinario(k, buf, { tipo = 'application/octet-stream', ttlDias = 2 } = {}) {
    const { put } = await sdk();
    const op = { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: tipo };
    if (ttlDias) op.ttlDays = ttlDias;
    await put(PREFIJO + validar(k), buf, op).catch(async (e) => {
      if (!/ttl/i.test(String(e?.message))) throw e;
      await put(PREFIJO + k, buf, { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: tipo });
    });
    return true;
  },
  async borrar(k) { const { del } = await sdk(); await del(PREFIJO + validar(k)).catch(() => {}); },
  async listar(prefijo) {
    const { list } = await sdk();
    const out = []; let cursor;
    do {
      const r = await list({ prefix: PREFIJO + prefijo, cursor, limit: 1000 });
      for (const b of r.blobs) out.push({ clave: b.pathname.slice(PREFIJO.length), fecha: new Date(b.uploadedAt).toISOString() });
      cursor = r.hasMore ? r.cursor : null;
    } while (cursor && out.length < 5000);
    return out;
  },
};

const IMPL = { memoria, local, nube };
/** El almacén activo. Cada operación falla «suave» para quien llama: si el almacén no responde, se sigue sin estado. */
export const almacen = new Proxy({}, { get: (_, op) => IMPL[tipoAlmacen()][op] });

/** Leer sin reventar (devuelve `def` si el almacén falla). La demo nunca se cae porque el almacén no responde. */
export async function leerSeguro(k, def = null) { try { return (await almacen.leer(k)) ?? def; } catch { return def; } }
export async function escribirSeguro(k, obj, op) { try { return await almacen.escribir(k, obj, op); } catch { return false; } }

export const _vaciarMemoria = () => enMemoria.clear();
