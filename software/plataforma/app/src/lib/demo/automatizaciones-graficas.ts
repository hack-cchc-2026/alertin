// Gráficas de la página Automatizaciones: ícono del disparador y del destino, título corto, una línea y actividad.
// Series de EJEMPLO coherentes con AUTOMATIZACIONES de obra.ts (veces hoy = suma de la serie de hoy).
// Ninguna serie es por persona: cuentan ejecuciones de la automatización (regla 15).

export type Icono = 'reloj' | 'palabra' | 'viento' | 'plano' | 'camion' | 'whatsapp' | 'llamada' | 'radio' | 'correo';

export type Grafica = { id: string; titulo: string; linea: string; de: Icono; a: Icono; hoy: number[]; semana: number[] };

// hoy: una barra por hora de 06 a 18 h (13 valores). semana: lunes a domingo (el último es hoy).
export const HORAS = ['06', '07', '08', '09', '10', '11', '12', '13', '14', '15', '16', '17', '18'];
export const DIAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export const GRAFICAS: Record<string, Grafica> = {
  au1: { id: 'au1', titulo: 'Resumen cada 2 h', linea: 'Radio y WhatsApp del tramo al administrador', de: 'reloj', a: 'whatsapp',
    hoy: [0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 0, 0, 0], semana: [6, 6, 6, 6, 6, 3, 4] },
  au2: { id: 'au2', titulo: 'Palabra de riesgo', linea: '«Fumando», «caída» o «sin arnés» → llamada', de: 'palabra', a: 'llamada',
    hoy: [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], semana: [0, 2, 0, 1, 0, 0, 1] },
  au3: { id: 'au3', titulo: 'Viento sobre 40 km/h', linea: 'Aviso al canal de grúa y a prevención', de: 'viento', a: 'radio',
    hoy: [0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0], semana: [2, 0, 1, 3, 0, 0, 1] },
  au4: { id: 'au4', titulo: 'Plano nuevo', linea: 'La lámina nueva al capataz de la partida', de: 'plano', a: 'whatsapp',
    hoy: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0], semana: [3, 1, 4, 2, 2, 0, 2] },
  au5: { id: 'au5', titulo: 'Camión atrasado', linea: 'Borrador de correo al proveedor', de: 'camion', a: 'correo',
    hoy: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], semana: [0, 1, 0, 0, 1, 0, 0] },
};
