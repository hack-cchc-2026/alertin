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
`);

await db.exec(leer('supabase', 'migrations', '0001_esquema.sql'));
await db.exec(leer('supabase', 'migrations', '0002_rls.sql'));
await db.exec(leer('supabase', 'seed.sql'));
await db.exec(`grant select, insert, update, delete on all tables in schema public to service_role;`);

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
  prueba('AO de A ve A y C (su obra pasada), nunca B', JSON.stringify(obras) === '["A","C"]', JSON.stringify(obras));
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
