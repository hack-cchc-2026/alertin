// correo.borrador: deja un BORRADOR en Gmail (nunca envía: regla 6). SIMULADO → archivo .eml en salida/correos/.
// Elige el contacto del proveedor según el tema (atraso de camión → despacho; factura → finanzas; contrato → legal).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { datos } from '../datos.mjs';
import { normalizar } from '../clasificar.mjs';
import { cfg } from '../config.mjs';
import { log } from '../bitacora.mjs';

export function elegirContacto(texto) {
  const t = normalizar(texto);
  const empresas = datos().contactos.empresas;
  const puntaje = (lista) => lista.reduce((n, p) => n + (t.includes(normalizar(p)) ? 1 : 0), 0);
  const empresa = empresas.map((e) => ({ e, n: puntaje(e.palabras) })).sort((a, b) => b.n - a.n)[0];
  if (!empresa || empresa.n === 0) return null;
  const c = empresa.e.contactos.map((x) => ({ x, n: puntaje(x.temas) })).sort((a, b) => b.n - a.n)[0];
  const contacto = c.n > 0 ? c.x : empresa.e.contactos.find((x) => x.rol === 'comercial') || empresa.e.contactos[0];
  return { empresa: { id: empresa.e.id, nombre: empresa.e.nombre }, contacto, motivo: c.n > 0 ? `tema → ${contacto.rol}` : 'sin tema claro → comercial' };
}

const limpio = (s) => String(s).replace(/[\r\n]+/g, ' ').slice(0, 200); // sin inyección de cabeceras

export function redactar(ctx, eleccion, { texto, hora }) {
  const t = normalizar(texto);
  const atraso = /atras|demora|tarde/.test(t);
  const asunto = atraso
    ? `Atraso del despacho${hora ? ` de las ${hora}` : ''} · ${ctx.obra_nombre} (obra ${ctx.obra_id})`
    : `Comunicación de obra · ${ctx.obra_nombre} (obra ${ctx.obra_id})`;
  const cuerpo = [
    `Estimado/a ${eleccion.contacto.nombre}:`,
    '',
    atraso
      ? `Le escribimos desde ${ctx.obra_nombre} para informar que el despacho programado${hora ? ` para las ${hora}` : ''} no ha llegado a la obra. Le pedimos confirmar la nueva hora estimada de llegada y si el atraso afecta los despachos siguientes del día.`
      : `Le escribimos desde ${ctx.obra_nombre} por el siguiente tema:`,
    '',
    'Mensaje original dictado en obra (transcripción):',
    `> ${limpio(texto)}`,
    '',
    'Saludos,',
    `${ctx.nombre} · ${ctx.cargo_nombre}`,
    `${ctx.obra_nombre}`,
    '',
    '—',
    'Borrador preparado por Alertín con datos FICTICIOS del Hack 2026 CChC. Lo revisa y lo envía una persona.',
  ].join('\r\n');
  return { asunto: limpio(asunto), cuerpo };
}

function eml({ de, para, asunto, cuerpo }) {
  const enc = (s) => `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`;
  return [
    ...(de ? [`From: ${limpio(de)}`] : []),
    `To: ${limpio(para)}`,
    `Subject: ${enc(asunto)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(cuerpo, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n');
}

async function tokenGmail() {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', client_id: process.env.GMAIL_CLIENT_ID, client_secret: process.env.GMAIL_CLIENT_SECRET, refresh_token: process.env.GMAIL_REFRESH_TOKEN }),
    signal: AbortSignal.timeout(6000),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`OAuth ${r.status}: ${j.error || 'sin detalle'}`);
  return j.access_token;
}

export async function correoBorrador(ctx, { texto, hora = null }) {
  const eleccion = elegirContacto(texto);
  if (!eleccion) return { ok: false, motivo: 'sin_proveedor', texto: 'No sé a qué proveedor. Repite con el nombre del material.' };
  const { asunto, cuerpo } = redactar(ctx, eleccion, { texto, hora });
  const para = cfg.correoDestino || eleccion.contacto.correo;
  const raw = eml({ de: process.env.GMAIL_REMITENTE, para, asunto, cuerpo });
  const base = { herramienta: 'correo.borrador', empresa: eleccion.empresa.nombre, contacto_rol: eleccion.contacto.rol, contacto: eleccion.contacto.nombre, para, asunto, motivo: eleccion.motivo };
  if (cfg.modo('correo') !== 'real') {
    const dir = path.join(cfg.dirSalida, 'correos');
    fs.mkdirSync(dir, { recursive: true });
    const archivo = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(2).toString('hex')}.eml`);
    fs.writeFileSync(archivo, raw);
    log('accion', `Borrador (simulado) para ${eleccion.contacto.rol} de ${eleccion.empresa.nombre}: «${asunto}»`, { servicio: 'correo', modo: 'simulado', archivo: path.basename(archivo) });
    return { ok: true, modo: 'simulado', ...base, archivo };
  }
  try {
    const token = await tokenGmail();
    const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { raw: Buffer.from(raw).toString('base64url') } }),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`Gmail ${r.status}: ${j.error?.message || 'sin detalle'}`);
    log('ok', `Borrador creado en Gmail para ${eleccion.contacto.rol} de ${eleccion.empresa.nombre} (no se envió)`, { servicio: 'correo', modo: 'real' });
    return { ok: true, modo: 'real', ...base, draft_id: j.id };
  } catch (e) {
    log('error', `Gmail falló: ${e.message}`, { servicio: 'correo' });
    return { ok: false, modo: 'real', ...base, error: e.message };
  }
}
