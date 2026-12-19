// node verificar.mjs  →  estado de la (sub)cuenta: tipo, saldo, números, senders de WhatsApp y plantillas.
import { cargarEnv, api } from './twilio.mjs';
cargarEnv();
const sid = process.env.TWILIO_ACCOUNT_SID;
const ok = (b, t) => console.log(`${b ? '✅' : '⚠️ '} ${t}`);
try {
  const acc = await api(`https://api.twilio.com/2010-04-01/Accounts/${sid}.json`);
  ok(acc.status === 'active', `Cuenta «${acc.friendly_name}» · ${acc.type} · ${acc.status}${acc.owner_account_sid !== acc.sid ? ' · SUBCUENTA' : ' · cuenta PRINCIPAL (Alertín debería ir en subcuenta)'}`);
  try {
    const bal = await api(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Balance.json`);
    ok(Number(bal.balance) > 10, `Saldo: ${bal.balance} ${bal.currency} (la subcuenta usa el saldo de la principal)`);
  } catch (e) { console.log(`ℹ️  Saldo no disponible con estas credenciales (${e.status})`); }
  const nums = await api(`https://api.twilio.com/2010-04-01/Accounts/${sid}/IncomingPhoneNumbers.json?PageSize=50`);
  ok(nums.incoming_phone_numbers.length > 0, `Números Twilio: ${nums.incoming_phone_numbers.map((n) => `${n.phone_number} (SMS ${n.capabilities.sms ? 'sí' : 'no'})`).join(', ') || 'ninguno'}`);
  const s = await api('https://messaging.twilio.com/v2/Channels/Senders?Channel=whatsapp&PageSize=50');
  const senders = s.senders || [];
  ok(senders.some((x) => x.status === 'ONLINE'), `Senders WhatsApp: ${senders.map((x) => `${x.sender_id} «${x.profile?.name ?? '?'}» ${x.status} → webhook ${x.webhook?.callback_url ?? '(sin webhook)'}`).join(' | ') || 'ninguno (hoy: usar sandbox)'}`);
  const c = await api('https://content.twilio.com/v1/ContentAndApprovals?PageSize=50');
  const pls = c.contents || [];
  ok(pls.length >= 2, `Plantillas: ${pls.map((p) => `${p.friendly_name} [${p.approval_requests?.status ?? 'sin enviar'}]`).join(', ') || 'ninguna (faltan las 2 UTILITY)'}`);
  console.log(`ℹ️  From configurado: ${process.env.TWILIO_WHATSAPP_FROM}`);
} catch (e) { console.error('❌', e.message); process.exit(1); }
