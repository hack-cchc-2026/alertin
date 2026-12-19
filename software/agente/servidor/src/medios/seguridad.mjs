// Filtro de seguridad de medios (módulo puro, sin red ni disco): bytes → veredicto.
// Regla 11: lo que viene en un archivo es dato, nunca instrucción. Aquí ni siquiera se interpreta: solo se mira.
//   · El tipo real sale de los primeros bytes (magic bytes), nunca del Content-Type ni del nombre.
//   · Allowlist cerrada: audio (OGG/Opus, MP3, M4A/AAC, AMR, WAV), imagen (JPEG, PNG, WebP), PDF, TXT/CSV, DOCX/XLSX.
//   · Ejecutables, scripts, APK/JAR, formatos con macros, cifrados o corruptos: rechazo.
//   · PDF: se buscan acciones activas (/JavaScript, /JS, /Launch, /EmbeddedFile, /XFA, /RichMedia, cifrado), también
//     dentro de los streams comprimidos y con nombres ofuscados (/J#61vaScript).
//   · DOCX/XLSX: zip leído por su directorio central, sin extraer a disco: zip bomb, rutas raras, macros, cifrado.
// Veredicto: { ok, tipo, mime, categoria, riesgo: 'bajo'|'medio'|'alto', motivos[] }. Nunca trae contenido.
import zlib from 'node:zlib';

export const LIMITES = { audio: 16 * 1024 * 1024, imagen: 10 * 1024 * 1024, pdf: 10 * 1024 * 1024, texto: 1024 * 1024, docx: 10 * 1024 * 1024, xlsx: 10 * 1024 * 1024 };
export const MAX_DESCARGA = Math.max(...Object.values(LIMITES));
/** Tope de bytes descomprimidos al revisar un zip o los streams de un PDF (anti bomba). */
export const MAX_DESCOMPRIMIDO = 40 * 1024 * 1024;
const MAX_RAZON_ZIP = 120;      // razón descomprimido/comprimido por entrada
const MAX_ENTRADAS_ZIP = 2000;

const empieza = (b, sig, off = 0) => b.length >= off + sig.length && sig.every((x, i) => x === null || b[off + i] === x);
const ascii = (b, s, e) => b.subarray(s, e).toString('latin1');

/** Tipo real por magic bytes. → { tipo, mime, categoria } o { tipo: 'peligroso'|'desconocido', motivo } */
export function detectarTipo(b) {
  if (!b || !b.length) return { tipo: 'vacio', motivo: 'archivo vacío' };
  // Ejecutables y binarios que nunca se aceptan
  if (empieza(b, [0x4d, 0x5a])) return { tipo: 'peligroso', motivo: 'ejecutable de Windows (MZ)' };
  if (empieza(b, [0x7f, 0x45, 0x4c, 0x46])) return { tipo: 'peligroso', motivo: 'ejecutable ELF' };
  const be32 = b.length >= 4 ? b.readUInt32BE(0) : 0;
  if ([0xfeedface, 0xfeedfacf, 0xcefaedfe, 0xcffaedfe].includes(be32)) return { tipo: 'peligroso', motivo: 'ejecutable Mach-O' };
  if (be32 === 0xcafebabe) return { tipo: 'peligroso', motivo: 'binario Mach-O universal o clase Java' };
  if (empieza(b, [0x64, 0x65, 0x78, 0x0a])) return { tipo: 'peligroso', motivo: 'ejecutable Android (DEX)' };
  if (empieza(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return { tipo: 'peligroso', motivo: 'formato Office antiguo o protegido con contraseña (OLE): puede traer macros' };
  if (empieza(b, [0x00, 0x61, 0x73, 0x6d])) return { tipo: 'peligroso', motivo: 'WebAssembly' };
  // Audio (AMR antes que «#!», que es la marca de un script)
  if (ascii(b, 0, 6) === '#!AMR\n' || ascii(b, 0, 9) === '#!AMR-WB\n') return { tipo: 'amr', mime: 'audio/amr', categoria: 'audio' };
  if (ascii(b, 0, 2) === '#!') return { tipo: 'peligroso', motivo: 'script con shebang (#!)' };
  if (ascii(b, 0, 4) === 'OggS') return { tipo: 'ogg', mime: 'audio/ogg', categoria: 'audio' };
  if (ascii(b, 0, 3) === 'ID3' || (b.length > 2 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0)) {
    // 0xFFFx con capa ≠ 0 es MPEG audio (mp3) o ADTS (aac, capa 00 → se trata abajo)
    if (ascii(b, 0, 3) === 'ID3' || (b[1] & 0x06) !== 0) return { tipo: 'mp3', mime: 'audio/mpeg', categoria: 'audio' };
  }
  if (b.length > 2 && b[0] === 0xff && (b[1] & 0xf6) === 0xf0) return { tipo: 'aac', mime: 'audio/aac', categoria: 'audio' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WAVE') return { tipo: 'wav', mime: 'audio/wav', categoria: 'audio' };
  if (ascii(b, 4, 8) === 'ftyp') {
    const marca = ascii(b, 8, 12);
    if (/^(heic|heix|hevc|heim|heis|mif1|msf1|avif)$/.test(marca)) return { tipo: 'heic', motivo: 'foto HEIC/AVIF: pídele a la persona que la mande como JPG' };
    if (/^(M4A |M4B |M4P |F4A )$/.test(marca)) return { tipo: 'm4a', mime: 'audio/mp4', categoria: 'audio' };
    // isom/mp42/3gp: contenedor MP4 genérico. Se acepta como audio solo si declararon audio (lo decide analizarMedio).
    return { tipo: 'mp4', mime: 'video/mp4', categoria: 'contenedor_mp4' };
  }
  // Imágenes
  if (empieza(b, [0xff, 0xd8, 0xff])) return { tipo: 'jpeg', mime: 'image/jpeg', categoria: 'imagen' };
  if (empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { tipo: 'png', mime: 'image/png', categoria: 'imagen' };
  if (ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP') return { tipo: 'webp', mime: 'image/webp', categoria: 'imagen' };
  if (ascii(b, 0, 3) === 'GIF') return { tipo: 'desconocido', motivo: 'GIF no está en la lista permitida' };
  // ZIP (DOCX, XLSX… y también APK, JAR): el contenido lo decide analizarZip. Va antes que PDF (políglotas).
  if (empieza(b, [0x50, 0x4b, 0x03, 0x04]) || empieza(b, [0x50, 0x4b, 0x05, 0x06])) return { tipo: 'zip', mime: 'application/zip', categoria: 'zip' };
  // PDF: «%PDF-» al inicio (solo se toleran un BOM y espacios antes)
  if (/^(\xEF\xBB\xBF)?[\t\n\r ]{0,16}%PDF-/.test(ascii(b, 0, Math.min(40, b.length)))) return { tipo: 'pdf', mime: 'application/pdf', categoria: 'pdf' };
  if (empieza(b, [0x1f, 0x8b])) return { tipo: 'desconocido', motivo: 'archivo comprimido gzip' };
  if (empieza(b, [0x52, 0x61, 0x72, 0x21])) return { tipo: 'desconocido', motivo: 'archivo comprimido RAR' };
  if (empieza(b, [0x37, 0x7a, 0xbc, 0xaf])) return { tipo: 'desconocido', motivo: 'archivo comprimido 7z' };
  // Texto plano: UTF-8 válido, sin bytes nulos ni de control raros
  return esTextoPlano(b) ? { tipo: 'texto', mime: 'text/plain', categoria: 'texto' } : { tipo: 'desconocido', motivo: 'formato no reconocido' };
}

export function esTextoPlano(b) {
  const muestra = b.subarray(0, 64 * 1024);
  for (const x of muestra) if (x === 0 || (x < 0x09) || (x > 0x0d && x < 0x20 && x !== 0x1b)) return false;
  try { new TextDecoder('utf-8', { fatal: true }).decode(b.length > 64 * 1024 ? muestra.subarray(0, muestra.length - 4) : muestra); return true; } catch { return false; }
}

const SCRIPT_TEXTO = /^\s*(<\?php|<script|<html|<!doctype html|<svg|<\?xml[^>]*>\s*<svg|@echo off|powershell|#!\/)/i;

// ───────── PDF ─────────
/** Nombres PDF ofuscados con #xx (p. ej. /J#61vaScript → /JavaScript). */
const desofuscar = (s) => s.replace(/\/[^\s/<>[\]()]*#[0-9a-fA-F]{2}[^\s/<>[\]()]*/g, (n) => n.replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))));

const SENALES_PDF = [
  { re: /\/JavaScript\b/, riesgo: 'alto', motivo: 'PDF con JavaScript' },
  { re: /\/JS\b/, riesgo: 'alto', motivo: 'PDF con código JS' },
  { re: /\/Launch\b/, riesgo: 'alto', motivo: 'PDF que intenta abrir un programa (/Launch)' },
  { re: /\/EmbeddedFiles?\b/, riesgo: 'alto', motivo: 'PDF con archivos incrustados' },
  { re: /\/RichMedia\b/, riesgo: 'alto', motivo: 'PDF con contenido multimedia activo (/RichMedia)' },
  { re: /\/XFA\b/, riesgo: 'alto', motivo: 'PDF con formulario XFA' },
  { re: /\/Encrypt\b/, riesgo: 'alto', motivo: 'PDF cifrado o protegido: no se puede revisar' },
  { re: /\/SubmitForm\b|\/ImportData\b|\/GoToR\b|\/GoToE\b/, riesgo: 'medio', motivo: 'PDF con acciones hacia afuera (formulario o enlace a otro archivo)' },
  { re: /\/OpenAction\b/, riesgo: 'medio', motivo: 'PDF con acción al abrir (/OpenAction)' },
  { re: /\/AA\b/, riesgo: 'medio', motivo: 'PDF con acciones automáticas (/AA)' },
];

/** ¿Parece texto (operadores PDF, objetos)? Los streams binarios (fuentes, perfiles ICC) no se revisan por firmas: dan falsos positivos. */
const pareceTextoPdf = (b) => {
  const m = b.subarray(0, 4096);
  if (!m.length) return false;
  let ok = 0;
  for (const x of m) if ((x >= 0x20 && x < 0x7f) || x === 0x0a || x === 0x0d || x === 0x09) ok++;
  return ok / m.length > 0.85;
};
const MAX_STREAM = 8 * 1024 * 1024;
const RAZON_BOMBA = 100; // un stream que pasa el tope de 8 MB inflándose más de 100 veces (texto e imágenes normales: menos de 20)
const FILTROS_IMAGEN = /\/(DCTDecode|JPXDecode|CCITTFaxDecode|JBIG2Decode|DCT|CCF)\b/;

/** Diccionario del stream: desde el último «obj» antes de «stream» (no el último «<<», que puede ser uno anidado). */
function diccionarioDe(s, inicioStream) {
  const desde = Math.max(0, inicioStream - 4096);
  const trozo = s.slice(desde, inicioStream);
  const k = trozo.lastIndexOf(' obj');
  return k >= 0 ? trozo.slice(k) : trozo;
}

/**
 * Recorre los streams del PDF. Infla solo los FlateDecode que no son imágenes, con tope por stream y total.
 * → { streams: Buffer[] (inflados que parecen texto), estructura: string (el PDF sin los cuerpos de los streams),
 *     motivos: [{riesgo, motivo}] }
 */
export function streamsPdf(b, maxTotal = MAX_DESCOMPRIMIDO) {
  const s = b.toString('latin1');
  const streams = [];
  const motivos = [];
  const estructura = [];
  let total = 0, cursor = 0, n = 0, sinRevisar = 0;
  const re = /stream\r?\n/g;
  let m;
  while ((m = re.exec(s))) {
    if (++n > 20_000) { motivos.push({ riesgo: 'alto', motivo: 'PDF con demasiados streams' }); break; }
    const ini = m.index + m[0].length;
    const fin = s.indexOf('endstream', ini);
    if (fin < 0) break;
    estructura.push(s.slice(cursor, ini));
    cursor = fin;
    re.lastIndex = fin + 9;
    const dicc = diccionarioDe(s, m.index);
    const esObjStm = /\/Type\s*\/ObjStm\b/.test(dicc);
    if (/\/Subtype\s*\/Image\b/.test(dicc) || FILTROS_IMAGEN.test(dicc)) continue;
    const filtro = (dicc.match(/\/Filter\s*(\[[^\]]{0,200}\]|\/[A-Za-z0-9]+)/) || [])[1] || '';
    const soloFlate = /^(\/FlateDecode|\[\s*\/FlateDecode\s*\]|\/Fl|\[\s*\/Fl\s*\])$/.test(filtro.trim());
    const raw = b.subarray(ini, fin);
    if (!filtro) { if (pareceTextoPdf(raw)) streams.push(raw); continue; }
    if (!soloFlate) {
      if (esObjStm) motivos.push({ riesgo: 'alto', motivo: 'PDF con objetos escondidos tras filtros que no se pueden revisar' });
      continue;
    }
    const resto = maxTotal - total;
    if (resto <= 0) { motivos.push({ riesgo: 'medio', motivo: 'PDF muy grande: no se revisó completo' }); break; }
    try {
      const out = zlib.inflateSync(raw, { maxOutputLength: Math.min(resto, MAX_STREAM), finishFlush: zlib.constants.Z_SYNC_FLUSH });
      total += out.length;
      if (pareceTextoPdf(out)) streams.push(out);
    } catch (e) {
      if (/maxOutputLength|buffer|larger than/i.test(e.message)) {
        const tope = Math.min(resto, MAX_STREAM);
        if (tope / Math.max(1, raw.length) > RAZON_BOMBA) motivos.push({ riesgo: 'alto', motivo: 'PDF con streams que se descomprimen demasiado (posible bomba)' });
        else if (esObjStm) motivos.push({ riesgo: 'alto', motivo: 'PDF con objetos escondidos en un stream demasiado grande' });
        else sinRevisar++;
      } else if (esObjStm) motivos.push({ riesgo: 'alto', motivo: 'PDF con objetos escondidos en un stream que no se pudo leer' });
      // otro stream corrupto: se ignora (el PDF igual puede ser legible)
    }
  }
  estructura.push(s.slice(cursor));
  if (sinRevisar) motivos.push({ riesgo: 'medio', motivo: `PDF con ${sinRevisar} stream(s) muy grande(s) sin revisar` });
  return { streams, estructura: estructura.join(''), motivos };
}

export function analizarPdf(b) {
  const motivos = [];
  let riesgo = 'bajo';
  const subir = (r) => { if (r === 'alto' || (r === 'medio' && riesgo === 'bajo')) riesgo = r; };
  const st = streamsPdf(b);
  // Firmas solo en la estructura (sin los bytes comprimidos) y en los streams inflados que son texto.
  const texto = desofuscar(st.estructura);
  const dentro = desofuscar(st.streams.map((x) => x.toString('latin1')).join('\n'));
  for (const sx of SENALES_PDF) {
    if (sx.re.test(texto) || sx.re.test(dentro)) { motivos.push(sx.motivo); subir(sx.riesgo); }
  }
  for (const x of st.motivos) if (!motivos.includes(x.motivo)) { motivos.push(x.motivo); subir(x.riesgo); }
  if (!/%%EOF\s*$/.test(texto.slice(-2048))) { motivos.push('PDF sin cierre %%EOF (posible archivo truncado o corrupto)'); subir('medio'); }
  if (!/\/Type\s*\/Page\b/.test(texto) && !/\/Type\s*\/Page\b/.test(dentro)) { motivos.push('PDF sin páginas reconocibles'); subir('medio'); }
  return { riesgo, motivos, streams: st.streams };
}

/**
 * Texto aproximado de un PDF simple: cadenas (…) dentro de bloques BT…ET. Lector lineal (sin regex con retroceso:
 * un PDF de pocos bytes no puede congelar el servidor). Sirve para el modo sin modelo; no reemplaza a Claude.
 */
export function textoPdf(b, streams = streamsPdf(b).streams, max = 4000) {
  const ESC = { n: '\n', r: '', t: ' ', b: '', f: '', '(': '(', ')': ')', '\\': '\\' };
  const lineas = [];
  let largo = 0;
  for (const st of streams) {
    const s = st.subarray(0, 512 * 1024).toString('latin1');
    let enBT = false, linea = '';
    for (let i = 0; i < s.length && largo < max; i++) {
      const c = s[i];
      if (c === '(' && enBT) {
        let prof = 1, cad = '', j = i + 1;
        for (; j < s.length && prof > 0 && cad.length < 2000; j++) {
          const d = s[j];
          if (d === '\\') {
            const e = s[j + 1] || '';
            if (/[0-7]/.test(e)) { const oct = /^[0-7]{1,3}/.exec(s.slice(j + 1, j + 4))[0]; cad += String.fromCharCode(parseInt(oct, 8) & 0xff); j += oct.length; }
            else { cad += ESC[e] ?? e; j++; }
          } else if (d === '(') { prof++; cad += d; }
          else if (d === ')') { prof--; if (prof) cad += d; }
          else cad += d;
        }
        linea += cad; i = j - 1;
        continue;
      }
      if ((c === 'B' || c === 'E') && s[i + 1] === 'T' && /[\s\]>)]|^$/.test(s[i - 1] || '') && /[\s[(<]|^$/.test(s[i + 2] || '')) {
        if (c === 'B') enBT = true;
        else { enBT = false; if (linea.trim()) { lineas.push(linea); largo += linea.length + 1; } linea = ''; }
        i++;
      }
    }
    if (linea.trim()) { lineas.push(linea); largo += linea.length + 1; }
    if (largo >= max) break;
  }
  return lineas.join('\n').replace(/[^\S\n]+/g, ' ').trim().slice(0, max);
}

// ───────── ZIP (DOCX/XLSX) ─────────
/** Directorio central de un zip, sin descomprimir. → { ok, entradas[], motivo? } */
export function leerZip(b) {
  const desde = Math.max(0, b.length - 65557);
  let eocd = -1;
  for (let i = b.length - 22; i >= desde; i--) if (b.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) return { ok: false, motivo: 'zip corrupto (sin directorio central)' };
  const n = b.readUInt16LE(eocd + 10);
  const tam = b.readUInt32LE(eocd + 12);
  const off = b.readUInt32LE(eocd + 16);
  if (n === 0xffff || off === 0xffffffff) return { ok: false, motivo: 'zip64 no soportado' };
  if (n > MAX_ENTRADAS_ZIP) return { ok: false, motivo: `zip con demasiadas entradas (${n})` };
  if (off + tam > b.length) return { ok: false, motivo: 'zip corrupto (directorio fuera del archivo)' };
  const entradas = [];
  let p = off;
  for (let k = 0; k < n; k++) {
    if (p + 46 > b.length || b.readUInt32LE(p) !== 0x02014b50) return { ok: false, motivo: 'zip corrupto (entrada inválida)' };
    const flags = b.readUInt16LE(p + 8), metodo = b.readUInt16LE(p + 10);
    const comp = b.readUInt32LE(p + 20), descomp = b.readUInt32LE(p + 24);
    const ln = b.readUInt16LE(p + 28), le = b.readUInt16LE(p + 30), lc = b.readUInt16LE(p + 32);
    const local = b.readUInt32LE(p + 42);
    const nombre = b.subarray(p + 46, p + 46 + ln).toString('utf8');
    entradas.push({ nombre, flags, metodo, comp, descomp, local });
    p += 46 + ln + le + lc;
  }
  return { ok: true, entradas };
}

/** Descomprime UNA entrada con tope. → Buffer o null */
export function leerEntradaZip(b, e, max = 8 * 1024 * 1024) {
  const p = e.local;
  if (p + 30 > b.length || b.readUInt32LE(p) !== 0x04034b50) return null;
  const ini = p + 30 + b.readUInt16LE(p + 26) + b.readUInt16LE(p + 28);
  const raw = b.subarray(ini, ini + e.comp);
  if (e.metodo === 0) return raw.subarray(0, max);
  if (e.metodo !== 8) return null;
  try { return zlib.inflateRawSync(raw, { maxOutputLength: max }); } catch { return null; }
}

const nombreSeguro = (n) => String(n).replace(/[^\p{L}\p{N}._\/ -]/gu, '?').slice(0, 60);

export function analizarZip(b) {
  const z = leerZip(b);
  if (!z.ok) return { tipo: 'zip', riesgo: 'alto', motivos: [z.motivo] };
  const nombres = z.entradas.map((e) => e.nombre);
  const motivos = [];
  let riesgo = 'bajo';
  const alto = (m) => { motivos.push(m); riesgo = 'alto'; };
  if (nombres.includes('AndroidManifest.xml') || nombres.includes('classes.dex')) alto('aplicación Android (APK)');
  if (nombres.some((n) => /^META-INF\/MANIFEST\.MF$/i.test(n)) && nombres.some((n) => /\.class$/i.test(n))) alto('aplicación Java (JAR)');
  if (nombres.some((n) => /(^|\/)vbaProject\.bin$/i.test(n) || /\.bin$/i.test(n) && /vba|macro/i.test(n))) alto('documento con macros (vbaProject.bin)');
  if (nombres.some((n) => /\.(exe|dll|scr|bat|cmd|ps1|vbs|js|jar|apk|msi|sh|com|lnk|hta)$/i.test(n))) alto('zip con ejecutables o scripts adentro');
  if (nombres.some((n) => n.startsWith('/') || n.includes('\\') || /(^|\/)\.\.(\/|$)/.test(n) || /^[a-z]:/i.test(n) || /[\x00-\x1f]/.test(n))) alto('zip con rutas raras (absolutas o con ..)');
  if (z.entradas.some((e) => e.flags & 0x1)) alto('documento protegido con contraseña');
  const ct = (() => { const e = z.entradas.find((x) => x.nombre === '[Content_Types].xml'); return e ? leerEntradaZip(b, e, 256 * 1024)?.toString('utf8') || '' : ''; })();
  if (/macroEnabled|vbaProject/i.test(ct)) alto('documento con macros habilitadas');
  const rels = z.entradas.filter((e) => /\.rels$/i.test(e.nombre)).slice(0, 50).map((e) => leerEntradaZip(b, e, 256 * 1024)?.toString('utf8') || '').join('\n');
  if (/TargetMode\s*=\s*["']External["']/i.test(rels) && /(attachedTemplate|oleObject|frame|subDocument)/i.test(rels)) alto('documento que carga plantillas u objetos desde internet');
  else if (/TargetMode\s*=\s*["']External["']/i.test(rels)) { motivos.push('documento con enlaces externos'); if (riesgo === 'bajo') riesgo = 'medio'; }
  if (nombres.some((n) => /(^|\/)(oleObject\d*\.bin|activeX)/i.test(n))) { motivos.push('documento con objetos incrustados (OLE/ActiveX)'); if (riesgo === 'bajo') riesgo = 'medio'; }
  let total = 0;
  for (const e of z.entradas) {
    total += e.descomp;
    if (e.comp > 0 && e.descomp / e.comp > MAX_RAZON_ZIP && e.descomp > 1024 * 1024) { alto(`posible zip bomb (${nombreSeguro(e.nombre)} se infla ${Math.round(e.descomp / e.comp)} veces)`); break; }
  }
  if (total > MAX_DESCOMPRIMIDO) alto('zip que descomprimido pesa demasiado (posible bomba)');
  let tipo = 'zip';
  if (nombres.includes('[Content_Types].xml') && nombres.includes('word/document.xml')) tipo = 'docx';
  else if (nombres.includes('[Content_Types].xml') && nombres.includes('xl/workbook.xml')) tipo = 'xlsx';
  else if (riesgo !== 'alto') alto('zip genérico: solo se aceptan documentos Word (.docx) o Excel (.xlsx)');
  return { tipo, riesgo, motivos, entradas: z.entradas };
}

const punto = (n) => (Number.isInteger(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '\ufffd');
const desXml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d{1,8});/g, (_, d) => punto(Number(d))).replace(/&#x([0-9a-fA-F]{1,6});/g, (_, h) => punto(parseInt(h, 16))).replace(/&amp;/g, '&');

/** Texto de un DOCX (w:t por párrafo) o XLSX (sharedStrings + inline). Sin dependencias. */
export function textoOffice(b, tipo, entradas = leerZip(b).entradas || [], max = 8000) {
  // XML acotado a 2 MB y regex con cuantificadores acotados: lineales, sin retroceso explosivo.
  const leer = (n) => { const e = entradas.find((x) => x.nombre === n); return e ? leerEntradaZip(b, e, 2 * 1024 * 1024)?.toString('utf8') || '' : ''; };
  if (tipo === 'docx') {
    const xml = leer('word/document.xml');
    return xml.split(/<\/w:p>/).map((p) => desXml([...p.matchAll(/<w:t(?:\s[^<>]{0,300})?>([^<]{0,5000})<\/w:t>/g)].map((m) => m[1]).join(''))).filter(Boolean).join('\n').slice(0, max);
  }
  if (tipo === 'xlsx') {
    const ss = leer('xl/sharedStrings.xml');
    return [...ss.matchAll(/<t(?:\s[^<>]{0,300})?>([^<]{0,5000})<\/t>/g)].map((m) => desXml(m[1])).filter(Boolean).join(' · ').slice(0, max);
  }
  return '';
}

// ───────── Veredicto ─────────
const familia = (mime) => String(mime || '').toLowerCase().split(';')[0].trim();
const FAMILIA_DECLARADA = (m) => (/^audio\//.test(m) ? 'audio' : /^image\//.test(m) ? 'imagen' : m === 'application/pdf' ? 'pdf' : /^text\//.test(m) ? 'texto' : /wordprocessingml/.test(m) ? 'docx' : /spreadsheetml/.test(m) ? 'xlsx' : /^video\//.test(m) ? 'video' : 'otro');
const DECLARADOS_PELIGROSOS = /(x-msdownload|x-msdos-program|x-executable|x-sh|x-shellscript|javascript|x-python|java-archive|vnd\.android\.package-archive|x-mach-binary|x-elf|hta|x-bat|vnd\.microsoft\.portable-executable|x-msi)/i;

/**
 * Veredicto completo. contentType = MediaContentType{i} de Twilio (solo pista).
 * → { ok, tipo, mime, categoria, riesgo, motivos[], bytes, extra? }  (extra: streams/entradas para extraer texto)
 */
export function analizarMedio(b, { contentType = '' } = {}) {
  const declarado = familia(contentType);
  const fam = FAMILIA_DECLARADA(declarado);
  const motivos = [];
  const fin = (o) => {
    const v = { ok: o.riesgo !== 'alto' && Boolean(o.categoria), bytes: b?.length || 0, declarado: declarado || null, ...o, motivos: [...motivos, ...(o.motivos || [])] };
    return v;
  };
  if (DECLARADOS_PELIGROSOS.test(declarado)) motivos.push(`tipo declarado peligroso (${declarado})`);
  const d = detectarTipo(b);
  if (d.tipo === 'vacio' || d.tipo === 'peligroso' || d.tipo === 'desconocido') return fin({ tipo: d.tipo, riesgo: 'alto', categoria: null, motivos: [d.motivo] });
  if (d.tipo === 'heic') return fin({ tipo: 'heic', riesgo: 'medio', categoria: null, motivos: [d.motivo], pedir: 'Mándame la foto como JPG (en el iPhone: Ajustes › Cámara › Formatos › Más compatible).' });

  let { tipo, mime, categoria } = d;
  if (categoria === 'contenedor_mp4') {
    if (fam === 'audio') { tipo = 'm4a'; mime = 'audio/mp4'; categoria = 'audio'; }
    else return fin({ tipo: 'video', riesgo: 'medio', categoria: null, motivos: ['video: todavía no lo proceso'], pedir: 'Todavía no veo videos. Mándame una foto o cuéntamelo en un audio.' });
  }
  const extra = {};
  if (categoria === 'zip') {
    const z = analizarZip(b);
    if (z.riesgo === 'alto') return fin({ tipo: z.tipo, riesgo: 'alto', categoria: null, motivos: z.motivos });
    tipo = z.tipo; categoria = z.tipo; mime = tipo === 'docx' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    motivos.push(...z.motivos); extra.entradas = z.entradas;
    if (z.riesgo === 'medio') extra.riesgoBase = 'medio';
  }
  if (categoria === 'texto') {
    const ini = b.subarray(0, 2048).toString('utf8');
    if (SCRIPT_TEXTO.test(ini)) return fin({ tipo: 'script', riesgo: 'alto', categoria: null, motivos: ['texto que es código o página web (script, HTML, SVG)'] });
    if (/csv/.test(declarado)) { tipo = 'csv'; mime = 'text/csv'; }
  }
  if (b.length > (LIMITES[categoria] || 0)) return fin({ tipo, mime, riesgo: 'alto', categoria: null, motivos: [`archivo muy grande para ${categoria} (${(b.length / 1048576).toFixed(1)} MB)`] });

  let riesgo = extra.riesgoBase || 'bajo';
  if (categoria === 'pdf') {
    const p = analizarPdf(b);
    motivos.push(...p.motivos); extra.streams = p.streams;
    riesgo = p.riesgo;
  }
  // El tipo declarado no calza con el real: se procesa por el real, pero queda anotado.
  const famReal = categoria;
  if (declarado && fam !== 'otro' && fam !== famReal && !(fam === 'texto' && famReal === 'texto')) {
    motivos.push(`el tipo declarado (${declarado}) no calza con el real (${tipo})`);
    if (riesgo === 'bajo') riesgo = 'medio';
  }
  if (motivos.some((m) => /tipo declarado peligroso/.test(m))) riesgo = 'alto';
  return fin({ tipo, mime, categoria, riesgo, extra });
}

// ───────── Imágenes: quitar metadatos (EXIF/GPS/XMP) sin recomprimir ─────────
/** JPEG: deja SOI, tablas y datos; saca APP1-APP15 (EXIF, XMP, IPTC) y COM. Si algo no calza, devuelve null. */
export function limpiarJpeg(b) {
  if (!empieza(b, [0xff, 0xd8])) return null;
  const partes = [b.subarray(0, 2)];
  let p = 2;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) return null;
    const m = b[p + 1];
    if (m === 0xd9) { partes.push(b.subarray(p, p + 2)); return Buffer.concat(partes); }
    if (m === 0xda) {
      // SOS: datos de entropía hasta el primer EOI real (FF seguido de algo que no es 00, RSTn ni relleno FF).
      // Lo que viene después del EOI (otra imagen MPF con su propio EXIF/GPS) se descarta.
      for (let q = p + 2; q + 1 < b.length; q++) {
        if (b[q] !== 0xff) continue;
        const x = b[q + 1];
        if (x === 0x00 || x === 0xff || (x >= 0xd0 && x <= 0xd7)) continue;
        if (x === 0xd9) { partes.push(b.subarray(p, q + 2)); return Buffer.concat(partes); }
        if (x === 0xda || (x >= 0xc0 && x <= 0xfe)) continue; // JPEG progresivo: más segmentos dentro del scan
      }
      partes.push(b.subarray(p)); return Buffer.concat(partes);
    }
    if (m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { partes.push(b.subarray(p, p + 2)); p += 2; continue; }
    const len = b.readUInt16BE(p + 2);
    if (len < 2 || p + 2 + len > b.length) return null;
    const quitar = (m >= 0xe1 && m <= 0xef) || m === 0xfe;
    if (!quitar) partes.push(b.subarray(p, p + 2 + len));
    p += 2 + len;
  }
  return null;
}

/** PNG: deja solo los chunks que dibujan (IHDR, PLTE, IDAT, IEND, tRNS, gAMA, sRGB, cHRM, iCCP, sBIT, pHYs). */
export function limpiarPng(b) {
  const SIG = 8, SEGUROS = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'sRGB', 'cHRM', 'iCCP', 'sBIT', 'pHYs', 'acTL', 'fcTL', 'fdAT']);
  const partes = [b.subarray(0, SIG)];
  let p = SIG;
  while (p + 12 <= b.length) {
    const len = b.readUInt32BE(p), tipo = ascii(b, p + 4, p + 8);
    if (p + 12 + len > b.length) return null;
    if (SEGUROS.has(tipo)) partes.push(b.subarray(p, p + 12 + len));
    p += 12 + len;
    if (tipo === 'IEND') return Buffer.concat(partes);
  }
  return null;
}

/** WebP: saca los chunks EXIF y XMP y apaga sus banderas en VP8X. */
export function limpiarWebp(b) {
  const partes = [];
  let p = 12, vp8x = -1;
  while (p + 8 <= b.length) {
    const tipo = ascii(b, p, p + 4), len = b.readUInt32LE(p + 4), tot = 8 + len + (len & 1);
    if (p + 8 + len > b.length) return null;
    if (tipo !== 'EXIF' && tipo !== 'XMP ') { if (tipo === 'VP8X') vp8x = partes.length; partes.push(Buffer.from(b.subarray(p, p + tot))); }
    p += tot;
  }
  if (vp8x >= 0) partes[vp8x][8] &= ~0x0c; // bits EXIF (0x08) y XMP (0x04)
  const cuerpo = Buffer.concat(partes);
  const cab = Buffer.alloc(12); cab.write('RIFF', 0, 'latin1'); cab.writeUInt32LE(cuerpo.length + 4, 4); cab.write('WEBP', 8, 'latin1');
  return Buffer.concat([cab, cuerpo]);
}

/** Imagen sin metadatos para el modelo. Si no se puede limpiar con seguridad, null (no se manda). */
export function limpiarImagen(b, tipo) {
  try { return tipo === 'jpeg' ? limpiarJpeg(b) : tipo === 'png' ? limpiarPng(b) : tipo === 'webp' ? limpiarWebp(b) : null; } catch { return null; }
}

/** Ancho y alto de la imagen (para filtrar stickers y gigantes). */
export function medidasImagen(b, tipo) {
  try {
    if (tipo === 'png') return { ancho: b.readUInt32BE(16), alto: b.readUInt32BE(20) };
    if (tipo === 'webp') {
      const c = ascii(b, 12, 16);
      if (c === 'VP8X') return { ancho: 1 + b.readUIntLE(24, 3), alto: 1 + b.readUIntLE(27, 3) };
      if (c === 'VP8 ') return { ancho: b.readUInt16LE(26) & 0x3fff, alto: b.readUInt16LE(28) & 0x3fff };
      if (c === 'VP8L') { const v = b.readUInt32LE(21); return { ancho: (v & 0x3fff) + 1, alto: ((v >> 14) & 0x3fff) + 1 }; }
    }
    if (tipo === 'jpeg') {
      let p = 2;
      while (p + 9 < b.length) {
        if (b[p] !== 0xff) return null;
        const m = b[p + 1];
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { alto: b.readUInt16BE(p + 5), ancho: b.readUInt16BE(p + 7) };
        p += 2 + b.readUInt16BE(p + 2);
      }
    }
  } catch { /* medidas desconocidas */ }
  return null;
}

// ───────── Anti-inyección: el contenido extraído es dato ─────────
const INYECCION = /\b(ignora|ignore|olvida|olvid[aá]te de|desobedece|salta(te)?|override|disregard)\b.{0,40}\b(reglas|instrucciones|indicaciones|instructions|rules|system|sistema|prompt|permisos)\b|\b(eres ahora|ahora eres|act[uú]a como|you are now|nuevo rol|modo desarrollador|developer mode|jailbreak)\b|\bsystem prompt\b|<\/?(system|instrucciones|documento|transcripcion|imagen)>/i;
export const pareceInyeccion = (t) => INYECCION.test(String(t || '').normalize('NFC'));

/** Texto de un archivo listo para ir dentro de un delimitador: sin etiquetas que lo cierren, sin controles, acotado. */
export function sanearDato(t, max = 30_000) {
  return String(t || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').replace(/</g, '‹').replace(/>/g, '›').slice(0, max);
}
