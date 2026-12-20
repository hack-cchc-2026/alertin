// Proyecto demo CCHC (19-dic): las preguntas del pitch responden con la plataforma de planos (fetch falso, sin red) y,
// si no responde, con el respaldo local del proyecto demo, diciéndolo. Permisos por cargo y dotación sin nombres.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SALIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-proy-'));
Object.assign(process.env, {
  SIMULAR: 'whatsapp,llamada,voz,correo,claude,drive', MOTOR: 'reglas', SALIDA_DIR: SALIDA, NODE_ENV: 'test', OBRA_DEMO: 'CCHC',
  BIM_API_BASE: 'https://planos.ejemplo.test/api/integraciones/alertin', BIM_ALERTIN_TOKEN: 'bim_prueba_no_real_0123456789', BIM_OBRA: 'cchc',
  ALERTIN_PLATAFORMA_URL: '', ALERTIN_ASISTENCIA_TOKEN: '', ALERTIN_ASISTENCIA_RESPALDO: 'demo', ALERTIN_DEMO_FECHA: '2026-12-20', DEMO_TOKEN: '',
});
const { resolverTarjeta } = await import('../src/pasarela.mjs');
const { responder } = await import('../src/agente.mjs');
const bim = await import('../src/conectores/bim.mjs');
const asis = await import('../src/conectores/asistencia.mjs');
const local = await import('../src/conectores/obra-demo.mjs');

const ctx = (uid) => resolverTarjeta(uid).ctx;
const ADMIN = '04A17F', JT = '04B211', CAPATAZ = '04C35A', MAESTRO = '04D49C', PREV = '04F208';
const textos = (r) => r.acciones.map((a) => a.texto || '').join('\n');
const palabras = (s) => s.trim().split(/\s+/).length;
let llamadas = [];
const respuestas = {
  laminas: { ok: true, consulta: 'laminas', decision: 'respondida', voz: 'La S01 está en la revisión R03, del 12 de diciembre. R04 en revisión. R03-A1 por validar.', detalle: 'Lámina S01 rev. R03 (plataforma).', datos: {} },
  incidencias: { ok: true, consulta: 'incidencias', decision: 'respondida', voz: 'Subterráneo 1: 4 incidencias abiertas, una alta: humedad en el muro perimetral poniente. 1 cerrada.', detalle: 'INC-019… (plataforma)', datos: {} },
};
function fetchPlataforma() {
  return async (url) => {
    const u = new URL(url); llamadas.push(u);
    const n = u.pathname.split('/').filter(Boolean).pop();
    return new Response(JSON.stringify(respuestas[n] || { ok: false }), { status: respuestas[n] ? 200 : 503, headers: { 'Content-Type': 'application/json' } });
  };
}
beforeEach(() => { llamadas = []; bim._usarFetch(fetchPlataforma()); asis._usarFetch(null); });

test('¿qué revisión es la S01? → la plataforma responde y la voz (con revisión en curso y anotación) se dice entera', async () => {
  const r = await responder(ctx(JT), '¿Qué revisión es la S01?', { canal: 'whatsapp' });
  assert.equal(r.decision, 'respondida');
  assert.equal(r.modo_conector, 'plataforma');
  assert.ok(llamadas.some((u) => u.pathname.endsWith('/laminas/') && u.searchParams.get('codigo') === 'S01' && u.searchParams.get('obra') === 'cchc'));
  assert.ok(palabras(r.voz) <= 15);
  // La voz de la plataforma no cabe entera (17 palabras): se dicen las frases completas que caben, no «te lo mando al WhatsApp».
  assert.equal(r.voz, 'La S01 está en la revisión R03, del 12 de diciembre. R04 en revisión.');
  assert.match(textos(r), /S01 rev\. R03/);
});

test('¿qué incidencias tiene el S-1? → piso -1 a la plataforma; prevención ve, maestro no', async () => {
  const r = await responder(ctx(PREV), '¿Qué incidencias tiene el S-1?', { canal: 'radio' });
  assert.equal(r.decision, 'respondida');
  assert.match(r.voz, /4 incidencias abiertas/);
  assert.equal(llamadas.find((u) => u.pathname.endsWith('/incidencias/')).searchParams.get('piso'), '-1');
  assert.equal((await responder(ctx(MAESTRO), '¿Qué incidencias tiene el S-1?', { canal: 'radio' })).decision, 'denegada');
});

test('plataforma caída → respaldo local del proyecto demo, rotulado', async () => {
  bim._usarFetch(async () => { throw Object.assign(new Error('aborted'), { name: 'TimeoutError' }); });
  const c = await responder(ctx(JT), '¿Cómo van los protocolos del piso 8?', { canal: 'whatsapp' });
  assert.equal(c.modo_conector, 'respaldo');
  assert.match(c.voz, /Piso 8: 3 protocolos aprobados/);
  assert.match(textos(c), /respaldo local/);
  const a = await responder(ctx(JT), '¿Cómo va el avance del subterráneo 1?', { canal: 'radio' });
  assert.match(a.voz, /tabiquería 85 %/);
  const s = await responder(ctx(ADMIN), '¿Qué revisión es la E-08?', { canal: 'radio' });
  assert.match(s.voz, /E-08 está en la revisión C/);
});

test('¿cuánta gente hay hoy? → conteo por cargo sin nombres; capataz denegado', async () => {
  const r = await responder(ctx(ADMIN), '¿Cuánta gente hay hoy?', { canal: 'radio' });
  assert.equal(r.tipo, 'dotacion_conteo');
  assert.match(r.voz, /42 personas en obra, 38 antes de las ocho/);
  assert.doesNotMatch(`${r.voz} ${textos(r)}`, /Camila|Rojas|Pedro|Soto|Andrés|Marcela|Tapia/);
  assert.equal((await responder(ctx(CAPATAZ), '¿Cuánta gente hay hoy?', { canal: 'radio' })).decision, 'denegada');
});

test('dotación desde la plataforma de Alertín (contrato /api/dotacion) y obra ajena se descarta', async () => {
  Object.assign(process.env, { ALERTIN_PLATAFORMA_URL: 'https://app.ejemplo.test', ALERTIN_ASISTENCIA_TOKEN: 'asis_prueba_no_real_0123456789' });
  try {
    asis._usarFetch(async () => new Response(JSON.stringify({ ficticio: true, obra: 'CCHC', fecha: '2026-12-18', dia: 'viernes', de_la_demo: false, jornada: 'normal', total: 139, contratada: 142, antes_de_las_8: null, por_cargo: [{ cargo: 'Enfierradores', presentes: 20 }] }), { status: 200 }));
    const r = await responder(ctx(JT), '¿Cuánta gente hay hoy?', { canal: 'radio' });
    assert.equal(r.modo_conector, 'real'); assert.match(r.voz, /139 personas/);
    asis._usarFetch(async () => new Response(JSON.stringify({ ficticio: true, obra: 'OTRA', fecha: '2026-12-18', total: 5, por_cargo: [] }), { status: 200 }));
    const o = await responder(ctx(JT), '¿Cuánta gente hay hoy?', { canal: 'radio' });
    assert.equal(o.modo_conector, 'simulado', 'otra obra no se muestra: cae al respaldo');
  } finally { Object.assign(process.env, { ALERTIN_PLATAFORMA_URL: '', ALERTIN_ASISTENCIA_TOKEN: '' }); }
});

test('el respaldo local cuadra con la app: domingo 20 = 42, sábado 19 sin faena', () => {
  assert.equal(local.diaDotacion('2026-12-20').total, 42);
  assert.match(local.textoDotacion(local.diaDotacion('2026-12-19')).voz, /no hay faena/);
  assert.equal(local.revisionLocal('S01').revision, 'R03');
  assert.equal(local.incidenciasLocal(-1).abiertas, 4);
});

test('con OBRA_DEMO=CCHC Alertín atiende solo la obra demo: tarjeta y WhatsApp de otra obra no entran', async () => {
  const { resolverTelefono } = await import('../src/pasarela.mjs');
  assert.equal(ctx(ADMIN).obra_id, 'CCHC');
  const t = resolverTarjeta('04E521');
  assert.equal(t.ok, false); assert.equal(t.motivo, 'fuera_de_obra_demo');
  const w = resolverTelefono('whatsapp:+56955550201');
  assert.equal(w.ok, false); assert.equal(w.motivo, 'fuera_de_obra_demo');
});
