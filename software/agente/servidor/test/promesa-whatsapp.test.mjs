// 20-dic: la voz del módulo prometió «Te lo mando al WhatsApp» y no salió nada (la tarjeta usaba el teléfono ficticio).
import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.WHATSAPP_ACREDITADOS = '+56900000001=P03';
const { telefonoReal, resolverTarjeta } = await import('../src/pasarela.mjs');
const { cumplirPromesa, PROMETE_WHATSAPP, whatsappSalio } = await import('../src/agente.mjs');

test('la tarjeta usa el teléfono acreditado de la persona (mismo número que su WhatsApp)', () => {
  assert.equal(telefonoReal('P03'), '+56900000001');
  assert.equal(telefonoReal('P99'), null);
  const r = resolverTarjeta('04B211');
  if (r.ok && r.ctx.persona_id === 'P03') assert.equal(r.ctx.telefono, '+56900000001');
});

test('detecta las promesas de WhatsApp', () => {
  for (const v of ['Te lo mando al WhatsApp.', 'Te mando el resumen de la obra al WhatsApp.', 'Lo busco y te llega al WhatsApp.']) assert.match(v, PROMETE_WHATSAPP);
  assert.doesNotMatch('La S01 está en revisión R03.', PROMETE_WHATSAPP);
});

test('si la voz promete y nada salió, manda la respuesta completa', async () => {
  const ctx = { telefono: '+56955550001', obra_nombre: 'Obra demo', cargo: 'jefe_terreno' };
  const r = await cumplirPromesa(ctx, { voz: 'Te lo mando al WhatsApp.', voz_original: 'Respuesta larga con el detalle.', acciones: [] }, 'radio');
  const w = r.acciones.find((a) => a.herramienta === 'whatsapp.enviar');
  assert.ok(w, 'se intentó mandar');
  assert.match(w.texto, /Respuesta larga con el detalle/);
  assert.equal(r.voz, 'Te lo mando al WhatsApp.'); // en el PC simulado cuenta como enviado
});

test('si el WhatsApp falla, la voz no promete', async () => {
  const ctx = { telefono: '+56900000001', obra_nombre: 'Obra demo' };
  const r = await cumplirPromesa(ctx, { voz: 'Te lo mando al WhatsApp.', acciones: [{ herramienta: 'whatsapp.enviar', ok: false, error: 'Twilio 63016' }] }, 'radio');
  assert.equal(r.voz, 'No pude mandarlo al WhatsApp, lo reviso.');
});

test('sin teléfono, la voz no promete', async () => {
  const r = await cumplirPromesa({ obra_nombre: 'x' }, { voz: 'Te lo mando al WhatsApp.', acciones: [] }, 'radio');
  assert.equal(r.voz, 'No pude mandarlo al WhatsApp, lo reviso.');
});

test('por WhatsApp no se toca (la respuesta ya es el mensaje)', async () => {
  const r = await cumplirPromesa({}, { voz: 'Te lo mando al WhatsApp.', acciones: [] }, 'whatsapp');
  assert.equal(r.voz, 'Te lo mando al WhatsApp.');
  assert.equal(whatsappSalio([{ herramienta: 'whatsapp.enviar', ok: true, modo: 'real' }]), true);
});

test('sin respuesta larga que mandar, no reenvía la promesa: la voz lo corrige', async () => {
  const r = await cumplirPromesa({ telefono: '+56955550001', obra_nombre: 'x' }, { voz: 'Te mando el resumen de la obra al WhatsApp.', acciones: [] }, 'radio');
  assert.equal(r.acciones.length, 0);
  assert.equal(r.voz, 'No pude mandarlo al WhatsApp, lo reviso.');
});

test('la respuesta HTTP del módulo no lleva teléfonos ni la voz original', async () => {
  const { resultadoPublico } = await import('../src/modulo.mjs');
  const p = resultadoPublico({ voz: 'a', voz_original: 'monto 1.000', acciones: [{ herramienta: 'whatsapp.enviar', ok: true, modo: 'real', para: '+56900000001', texto: 'detalle' }] });
  assert.equal(p.voz_original, undefined);
  assert.deepEqual(Object.keys(p.acciones[0]).sort(), ['conector', 'error', 'herramienta', 'modo', 'ok']);
});
