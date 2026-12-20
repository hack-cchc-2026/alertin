import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estadoConector, franja, normalizarSalud, unirSalud } from './salud.ts';

const monitor = {
  generado: '2026-12-20T15:00:00Z', global: 'amarillo',
  piezas: [
    { id: 'agente', nombre: 'Agente', color: 'verde', modo: 'real', motivo: 'responde' },
    { id: 'whatsapp', nombre: 'WhatsApp (Twilio)', color: 'verde', modo: 'real', motivo: 'responde' },
    { id: 'llamada', nombre: 'Llamadas', color: 'rojo', modo: 'real', motivo: 'falló la última vez' },
    { id: 'correo', nombre: 'Borradores', color: 'amarillo', modo: 'simulado', motivo: 'simulado: funciona con plan B' },
    { id: 'bim', nombre: 'Planos', color: 'verde', modo: 'real', motivo: 'responde' },
  ],
};

test('franja: un color por proveedor, gris si nadie lo midió', () => {
  const f = Object.fromEntries(franja(normalizarSalud(monitor)).map((p) => [p.id, p.color]));
  assert.deepEqual(f, { twilio: 'verde', elevenlabs: 'rojo', openrouter: 'verde', vercel: 'gris' });
  assert.ok(franja(normalizarSalud(null)).every((p) => p.color === 'gris' && p.motivo === 'vigía sin conexión'));
});

test('el vigía de T0 se une y gana donde el monitor no midió', () => {
  const vigia = normalizarSalud({ filas: [{ id: 'twilio_saldo', color: 'rojo', valor: '3.10 USD', motivo: 'umbral 10 USD' }, { id: 'vercel_app', color: 'verde', valor: '200 · 90 ms' }] });
  const f = Object.fromEntries(franja(unirSalud(normalizarSalud(monitor), vigia)).map((p) => [p.id, p]));
  assert.equal(f.twilio.color, 'rojo');
  assert.match(f.twilio.motivo, /3.10 USD/);
  assert.equal(f.vercel.color, 'verde');
});

test('conectores vivos de verdad', () => {
  const s = normalizarSalud(monitor);
  assert.equal(estadoConector(s, 'whatsapp')?.estado, 'vivo');
  assert.equal(estadoConector(s, 'llamada')?.estado, 'caido');
  assert.equal(estadoConector(s, 'gmail')?.estado, 'simulado');
  assert.equal(estadoConector(s, 'planos')?.estado, 'vivo');
  assert.equal(estadoConector(s, 'radio-alertin')?.estado, 'sin_medir');
  assert.equal(estadoConector(s, 'drive'), null);
});
