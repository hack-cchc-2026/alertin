// Cerebro único (20-dic, auditoría C4): la MISMA persona por tarjeta, WhatsApp y teléfono. La tarjeta usa el número real
// acreditado de la persona (no el ficticio del repo) y la memoria va por persona, no por teléfono.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

Object.assign(process.env, {
  NODE_ENV: 'test', SIMULAR: 'whatsapp,llamada,correo,claude,bim,drive,stt,vision,libre', MOTOR: 'reglas', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-ident-')), DEMO_TOKEN: '',
  WHATSAPP_ACREDITADOS: '+56911112222=P01,+56933334444=P03',
});
const { resolverTarjeta, resolverTelefono, directorioEquipo } = await import('../src/pasarela.mjs');
const { recordarLamina, ultimaLamina } = await import('../src/conectores/memoria.mjs');
const { bloqueEquipo } = await import('../src/conversacion.mjs');

test('la tarjeta de Rodrigo (ADO) usa su número acreditado y es la misma persona que su WhatsApp', () => {
  const t = resolverTarjeta('04:A1:7F').ctx, w = resolverTelefono('whatsapp:+56911112222').ctx;
  assert.equal(t.persona_id, w.persona_id);
  assert.equal(t.telefono, '+56911112222', 'el WhatsApp de lo que pide por radio le llega a él');
  assert.equal(t.cargo, 'administrador_obra');
  assert.equal(t.nombre.split(' ')[0], 'Rodrigo');
  assert.equal(w.nombre.split(' ')[0], 'Rodrigo');
});

test('la lámina pedida por WhatsApp existe por radio (memoria por persona)', async () => {
  const w = resolverTelefono('whatsapp:+56933334444').ctx, t = resolverTarjeta('04:B2:11').ctx;
  await recordarLamina(w, { codigo: 'S01', revision: 'R03' });
  assert.equal((await ultimaLamina(t))?.codigo, 'S01');
});

test('directorio de la obra: Rodrigo ADO, Martín JT, Vicente operador de grúa; sin «administradora» ficticia', () => {
  const eq = directorioEquipo('CCHC');
  const por = Object.fromEntries(eq.map((p) => [p.cargo, p.nombre]));
  assert.equal(por.administrador_obra, 'Rodrigo');
  assert.equal(por.jefe_terreno, 'Martín');
  assert.equal(por.operador_grua, 'Vicente');
  const b = bloqueEquipo('CCHC');
  assert.doesNotMatch(b, /Camila|Andrés Soto|\+?56\d{6,}|@/);
});

test('«mándale a Martín el plano S01» por radio: le llega a Martín (su número acreditado) y a Rodrigo la confirmación', async () => {
  const { responder } = await import('../src/agente.mjs');
  const { pedidoEnvio, buscarDestinatario } = await import('../src/herramientas/enviar-plano.mjs');
  assert.equal(pedidoEnvio('Alertín, mándale a Martín el plano S01').quien, 'Martín');
  assert.equal(pedidoEnvio('mándale al jefe de terreno la S01 con los pilares marcados').marcar, true);
  assert.equal(pedidoEnvio('mándame el plano S01'), null, 'a uno mismo es el pedido normal');
  assert.equal(buscarDestinatario('CCHC', 'Martín').telefono, '+56933334444');
  assert.equal(buscarDestinatario('CCHC', 'jefe de terreno').nombre, 'Martín');
  const r = await responder(resolverTarjeta('04:A1:7F').ctx, 'Alertín, mándale a Martín el plano S01', { canal: 'radio' });
  assert.equal(r.tipo, 'enviar_plano');
  assert.equal(r.decision, 'whatsapp', r.voz);
  assert.match(r.voz, /Martín/);
  const aMartin = r.acciones.find((a) => a.para === '+56933334444');
  assert.ok(aMartin?.media || aMartin?.archivoPlano, 'la imagen le llega a Martín');
  assert.ok(r.acciones.some((a) => a.para === '+56911112222'), 'confirmación a Rodrigo');
});

test('mandar plano: la pasarela decide para los dos (un cargo sin planos no recibe)', async () => {
  const { buscarDestinatario } = await import('../src/herramientas/enviar-plano.mjs');
  const { responder } = await import('../src/agente.mjs');
  const r = await responder(resolverTarjeta('04:A1:7F').ctx, 'mándale a Park el plano S01', { canal: 'whatsapp' });
  if (buscarDestinatario('CCHC', 'Park')?.cargo === 'subcontratista') assert.equal(r.decision, 'denegada');
});

test('«déjale un borrador a Fabián con el plano S01» por radio: borrador (nunca enviado) con el plano ADJUNTO', async () => {
  const { responder } = await import('../src/agente.mjs');
  const r = await responder(resolverTarjeta('04:A1:7F').ctx, 'déjale un borrador a Fabián con el plano S01', { canal: 'radio' });
  const c = r.acciones.find((a) => a.herramienta === 'correo.contacto');
  assert.ok(c?.ok, r.voz);
  assert.match(c.adjunto || '', /^S01-/);
  const eml = fs.readFileSync(c.archivo, 'utf8');
  assert.match(eml, /multipart\/mixed/);
  assert.match(eml, /Content-Disposition: attachment; filename="S01-/);
  assert.ok(!r.acciones.some((a) => a.herramienta === 'correo.enviar'), 'nunca envía');
});

test('eml con adjunto: base64 correcto y sin inyección de cabeceras en el nombre', async () => {
  const { eml } = await import('../src/herramientas/correo.mjs');
  const raw = eml({ para: 'a@b.example', asunto: 'x', cuerpo: 'hola', adjunto: { nombre: 'S01\r\nBcc: x@y.z.png', tipo: 'image/png', bytes: Buffer.from([1, 2, 3]) } });
  assert.doesNotMatch(raw, /\r\nBcc:/);
  assert.match(raw, /AQID/);
});

test('«↺ Reiniciar» borra también la memoria de láminas y anotaciones del almacén', async () => {
  const { reiniciarDemo } = await import('../src/servidor.mjs');
  const t = resolverTarjeta('04:B2:11').ctx;
  await recordarLamina(t, { codigo: 'S01', revision: 'R03' });
  const r = await reiniciarDemo();
  assert.ok(r.ok);
  assert.equal(await ultimaLamina(t), null);
});

test('revisión Fable: «el plano S01 a Martín» en cualquier orden, sin recursión; tilde en «Envía»; nubes a Martín', async () => {
  const { responder } = await import('../src/agente.mjs');
  const rodrigo = resolverTarjeta('04:A1:7F').ctx;
  for (const f of ['Mándale el plano S01 a Martín', 'Envíale el plano S01 a Martín', 'Pásale el plano S01 al jefe de terreno', 'Envía la lámina S01 a Martín', 'Envía a Martín el plano S01', 'Mándale la planta del subterráneo menos uno a Martín']) {
    const r = await responder(rodrigo, f, { canal: 'radio' });
    assert.equal(r.tipo, 'enviar_plano', f);
    assert.ok(r.acciones.some((a) => a.para === '+56933334444'), `${f}: le llega a Martín`);
  }
});

test('revisión Fable: /eventos sin asistencia por radio ni montos a medias; «¿quién es el gruero sin casco?» es C0', async () => {
  const { limpio } = await import('../src/eventos.mjs');
  assert.equal(limpio('presupuesto $18.450.000, precio unitario $1.450/kg', 280), '[contiene montos: solo por WhatsApp]');
  const { quienEs } = await import('../src/herramientas/quien-es.mjs');
  assert.equal(quienEs(resolverTarjeta('04:A1:7F').ctx, '¿Quién es el gruero sin casco?'), null);
  const { necesitaConfirmacion } = await import('../src/voz-herramientas.mjs');
  assert.ok(necesitaConfirmacion('Pásale el plano S01 al jefe de terreno'));
});

test('mensaje a persona (T0): Rodrigo→Martín y Martín→administrador, por nombre y cargo; sin texto deja pendiente; desconocido', async () => {
  const { responder } = await import('../src/agente.mjs');
  const { pedidoMensaje } = await import('../src/herramientas/mensaje-persona.mjs');
  const rodrigo = resolverTarjeta('04:A1:7F').ctx, martin = resolverTelefono('whatsapp:+56933334444').ctx;
  assert.equal(pedidoMensaje('Envíale un mensaje a Martín: el hormigón llega a las once').texto, 'el hormigón llega a las once');
  assert.equal(pedidoMensaje('dile al jefe de terreno que suba al piso 4').quien, 'jefe de terreno');
  assert.equal(pedidoMensaje('mándale a Martín el plano S01'), null, 'plano gana enviar-plano');
  let r = await responder(martin, 'Envíale un mensaje a Rodrigo: el hormigón llega a las once', { canal: 'whatsapp' });
  assert.equal(r.decision, 'whatsapp', r.voz);
  const a = r.acciones.find((x) => x.para === '+56911112222');
  assert.match(a.texto, /^Alertín · Martín \(jefe de terreno\) te manda: el hormigón llega a las once$/);
  r = await responder(martin, 'dile al administrador de obra que suba al piso 4', { canal: 'whatsapp' });
  assert.ok(r.acciones.some((x) => x.para === '+56911112222'));
  r = await responder(rodrigo, 'Necesito que le envíes un mensaje a Martín', { canal: 'radio' });
  assert.equal(r.voz, '¿Qué le digo a Martín?');
  r = await responder(rodrigo, 'Que revise la losa del piso 4', { canal: 'radio' });
  assert.equal(r.tipo, 'mensaje_persona');
  assert.ok(r.acciones.some((x) => x.para === '+56933334444' && /te manda: Que revise la losa del piso 4/.test(x.texto)));
  r = await responder(rodrigo, 'Envíale un mensaje a Gonzalo: hola', { canal: 'whatsapp' });
  assert.equal(r.decision, 'aclarar'); assert.match(r.voz, /No tengo a Gonzalo/);
  r = await responder(rodrigo, 'dile a Martín que el presupuesto es $18.450.000', { canal: 'radio' });
  assert.equal(r.decision, 'denegada', 'montos por voz no');
});

test('revisión Fable: el pendiente de recado no se traga un riesgo, otra pregunta ni un «no»; el recado no va a /eventos', async () => {
  const { responder } = await import('../src/agente.mjs');
  const rodrigo = resolverTarjeta('04:A1:7F').ctx;
  assert.equal((await responder(rodrigo, 'Envíale un mensaje a Martín', { canal: 'radio' })).voz, '¿Qué le digo a Martín?');
  const r = await responder(rodrigo, 'Hay un herido en el piso 3, se cayó del andamio', { canal: 'radio' });
  assert.equal(r.tipo, 'seguridad');
  await responder(rodrigo, 'Envíale un mensaje a Martín', { canal: 'radio' });
  assert.equal((await responder(rodrigo, 'no, olvídalo', { canal: 'radio' })).decision, 'cancelada');
  await responder(rodrigo, 'Envíale un mensaje a Martín', { canal: 'radio' });
  assert.notEqual((await responder(rodrigo, '¿Cuánto cuesta la partida de moldaje?', { canal: 'radio' })).tipo, 'mensaje_persona');
  const { eventosDeRespuesta, listarEventos } = await import('../src/eventos.mjs');
  await eventosDeRespuesta({ canal: 'radio', ctx: rodrigo, texto: 'x', r: { tipo: 'mensaje_persona', decision: 'whatsapp', voz: 'Listo', acciones: [{ herramienta: 'whatsapp.enviar', ok: true, texto: 'Rosa tiene licencia médica' }] } });
  const { eventos } = await listarEventos({});
  assert.ok(!eventos.some((e) => /licencia/.test(JSON.stringify(e))));
});

test('monitor: correo «real» solo si el portal tiene un Gmail conectado y sano', async () => {
  const { almacen } = await import('../src/almacen.mjs');
  const { gmailsPortal } = await import('../src/monitor.mjs');
  const antes = await gmailsPortal();
  await almacen.escribir('portal/usuarios/aaaa/google.json', { sobre: 'x', gmail: true, error: null });
  await almacen.escribir('portal/usuarios/bbbb/google.json', { sobre: 'x', gmail: true, error: 'Google revocó el permiso' });
  await almacen.escribir('portal/usuarios/cccc/google.json', { sobre: 'x', gmail: false, drive: true });
  assert.equal(await gmailsPortal(), antes + 1);
  for (const k of ['aaaa', 'bbbb', 'cccc']) await almacen.borrar(`portal/usuarios/${k}/google.json`);
});
