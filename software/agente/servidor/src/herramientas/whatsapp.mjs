// whatsapp.enviar: reusa el kit de software/agente/whatsapp/twilio.mjs. SIMULADO si faltan variables.
// La imagen del plano viaja por MediaUrl: Twilio la descarga desde URL_PUBLICA (túnel), por eso /planos es público.
import { AsyncLocalStorage } from 'node:async_hooks';
import { enviarWhatsApp } from '../../../whatsapp/twilio.mjs';
import { cfg, esTelefonoFicticio } from '../config.mjs';
import { log, guardarJsonl } from '../bitacora.mjs';

/**
 * Mientras se atiende un WhatsApp entrante, lo que el agente «manda al WhatsApp» se junta aquí
 * y sale como respuesta TwiML al mismo número (sin segundo envío por API ni WHATSAPP_DESTINO).
 */
export const respuestaEntrante = new AsyncLocalStorage();
export const urlPlano = (archivo) => (archivo && cfg.urlPublica ? `${cfg.urlPublica}/planos/${encodeURIComponent(archivo)}` : null);

/**
 * archivoPlano: lámina local servida en /planos (por URL_PUBLICA).
 * mediaUrl: imagen externa ya pública (p. ej. la URL firmada de la plataforma BIM, que vence en 15 min): va TAL CUAL.
 * imagenPanel: ruta local para mostrar en el panel (no sale del PC).
 */
// La URL firmada externa no se guarda en disco ni en el panel: solo su ruta, sin la firma.
const sinFirma = (u) => (u ? String(u).split('?')[0] + (String(u).includes('?') ? '?…' : '') : u);

/**
 * redactar: etiqueta que reemplaza el texto en la bitácora (whatsapp.jsonl) y en el log del panel, p. ej.
 * «asistencia · 1 persona». El mensaje a la persona sale completo; a disco y al panel, solo la etiqueta (Ley 21.719).
 */
export async function whatsappEnviar({ para, texto, archivoPlano = null, mediaUrl = null, imagenPanel = null, redactar = null }) {
  const enCurso = respuestaEntrante.getStore();
  const aDisco = (o) => (redactar ? { ...o, texto: redactar, redactado: true } : o);
  const enLog = redactar || texto;
  const imagen = imagenPanel || (mediaUrl ? null : archivoPlano ? `/planos/${archivoPlano}` : null);
  if (enCurso) {
    const r = { herramienta: 'whatsapp.enviar', modo: 'respuesta', para: enCurso.para, texto, media: mediaUrl || urlPlano(archivoPlano), archivoPlano, ...(redactar ? { redactar } : {}) };
    if (imagen) log('accion', `WhatsApp (respuesta) con imagen`, { servicio: 'whatsapp', modo: 'respuesta', imagen });
    enCurso.salientes.push(r);
    guardarJsonl('whatsapp.jsonl', aDisco({ ...r, media: sinFirma(r.media) }));
    return { ok: true, ...r };
  }
  const destino = cfg.whatsappDestino || para;
  const media = mediaUrl || (archivoPlano && cfg.urlPublica ? `${cfg.urlPublica}/planos/${encodeURIComponent(archivoPlano)}` : null);
  const real = cfg.modo('whatsapp') === 'real' && destino && !esTelefonoFicticio(destino);
  const registro = { herramienta: 'whatsapp.enviar', modo: real ? 'real' : 'simulado', para: destino, texto, media, archivoPlano };
  if (!real) {
    guardarJsonl('whatsapp.jsonl', aDisco({ ...registro, media: sinFirma(media) }));
    log('accion', `WhatsApp (simulado) a …${String(destino || '').slice(-4)}: «${enLog}»${archivoPlano ? ` + ${archivoPlano}` : ''}`, { servicio: 'whatsapp', modo: 'simulado', imagen });
    return { ok: true, ...registro };
  }
  if (archivoPlano && !media) log('aviso', 'Falta URL_PUBLICA: el WhatsApp sale sin la imagen del plano');
  try {
    const r = await enviarWhatsApp({ to: destino, body: texto, mediaUrl: media || undefined });
    guardarJsonl('whatsapp.jsonl', aDisco({ ...registro, media: sinFirma(media), sid: r.sid, estado: r.status }));
    log('ok', `WhatsApp enviado (${r.status}) con ${archivoPlano || (mediaUrl ? 'imagen' : 'texto')}`, { servicio: 'whatsapp', modo: 'real', imagen });
    return { ok: true, ...registro, sid: r.sid };
  } catch (e) {
    log('error', `WhatsApp falló: ${e.message}${e.body?.code ? ` (código Twilio ${e.body.code})` : ''}`, { servicio: 'whatsapp' });
    return { ok: false, ...registro, error: e.message };
  }
}
