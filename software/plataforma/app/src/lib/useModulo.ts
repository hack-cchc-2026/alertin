'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabaseNavegador } from '@/lib/supabase/cliente';
import { tarjetasEjemplo } from '@/lib/ejemplo';
import { agregarEvento, aplicarEstado, MAX_EVENTOS, ultimaTarjeta } from '@/lib/modulo';
import type { EstadoModulo, EventoModulo, Maquina, Persona } from '@/lib/tipos';

export type ConexionVivo = 'conectando' | 'en_vivo' | 'sin_conexion' | 'ejemplo';

type Props = {
  modo: 'ejemplo' | 'real';
  obraId: string;
  eventos: EventoModulo[];
  estados: EstadoModulo[];
  ultimaTarjeta: EventoModulo | null;
  personas: Persona[];
  ahora: number; // hora del servidor al armar la página
};

// Lo que comparten las dos vistas del módulo (/ y /franja): hechos, pizarra por módulo, última tarjeta y reloj.
// Realtime solo entrega lo que RLS deja ver a esta sesión. Al volver una conexión caída se vuelve a leer todo.
export function useModulo(props: Props) {
  const [eventos, setEventos] = useState(props.eventos);
  const [estados, setEstados] = useState(props.estados);
  const [tarjeta, setTarjeta] = useState<EventoModulo | null>(props.ultimaTarjeta ?? ultimaTarjeta(props.eventos));
  const [personas, setPersonas] = useState<Record<string, Persona>>(() => Object.fromEntries(props.personas.map((p) => [p.membresia_id, p])));
  const [conexion, setConexion] = useState<ConexionVivo>(props.modo === 'ejemplo' ? 'ejemplo' : 'conectando');
  const [nuevo, setNuevo] = useState<string | null>(null);
  const [ahora, setAhora] = useState(props.ahora);

  // El reloj de la pantalla sigue al del servidor, no al del navegador: un notebook con la hora corrida no debe decir «sin señal».
  const desfase = useRef(0);
  useEffect(() => {
    desfase.current = props.ahora - Date.now();
    const t = setInterval(() => setAhora(Date.now() + desfase.current), 1000);
    return () => clearInterval(t);
  }, [props.ahora]);

  const personasRef = useRef(personas);
  useEffect(() => { personasRef.current = personas; }, [personas]);

  const recibirHecho = useCallback((e: EventoModulo) => {
    setEventos((xs) => agregarEvento(xs, e));
    if (e.tipo === 'tarjeta') setTarjeta(e);
    setNuevo(e.id);
  }, []);

  // Realtime (solo con Supabase real).
  useEffect(() => {
    if (props.modo !== 'real') return;
    const sb = supabaseNavegador();
    const filtro = `obra_id=eq.${props.obraId}`;
    let primera = true;

    async function asegurarPersona(membresiaId: string) {
      if (personasRef.current[membresiaId]) return;
      const { data } = await sb.from('membresias').select('id, cargo, personas(nombre)').eq('id', membresiaId).maybeSingle();
      if (!data) return;
      const p = data.personas as unknown as { nombre: string } | null;
      setPersonas((xs) => ({ ...xs, [membresiaId]: { membresia_id: membresiaId, cargo: data.cargo as string, nombre: p?.nombre ?? '—' } }));
    }

    // Tras una caída de la conexión se pudo perder filas: se vuelve a leer lo vigente.
    async function releer() {
      const [ev, es, ta] = await Promise.all([
        sb.from('eventos_modulo').select('*').eq('obra_id', props.obraId).order('creado_en', { ascending: false }).limit(MAX_EVENTOS),
        sb.from('estado_modulo').select('*').eq('obra_id', props.obraId),
        sb.from('eventos_modulo').select('*').eq('obra_id', props.obraId).eq('tipo', 'tarjeta').order('creado_en', { ascending: false }).limit(1),
      ]);
      if (ev.data) setEventos(ev.data as EventoModulo[]);
      if (es.data) setEstados((xs) => (es.data as EstadoModulo[]).reduce(aplicarEstado, xs));
      if (ta.data?.[0]) setTarjeta(ta.data[0] as EventoModulo);
    }

    const canal = sb
      .channel(`modulo-${props.obraId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'eventos_modulo', filter: filtro }, (m) => {
        const e = m.new as EventoModulo;
        recibirHecho(e);
        if (e.membresia_id) void asegurarPersona(e.membresia_id);
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'estado_modulo', filter: filtro }, (m) => {
        const f = m.new as EstadoModulo;
        if (f?.dispositivo_id) setEstados((xs) => aplicarEstado(xs, f));
      })
      .subscribe((estado) => {
        setConexion(estado === 'SUBSCRIBED' ? 'en_vivo' : estado === 'CLOSED' || estado === 'CHANNEL_ERROR' || estado === 'TIMED_OUT' ? 'sin_conexion' : 'conectando');
        if (estado === 'SUBSCRIBED') {
          if (!primera) void releer();
          primera = false;
        }
      });

    return () => { void sb.removeChannel(canal); };
  }, [props.modo, props.obraId, recibirHecho]);

  useEffect(() => {
    if (!nuevo) return;
    const t = setTimeout(() => setNuevo(null), 2500);
    return () => clearTimeout(t);
  }, [nuevo]);

  // ── Modo ejemplo: el latido del módulo y un ciclo completo de tarjeta ──
  const simulada = useRef(0);
  const pendientes = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => { pendientes.current.forEach(clearTimeout); }, []);

  const ahoraEjemplo = () => new Date(Date.now() + desfase.current).toISOString();
  const ponerEstado = useCallback((dispositivo: string, cambios: Partial<EstadoModulo>) => {
    const t = ahoraEjemplo();
    setEstados((xs) => {
      const actual = xs.find((x) => x.dispositivo_id === dispositivo);
      if (!actual) return xs;
      return xs.map((x) => (x === actual ? { ...x, ...cambios, visto_en: t, ocurrido_en: t } : x));
    });
  }, []);

  // El módulo real manda estado cada 5 s; el ejemplo lo imita para no mostrar «sin señal» sin motivo.
  useEffect(() => {
    if (props.modo !== 'ejemplo') return;
    const t = setInterval(() => { const ya = ahoraEjemplo(); setEstados((xs) => xs.map((x) => ({ ...x, visto_en: ya }))); }, 5000);
    return () => clearInterval(t);
  }, [props.modo]);

  const simularTarjeta = useCallback(() => {
    const t = tarjetasEjemplo[simulada.current % tarjetasEjemplo.length];
    simulada.current += 1;
    const n = simulada.current;
    const modulo = 'RAD-2';
    const p = t.membresia_id ? personasRef.current[t.membresia_id] : undefined;
    const base = { obra_id: props.obraId, dispositivo_id: modulo, uid: null, membresia_id: t.membresia_id, cargo: p?.cargo ?? null, permitido: null };
    const hecho = (tipo: EventoModulo['tipo'], payload: Record<string, unknown>, extra: Partial<EventoModulo> = {}) => {
      const ya = ahoraEjemplo();
      recibirHecho({ ...base, id: `sim-${n}-${tipo}`, tipo, payload: { modulo, ...payload }, ocurrido_en: ya, creado_en: ya, ...extra });
    };
    const en = (ms: number, f: () => void) => { pendientes.current.push(setTimeout(f, ms)); };
    const maquina = (m: Maquina, extra: Partial<EstadoModulo> = {}) => ponerEstado(modulo, { maquina: m, ...extra });

    hecho('tarjeta', {}, { uid: t.uid, permitido: t.permitido });
    maquina('con tarjeta', { latencia_tarjeta_ms: t.permitido ? 640 : 900 });
    if (!t.permitido) { en(1500, () => maquina('reposo')); return; } // tarjeta revocada: no abre nada
    en(1200, () => { hecho('boton', { boton: 'consulta', estado: 'apretado' }); maquina('captando'); });
    en(3200, () => {
      hecho('audio_fin', { motivo: 'soltó', duracion_ms: 2000 });
      maquina('esperando respuesta', {});
      setEstados((xs) => xs.map((x) => (x.dispositivo_id === modulo ? { ...x, capturas: (x.capturas ?? 0) + 1 } : x)));
    });
    en(4600, () => maquina('hablando'));
    en(7000, () => maquina('reposo'));
  }, [props.obraId, recibirHecho, ponerEstado]);

  return { eventos, estados, tarjeta, personas, conexion, nuevo, ahora, simularTarjeta };
}
