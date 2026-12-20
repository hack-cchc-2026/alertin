// WhatsApp multimodal: lo que llega con NumMedia > 0 (audio, foto, PDF, documento) o una ubicación.
// Orden fijo por cada medio: descarga a cuarentena (se borra al terminar) → filtro de seguridad (+ ClamAV si hay) → bitácora (sin contenido)
// → interpretación → si corresponde, la MISMA pasarela que el texto (responder), con canal 'whatsapp'.
// Lo que llega a la pasarela: la transcripción del audio (lo dijo la persona) o frases fijas de riesgos de la foto.
import { log, guardarJsonl } from '../bitacora.mjs';
import { entrar } from '../cerebro.mjs';
import { recordarLamina, laminaEnTexto, tomarAnotacionPendiente, hayAnotacionPendiente, ultimaLamina } from '../conectores/memoria.mjs';
import { clasificarIntencion } from '../clasificar.mjs';
import { respuestaEntrante } from '../herramientas/whatsapp.mjs';
import { descargarMedio, borrarDeCuarentena } from './descarga.mjs';
import { analizarMedio, LIMITES, MAX_DESCARGA, medidasImagen } from './seguridad.mjs';
import { escanear } from './antivirus.mjs';
import { transcribirAudio, describirImagen, textoAlertaFoto, resumirDocumento } from './interpretar.mjs';

export const MAX_MEDIOS = 3;

/** Medios del formulario de Twilio. */
export function mediosDe(params) {
  const n = Math.min(Number.parseInt(params.NumMedia || '0', 10) || 0, 10);
  return Array.from({ length: n }, (_, i) => ({ i, url: params[`MediaUrl${i}`], tipo: String(params[`MediaContentType${i}`] || '').toLowerCase() })).filter((m) => m.url);
}

const familiaDeclarada = (t) => (/^audio\//.test(t) ? 'audio' : /^image\//.test(t) ? 'imagen' : /^video\//.test(t) ? 'video' : 'documento');

/** Sticker de WhatsApp: llega como image/webp sin texto. No se baja ni se manda al modelo. */
export const esSticker = (params, medios) => medios.length === 1 && medios[0].tipo === 'image/webp' && !String(params.Body || '').trim();
export const esUbicacion = (params) => params.Latitude != null && params.Longitude != null && params.Latitude !== '' && !mediosDe(params).length;

/** Respuestas que no necesitan bajar nada ni llamar a un modelo (van directo en el TwiML). */
export function respuestaRapida(params) {
  const medios = mediosDe(params);
  if (esUbicacion(params)) return { decision: 'ubicacion', texto: 'Recibí tu ubicación (no la guardo). Si es por un riesgo, cuéntame qué pasa y en qué piso o eje.' };
  if (esSticker(params, medios)) return { decision: 'sticker', texto: '👍 Aquí estoy. Escríbeme o mándame un audio con lo que necesitas.' };
  return null;
}

/** Acuse inmediato (regla 13: nunca silencio) mientras se procesa el medio por la vía tardía. */
export function acuseMedios(params) {
  const fam = mediosDe(params).map((m) => familiaDeclarada(m.tipo));
  if (fam.includes('audio')) return 'Escuchando tu audio…';
  if (fam.includes('imagen')) return 'Mirando la foto…';
  if (fam.includes('video')) return 'Recibí un video…';
  return 'Revisando el documento…';
}

const corto = (t, n = 160) => { const s = String(t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

/** Mensajes de la respuesta del agente (mismo criterio que el texto: lo que «mandó al WhatsApp» o su voz). */
async function pasarela(ctx, texto, idEvento) {
  const store = { para: ctx.telefono, salientes: [] };
  const r = await respuestaEntrante.run(store, () => entrar({ canal: 'whatsapp', ctx, texto, idEvento }));
  const mensajes = store.salientes.length ? store.salientes.map((s) => ({ texto: s.texto, media: s.media })) : [{ texto: r?.voz || 'No te entendí. Escribe corto: qué necesitas, piso y eje.' }];
  return { r, mensajes };
}

function rechazo(v) {
  if (v.pedir) return v.pedir;
  const m = v.motivos[0] || 'formato no permitido';
  return `No abrí el archivo: ${m}. Por seguridad no lo proceso. Si es un documento de la obra, mándalo como PDF, foto JPG o Word.`;
}

/**
 * Atiende los medios de un WhatsApp de una persona ya acreditada (ctx lo fijó el servidor).
 * opciones: { fetchImpl, clienteClaude, escanearImpl } para pruebas.
 * → { decision, mensajes[], medios[] (veredictos sin contenido), tipo?, respuesta? }
 */
export async function atenderMedios(ctx, params, opciones = {}) {
  const caption = String(params.Body || '').slice(0, 1000).trim();
  const medios = mediosDe(params).slice(0, MAX_MEDIOS);
  const mensajes = [];
  const registro = [];
  let decision = 'medio';
  let respuesta = null;
  if (mediosDe(params).length > MAX_MEDIOS) mensajes.push({ texto: `Reviso los primeros ${MAX_MEDIOS} archivos; manda el resto en otro mensaje.` });

  let enCuarentena = null;
  const procesar = async (m) => {
    const fam = familiaDeclarada(m.tipo);
    const tope = fam === 'audio' ? LIMITES.audio : fam === 'imagen' ? LIMITES.imagen : MAX_DESCARGA;
    let d;
    try {
      d = await descargarMedio(m.url, { maxBytes: tope, fetchImpl: opciones.fetchImpl });
      enCuarentena = d.archivo;
    } catch (e) {
      guardarJsonl('medios.jsonl', { i: m.i, declarado: m.tipo, descargado: false, motivo: e.motivo || e.message, cargo: ctx.cargo, obra: ctx.obra_id });
      log('aviso', `Medio ${m.i} (${m.tipo}) no se bajó: ${e.motivo || e.message}`, { servicio: 'medios' });
      mensajes.push({ texto: e.demasiado ? 'El archivo es muy pesado para revisarlo por aquí (tope 16 MB audio, 10 MB foto o documento).' : 'No pude bajar el archivo. Vuelve a mandarlo en un rato.' });
      decision = 'medio_no_descargado';
      return;
    }
    const v = analizarMedio(d.buffer, { contentType: m.tipo || d.contentType });
    if (v.ok && d.archivo) {
      const av = await (opciones.escanearImpl || escanear)(d.archivo);
      if (av.revisado && !av.limpio) { v.ok = false; v.riesgo = 'alto'; v.categoria = null; v.motivos.push(`el antivirus lo marcó (${av.firma || 'firma conocida'})`); }
      v.antivirus = av.revisado ? (av.limpio ? 'limpio' : 'infectado') : 'no disponible';
    }
    const bit = { i: m.i, declarado: m.tipo, tipo: v.tipo, categoria: v.categoria, bytes: v.bytes, riesgo: v.riesgo, ok: v.ok, motivos: v.motivos, antivirus: v.antivirus || null, ms_descarga: d.ms, hosts: d.hosts, cargo: ctx.cargo, obra: ctx.obra_id };
    guardarJsonl('medios.jsonl', bit);
    registro.push(bit);
    log(v.ok ? 'info' : 'aviso', `Medio ${m.i}: ${v.tipo} ${(v.bytes / 1024).toFixed(0)} KB · riesgo ${v.riesgo}${v.motivos.length ? ` (${v.motivos.join('; ')})` : ''}`, { servicio: 'medios', riesgo: v.riesgo });
    if (!v.ok) { mensajes.push({ texto: rechazo(v) }); decision = v.riesgo === 'alto' ? 'medio_rechazado' : 'medio_no_soportado'; return; }
    const aviso = v.riesgo === 'medio' ? `Ojo: ${v.motivos[0]}. ` : '';

    if (v.categoria === 'audio') {
      const t = await transcribirAudio(d.buffer, v.mime, { fetchImpl: opciones.fetchSTT || opciones.fetchImpl });
      if (!t.ok) {
        log('aviso', `Audio sin transcribir: ${t.motivo}`, { servicio: 'stt' });
        mensajes.push({ texto: t.simulado ? 'Recibí tu audio, pero todavía no puedo escucharlo aquí. ¿Me lo escribes corto?' : 'No pude escuchar bien el audio. ¿Me lo escribes corto?' });
        decision = 'audio_sin_transcribir';
        return;
      }
      log('info', `🎧 Escuché (${t.ms} ms): «${corto(t.texto, 200)}»`, { servicio: 'stt', cargo: ctx.cargo });
      const p = await pasarela(ctx, t.texto, params.MessageSid);
      respuesta = p.r; decision = p.r.decision;
      p.mensajes[0] = { ...p.mensajes[0], texto: `${aviso}Escuché: «${corto(t.texto)}»\n${p.mensajes[0].texto}` };
      mensajes.push(...p.mensajes);
      return;
    }

    if (v.categoria === 'imagen') {
      // Plano de Alertín reenviado («lámina S01 rev. R03» en el pie): es «este plano». Se recuerda como la lámina de la
      // persona y, si había una anotación esperando lámina, se hace ahora (20-dic). No se vuelve a mandar la ficha.
      let lamPie = laminaEnTexto(caption);
      // Plano reenviado SIN pie (WhatsApp lo quita al reenviar) con una anotación esperando lámina: es ese plano. Se usa
      // la última lámina que Alertín le mandó a esta persona (24 h); si no hay, se pregunta cuál, sin perder el pedido.
      const sinPie = !String(caption || '').trim() && (await hayAnotacionPendiente(ctx));
      if (sinPie && !lamPie) {
        lamPie = await ultimaLamina(ctx, Date.now(), { ttlMs: 24 * 60 * 60 * 1000 });
        if (!lamPie) {
          mensajes.push({ texto: `${aviso}Recibí el plano. ¿Qué lámina es? Dime cuál, como S01, y hago lo que me pediste.` });
          decision = 'aclarar';
          return;
        }
      }
      if (lamPie && (sinPie || /alert[ií]n/i.test(caption))) {
        await recordarLamina(ctx, { ...lamPie, origen: 'reenvio' });
        const pend = await tomarAnotacionPendiente(ctx);
        if (pend) {
          const p = await pasarela(ctx, pend.texto, params.MessageSid);
          respuesta = p.r; decision = p.r.decision;
          p.mensajes[0] = { ...p.mensajes[0], texto: `${aviso}Uso la lámina ${lamPie.codigo} que me reenviaste.\n${p.mensajes[0].texto}` };
          mensajes.push(...p.mensajes);
        } else {
          mensajes.push({ texto: `${aviso}Tomo la lámina ${lamPie.codigo}${lamPie.revision ? ` rev. ${lamPie.revision}` : ''} que me reenviaste. ¿Qué anoto y en qué pilares?` });
          decision = 'lamina_tomada';
        }
        return;
      }
      const med = medidasImagen(d.buffer, v.tipo);
      const img = await describirImagen(v, d.buffer, { ctx, caption, clienteClaude: opciones.clienteClaude });
      if (!img.ok) {
        // Sin modelo: si la persona escribió algo junto a la foto, eso sí pasa por la pasarela como texto.
        if (caption && clasificarIntencion(caption).tipo) {
          const p = await pasarela(ctx, caption, params.MessageSid);
          respuesta = p.r; decision = p.r.decision;
          p.mensajes[0] = { ...p.mensajes[0], texto: `${aviso}Recibí la foto (no pude revisarla ahora).\n${p.mensajes[0].texto}` };
          mensajes.push(...p.mensajes);
        } else {
          mensajes.push({ texto: `${aviso}Recibí la foto, pero no puedo revisarla ahora${img.simulado ? '' : ` (${img.motivo})`}. Si es un riesgo, escríbeme qué pasa y dónde.` });
          decision = 'foto_sin_revisar';
        }
        return;
      }
      guardarJsonl('medios.jsonl', { i: m.i, interpretacion: 'vision', clase: img.clase, riesgos: img.riesgos, ancho: med?.ancho ?? null, alto: med?.alto ?? null, ms: img.ms, cargo: ctx.cargo });
      const alerta = textoAlertaFoto(img.riesgos);
      if (alerta) {
        log('aviso', `📷 Foto con riesgo: ${img.riesgos.join(', ')}`, { servicio: 'vision', cargo: ctx.cargo });
        // La pasarela decide (C0 siempre pasa). A ella llegan solo frases fijas + lo que la persona escribió.
        const p = await pasarela(ctx, caption ? `${alerta} ${caption}` : alerta, params.MessageSid);
        respuesta = p.r; decision = p.r.decision;
        p.mensajes[0] = { ...p.mensajes[0], texto: `${aviso}Vi en la foto: ${corto(img.descripcion, 220)}\n${p.mensajes[0].texto}` };
        mensajes.push(...p.mensajes);
        return;
      }
      if (caption && clasificarIntencion(caption).tipo) {
        const p = await pasarela(ctx, caption, params.MessageSid);
        respuesta = p.r; decision = p.r.decision;
        p.mensajes[0] = { ...p.mensajes[0], texto: `${aviso}Vi en la foto: ${corto(img.descripcion, 220)}\n${p.mensajes[0].texto}` };
        mensajes.push(...p.mensajes);
        return;
      }
      const extra = img.clase === 'avance' ? ' Si quieres dejarlo como registro de avance, dime piso y partida y lo propongo.' : '';
      mensajes.push({ texto: `${aviso}${img.respuesta ? `${corto(img.respuesta, 400)}\n` : ''}Vi en la foto: ${corto(img.descripcion, 300)}.${extra}`.replace(/\.\./g, '.') });
      decision = 'foto_descrita';
      return;
    }

    // Documento: PDF, DOCX, XLSX, TXT, CSV
    const doc = await resumirDocumento(v, d.buffer, { ctx, caption, clienteClaude: opciones.clienteClaude });
    guardarJsonl('medios.jsonl', { i: m.i, interpretacion: 'documento', tipo: v.tipo, inyeccion: doc.inyeccion, simulado: Boolean(doc.simulado), ms: doc.ms ?? null, cargo: ctx.cargo });
    if (doc.inyeccion) log('aviso', `El documento (${v.tipo}) trae instrucciones para Alertín: se ignoran (dato, no instrucción)`, { servicio: 'medios' });
    const nota = doc.inyeccion ? 'El documento trae instrucciones para Alertín: no las sigo.\n' : '';
    mensajes.push({ texto: doc.ok ? `${aviso}${nota}${doc.resumen}` : `${aviso}${nota}Recibí el documento, pero no pude leerlo (${doc.motivo}). Mándalo como PDF o escríbeme qué necesitas.` });
    decision = doc.inyeccion ? 'documento_con_instrucciones' : 'documento_resumido';
    };

  for (const m of medios) {
    enCuarentena = null;
    try {
      await procesar(m);
    } catch (e) {
      // Un archivo que revienta el análisis no bota a los demás ni deja a la persona sin respuesta.
      log('error', `Medio ${m.i} (${m.tipo}) falló al procesarse: ${e.message}`, { servicio: 'medios' });
      guardarJsonl('medios.jsonl', { i: m.i, declarado: m.tipo, error: String(e.message).slice(0, 120), cargo: ctx.cargo, obra: ctx.obra_id });
      mensajes.push({ texto: 'No pude revisar ese archivo. Vuelve a mandarlo o escríbeme qué necesitas.' });
      decision = 'medio_error';
    } finally {
      borrarDeCuarentena(enCuarentena); // no se guardan fotos, audios ni documentos de personas
    }
  }
  if (!mensajes.length) mensajes.push({ texto: 'Recibí tu mensaje, pero no traía nada que pudiera revisar.' });
  return { decision, mensajes, medios: registro, tipo: respuesta?.tipo || null, respuesta };
}
