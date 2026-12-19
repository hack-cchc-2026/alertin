// Carga de los datos FICTICIOS del repo (obras, personas, política, contactos, canales). Solo lectura.
import fs from 'node:fs';
import path from 'node:path';

export const RAIZ_AGENTE = path.resolve(import.meta.dirname, '..', '..');
export const DIR_DATOS = path.join(RAIZ_AGENTE, 'datos');
export const DIR_PLANOS = path.join(DIR_DATOS, 'planos');
const leer = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'));

let cache;
export function datos() {
  if (cache) return cache;
  const ficticias = path.join(DIR_DATOS, 'obras-ficticias');
  cache = Object.freeze({
    personas: leer(ficticias, 'personas.json'),
    obras: { A: leer(ficticias, 'obra-a.json'), B: leer(ficticias, 'obra-b.json'), CCHC: leer(ficticias, 'obra-cchc.json') },
    politica: leer(import.meta.dirname, '..', 'politica', 'permisos-v1.json'),
    contactos: leer(DIR_DATOS, 'contactos-proveedores.json'),
    canales: leer(DIR_DATOS, 'canales-obra.json'),
    directorio: leer(DIR_DATOS, 'directorio-obra.json'),
  });
  return cache;
}

/**
 * Obra de la demo (OBRA_DEMO=CCHC): las tarjetas y canales de la obra A se resuelven a la obra Sede CChC (demo), con el
 * mismo elenco y el mismo cargo. Sin la variable, todo sigue en la obra A (plan B: «la losa del piso 8»).
 */
export const obraDemo = () => {
  const v = (process.env.OBRA_DEMO || '').trim().toUpperCase();
  return v && datos().obras[v] ? v : null;
};
