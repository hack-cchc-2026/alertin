// Pruebas de aislamiento y permisos de la base de Alertín.
// Corre en memoria con PGlite (Postgres en WebAssembly): nunca toca una base real.
// Simula lo mínimo de Supabase: roles anon/authenticated/service_role, auth.users y auth.uid().
//
//   cd software/plataforma/backend && npm install && npm test

import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const aqui = dirname(fileURLToPath(import.meta.url));
const leer = (...p) => readFileSync(join(aqui, '..', ...p), 'utf8');

const db = new PGlite();
process.on("unhandledRejection", (e) => { console.error("ERROR:", e.message, e.where ?? ""); process.exit(1); });

// ── Lo mínimo de Supabase ──
await db.exec(`
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role;
  grant execute on function auth.uid() to anon, authenticated, service_role;
  grant usage on schema public to anon, authenticated, service_role;
  -- Supabase da estos permisos a toda tabla y función nueva de public (y las migraciones los quitan). Se simulan ANTES de migrar:
  -- así una migración que olvide un revoke se nota aquí y no en producción.
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`);

await db.exec(leer('supabase', 'migrations', '0001_esquema.sql'));
await db.exec(leer('supabase', 'migrations', '0002_rls.sql'));
await db.exec(leer('supabase', 'migrations', '0003_modulo.sql'));
await db.exec(leer('supabase', 'seed.sql'));

// Usuarios de Google simulados. Los correos son los ficticios de personas.json: el disparador los enlaza.
const U = {
  camila: '11111111-1111-4111-8111-111111111111',   // P01 · AO en A y en C (pasada)
  luis: '22222222-2222-4222-8222-222222222222',     // P04 · CAP en A, BOD en B
  patricio: '33333333-3333-4333-8333-333333333333', // P12 · AO en B
  extrano: '44444444-4444-4444-8444-444444444444',  // sin invitación
  daniela: '55555555-5555-4555-8555-555555555555',  // P08 · PR en A
  sinconfirmar: '66666666-6666-4666-8666-666666666666',
};
await db.exec(`
  insert into public.personas_contacto (persona_id, correo) values ('P04', 'luis.paredes@ficticio.test')
    on conflict (persona_id) do update set correo = excluded.correo;
  insert into public.personas_contacto (persona_id, correo) values ('P03', 'andres.soto@ficticio.test')
    on conflict (persona_id) do update set correo = excluded.correo;
  insert into auth.users values
    ('${U.camila}', 'Camila.Rojas@andes-ficticia.cl', now()),
    ('${U.luis}', 'luis.paredes@ficticio.test', now()),
    ('${U.patricio}', 'patricio.lagos@andes-ficticia.cl', now()),
    ('${U.extrano}', 'persona@gmail.com', now()),
    ('${U.daniela}', 'daniela.pizarro@andes-ficticia.cl', now()),
    ('${U.sinconfirmar}', 'andres.soto@ficticio.test', null);
`);

let ok = 0, mal = 0;
function prueba(nombre, cond, detalle = '') {
  if (cond) { ok++; console.log(`  ok   ${nombre}`); }
  else { mal++; console.log(`  MAL  ${nombre} ${detalle}`); }
}

async function como(usuario, sql, params = []) {
  await db.exec('reset role;');
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [usuario ?? '']);
  await db.exec(usuario ? 'set role authenticated;' : 'set role anon;');
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role;');
  }
}
async function filas(usuario, sql, params) { return (await como(usuario, sql, params)).rows; }
async function falla(usuario, sql, params) {
  try { await como(usuario, sql, params); return false; } catch { return true; }
}

console.log('Vinculación con Google');
{
  const r = await db.query(`select id, user_id from public.personas where id in ('P01','P03','P04') order by id`);
  prueba('correo confirmado enlaza persona (sin importar mayúsculas)', r.rows[0].user_id === U.camila);
  prueba('correo sin confirmar NO enlaza', r.rows[1].user_id === null);
  prueba('Luis enlazado', r.rows[2].user_id === U.luis);
}

console.log('Anónimo');
for (const t of ['obras', 'consultas', 'eventos_modulo', 'propuestas', 'cargos', 'personas_contacto']) {
  prueba(`anon no lee ${t}`, await falla(null, `select * from public.${t}`));
}

console.log('Aislamiento por obra');
{
  const obras = (await filas(U.camila, 'select id from public.obras order by id')).map(r => r.id);
  prueba('AO de A ve A, C (su obra pasada) y CCHC (la demo), nunca B', JSON.stringify(obras) === '["A","C","CCHC"]', JSON.stringify(obras));
  const cB = await filas(U.camila, `select * from public.consultas where obra_id = 'B'`);
  prueba('AO de A no ve consultas de B', cB.length === 0);
  const eB = await filas(U.patricio, `select obra_id from public.eventos_modulo`);
  prueba('AO de B ve solo eventos de B', eB.length > 0 && eB.every(r => r.obra_id === 'B'));
  const cA = await filas(U.patricio, `select * from public.consultas where obra_id = 'A'`);
  prueba('AO de B no ve consultas de A', cA.length === 0);
  const ext = await filas(U.extrano, 'select * from public.obras');
  prueba('correo sin invitación ve 0 obras («Pedir acceso»)', ext.length === 0);
  const extC = await filas(U.extrano, 'select * from public.consultas');
  prueba('correo sin invitación ve 0 consultas', extC.length === 0);
}

console.log('El cargo es por obra (Luis: CAP en A, BOD en B)');
{
  const ev = await filas(U.luis, 'select * from public.eventos_modulo');
  prueba('capataz no ve el uso de módulos (dato personal)', ev.length === 0);
  const cons = await filas(U.luis, `select texto, cargo, obra_id from public.consultas order by creado_en`);
  const textos = cons.map(c => `${c.obra_id}:${c.cargo}:${c.texto}`);
  prueba('capataz ve su propia consulta denegada de costos', textos.some(t => t.startsWith('A:CAP:¿Cuánto cuesta')));
  prueba('capataz NO ve la consulta de costos del administrador', !textos.some(t => t.startsWith('A:AO:')), JSON.stringify(textos));
  prueba('como bodeguero en B no ve planos de B (fila 13, BOD «—»)', !textos.some(t => t.startsWith('B:')), JSON.stringify(textos));
}

console.log('Clases y matriz');
{
  const al = await filas(U.luis, `select * from public.alertas_canal where obra_id = 'A'`);
  prueba('C0: la alerta de seguridad llega al capataz', al.length === 1);
  const cAO = await filas(U.camila, `select * from public.consultas where obra_id = 'A'`);
  prueba('AO ve toda la bitácora de su obra', cAO.length === 3, String(cAO.length));
  const contacto = await filas(U.luis, `select * from public.personas_contacto`);
  prueba('capataz ve solo su propio contacto', contacto.length === 1 && contacto[0].persona_id === 'P04');
  const contactoAO = await filas(U.camila, `select persona_id from public.personas_contacto`);
  prueba('AO de A ve contacto de su obra y no el de Ana (solo en B)', contactoAO.length > 1 && !contactoAO.some(r => r.persona_id === 'P11'));
}

console.log('Escritura: la bitácora es del servidor');
{
  prueba('persona no inserta consultas', await falla(U.camila, `insert into public.consultas (obra_id, canal, texto, permitido) values ('A','app','x',true)`));
  prueba('persona no inserta eventos', await falla(U.camila, `insert into public.eventos_modulo (obra_id, tipo) values ('A','hola')`));
  prueba('persona no edita propuestas directo', await falla(U.camila, `update public.propuestas set estado = 'aprobada'`));
  prueba('persona no se cambia de cargo', await falla(U.luis, `update public.membresias set cargo = 'AO' where id = 'M-A04'`));
  prueba('persona no despausa la obra', await falla(U.camila, `update public.obras set pausada = false`));
  await db.exec('set role service_role;');
  let cruzado = false;
  try {
    await db.exec(`insert into public.consultas (obra_id, membresia_id, canal, texto, permitido) values ('B','M-A04','radio','x',true)`);
  } catch { cruzado = true; }
  await db.exec('reset role;');
  prueba('ni la llave de servidor puede atar una consulta de B a una membresía de A (FK compuesta)', cruzado);
}

console.log('Propuestas (REPORTE): Alertín propone, una persona decide');
{
  const vistas = await filas(U.luis, `select tipo from public.propuestas where obra_id = 'A' order by tipo`);
  prueba('capataz ve solo la propuesta que él creó', vistas.length === 1 && vistas[0].tipo === 'avance', JSON.stringify(vistas));
  const avance = (await db.query(`select id from public.propuestas where tipo = 'avance'`)).rows[0].id;
  const compra = (await db.query(`select id from public.propuestas where tipo = 'compra'`)).rows[0].id;
  prueba('capataz no aprueba (aprueba JT)', await falla(U.luis, 'select public.decidir_propuesta($1, true)', [avance]));
  prueba('AO de otra obra no aprueba', await falla(U.patricio, 'select public.decidir_propuesta($1, true)', [compra]));
  prueba('prevencionista no aprueba una compra', await falla(U.daniela, 'select public.decidir_propuesta($1, true)', [compra]));
  const r = await filas(U.camila, 'select (public.decidir_propuesta($1, true)).estado as estado', [compra]);
  prueba('AO aprueba la compra', r[0]?.estado === 'aprobada');
  const quien = (await db.query(`select aprobada_por, decidido_en from public.propuestas where id = $1`, [compra])).rows[0];
  prueba('queda quién aprobó y cuándo', quien.aprobada_por === 'M-A01' && quien.decidido_en);
  prueba('no se decide dos veces', await falla(U.camila, 'select public.decidir_propuesta($1, false)', [compra]));
  await db.exec(`update public.obras set pausada = true where id = 'A'`);
  prueba('obra pausada: no se decide nada', await falla(U.camila, 'select public.decidir_propuesta($1, false)', [avance]));
  await db.exec(`update public.obras set pausada = false where id = 'A'`);
  prueba('anon no llama la RPC', await falla(null, 'select public.decidir_propuesta($1, true)', [avance]));
}

console.log('Membresía revocada');
{
  const hugo = '77777777-7777-4777-8777-777777777777';
  await db.exec(`update public.personas set user_id = '${hugo}' where id = 'P10'`);
  const o = await filas(hugo, 'select * from public.obras');
  prueba('capataz revocado ve 0 obras', o.length === 0);
  const a = await filas(hugo, 'select * from public.alertas_canal');
  prueba('revocado no recibe ni C0 (ya no es membresía activa)', a.length === 0);
}

// ── Módulo de cintura (0003): la puerta única, la pizarra y el libro ──
// Los eventos tienen la forma que produce firmware/puente/traduccion.py (protocolo v1).
async function servidor(sql, params = []) {
  await db.exec('reset role;');
  await db.exec('set role service_role;');
  try { return await db.query(sql, params); } finally { await db.exec('reset role;'); }
}
async function servidorFalla(sql, params) {
  try { await servidor(sql, params); return false; } catch { return true; }
}
const REG = `select public.registrar_evento_modulo($1, $2::jsonb, $3, $4, $5::uuid, $6::timestamptz) as r`;
const reg = async (obra, ev, mem = null, perm = null, id = null, cuando = null) =>
  (await servidor(REG, [obra, JSON.stringify(ev), mem, perm, id, cuando])).rows[0].r;
const pizarra = async (obra, disp) =>
  (await db.query(`select * from public.estado_modulo where obra_id = $1 and dispositivo_id = $2`, [obra, disp])).rows[0];
const nEventos = async () => Number((await db.query(`select count(*) n from public.eventos_modulo`)).rows[0].n);
const hace = (s) => new Date(Date.now() - s * 1000).toISOString();

console.log('Módulo: una puerta, una pizarra por módulo, un libro que solo se agrega');
{
  // RAD-2 existe en las dos obras (la placa es la misma; la llave es (obra, id))
  const r2 = (await db.query(`select obra_id from public.dispositivos where id = 'RAD-2' order by obra_id`)).rows.map(r => r.obra_id);
  prueba('RAD-2 existe en A y en CCHC', JSON.stringify(r2) === '["A","CCHC"]', JSON.stringify(r2));

  // Secuencia real del ciclo en la obra de la demo
  let r = await reg('CCHC', { tipo: 'hola', modulo: 'RAD-2', version: '0.1.0', bateria_mv: null });
  prueba('hola: guardado', r.guardado === true && r.dispositivo === true, JSON.stringify(r));
  let p = await pizarra('CCHC', 'RAD-2');
  prueba('hola abre la pizarra en «arranque» con su versión y sin batería', p.maquina === 'arranque' && p.version === '0.1.0' && p.bateria_mv === null, JSON.stringify(p));

  const antesDelEstado = await nEventos();
  await reg('CCHC', { tipo: 'estado', modulo: 'RAD-2', maquina: 'reposo', heap: 181000, uptime_s: 12, wifi_rssi: -61, latencia_tarjeta_ms: 640, capturas: 1 });
  p = await pizarra('CCHC', 'RAD-2');
  prueba('estado actualiza la pizarra', p.maquina === 'reposo' && Number(p.heap) === 181000 && p.wifi_rssi === -61 && p.latencia_tarjeta_ms === 640 && p.capturas === 1, JSON.stringify(p));
  prueba('estado NO deja fila en la bitácora', (await nEventos()) === antesDelEstado);

  r = await reg('CCHC', { tipo: 'tarjeta', modulo: 'RAD-2', uid: '04A17F' }, 'M-H01', true);
  const t = (await db.query(`select * from public.eventos_modulo where obra_id = 'CCHC' and tipo = 'tarjeta'`)).rows[0];
  prueba('tarjeta: el UID queda enmascarado ****7F', t.uid === '****7F', t.uid);
  prueba('tarjeta: el UID completo no aparece en ningún lugar de la fila', !JSON.stringify(t).includes('04A17F'), JSON.stringify(t));
  prueba('tarjeta: el cargo sale de la membresía en la base (AO), no del evento', t.cargo === 'AO' && t.permitido === true, JSON.stringify(t));
  prueba('tarjeta: sin evento_id también se guarda', r.guardado === true);
  prueba('la tarjeta refresca visto_en sin tocar la máquina', (await pizarra('CCHC', 'RAD-2')).maquina === 'reposo');

  // Idempotencia
  const id1 = 'aaaaaaaa-0000-4000-8000-000000000001';
  const b = await nEventos();
  const r1 = await reg('CCHC', { tipo: 'boton', modulo: 'RAD-2', boton: 'consulta', estado: 'apretado' }, 'M-H01', null, id1);
  const r2b = await reg('CCHC', { tipo: 'boton', modulo: 'RAD-2', boton: 'consulta', estado: 'apretado' }, 'M-H01', null, id1);
  prueba('evento repetido (mismo evento_id) se ignora y se avisa', r1.guardado === true && r2b.repetido === true && r2b.guardado === false, JSON.stringify([r1, r2b]));
  prueba('el repetido no suma filas', (await nEventos()) === b + 1);

  // Estado atrasado
  await reg('CCHC', { tipo: 'estado', modulo: 'RAD-2', maquina: 'captando', capturas: 5 });
  await reg('CCHC', { tipo: 'estado', modulo: 'RAD-2', maquina: 'reposo', capturas: 1 }, null, null, null, hace(600));
  p = await pizarra('CCHC', 'RAD-2');
  prueba('un estado más viejo no pisa a uno más nuevo', p.maquina === 'captando' && p.capturas === 5, JSON.stringify(p));

  // 1.000 estados = 1 fila
  const antesEstado = await nEventos();
  await servidor(`select count(public.registrar_evento_modulo('CCHC', jsonb_build_object('tipo','estado','modulo','RAD-2','maquina','reposo','heap', 170000 + g, 'uptime_s', g), null, null, null, null)) from generate_series(1, 1000) g`);
  const filasPizarra = (await db.query(`select count(*) n from public.estado_modulo where obra_id = 'CCHC' and dispositivo_id = 'RAD-2'`)).rows[0].n;
  prueba('1.000 estados dejan 1 fila en la pizarra y 0 en la bitácora', Number(filasPizarra) === 1 && (await nEventos()) === antesEstado);
  prueba('y la pizarra tiene el último', Number((await pizarra('CCHC', 'RAD-2')).uptime_s) === 1000);

  // Fallas por pieza
  await reg('CCHC', { tipo: 'error', modulo: 'RAD-2', pieza: 'nfc', codigo: 3, detalle: 'RC522 no responde' }, null, null, null, hace(30));
  await reg('CCHC', { tipo: 'error', modulo: 'RAD-2', pieza: 'wifi', detalle: 'sin red' }, null, null, null, hace(20));
  p = await pizarra('CCHC', 'RAD-2');
  prueba('error guarda la última falla de cada pieza', p.fallas.nfc?.detalle === 'RC522 no responde' && p.fallas.wifi?.detalle === 'sin red', JSON.stringify(p.fallas));
  await reg('CCHC', { tipo: 'error', modulo: 'RAD-2', pieza: 'nfc', detalle: 'viejo' }, null, null, null, hace(300));
  prueba('un error más viejo no reemplaza a la última falla', (await pizarra('CCHC', 'RAD-2')).fallas.nfc.detalle === 'RC522 no responde');
  await reg('CCHC', { tipo: 'error', modulo: 'RAD-2', pieza: 'brujula', detalle: 'x' });
  prueba('una pieza que no existe cae en «otra»', 'otra' in (await pizarra('CCHC', 'RAD-2')).fallas);
  await reg('CCHC', { tipo: 'hola', modulo: 'RAD-2', version: '0.1.1' });
  p = await pizarra('CCHC', 'RAD-2');
  prueba('un hola nuevo (reinicio) limpia las fallas y toma la versión', JSON.stringify(p.fallas) === '{}' && p.version === '0.1.1', JSON.stringify(p));
  prueba('pero el error sí quedó en la bitácora como hecho', (await db.query(`select 1 from public.eventos_modulo where obra_id = 'CCHC' and tipo = 'error'`)).rows.length >= 3);

  // Lo que nunca entra
  await reg('CCHC', { tipo: 'audio_fin', modulo: 'RAD-2', motivo: 'soltó', duracion_ms: 2400, audio: 'QUJDREVGRw==', pcm: [1, 2, 3], uid: '04A17F' }, 'M-H01', null);
  const af = (await db.query(`select payload::text p from public.eventos_modulo where obra_id = 'CCHC' and tipo = 'audio_fin'`)).rows[0].p;
  prueba('audio_fin: motivo y duración sí, audio y UID no', af.includes('"duracion_ms"') && !af.includes('QUJD') && !af.includes('pcm') && !af.includes('04A17F'), af);
  await reg('CCHC', { tipo: 'error', modulo: 'RAD-2', pieza: 'sd', detalle: 'a\u0007b' + 'x'.repeat(300) });
  const largo = (await pizarra('CCHC', 'RAD-2')).fallas.sd.detalle;
  prueba('el texto externo se limpia de caracteres de control y se acota a 120', largo.length === 120 && !/[\u0000-\u001f]/.test(largo), String(largo.length));
  await reg('CCHC', { tipo: 'tarjeta', modulo: 'RAD-2', uid: 'no-es-un-uid' }, null, false);
  prueba('algo que no es un UID se enmascara como ****??', (await db.query(`select 1 from public.eventos_modulo where uid = '****??'`)).rows.length === 1);

  // Módulo desconocido, tipos raros, obra cruzada
  const n0 = await nEventos();
  r = await reg('CCHC', { tipo: 'tarjeta', modulo: 'PANEL', uid: '04C35A' }, 'M-H02', true);
  prueba('módulo no registrado (PANEL): guarda el hecho sin dispositivo, sin fallar', r.guardado === true && r.dispositivo === false && (await nEventos()) === n0 + 1, JSON.stringify(r));
  prueba('y no inventa una pizarra', (await db.query(`select 1 from public.estado_modulo where dispositivo_id = 'PANEL'`)).rows.length === 0);
  r = await reg('CCHC', { tipo: 'consulta', modulo: 'RAD-2' });
  prueba('una consulta no se guarda aquí (va en public.consultas)', r.guardado === false && (await nEventos()) === n0 + 1);
  prueba('tipo desconocido se rechaza', await servidorFalla(REG, ['CCHC', JSON.stringify({ tipo: 'estado_raro', modulo: 'RAD-2' }), null, null, null, null]));
  prueba('evento que no es objeto se rechaza', await servidorFalla(REG, ['CCHC', '[1,2]', null, null, null, null]));
  prueba('obra inexistente se rechaza', await servidorFalla(REG, ['Z', JSON.stringify({ tipo: 'hola', modulo: 'RAD-2' }), null, null, null, null]));
  prueba('membresía de otra obra se rechaza (B con la obra A)', await servidorFalla(REG, ['A', JSON.stringify({ tipo: 'tarjeta', modulo: 'RAD-2' }), 'M-B02', true, null, null]));
  prueba('la hora de un evento no puede venir del futuro lejano', (await reg('CCHC', { tipo: 'estado', modulo: 'RAD-4', maquina: 'reposo' }, null, null, null, '2999-01-01T00:00:00Z')).guardado === true
    && new Date((await pizarra('CCHC', 'RAD-4') ?? { ocurrido_en: 0 }).ocurrido_en).getFullYear() < 2100);
}

console.log('Módulo: quién ve y quién escribe');
{
  const verA = await filas(U.camila, `select obra_id, dispositivo_id from public.estado_modulo order by 1, 2`);
  const obrasCamila = [...new Set(verA.map(x => x.obra_id))].join(',');
  prueba('AO ve la pizarra de A y de CCHC', obrasCamila === 'A,CCHC', obrasCamila);
  prueba('AO de B ve solo B', JSON.stringify([...new Set((await filas(U.patricio, `select obra_id from public.estado_modulo`)).map(x => x.obra_id))]) === '["B"]');
  prueba('capataz (sin uso de módulos) no ve la pizarra', (await filas(U.luis, `select * from public.estado_modulo`)).length === 0);
  prueba('persona sin invitación no ve nada', (await filas(U.extrano, `select * from public.estado_modulo`)).length === 0);
  prueba('anónimo no lee la pizarra', await falla(null, `select * from public.estado_modulo`));
  prueba('persona no escribe la pizarra', await falla(U.camila, `update public.estado_modulo set maquina = 'reposo'`));
  prueba('persona no llama la puerta única', await falla(U.camila, REG, ['A', '{"tipo":"hola","modulo":"RAD-2"}', null, null, null, null]));
  prueba('anónimo no llama la puerta única', await falla(null, REG, ['A', '{"tipo":"hola","modulo":"RAD-2"}', null, null, null, null]));

  prueba('ni la llave de servidor inserta a mano en la bitácora del módulo',
    await servidorFalla(`insert into public.eventos_modulo (obra_id, tipo) values ('A','hola')`));
  prueba('ni la llave de servidor edita la bitácora del módulo', await servidorFalla(`update public.eventos_modulo set permitido = true`));
  prueba('ni la llave de servidor borra la bitácora del módulo', await servidorFalla(`delete from public.eventos_modulo`));
  prueba('ni la llave de servidor escribe la pizarra a mano', await servidorFalla(`update public.estado_modulo set maquina = 'reposo'`));
  prueba('la base rechaza un UID completo aunque alguien se salte la función',
    await (async () => { try { await db.exec(`insert into public.eventos_modulo (obra_id, tipo, uid) values ('A','tarjeta','04A17F')`); return false; } catch { return true; } })());
  prueba('la base rechaza el tipo estado en la bitácora',
    await (async () => { try { await db.exec(`insert into public.eventos_modulo (obra_id, tipo) values ('A','estado')`); return false; } catch { return true; } })());
}

console.log('Guarda de completitud');
{
  const sinRls = (await db.query(`
    select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind = 'r' and not (c.relrowsecurity and c.relforcerowsecurity)`)).rows;
  prueba('toda tabla de public tiene RLS activado y forzado', sinRls.length === 0, JSON.stringify(sinRls));
  const escritura = (await db.query(`
    select tablename, policyname from pg_policies where schemaname = 'public' and cmd <> 'SELECT'`)).rows;
  prueba('no hay policies de escritura para personas (todo pasa por el servidor o la RPC)', escritura.length === 0, JSON.stringify(escritura));
  const abiertas = (await db.query(`
    select tablename from pg_policies where schemaname = 'public' and qual = 'true'`)).rows.map(r => r.tablename).sort();
  const catalogos = ['cargos', 'clases_informacion', 'permisos_clase', 'permisos_tipo', 'tipos_dato'];
  prueba('using (true) solo en catálogos sin datos de obra', JSON.stringify(abiertas) === JSON.stringify(catalogos), JSON.stringify(abiertas));
}

console.log(`\n${ok} ok, ${mal} mal`);
process.exit(mal ? 1 : 0);
