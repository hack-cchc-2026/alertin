// Catálogo de conectores PREPARADOS («por conectar»): manifiesto + adaptador vacío con la interfaz común.
// Los permisos salen de la investigación ya hecha (conocimiento/permisos-conectores/lotes/*.json) cuando existe; si no,
// van escritos aquí. Pasar uno a real = escribir su adaptador (buscar/leer/proponer) y sus variables.
import fs from 'node:fs';
import path from 'node:path';
import { RAIZ_AGENTE } from '../datos.mjs';
import { adaptadorPorConectar } from './interfaz.mjs';

const LOTES = path.join(RAIZ_AGENTE, 'conocimiento', 'permisos-conectores', 'lotes');
let investigados;
function investigacion() {
  if (investigados) return investigados;
  investigados = new Map();
  try {
    for (const f of fs.readdirSync(LOTES).filter((x) => /^lote-\d+\.json$/.test(x))) {
      for (const c of JSON.parse(fs.readFileSync(path.join(LOTES, f), 'utf8'))) investigados.set(c.n, c);
    }
  } catch { /* sin investigación: quedan los permisos escritos aquí */ }
  return investigados;
}

// id · nombre visible · categoría · nombre en la investigación (lotes) · tipos de la pasarela que habilitaría · extra
const CATALOGO = [
  { id: 'procore', nombre: 'Procore', categoria: 'Gestión de proyecto', lote: 'Procore', tipos: ['planos_vigentes', 'rdi_cambios', 'calidad'] },
  { id: 'aps-acc', nombre: 'Autodesk Construction Cloud / APS', categoria: 'Planos y modelo BIM', lote: 'Autodesk APS · ACC', tipos: ['planos_vigentes', 'rdi_cambios'] },
  { id: 'revit', nombre: 'Revit', categoria: 'Modelo BIM (escritorio)', lote: null, tipos: ['planos_vigentes'], acceso: { tipo: 'escritorio', auth: 'Sin API en la nube: exportación IFC/BCF, o el modelo publicado en Autodesk Construction Cloud (conector APS)' },
    puede: ['Leer el modelo exportado a IFC (elementos, ejes, pisos)', 'Leer incidencias BCF exportadas'], propone: ['Incidencias BCF para que el modelador las importe'] },
  { id: 'calidad-cloud', nombre: 'Calidad Cloud', categoria: 'Calidad y protocolos', lote: 'Calidad Cloud', tipos: ['calidad'] },
  { id: 'onstageobra', nombre: 'OnStageObra', categoria: 'Seguimiento de obra', lote: 'OnStageObra', tipos: ['avance_fisico', 'seguridad'] },
  { id: 'kraaft', nombre: 'Kraaft', categoria: 'Comunicación de terreno', lote: 'Kraaft', tipos: ['avance_fisico', 'incidentes'] },
  { id: 'catenda', nombre: 'Catenda', categoria: 'openBIM (IFC/BCF)', lote: 'Catenda', tipos: ['planos_vigentes', 'rdi_cambios'] },
  { id: 'ifc-bcf', nombre: 'IFC · BCF (archivo)', categoria: 'openBIM (IFC/BCF)', lote: 'IFC · BCF', tipos: ['planos_vigentes'] },
  { id: 'dalux', nombre: 'Dalux', categoria: 'Gestión de proyecto', lote: 'Dalux', tipos: ['planos_vigentes', 'calidad'] },
  { id: 'iconstruye', nombre: 'iConstruye', categoria: 'Abastecimiento', lote: 'iConstruye', tipos: ['bodega'] },
  { id: 'sap', nombre: 'SAP', categoria: 'ERP y costos', lote: 'SAP', tipos: ['costo_directo', 'bodega'] },
  { id: 'excel-sharepoint', nombre: 'Excel / SharePoint', categoria: 'Archivos y programa', lote: 'MS Project · Excel', tipos: ['programa_semanal', 'documentos_obra'] },
  { id: 'slack', nombre: 'Slack', categoria: 'Mensajería del equipo', lote: null, tipos: ['seguridad'], acceso: { tipo: 'api_publica', auth: 'OAuth 2.0 (app de Slack instalada por el admin del espacio)', doc_url: 'https://api.slack.com/scopes' },
    puede: ['Leer los canales a los que se invite la app (channels:history)'], propone: ['Publicar alertas C0 en el canal de prevención (chat:write)'] },
  { id: 'teams', nombre: 'Microsoft Teams', categoria: 'Mensajería del equipo', lote: null, tipos: ['seguridad'], acceso: { tipo: 'api_publica', auth: 'OAuth 2.0 (Microsoft Graph, consentimiento del admin del tenant)', doc_url: 'https://learn.microsoft.com/en-us/graph/permissions-reference' },
    puede: ['Leer mensajes de un canal autorizado (ChannelMessage.Read.Group, RSC)'], propone: ['Publicar alertas C0 en un canal (ChannelMessage.Send)'] },
];

const NUNCA = ['Escribir directo en el sistema (todo lo que cambia la obra queda como propuesta)', 'Ver otra obra con la misma credencial', 'Montos o datos personales por voz'];

export function preparados() {
  const inv = investigacion();
  return CATALOGO.map((c) => {
    const i = c.lote ? inv.get(c.lote) : null;
    const permisos = (i?.permisos || []).map((p) => ({ id: p.id, etiqueta: p.etiqueta, nivel: p.nivel, sensible: Boolean(p.sensible), scope: p.scope_tecnico || null }));
    return {
      id: c.id, nombre: c.nombre, categoria: c.categoria, estado: 'por_conectar', modo: 'por_conectar',
      acceso: c.acceso || (i ? { tipo: i.acceso?.tipo || null, auth: i.acceso?.auth || null, doc_url: i.acceso?.doc_url || null, mcp: i.acceso?.mcp || null } : null),
      variables: [], scopes: permisos.map((p) => p.scope).filter(Boolean).slice(0, 6),
      puede: c.puede || permisos.filter((p) => p.nivel === 'lectura').map((p) => p.etiqueta).slice(0, 6),
      propone: c.propone || permisos.filter((p) => p.nivel !== 'lectura').map((p) => p.etiqueta).slice(0, 4),
      nunca: NUNCA, tipos: c.tipos, herramientas: [],
      fuente_permisos: i ? `conocimiento/permisos-conectores (investigación, confianza ${i.acceso?.conf || 's/d'})` : 'escrito en el catálogo',
      adaptador: adaptadorPorConectar(c.nombre),
    };
  });
}
