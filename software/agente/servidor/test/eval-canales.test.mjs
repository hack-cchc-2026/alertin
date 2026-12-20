// Eval «misma pregunta, todos los canales» (20-dic, cerebro único). 10 preguntas de la demo × WhatsApp, llamada entrante
// y radio, con la MISMA persona (Rodrigo, ADO: su tarjeta y su número acreditado). Pasa si en los tres canales coinciden
// tipo, decisión y fuente, y si por voz la respuesta cabe en 15 palabras sin montos.
// Con EVAL_MD=<ruta> escribe la tabla para el TABLERO. SIMULADO, motor reglas, sin red.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

Object.assign(process.env, {
  NODE_ENV: 'test', SIMULAR: 'whatsapp,llamada,correo,claude,bim,drive,stt,vision,libre', MOTOR: 'reglas', OBRA_DEMO: 'CCHC', ALMACEN: 'memoria',
  SALIDA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-eval-')), DEMO_TOKEN: '', ALERTIN_ASISTENCIA_RESPALDO: 'demo',
  WHATSAPP_ACREDITADOS: '+56911112222=P01,+56933334444=P03',
});
const { resolverTarjeta, resolverTelefono } = await import('../src/pasarela.mjs');
const { entrar } = await import('../src/cerebro.mjs');
const { MONTO } = await import('../src/montos.mjs');

export const PREGUNTAS = [
  '¿En qué revisión está la lámina S01?',
  '¿Qué incidencias hay en el S-1?',
  '¿Cuánta gente hay hoy en la obra?',
  '¿Cuál es el procedimiento de trabajo en altura?',
  'Mándame el plano S01',
  'Marca con nubes rojas los pilares C3 y C4 de la S01',
  'Mándale a Martín el plano S01',
  'Déjale un borrador a Fabián con el plano S01',
  '¿Quién es el jefe de terreno de la obra?',
  '¿Quién es el administrador de obra?',
];
const CANALES = {
  whatsapp: () => resolverTelefono('whatsapp:+56911112222').ctx,
  llamada_entrante: () => resolverTelefono('whatsapp:+56911112222').ctx,
  radio: () => resolverTarjeta('04:A1:7F').ctx,
};
const palabras = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).length;
const firma = (r) => `${r.tipo || 'libre'} · ${r.decision}`;

test('misma pregunta, todos los canales: mismo tipo, decisión y fuente; voz ≤ 15 palabras y sin montos', async () => {
  const filas = [], fallas = [];
  for (const q of PREGUNTAS) {
    const out = {};
    for (const [canal, ctxDe] of Object.entries(CANALES)) {
      const r = await entrar({ canal, ctx: ctxDe(), texto: q });
      out[canal] = r;
      if (canal !== 'whatsapp') {
        if (palabras(r.voz) > 15) fallas.push(`${canal} · «${q}»: voz de ${palabras(r.voz)} palabras`);
        if (MONTO.test(r.voz || '')) fallas.push(`${canal} · «${q}»: monto por voz`);
      }
    }
    const firmas = new Set(Object.values(out).map(firma));
    const fuentes = new Set(Object.values(out).map((r) => r.fuente || '—'));
    const igual = firmas.size === 1 && fuentes.size === 1;
    if (!igual) fallas.push(`«${q}»: ${[...firmas].join(' | ')} · fuentes ${[...fuentes].join(' | ')}`);
    filas.push({ q, igual, firma: [...firmas].join(' / '), fuente: [...fuentes].join(' / '), voz: out.radio.voz, ws: out.whatsapp.voz });
  }
  if (process.env.EVAL_MD) {
    const md = [
      `| # | Pregunta | Igual en los 3 | Tipo · decisión | Fuente | Voz (radio y llamada) |`,
      `|---|---|---|---|---|---|`,
      ...filas.map((f, i) => `| ${i + 1} | ${f.q} | ${f.igual ? '✅' : '❌'} | ${f.firma} | ${f.fuente} | ${String(f.voz || '').replace(/\|/g, '/')} |`),
      '',
      `Resultado: ${filas.filter((f) => f.igual).length}/10 iguales en WhatsApp, llamada entrante y radio · fallas de forma por voz: ${fallas.filter((f) => /palabras|monto/.test(f)).length}`,
    ].join('\n');
    fs.writeFileSync(process.env.EVAL_MD, md);
  }
  assert.deepEqual(fallas, []);
});
