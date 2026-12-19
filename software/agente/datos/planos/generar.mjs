// Genera las láminas FICTICIAS de la obra A como SVG (fuente) a partir de obra-a.json.
//   node generar.mjs            → *.svg
//   El PNG (lo que se manda por WhatsApp: Twilio no acepta SVG) se genera en macOS con:
//   for f in *.svg; do qlmanage -t -s 1600 -o . "$f"; mv "$f.png" "${f%.svg}.png"; done
import fs from 'node:fs';
import path from 'node:path';

const obra = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'obras-ficticias', 'obra-a.json'), 'utf8'));
const W = 1600, H = 1600, X0 = 180, Y0 = 200, DX = 300, DY = 340; // ejes A-E (x) y 1-4 (y)
const ejesX = ['A', 'B', 'C', 'D', 'E'], ejesY = ['1', '2', '3', '4'];
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

function lamina(l) {
  const piso = Number(l.codigo.slice(2));
  const els = obra.elementos.filter((e) => e.lamina === l.codigo);
  const reemplazada = l.estado === 'reemplazada';
  const g = [];
  g.push(`<rect width="${W}" height="${H}" fill="#fbfaf6"/>`);
  g.push(`<rect x="20" y="20" width="${W - 40}" height="${H - 40}" fill="none" stroke="#1b2a3a" stroke-width="3"/>`);
  // grilla de ejes
  ejesX.forEach((e, i) => { const x = X0 + i * DX; g.push(`<line x1="${x}" y1="${Y0 - 50}" x2="${x}" y2="${Y0 + 3 * DY + 50}" stroke="#9aa5b1" stroke-dasharray="14 8" stroke-width="2"/><circle cx="${x}" cy="${Y0 - 75}" r="24" fill="#fff" stroke="#1b2a3a" stroke-width="2"/><text x="${x}" y="${Y0 - 66}" font-size="26" text-anchor="middle" font-family="Helvetica" font-weight="bold">${e}</text>`); });
  ejesY.forEach((e, j) => { const y = Y0 + j * DY; g.push(`<line x1="${X0 - 50}" y1="${y}" x2="${X0 + 4 * DX + 50}" y2="${y}" stroke="#9aa5b1" stroke-dasharray="14 8" stroke-width="2"/><circle cx="${X0 - 80}" cy="${y}" r="24" fill="#fff" stroke="#1b2a3a" stroke-width="2"/><text x="${X0 - 80}" y="${y + 9}" font-size="26" text-anchor="middle" font-family="Helvetica" font-weight="bold">${e}</text>`); });
  if (l.especialidad === 'estructura') {
    // losa
    g.push(`<rect x="${X0}" y="${Y0}" width="${4 * DX}" height="${3 * DY}" fill="#e8eef5" stroke="none"/>`);
    // columnas en todas las intersecciones
    ejesX.forEach((_, i) => ejesY.forEach((__, j) => g.push(`<rect x="${X0 + i * DX - 16}" y="${Y0 + j * DY - 16}" width="32" height="32" fill="#1b2a3a"/>`)));
    // vigas: eje B, C, D entre 2 y 3 (vertical), más perimetrales
    const vigas = els.filter((e) => e.clase === 'viga');
    for (const v of vigas) {
      const i = ejesX.indexOf(v.eje); if (i < 0) continue;
      const x = X0 + i * DX, y1 = Y0 + DY, y2 = Y0 + 2 * DY;
      const destacada = v.codigo === `V-B${piso}`;
      g.push(`<rect x="${x - 12}" y="${y1}" width="24" height="${DY}" fill="${destacada ? '#ff6a13' : '#5b6b7b'}"/>`);
      g.push(`<text x="${x + 26}" y="${y1 + DY / 2 - 18}" font-size="24" font-family="Helvetica" font-weight="bold" fill="${destacada ? '#c24a00' : '#1b2a3a'}">${esc(v.codigo)} ${esc(reemplazada && v.codigo === 'V-B8' ? '25x50' : v.seccion_cm)}</text>`);
      g.push(`<text x="${x + 26}" y="${y1 + DY / 2 + 12}" font-size="18" font-family="Helvetica" fill="#1b2a3a">${esc(v.armadura.split(';')[0])}</text>`);
      g.push(`<text x="${x + 26}" y="${y1 + DY / 2 + 36}" font-size="18" font-family="Helvetica" fill="#1b2a3a">${esc((v.armadura.split(';')[1] || '').trim())}</text>`);
    }
    const losa = els.find((e) => e.clase === 'losa');
    if (losa) g.push(`<text x="${X0 + 3 * DX + 30}" y="${Y0 + 2.6 * DY}" font-size="22" font-family="Helvetica" fill="#1b2a3a">${esc(losa.codigo)} e=15 · ${esc(losa.armadura)}</text>`);
  } else {
    // arquitectura: muros y shafts del eje C
    g.push(`<rect x="${X0}" y="${Y0}" width="${4 * DX}" height="${3 * DY}" fill="none" stroke="#1b2a3a" stroke-width="10"/>`);
    for (let i = 1; i < 4; i++) g.push(`<line x1="${X0 + i * DX}" y1="${Y0}" x2="${X0 + i * DX}" y2="${Y0 + DY}" stroke="#1b2a3a" stroke-width="6"/>`);
    g.push(`<line x1="${X0}" y1="${Y0 + 2 * DY}" x2="${X0 + 4 * DX}" y2="${Y0 + 2 * DY}" stroke="#1b2a3a" stroke-width="6"/>`);
    g.push(`<rect x="${X0 + 2 * DX - 40}" y="${Y0 + DY + 40}" width="80" height="80" fill="#ffd9c2" stroke="#c24a00" stroke-width="3"/><text x="${X0 + 2 * DX + 55}" y="${Y0 + DY + 90}" font-size="22" font-family="Helvetica" fill="#c24a00">Shafts eje C (RFI-021)</text>`);
    ['Depto 801', 'Depto 802', 'Depto 803', 'Depto 804'].forEach((d, i) => g.push(`<text x="${X0 + i * DX + 70}" y="${Y0 + DY / 2}" font-size="22" font-family="Helvetica">${d}</text>`));
    g.push(`<text x="${X0 + 40}" y="${Y0 + 1.5 * DY}" font-size="22" font-family="Helvetica">Pasillo común</text>`);
  }
  // cajetín
  const cx = 20, cy = H - 190, cw = W - 40;
  g.push(`<rect x="${cx}" y="${cy}" width="${cw}" height="170" fill="#1b2a3a"/>`);
  g.push(`<text x="${cx + 30}" y="${cy + 62}" font-size="52" font-family="Helvetica" font-weight="bold" fill="#fff">${esc(l.codigo)}  ·  rev. ${esc(l.revision)}</text>`);
  g.push(`<text x="${cx + 30}" y="${cy + 108}" font-size="30" font-family="Helvetica" fill="#fff">${esc(l.titulo)} · ${esc(obra.nombre)} (obra ficticia A)</text>`);
  g.push(`<text x="${cx + 30}" y="${cy + 148}" font-size="22" font-family="Helvetica" fill="#c9d3dd">${esc(l.especialidad)} · ${esc(l.estado.replace('_', ' '))} · ${esc(l.fecha)}</text>`);
  g.push(`<text x="${cx + cw - 30}" y="${cy + 62}" font-size="34" font-family="Helvetica" font-weight="bold" fill="#ff6a13" text-anchor="end">Alertín</text>`);
  g.push(`<text x="${cx + cw - 30}" y="${cy + 108}" font-size="22" font-family="Helvetica" fill="#fff" text-anchor="end">LÁMINA FICTICIA · Hack 2026 CChC</text>`);
  g.push(`<text x="${cx + cw - 30}" y="${cy + 148}" font-size="20" font-family="Helvetica" fill="#c9d3dd" text-anchor="end">Datos inventados: no usar para construir</text>`);
  if (reemplazada) g.push(`<g transform="rotate(-18 ${W / 2} ${H / 2 - 120})"><rect x="${W / 2 - 430}" y="${H / 2 - 210}" width="860" height="150" fill="none" stroke="#d11" stroke-width="10"/><text x="${W / 2}" y="${H / 2 - 110}" font-size="96" font-family="Helvetica" font-weight="bold" fill="#d11" text-anchor="middle">REEMPLAZADA</text></g>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${g.join('')}</svg>\n`;
}

for (const l of obra.laminas) {
  const f = path.join(import.meta.dirname, `${l.codigo}-rev${l.revision}.svg`);
  fs.writeFileSync(f, lamina(l));
  console.log('✔', path.basename(f));
}
