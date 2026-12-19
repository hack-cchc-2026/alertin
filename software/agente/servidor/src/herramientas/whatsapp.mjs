// whatsapp.enviar: reusa el kit de software/agente/whatsapp/twilio.mjs. SIMULADO si faltan variables.
// La imagen del plano viaja por MediaUrl: Twilio la descarga desde URL_PUBLICA (túnel), por eso /planos es público.
import { enviarWhatsApp } from '../../../whatsapp/twilio.mjs';
import { cfg, esTelefonoFicticio } from '../config.mjs';
import { log, guardarJsonl } from '../bitacora.mjs';

export async function whatsappEnviar({ para, texto, archivoPlano = null }) {
  const destino = cfg.whatsappDestino || para;
  const media = archivoPlano && cfg.urlPublica ? `${cfg.urlPublica}/planos/${encodeURIComponent(archivoPlano)}` : null;
  const real = cfg.modo('whatsapp') === 'real' && destino && !esTelefonoFicticio(destino);
  const registro = { herramienta: 'whatsapp.enviar', modo: real ? 'real' : 'simulado', para: destino, texto, media, archivoPlano };
  if (!real) {
    guardarJsonl('whatsapp.jsonl', registro);
    log('accion', `WhatsApp (simulado) a ${destino}: «${texto}»${archivoPlano ? ` + ${archivoPlano}` : ''}`, { servicio: 'whatsapp', modo: 'simulado', imagen: archivoPlano ? `/planos/${archivoPlano}` : null });
    return { ok: true, ...registro };
  }
  if (archivoPlano && !media) log('aviso', 'Falta URL_PUBLICA: el WhatsApp sale sin la imagen del plano');
  try {
    const r = await enviarWhatsApp({ to: destino, body: texto, mediaUrl: media || undefined });
    guardarJsonl('whatsapp.jsonl', { ...registro, sid: r.sid, estado: r.status });
    log('ok', `WhatsApp enviado (${r.status}) con ${archivoPlano || 'texto'}`, { servicio: 'whatsapp', modo: 'real' });
    return { ok: true, ...registro, sid: r.sid };
  } catch (e) {
    log('error', `WhatsApp falló: ${e.message}${e.body?.code ? ` (código Twilio ${e.body.code})` : ''}`, { servicio: 'whatsapp' });
    return { ok: false, ...registro, error: e.message };
  }
}
