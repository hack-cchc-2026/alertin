import 'server-only';
import { supabaseConfigurado } from './supabase/config';
import { supabaseServidor } from './supabase/server';
import * as ej from './ejemplo';
import type { Accion, AlertaCanal, Consulta, EstadoModulo, EventoModulo, Obra, Persona, Propuesta } from './tipos';

// Toda lectura pasa por aquí. Con Supabase: sesión del usuario + RLS. Sin Supabase: datos de ejemplo rotulados.

export type Contexto =
  | { modo: 'ejemplo'; obras: Obra[]; obra: Obra; correo: null }
  | { modo: 'sin_sesion' }
  | { modo: 'sin_obras'; correo: string | null }
  | { modo: 'real'; obras: Obra[]; obra: Obra; correo: string | null };

export async function contexto(obraPedida?: string): Promise<Contexto> {
  if (!supabaseConfigurado) {
    const obra = ej.obrasEjemplo.find((o) => o.id === obraPedida) ?? ej.obrasEjemplo[0];
    return { modo: 'ejemplo', obras: ej.obrasEjemplo, obra, correo: null };
  }
  const sb = await supabaseServidor();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return { modo: 'sin_sesion' };
  const { data: obras } = await sb.from('obras').select('id, nombre, detalle, estado, pausada').order('estado').order('nombre');
  if (!obras?.length) return { modo: 'sin_obras', correo: u.user.email ?? null };
  const obra = obras.find((o) => o.id === obraPedida) ?? obras.find((o) => o.estado === 'activa') ?? obras[0];
  return { modo: 'real', obras: obras as Obra[], obra: obra as Obra, correo: u.user.email ?? null };
}

// Lo que necesitan las dos vistas del módulo (/ y /franja): los hechos, la pizarra por módulo y la última tarjeta.
// `ahora` es la hora de ESTE servidor: la pantalla la usa para calcular «sin señal» sin fiarse del reloj del navegador.
export async function datosModulo(obraId: string, modo: 'ejemplo' | 'real') {
  const ahora = Date.now();
  if (modo === 'ejemplo') {
    return { eventos: ej.eventosEjemplo(), estados: ej.estadosEjemplo(), ultimaTarjeta: null as EventoModulo | null, personas: ej.personasEjemplo, ahora };
  }
  const sb = await supabaseServidor();
  const [eventos, estados, tarjeta, personas] = await Promise.all([
    sb.from('eventos_modulo').select('*').eq('obra_id', obraId).order('creado_en', { ascending: false }).limit(40),
    sb.from('estado_modulo').select('*').eq('obra_id', obraId).order('dispositivo_id'),
    // La última tarjeta se pide aparte: 40 hechos sin tarjeta no deben borrar al «último cargo» de la pantalla.
    sb.from('eventos_modulo').select('*').eq('obra_id', obraId).eq('tipo', 'tarjeta').order('creado_en', { ascending: false }).limit(1),
    personasDeObra(obraId),
  ]);
  return {
    eventos: (eventos.data ?? []) as EventoModulo[],
    estados: (estados.data ?? []) as EstadoModulo[],
    ultimaTarjeta: ((tarjeta.data ?? [])[0] ?? null) as EventoModulo | null,
    personas,
    ahora,
  };
}

export async function datosMonitor(obraId: string, modo: 'ejemplo' | 'real') {
  const modulo = await datosModulo(obraId, modo);
  if (modo === 'ejemplo') {
    return { ...modulo, consultas: ej.consultasEjemplo(), alertas: ej.alertasEjemplo() };
  }
  const sb = await supabaseServidor();
  const [consultas, alertas] = await Promise.all([
    sb.from('consultas').select('*').eq('obra_id', obraId).order('creado_en', { ascending: false }).limit(20),
    sb.from('alertas_canal').select('*').eq('obra_id', obraId).order('creado_en', { ascending: false }).limit(10),
  ]);
  return { ...modulo, consultas: (consultas.data ?? []) as Consulta[], alertas: (alertas.data ?? []) as AlertaCanal[] };
}

export async function personasDeObra(obraId: string): Promise<Persona[]> {
  const sb = await supabaseServidor();
  const { data } = await sb.from('membresias').select('id, cargo, personas(nombre)').eq('obra_id', obraId);
  return (data ?? []).map((m) => {
    const p = m.personas as unknown as { nombre: string } | { nombre: string }[] | null;
    const nombre = Array.isArray(p) ? p[0]?.nombre : p?.nombre;
    return { membresia_id: m.id as string, cargo: m.cargo as string, nombre: nombre ?? '—' };
  });
}

export async function datosBitacora(obraId: string, modo: 'ejemplo' | 'real') {
  if (modo === 'ejemplo') {
    return { consultas: ej.consultasEjemplo(), acciones: ej.accionesEjemplo(), personas: ej.personasEjemplo };
  }
  const sb = await supabaseServidor();
  const [consultas, acciones, personas] = await Promise.all([
    sb.from('consultas').select('*').eq('obra_id', obraId).order('creado_en', { ascending: false }).limit(200),
    sb.from('acciones').select('*').eq('obra_id', obraId).order('creado_en', { ascending: false }).limit(200),
    personasDeObra(obraId),
  ]);
  return { consultas: (consultas.data ?? []) as Consulta[], acciones: (acciones.data ?? []) as Accion[], personas };
}

export async function datosPropuestas(obraId: string, modo: 'ejemplo' | 'real') {
  if (modo === 'ejemplo') return { propuestas: ej.propuestasEjemplo(), personas: ej.personasEjemplo, miCargo: 'AO' };
  const sb = await supabaseServidor();
  const { data: u } = await sb.auth.getUser();
  const [propuestas, personas, yo] = await Promise.all([
    sb.from('propuestas').select('*').eq('obra_id', obraId).order('creado_en', { ascending: false }).limit(100),
    personasDeObra(obraId),
    // Mi cargo en esta obra (solo para mostrar los botones; quien decide de verdad es public.decidir_propuesta).
    sb.from('membresias').select('cargo, personas!inner(user_id)').eq('obra_id', obraId).eq('estado', 'activa')
      .eq('personas.user_id', u.user?.id ?? '').maybeSingle(),
  ]);
  return { propuestas: (propuestas.data ?? []) as Propuesta[], personas, miCargo: (yo.data?.cargo as string | undefined) ?? null };
}
