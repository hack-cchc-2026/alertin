// node crear-plantillas.mjs          → muestra las 2 plantillas UTILITY (sin crear nada)
// node crear-plantillas.mjs --crear  → las crea en la subcuenta Alertín y las envía a aprobación de WhatsApp
// Solo con el sender propio de Alertín ya registrado (el sandbox no usa plantillas propias).
import { cargarEnv, api } from './twilio.mjs';
cargarEnv();
const plantillas = [
  {
    friendly_name: 'alertin_entrega_documento', language: 'es', categoria: 'UTILITY',
    variables: { 1: 'Andrés', 2: 'la lámina E-08', 3: 'Las Acacias', 4: 'radio' },
    types: { 'twilio/text': { body: 'Hola {{1}}, aquí está {{2}} de la obra {{3}}. Lo pediste por {{4}}.' } },
  },
  {
    friendly_name: 'alertin_aprobacion', language: 'es', categoria: 'UTILITY',
    variables: { 1: 'Alertín', 2: 'registrar moldaje listo en eje D, piso 8', 3: 'Las Acacias' },
    types: { 'twilio/quick-reply': {
      body: '{{1}} propone {{2}} en la obra {{3}}. ¿Lo apruebas?',
      actions: [{ title: 'Aprobar', id: 'aprobar' }, { title: 'Rechazar', id: 'rechazar' }],
    } },
  },
];
const crear = process.argv.includes('--crear');
for (const { categoria, ...p } of plantillas) {
  if (!crear) { console.log(`• ${p.friendly_name} [${categoria}]: ${Object.values(p.types)[0].body}`); continue; }
  try {
    const c = await api('https://content.twilio.com/v1/Content', { method: 'POST', json: p });
    const a = await api(`https://content.twilio.com/v1/Content/${c.sid}/ApprovalRequests/whatsapp`, { method: 'POST', json: { name: p.friendly_name, category: categoria } });
    console.log(`✅ ${p.friendly_name} → ${c.sid} · aprobación: ${a.status}`);
  } catch (e) { console.error(`❌ ${p.friendly_name}: ${e.message}`); }
}
if (!crear) console.log('\nPara crearlas: node crear-plantillas.mjs --crear');
