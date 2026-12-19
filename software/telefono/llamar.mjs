// Llamada conversacional de Alertín (prueba 3 de la demo).
//
// Alertín llama al teléfono del administrador por el número de la obra (Twilio) y la conversación la lleva un
// agente de voz de ElevenLabs: abre con la alerta y responde en tiempo real «¿dónde están?», «¿qué hago?».
// El agente NO nombra a quienes hablaron por el canal (regla 10: el canal no identifica a nadie).
//
// La usa software/agente/servidor/src/herramientas/llamada.mjs cuando LLAMADA_MODO=conversacional.
// Si esta función lanza un error, el servidor cae a la llamada con mensaje fijo.
//
// Variables (en .env.local, nunca en el repo):
//   ELEVENLABS_API_KEY          llave de ElevenLabs
//   ELEVENLABS_AGENT_ID         agente «Alertín · Obra Sede CChC»
//   ELEVENLABS_PHONE_NUMBER_ID  número de la obra importado en ElevenLabs (Twilio)

const API = 'https://api.elevenlabs.io/v1/convai/twilio/outbound-call';
const TIMEOUT_MS = 8000;

const limpio = (t) => String(t ?? '').replace(/\s+/g, ' ').trim().replace(/[.\s]+$/, '');

/** Primer mensaje que dice Alertín al contestar. Sin nombres de personas: solo qué, dónde y por qué canal. */
export function primerMensaje({ alerta, canal }) {
  const a = limpio(alerta) || 'hay una alerta de seguridad en la obra';
  const c = limpio(canal);
  const donde = c ? ` ${/^en /i.test(c) ? c : `en el ${c}`}` : '';
  return `Hola, habla Alertín. Alerta${donde}: ${a}. ¿Quieres que te diga dónde están y qué hago?`;
}

/** Cuerpo del POST a ElevenLabs. Separado para poder probarlo sin red. */
export function cuerpoLlamada({ destino, alerta, canal, hora }, env = process.env) {
  const to = String(destino ?? '').replace(/[\s()-]/g, '');
  if (!/^\+\d{8,15}$/.test(to)) throw new Error('destino debe venir en formato E.164 (+569...)');
  return {
    agent_id: env.ELEVENLABS_AGENT_ID,
    agent_phone_number_id: env.ELEVENLABS_PHONE_NUMBER_ID,
    to_number: to,
    conversation_initiation_client_data: {
      dynamic_variables: {
        tipo_llamada: 'saliente_alerta',
        alerta: limpio(alerta) || 'ninguna',
        canal: limpio(canal) || 'ninguno',
        hora_alerta: limpio(hora) || 'sin hora',
      },
      conversation_config_override: { agent: { first_message: primerMensaje({ alerta, canal }) } },
    },
  };
}

/**
 * Inicia la llamada. Devuelve { conversation_id, call_sid, primer_mensaje }.
 * Lanza un error si falta una variable, si ElevenLabs responde mal o si pasa el tiempo.
 */
export async function llamarConversacional({ destino, alerta, canal = null, hora = null }, { env = process.env, fetchImpl = fetch } = {}) {
  for (const k of ['ELEVENLABS_API_KEY', 'ELEVENLABS_AGENT_ID', 'ELEVENLABS_PHONE_NUMBER_ID']) {
    if (!String(env[k] ?? '').trim()) throw new Error(`falta ${k}`);
  }
  const cuerpo = cuerpoLlamada({ destino, alerta, canal, hora }, env);
  const res = await fetchImpl(API, {
    method: 'POST',
    headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const txt = await res.text();
  let json = {};
  try { json = JSON.parse(txt); } catch { /* respuesta no JSON */ }
  if (!res.ok || json.success === false) {
    const detalle = json?.detail?.message || json?.message || json?.detail || txt.slice(0, 200);
    throw new Error(`ElevenLabs ${res.status}: ${typeof detalle === 'string' ? detalle : JSON.stringify(detalle)}`);
  }
  return {
    conversation_id: json.conversation_id ?? null,
    call_sid: json.callSid ?? json.call_sid ?? null,
    primer_mensaje: cuerpo.conversation_initiation_client_data.conversation_config_override.agent.first_message,
  };
}
