// Compila el conocimiento base del agente desde lo que ya está en el repo → software/agente/conocimiento/indice.json
//   npm run conocimiento   (desde software/agente/servidor)
// Qué entra: docs/ (contexto, arquitectura, estrategia vigente, trabajo previo, avance, investigación), el README y el
// CLAUDE.md del repo, el README del agente, los prompts y la obra demo (láminas, ejes, canales; sin costos, bodega ni
// personas). Qué NO entra: costos, estados de pago, teléfonos, correos, Drive de la obra y todo fragmento con datos de
// asistencia o personas con hora de llegada (eso pasa por la pasarela).
// El índice se versiona: se revisa en el PR como cualquier otro cambio (lo que el bot «sabe» queda a la vista).
import fs from 'node:fs';
import path from 'node:path';
import { sinDatosPersonales, CON_ASISTENCIA } from './texto.mjs';
import { RUTA_INDICE } from './buscar.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..', '..', '..', '..', '..');
const AGENTE = path.join(RAIZ, 'software', 'agente');
const MAX = 1400;
const EXCLUIDOS = new Set(['docs/contexto/KB-OBRA-SEDE-CCHC.md']);
/** Roles y nombres ficticios que competían con el directorio real de la obra: el fragmento que los nombre no entra. */
export const ROLES_FICTICIOS = /\b(administradora|Camila Rojas|Andr[ée]s Soto|Claudio Navarro|Hern[áa]n Castillo|Marcela Fuentes)\b/i;

/** Archivos .md que entran (rutas relativas a la raíz del repo). */
export function fuentes(raiz = RAIZ) {
  const out = ['README.md', 'CLAUDE.md', 'software/agente/README.md', 'software/agente/whatsapp/ESTADO.md', 'software/agente/whatsapp/SEGURIDAD.md'];
  const recorrer = (rel) => {
    const abs = path.join(raiz, rel);
    if (!fs.existsSync(abs)) return;
    for (const f of fs.readdirSync(abs, { withFileTypes: true })) {
      const r = path.posix.join(rel, f.name);
      if (f.isDirectory()) { if (!/^(previo|img|fotos|videos|presentacion|research|rag)$/.test(f.name)) recorrer(r); } // research: estudios de mercado, no sirven para responder en obra
      else if (f.name.endsWith('.md')) out.push(r);
    }
  };
  for (const d of ['docs', 'software/agente/conocimiento/prompts']) recorrer(d);
  // KB-OBRA-SEDE-CCHC.md era la base del agente de voz con un organigrama ficticio («administradora», nombres inventados):
  // quién es quién sale SOLO del directorio de la obra (pasarela.directorioEquipo), nunca del índice (auditoría A1, 20-dic).
  return [...new Set(out)].filter((f) => fs.existsSync(path.join(raiz, f)) && !EXCLUIDOS.has(f)).sort();
}

/** Parte un markdown por títulos y párrafos en fragmentos de ≤ MAX caracteres, cada uno con su fuente. */
export function fragmentar(md, ruta) {
  const out = [];
  let titulo = path.basename(ruta, '.md'), buf = [];
  const cerrar = () => {
    const texto = sinDatosPersonales(buf.join('\n').replace(/<!--[\s\S]*?-->/g, '').replace(/\n{3,}/g, '\n\n').trim());
    buf = [];
    if (texto.length < 40) return;
    for (let i = 0; i < texto.length; i += MAX) {
      let parte = texto.slice(i, i + MAX);
      if (i + MAX < texto.length) { const corte = parte.lastIndexOf('\n'); if (corte > MAX * 0.5) { parte = parte.slice(0, corte); i -= MAX - corte; } }
      // Datos de asistencia (personas y horas de llegada) nunca entran: se consultan por la pasarela, no por el índice.
      if (!CON_ASISTENCIA.test(parte) && !ROLES_FICTICIOS.test(parte)) out.push({ fuente: `${ruta}#${titulo}`, titulo, texto: parte.trim() });
    }
  };
  for (const linea of md.split('\n')) {
    const h = linea.match(/^#{1,4}\s+(.+?)\s*$/);
    if (h) { cerrar(); titulo = h[1].replace(/[`*]/g, ''); }
    else buf.push(linea);
  }
  cerrar();
  return out;
}

/** La obra demo como texto: solo lo que cualquier cargo acreditado puede ver (láminas vigentes, ejes, canales). */
export function fragmentosObra(agente = AGENTE) {
  const o = JSON.parse(fs.readFileSync(path.join(agente, 'datos', 'obras-ficticias', 'obra-cchc.json'), 'utf8'));
  const c = JSON.parse(fs.readFileSync(path.join(agente, 'datos', 'canales-obra.json'), 'utf8'));
  const fuente = 'software/agente/datos/obras-ficticias/obra-cchc.json';
  const laminas = o.laminas.filter((l) => l.estado !== 'reemplazada').map((l) => `- ${l.codigo} rev. ${l.revision} (${l.fecha}): ${l.titulo}${l.estado ? `, ${l.estado.replace(/_/g, ' ')}` : ''}`).join('\n');
  const aprobado = (o.conocimiento || []).filter((k) => /aprobad/i.test(k.estado || '')).map((k) => `- ${k.texto} (aprobado por ${String(k.aprobado_por || '').match(/\(([^)]+)\)/)?.[1] || 'una persona del equipo'}, ${k.fecha})`).join('\n');
  const canales = (c.canales || []).map((x) => `- ${x.nombre || x.id}${x.uso ? `: ${x.uso}` : ''}`).join('\n');
  return [
    { fuente: `${fuente}#obra`, titulo: o.nombre, texto: sinDatosPersonales(`${o.nombre}. ${o._rotulo}\nPisos: ${o.pisos}. Ejes con letra: ${o.ejes.join(', ')}.\nLáminas vigentes:\n${laminas}`) },
    ...(aprobado ? [{ fuente: `${fuente}#conocimiento`, titulo: 'Conocimiento aprobado de la obra', texto: sinDatosPersonales(aprobado) }] : []),
    ...(canales ? [{ fuente: 'software/agente/datos/canales-obra.json', titulo: 'Canales de radio declarados', texto: sinDatosPersonales(`${c.aviso_en_obra || ''}\n${canales}`) }] : []),
  ];
}

export function compilar({ raiz = RAIZ, salida = RUTA_INDICE } = {}) {
  const fragmentos = [];
  for (const f of fuentes(raiz)) fragmentos.push(...fragmentar(fs.readFileSync(path.join(raiz, f), 'utf8'), f));
  fragmentos.push(...fragmentosObra(path.join(raiz, 'software', 'agente')));
  const indice = { generado: new Date().toISOString().slice(0, 10), nota: 'Generado por `npm run conocimiento`. No editar a mano: editar los documentos y volver a generar.', fuentes: [...new Set(fragmentos.map((x) => x.fuente.split('#')[0]))], fragmentos };
  fs.writeFileSync(salida, JSON.stringify(indice, null, 0) + '\n');
  return indice;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const i = compilar();
  console.log(`conocimiento: ${i.fragmentos.length} fragmentos de ${i.fuentes.length} fuentes → ${path.relative(process.cwd(), RUTA_INDICE)}`);
}
