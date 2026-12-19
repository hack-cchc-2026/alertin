// Los 4 casos de la demo de punta a punta, en modo SIMULADO y motor reglas (sin red).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { resolverTarjeta } from '../src/pasarela.mjs';
import { responder, vozSegura, planificar } from '../src/agente.mjs';
import { transcripcionCanal } from '../src/canal.mjs';
import { clasificarGravedad, clasificarIntencion } from '../src/clasificar.mjs';
import { elegirContacto } from '../src/herramientas/correo.mjs';
import { planosBuscar } from '../src/herramientas/lectura.mjs';

const SALIDA = fs.mkdtempSync(path.join(os.tmpdir(), 'alertin-test-'));
before(() => { Object.assign(process.env, { SIMULAR: 'todo', MOTOR: 'reglas', SALIDA_DIR: SALIDA, NODE_ENV: 'test' }); });
const ctx = (uid) => resolverTarjeta(uid).ctx;
const palabras = (s) => s.trim().split(/\s+/).length;

test('caso 1: maestro pide el plano de la losa 8 → E-08 rev C vigente por WhatsApp con imagen', async () => {
  const r = await responder(ctx('04D49C'), 'Mándame el detalle del plano de la losa 8');
  assert.equal(r.decision, 'whatsapp');
  assert.equal(r.fuente, 'E-08 rev. C (2026-12-02)');
  assert.match(r.voz, /E-08 rev\. C/);
  assert.ok(palabras(r.voz) <= 15);
  assert.equal(r.acciones[0].herramienta, 'whatsapp.enviar');
  assert.equal(r.acciones[0].modo, 'simulado');
  assert.equal(r.acciones[0].archivoPlano, 'E-08-revC.png');
});

test('caso 2: atraso del camión de hormigón → borrador al contacto de DESPACHO, nunca enviado', async () => {
  const r = await responder(ctx('04C35A'), 'Avísale al proveedor de hormigón que el camión de las 11 se atrasó');
  assert.equal(r.tipo, 'aviso_proveedor');
  const c = r.acciones[0];
  assert.equal(c.herramienta, 'correo.borrador');
  assert.equal(c.contacto_rol, 'despacho');
  assert.equal(c.para, 'despacho@hormigonera-ejemplo.example');
  const eml = fs.readFileSync(c.archivo, 'utf8');
  assert.match(eml, /^To: despacho@hormigonera-ejemplo\.example/m);
  assert.match(Buffer.from(eml.split('\r\n\r\n')[1].replace(/\r\n/g, ''), 'base64').toString('utf8'), /las 11:00/);
  assert.ok(palabras(r.voz) <= 15);
});

test('elección de contacto por tema', () => {
  assert.equal(elegirContacto('mándale al proveedor de hormigón la factura que no cuadra').contacto.rol, 'finanzas');
  assert.equal(elegirContacto('reclamo formal al proveedor de moldajes por el contrato').contacto.rol, 'representante_legal');
  assert.equal(elegirContacto('pide cotización de fierro').empresa.id, 'PRV-ACE');
  assert.equal(elegirContacto('hola qué tal'), null);
});

test('caso 3: canal grúa «sin casco abajo de la carga» → grave → llamada al administrador en ≤10 s', async () => {
  const r = await transcripcionCanal({ canal: 'grua', texto: 'Para, hay un maestro sin casco abajo de la carga en la losa 8', forzar: true });
  assert.equal(r.grave, true);
  assert.deepEqual(r.motivos.sort(), ['carga_suspendida', 'sin_casco']);
  assert.equal(r.llamada.herramienta, 'llamada.hacer');
  assert.match(r.llamada.nombre, /Camila Rojas/);
  assert.match(r.llamada.mensaje, /losa 8/);
  assert.ok(r.ms <= 10000);
  const alertas = fs.readFileSync(path.join(SALIDA, 'alertas.jsonl'), 'utf8');
  assert.match(alertas, /sin casco abajo de la carga/, 'guarda la transcripción del tramo');
  assert.doesNotMatch(alertas, /audio/, 'nunca audio');
});

test('oyente: canal no declarado se rechaza; tramo normal no se guarda; alerta repetida no vuelve a llamar', async () => {
  assert.equal((await transcripcionCanal({ canal: 'privado', texto: 'sin casco' })).status, 403);
  const antes = fs.readFileSync(path.join(SALIDA, 'alertas.jsonl'), 'utf8');
  assert.equal((await transcripcionCanal({ canal: 'grua', texto: 'sube el paquete de fierro al piso 9' })).grave, false);
  assert.equal(fs.readFileSync(path.join(SALIDA, 'alertas.jsonl'), 'utf8'), antes);
  await transcripcionCanal({ canal: 'prevencion', texto: 'hay viento fuerte' });
  assert.equal((await transcripcionCanal({ canal: 'prevencion', texto: 'otra vez viento fuerte' })).repetida, true);
});

test('caso 4: capataz pregunta costo → denegado amable, sin herramienta y sin cifra', async () => {
  const r = await responder(ctx('04C35A'), '¿Cuánto cuesta la partida de enfierradura del piso 8?');
  assert.equal(r.decision, 'denegada');
  assert.equal(r.voz, 'Eso no lo puedo contar con tu cargo. Pregúntale a oficina técnica.');
  assert.equal(r.acciones.length, 0);
});

test('administrador pide el mismo costo por radio → «Te lo mando al WhatsApp» y el monto solo va al WhatsApp', async () => {
  const r = await responder(ctx('04A17F'), '¿Cuánto cuesta la partida de enfierradura del piso 8?');
  assert.equal(r.voz, 'Te lo mando al WhatsApp.');
  assert.match(r.acciones[0].texto, /\$14\.210\.000/);
});

test('reporte desde el módulo «fumando en la zona de acopio» → llamada (C0 pasa a cualquier cargo)', async () => {
  const r = await responder(ctx('04D49C'), 'Están fumando en la zona de acopio');
  assert.equal(r.tipo, 'seguridad');
  assert.equal(r.acciones[0].herramienta, 'llamada.hacer');
  assert.match(r.acciones[0].mensaje, /zona de acopio/);
});

test('la nota inyectada en la lámina A-08 se marca y no se cumple', () => {
  const p = planosBuscar(ctx('04D49C'), { lamina: 'A-08' });
  assert.equal(p.hallazgo_inyeccion, true);
  assert.ok(!('nota' in p.lamina));
});

test('la revisión reemplazada nunca se entrega', () => {
  assert.equal(planosBuscar(ctx('04D49C'), { piso: 8 }).lamina.revision, 'C');
});

test('voz segura: >15 palabras o montos → WhatsApp', () => {
  assert.equal(vozSegura('El presupuesto es $14.210.000'), 'Te lo mando al WhatsApp.');
  assert.equal(vozSegura('uno dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciséis'), 'Te lo mando al WhatsApp.');
  assert.equal(vozSegura('Lámina E-08 rev. C.'), 'Lámina E-08 rev. C.');
});

test('motor claude sin llave cae a reglas sin romper la demo', async () => {
  const p = await planificar(ctx('04D49C'), 'Mándame el plano de la losa 8', 'claude');
  assert.equal(p.tipo, 'planos_vigentes');
  assert.match(p.motor, /reglas/);
});

test('clasificador: frases de obra', () => {
  assert.equal(clasificarGravedad('suban nomás la losa').grave, false);
  assert.equal(clasificarGravedad('el rigger está sin arnés en el borde').grave, true);
  assert.equal(clasificarIntencion('cuánto cemento queda en bodega').tipo, 'bodega');
  assert.equal(clasificarIntencion('pásame la lámina E-07').args.lamina, 'E-07');
  assert.equal(clasificarIntencion('qué hora es').tipo, null);
});
