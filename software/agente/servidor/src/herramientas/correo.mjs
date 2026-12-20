// correo.borrador: deja un BORRADOR en Gmail (nunca envía: regla 6). SIMULADO → archivo .eml en salida/correos/.
// Elige el contacto del proveedor según el tema (atraso de camión → despacho; factura → finanzas; contrato → legal).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { datos } from '../datos.mjs';
import { normalizar } from '../clasificar.mjs';
import { cfg } from '../config.mjs';
import { log } from '../bitacora.mjs';
import { tokenGoogle } from '../conectores/google.mjs';
import { tokenDeUsuario, borradorEnGmail, LINK_BORRADORES } from '../portal/google.mjs';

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

/** RFC 2822. Con `adjunto` ({ nombre, tipo, bytes }) va multipart/mixed: el plano anotado viaja dentro del borrador. */
export function eml({ de, para, asunto, cuerpo, adjunto = null }) {
  const enc = (s) => `=?UTF-8?B?${Buffer.from(s, 'utf8').toString('base64')}?=`;
  const b64 = (buf) => Buffer.from(buf).toString('base64').replace(/.{76}/g, '$&\r\n');
  if (adjunto?.bytes?.length) {
    const lim = `alertin-${crypto.randomBytes(8).toString('hex')}`;
    const nombre = String(adjunto.nombre || 'plano.png').replace(/[^\w.-]/g, '_').slice(0, 80);
    return [
      ...(de ? [`From: ${limpio(de)}`] : []),
      ...(para ? [`To: ${limpio(para)}`] : []),
      `Subject: ${enc(asunto)}`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/mixed; boundary="${lim}"`,
      '',
      `--${lim}`,
      'Content-Type: text/plain; charset=UTF-8',
      'Content-Transfer-Encoding: base64',
      '',
      b64(Buffer.from(cuerpo, 'utf8')),
      `--${lim}`,
      `Content-Type: ${/^image\/(png|svg\+xml|jpeg)$/.test(adjunto.tipo) ? adjunto.tipo : 'application/octet-stream'}; name="${nombre}"`,
      `Content-Disposition: attachment; filename="${nombre}"`,
      'Content-Transfer-Encoding: base64',
      '',
      b64(adjunto.bytes),
      `--${lim}--`,
      '',
    ].join('\r\n');
  }
  return [
    ...(de ? [`From: ${limpio(de)}`] : []),
    ...(para ? [`To: ${limpio(para)}`] : []),
    `Subject: ${enc(asunto)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    'Content-Transfer-Encoding: base64',
    '',
    Buffer.from(cuerpo, 'utf8').toString('base64').replace(/.{76}/g, '$&\r\n'),
  ].join('\r\n');
}

export async function correoBorrador(ctx, { texto, hora = null }) {
  const eleccion = elegirContacto(texto);
  if (!eleccion) return { ok: false, motivo: 'sin_proveedor', texto: 'No sé a qué proveedor. Repite con el nombre del material.' };
  const { asunto, cuerpo } = redactar(ctx, eleccion, { texto, hora });
  const para = cfg.correoDestino || eleccion.contacto.correo;
  const raw = eml({ de: process.env.GMAIL_REMITENTE, para, asunto, cuerpo });
  const base = { herramienta: 'correo.borrador', empresa: eleccion.empresa.nombre, contacto_rol: eleccion.contacto.rol, contacto: eleccion.contacto.nombre, para, asunto, motivo: eleccion.motivo };
  return guardarBorrador(raw, base, `${eleccion.contacto.rol} de ${eleccion.empresa.nombre}`, asunto, { ctx, para, cuerpo });
}

/**
 * Deja el borrador. Nunca envía. Orden: 1) el Gmail de QUIEN HABLA si vinculó su WhatsApp y conectó Gmail en el portal;
 * 2) el Gmail global de la obra (GOOGLE_REFRESH_TOKEN); 3) .eml en salida/correos/ (simulado o respaldo).
 */
async function guardarBorrador(raw, base, aQuien, asunto, { ctx = null, para = null, cuerpo = null, adjunto = null } = {}) {
  if (ctx?.usuario_portal) {
    try {
      const token = await tokenDeUsuario(ctx.usuario_portal, 'gmail');
      if (token) {
        const propio = eml({ de: ctx.correo_portal, para, asunto, cuerpo: cuerpo.replace(`${ctx.nombre} · ${ctx.cargo_nombre}`, `${ctx.nombre_portal || ctx.nombre} · ${ctx.cargo_nombre}`), adjunto });
        const d = await borradorEnGmail(token, propio);
        log('ok', `Borrador creado en el Gmail de la persona (portal) para ${aQuien} (no se envió)`, { servicio: 'correo', modo: 'real', cuenta: 'usuario' });
        return { ok: true, modo: 'real', cuenta: 'usuario', link: LINK_BORRADORES, ...base, draft_id: d.id };
      }
    } catch (e) {
      log('aviso', `Gmail de la persona no respondió (${e.message}): sigue con el Gmail de la obra o el respaldo`, { servicio: 'correo' });
    }
  }
  const local = (modo) => {
    const dir = path.join(cfg.dirSalida, 'correos');
    fs.mkdirSync(dir, { recursive: true });
    const archivo = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(2).toString('hex')}.eml`);
    fs.writeFileSync(archivo, raw);
    log('accion', `Borrador (${modo}) para ${aQuien}: «${asunto}»`, { servicio: 'correo', modo, archivo: path.basename(archivo) });
    return archivo;
  };
  if (cfg.modo('correo') !== 'real') return { ok: true, modo: 'simulado', ...base, archivo: local('simulado') };
  try {
    const token = await tokenGoogle();
    const r = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/drafts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { raw: Buffer.from(raw).toString('base64url') } }),
      signal: AbortSignal.timeout(8000),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`Gmail ${r.status}: ${j.error?.message || 'sin detalle'}`);
    log('ok', `Borrador creado en Gmail para ${aQuien} (no se envió)`, { servicio: 'correo', modo: 'real' });
    return { ok: true, modo: 'real', ...base, draft_id: j.id };
  } catch (e) {
    log('error', `Gmail falló: ${e.message}. El borrador queda en el PC (salida/correos/)`, { servicio: 'correo' });
    return { ok: true, modo: 'respaldo', ...base, archivo: local('respaldo'), error: e.message };
  }
}

// ───────── Borrador libre a un contacto del directorio de la obra (pedido por WhatsApp o radio) ─────────

/** Contacto del directorio nombrado en el texto («a Fabián», «al ITO»). → contacto o null. */
export function buscarContacto(texto) {
  const t = ` ${normalizar(texto)} `;
  return datos().directorio.contactos.find((c) => c.alias.some((a) => t.includes(` ${normalizar(a)} `))) || null;
}

/** Motivo dictado: lo que viene después de «diciéndole que», «que», «para avisarle que»… (sin cabeceras). */
export function motivoDictado(texto) {
  const s = String(texto).replace(/[\r\n]+/g, ' ').trim();
  const m = s.match(/\b(?:dici[eé]ndole|diciendole|indic[aá]ndole|avis[aá]ndole|para (?:avisarle|decirle|informarle)|inform[aá]ndole)\s+(?:que\s+)?(.+)$/i)
    || s.match(/\b(?:a|al|para)\s+\S+(?:\s+\S+)?\s+(?:que|por)\s+(.+)$/i);
  return (m ? m[1] : s).replace(/[.。]+$/, '').slice(0, 400);
}

export function redactarLibre(ctx, contacto, texto) {
  const motivo = motivoDictado(texto);
  const n = normalizar(motivo);
  const detener = /\b(deten\w*|detener|paraliz\w*|suspend\w*|parar)\b/.test(n);
  const lugar = (motivo.match(/\b(?:del|en el|en la)\s+(S-?\d|subterr[aá]neo\s+\S+|piso\s+\d+|eje\s+\S+)/i) || [])[1] || null;
  const asunto = detener
    ? `Instrucción de detención de faena${lugar ? ` · ${lugar}` : ''} · ${ctx.obra_nombre}`
    : `Comunicación de obra · ${ctx.obra_nombre}`;
  const frase = motivo.charAt(0).toUpperCase() + motivo.slice(1);
  // Alguien del equipo de la obra (20-dic): nota interna directa, con asunto que dice de qué se trata y firma con nombre.
  if (contacto.empresa === ctx.obra_nombre && !detener) {
    const urgente = /\burgent\w*/.test(n);
    const pide = /\b(dici[eé]ndo(le)?|pidi[eé]ndo(le)?|que le digas?|para que)\s+que\b|\bpara que\b/i.test(texto);
    const sinUrg = frase.replace(/[,\s]*\burgente(mente)?\b/i, '').trim();
    return {
      asunto: limpio(`${urgente ? 'Urgente: ' : ''}${sinUrg}`.slice(0, 90)),
      cuerpo: [
        `Hola ${contacto.llamar}:`,
        '',
        // «que venga» (usted) → «que vengas» (tú): primer verbo en subjuntivo, la nota es entre colegas.
        pide ? `Te escribo para pedirte que ${sinUrg.charAt(0).toLowerCase() + sinUrg.slice(1).replace(/\.$/, '')}.`.replace(/que (\S+?[ae])(\s)/, 'que $1s$2') : `Te escribo por lo siguiente: ${sinUrg.replace(/\.$/, '')}.`,
        urgente ? 'Es urgente, por favor confírmame apenas lo veas.' : 'Quedo atento.',
        '',
        'Saludos,',
        `${ctx.nombre_portal || ctx.nombre}`,
        `${ctx.cargo_nombre} · ${ctx.obra_nombre}`,
        '',
        '—',
        'Borrador preparado por Alertín (datos ficticios del Hack 2026 CChC). Lo revisa y lo envía una persona.',
      ].join('\r\n'),
      motivo,
    };
  }
  const cuerpo = [
    `Estimado ${contacto.llamar}:`,
    '',
    detener
      ? `Junto con saludar, le informamos desde ${ctx.obra_nombre} lo siguiente: ${frase}. Le pedimos confirmar la recepción de esta instrucción y coordinar con el jefe de terreno la reanudación de la faena.`
      : `Junto con saludar, le escribimos desde ${ctx.obra_nombre} por lo siguiente: ${frase}. Quedamos atentos a sus comentarios.`,
    '',
    'Mensaje original dictado en obra (transcripción):',
    `> ${limpio(texto)}`,
    '',
    'Saludos cordiales,',
    `${ctx.cargo_nombre} · ${ctx.obra_nombre}`,
    '',
    '—',
    'Borrador preparado por Alertín con datos FICTICIOS del Hack 2026 CChC. Lo revisa y lo envía una persona.',
  ].join('\r\n');
  return { asunto: limpio(asunto), cuerpo, motivo };
}

/**
 * correo.contacto: borrador formal a un contacto del directorio. Nunca envía (regla 6).
 * El destinatario real de la demo sale SOLO de CORREO_DESTINO; si no, el correo ficticio (.example) del directorio.
 */
export async function correoContacto(ctx, { texto, adjunto = null, contactoEquipo = null }) {
  // Sin destinatario reconocible («prepárame un borrador de lo que sea»): igual queda el borrador, sin «Para», y lo completa
  // quien lo revisa en su Gmail (20-dic, demo). Nunca envía (regla 6).
  const contacto = buscarContacto(texto) || contactoEquipo || { nombre: 'sin destinatario', llamar: 'equipo', rol: 'destinatario por completar', empresa: ctx.obra_nombre, correo: '' };
  const { asunto, cuerpo, motivo } = redactarLibre(ctx, contacto, texto);
  const para = cfg.correoDestino || contacto.correo || '';
  const raw = eml({ de: process.env.GMAIL_REMITENTE, para, asunto, cuerpo, adjunto });
  const base = { herramienta: 'correo.contacto', contacto: contacto.nombre, llamar: contacto.llamar, contacto_rol: contacto.rol, empresa: contacto.empresa, para, asunto, motivo, ...(adjunto ? { adjunto: adjunto.nombre } : {}) };
  return guardarBorrador(raw, base, `${contacto.llamar} (${contacto.rol})`, asunto, { ctx, para, cuerpo, adjunto });
}

/** Borrador ya redactado (propuesta confirmada, ver propuestas.mjs). Mismo camino que los demás: nunca envía. */
export async function borradorRedactado(ctx, { para, asunto, cuerpo, base, adjunto = null }) {
  const raw = eml({ de: process.env.GMAIL_REMITENTE, para, asunto: limpio(asunto), cuerpo, adjunto });
  return guardarBorrador(raw, { herramienta: 'correo.propuesta', para, asunto: limpio(asunto), ...base, ...(adjunto ? { adjunto: adjunto.nombre } : {}) }, `${base.llamar || base.contacto} (${base.contacto_rol})`, limpio(asunto), { ctx, para, cuerpo, adjunto });
}
