// node enviar.mjs +569XXXXXXXX "Hola, soy Alertín"            → texto libre (solo dentro de la ventana de 24 h)
// node enviar.mjs +569XXXXXXXX --plantilla HXxxxx '{"1":"Andrés","2":"E-08"}'  → plantilla aprobada (fuera de 24 h)
import { cargarEnv, enviarWhatsApp } from './twilio.mjs';
cargarEnv();
const [to, a, b, c] = process.argv.slice(2);
if (!to || !a) { console.log('Uso: node enviar.mjs <+569...> "texto"  |  node enviar.mjs <+569...> --plantilla <HX..> \'{"1":"x"}\''); process.exit(1); }
try {
  const r = a === '--plantilla'
    ? await enviarWhatsApp({ to, contentSid: b, variables: c ? JSON.parse(c) : undefined })
    : await enviarWhatsApp({ to, body: a });
  console.log(`✅ ${r.sid} · ${r.status} · ${r.from} → ${r.to}`);
} catch (e) { console.error('❌', e.message, e.body?.code ? `(código ${e.body.code}: https://www.twilio.com/docs/api/errors/${e.body.code})` : ''); process.exit(1); }
