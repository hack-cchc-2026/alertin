'use client';

import { createElement, useEffect, useState } from 'react';

// El módulo de cintura en 3D (hardware/modulo-cintura/modulo.glb). Un solo visor para toda la app (Dispositivos, Monitor).
// model-viewer se carga solo en el navegador; el decodificador Draco va servido desde /draco (la CSP no deja salir a CDN).
export type EstadoRadio = 'en_linea' | 'sin_senal' | 'esperando';

let cargando: Promise<void> | null = null;
function cargarVisor() {
  // model-viewer lee esta configuración global al importarse: hay que dejarla ANTES del import.
  const g = self as unknown as { ModelViewerElement?: Record<string, string> };
  g.ModelViewerElement = { ...(g.ModelViewerElement ?? {}), dracoDecoderLocation: '/draco/' };
  cargando ??= import('@google/model-viewer').then(() => undefined);
  return cargando;
}

export function Radio3D({ className = '', girar = true, estado = 'esperando', etiqueta = 'Módulo de cintura Alertín en 3D' }:
  { className?: string; girar?: boolean; estado?: EstadoRadio; etiqueta?: string }) {
  const [listo, setListo] = useState(false);
  const [quieto, setQuieto] = useState(false);
  useEffect(() => {
    setQuieto(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    cargarVisor().then(() => setListo(true)).catch(() => setListo(false));
  }, []);

  return (
    <div className={`radio3d radio3d-${estado} ${className}`}>
      <span className="radio3d-halo" aria-hidden />
      {listo
        ? createElement('model-viewer', {
            src: '/modelos/modulo.glb',
            alt: etiqueta,
            'camera-controls': true,
            'disable-zoom': true,
            'disable-pan': true,
            'interaction-prompt': 'none',
            ...(girar && !quieto ? { 'auto-rotate': true, 'auto-rotate-delay': '0', 'rotation-per-second': '18deg' } : {}),
            'camera-orbit': '35deg 70deg 105%',
            exposure: '1.1',
            'shadow-intensity': '0.6',
            'environment-image': 'neutral',
            className: 'radio3d-visor',
          })
        : <span className="radio3d-cargando" aria-hidden />}
    </div>
  );
}
