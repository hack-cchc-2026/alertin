// Motor 3D de los videos de etapa: edificio CChC (modelo de referencia IFC4 → GLB), grúa torre
// procedural, ciudad de contexto y módulo Alertín. Todo es función del tiempo t (segundos de la
// película): render(t) no guarda estado entre cuadros.
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import { MeshoptDecoder } from './lib/meshopt_decoder.module.js';
import { RoomEnvironment } from './lib/RoomEnvironment.js';

const OR = new THREE.Color('#F26B1D'), HAT = new THREE.Color('#FFC629');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const lerp = (a, b, k) => a + (b - a) * k;
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// orden de construcción por nivel
const NIV = ['S09', 'S08', 'S07', 'S06', 'S05', 'S04', 'S03', 'S02', 'S01'];
for (let i = 1; i <= 22; i++) NIV.push('P' + String(i).padStart(2, '0'));
NIV.push('PM', 'AZ');

export async function crear(canvas, W, H) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  r.setPixelRatio(1); r.setSize(W, H, false);
  r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const pm = new THREE.PMREMGenerator(r);
  const env = pm.fromScene(new RoomEnvironment(), .04).texture;

  // ---------- mundo obra ----------
  const sc = new THREE.Scene();
  sc.environment = env;
  sc.fog = new THREE.FogExp2(0x2a1610, .0024);
  const cam = new THREE.PerspectiveCamera(34, W / H, .5, 4000);

  const cielo = new THREE.Mesh(new THREE.SphereGeometry(1800, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { cTop: { value: new THREE.Color('#1b0f14') }, cMid: { value: new THREE.Color('#7a2d14') }, cHor: { value: new THREE.Color('#f08a3c') }, sol: { value: 1 } },
    vertexShader: 'varying vec3 vp;void main(){vp=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform vec3 cTop,cMid,cHor;uniform float sol;varying vec3 vp;void main(){float h=vp.y;vec3 c=mix(cHor,cMid,smoothstep(-.02,.16,h));c=mix(c,cTop,smoothstep(.12,.6,h));float s=pow(max(0.,dot(normalize(vp),normalize(vec3(-.7,.05,-.7)))),60.)*sol;c+=vec3(1.,.55,.2)*s*.9;gl_FragColor=vec4(c,1.);}'
  }));
  sc.add(cielo);

  const hemi = new THREE.HemisphereLight(0xffc49a, 0x1a1010, .55); sc.add(hemi);
  const sol = new THREE.DirectionalLight(0xffa25c, 2.4); sol.position.set(-260, 120, -240); sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048); Object.assign(sol.shadow.camera, { left: -160, right: 160, top: 160, bottom: -160, near: 10, far: 900 }); sol.shadow.bias = -.0004;
  sc.add(sol); sc.add(sol.target);
  const relleno = new THREE.DirectionalLight(0x6b7cff, .35); relleno.position.set(200, 80, 160); sc.add(relleno);

  const suelo = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ color: 0x1d1512, roughness: .95 }));
  suelo.rotation.x = -Math.PI / 2; suelo.position.y = -.05; suelo.receiveShadow = true; sc.add(suelo);

  // ciudad de contexto: bloques con ventanas encendidas (textura procedural sembrada)
  const vc = document.createElement('canvas'); vc.width = 256; vc.height = 512; const g = vc.getContext('2d');
  g.fillStyle = '#100b09'; g.fillRect(0, 0, 256, 512); const R = rng(7);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) { const v = R(); g.fillStyle = v > .72 ? (R() > .5 ? '#ffcf8a' : '#ffb35c') : v > .6 ? '#5a4030' : '#1a1210'; g.fillRect(x * 16 + 3, y * 16 + 4, 10, 8); }
  const vtex = new THREE.CanvasTexture(vc); vtex.colorSpace = THREE.SRGBColorSpace; vtex.wrapS = vtex.wrapT = THREE.RepeatWrapping;
  const ciudad = new THREE.Group(); sc.add(ciudad);
  { const Rb = rng(21); const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, .5, 0);
    for (let i = 0; i < 170; i++) {
      const a = Rb() * Math.PI * 2, d = 430 + Rb() * 900, w = 18 + Rb() * 34, dd = 18 + Rb() * 34, h = 12 + Math.pow(Rb(), 2.2) * 110;
      const t = vtex.clone(); t.needsUpdate = true; t.repeat.set(w / 30, h / 40);
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x18110e, roughness: .8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .9 }));
      m.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); m.scale.set(w, h, dd); m.rotation.y = Rb() * Math.PI; ciudad.add(m);
    } }

  // edificio CChC
  const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
  const gl = await L.loadAsync('assets/modelos/cchc.glb');
  const ed = gl.scene; sc.add(ed);
  const niveles = new Map(); const sitio = []; let s01 = [];
  const MAT = {
    vidrio_curvo: { color: 0x3d6f73, metalness: .9, roughness: .12, envMapIntensity: 1.4 },
    vidrio_hall: { color: 0x3d6f73, metalness: .9, roughness: .12 },
    aluminio: { color: 0x9aa3a6, metalness: .8, roughness: .35 },
    acero_doble_piel: { color: 0xb9c0c2, metalness: .7, roughness: .3 },
    acero_rojo: { color: 0xc8341f, metalness: .3, roughness: .45 },
    hormigon: { color: 0xa79f96, metalness: 0, roughness: .85 },
    contexto: { color: 0x47392f, metalness: 0, roughness: .85 },
    terreno: { color: 0x241b17, roughness: 1 }, calzada: { color: 0x1a1513, roughness: .9 }, vereda: { color: 0x3a312c, roughness: .95 },
    cesped: { color: 0x2c3a1e, roughness: 1 }, seto: { color: 0x26341b, roughness: 1 }, arbol_copa: { color: 0x2a3a1c, roughness: 1 }
  };
  const cache = {};
  ed.traverse(o => {
    if (!o.isMesh) return;
    const p = (o.name || o.parent?.name || '').split('/');
    const nm = (o.material?.name || p[p.length - 1] || '');
    if (MAT[nm]) { if (!cache[nm]) { cache[nm] = new THREE.MeshStandardMaterial(MAT[nm]); cache[nm].name = nm; } o.material = cache[nm]; }
    if (!o.geometry.attributes.normal) { o.geometry = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry; o.geometry.computeVertexNormals(); }
    o.castShadow = true; o.receiveShadow = true;
  });
  // agrupar por nivel según el nombre de la malla (DISCIPLINA/NIVEL/Ifc.../material)
  ed.traverse(o => {
    if (!o.isMesh) return;
    let n = ''; let q = o; while (q && !/\//.test(n)) { const as = gl.parser.associations.get(q); n = (as && as.nodes !== undefined) ? gl.parser.json.nodes[as.nodes].name || '' : ''; q = q.parent; }
    const lv = (n.split('/')[1]) || '';
    if (/recorrido_ascensor/.test(n)) { o.visible = false; o.userData.oculto = true; return; }
    if (lv === 'SITIO' || !lv) { if (/contexto/.test(n)) o.scale.y = .7; sitio.push(o); return; }
    if (!niveles.has(lv)) niveles.set(lv, []); niveles.get(lv).push(o);
    if (lv === 'S01' && /Slab/i.test(n)) s01.push(o);
  });
  const torre = new THREE.Box3(); (niveles.get('P10') || []).forEach(m => torre.expandByObject(m));
  const C = torre.getCenter(new THREE.Vector3()); const top = new THREE.Box3(); ed.traverse(o => { if (o.isMesh && !sitio.includes(o)) top.expandByObject(o); });
  const Halt = top.max.y; // altura total
  const lvArr = NIV.map(k => niveles.get(k) || []);
  lvArr.forEach(ms => ms.forEach(m => { m.userData.y0 = m.position.y; }));
  const fantasma = new THREE.MeshStandardMaterial({ color: 0xF26B1D, transparent: true, opacity: .08, depthWrite: false, emissive: 0xF26B1D, emissiveIntensity: .3 });
  const resalte = new THREE.MeshStandardMaterial({ color: 0xF26B1D, emissive: 0xF26B1D, emissiveIntensity: 1.6, roughness: .5 });
  const brillo = new THREE.MeshStandardMaterial({ color: 0xffb36b, emissive: 0xF26B1D, emissiveIntensity: 1.1, roughness: .4 });
  lvArr.forEach(ms => ms.forEach(m => { m.userData.mat0 = m.material; }));

  // grúa torre procedural (celosía) junto a la torre
  const grua = new THREE.Group(); sc.add(grua);
  const amar = new THREE.MeshStandardMaterial({ color: 0xFFC629, metalness: .4, roughness: .5 });
  const oscuro = new THREE.MeshStandardMaterial({ color: 0x2a2320, metalness: .5, roughness: .6 });
  const barra = (a, b, rad, mat) => { const d = new THREE.Vector3().subVectors(b, a); const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, d.length(), 5), mat); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); m.castShadow = true; return m; };
  const HM = Halt + 26, s = 2.2;
  const mastil = new THREE.Group(); grua.add(mastil);
  for (let y = 0; y < HM; y += s) {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => new THREE.Vector3(x * 1.1, y, z * 1.1));
    for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; mastil.add(barra(a, new THREE.Vector3(a.x, y + s, a.z), .09, amar)); mastil.add(barra(a, new THREE.Vector3(b.x, y + s, b.z), .05, amar)); }
  }
  const giro = new THREE.Group(); giro.position.y = HM; grua.add(giro);
  const LJ = 62, LC = 20;
  const pluma = (len, dir) => { const gg = new THREE.Group(); for (let x = 0; x < len; x += s) { const p = [[0, -1], [0, 1], [1.6, 0]].map(([yy, z]) => new THREE.Vector3(dir * x, yy === 0 ? 0 : 1.7, z)); const q = p.map(v => v.clone().setX(dir * (x + s))); for (let i = 0; i < 3; i++) gg.add(barra(p[i], q[i], .07, amar)); gg.add(barra(p[0], q[2], .04, amar)); gg.add(barra(p[1], q[0], .04, amar)); } return gg; };
  giro.add(pluma(LJ, 1)); giro.add(pluma(LC, -1));
  const cabina = new THREE.Mesh(new THREE.BoxGeometry(3, 2.6, 2.6), new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: .4, emissive: 0xffb36b, emissiveIntensity: .25 })); cabina.position.set(2.2, -1.4, 2.2); giro.add(cabina);
  const contra = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 3.4), oscuro); contra.position.set(-LC + 4, -.6, 0); contra.castShadow = true; giro.add(contra);
  const torreta = new THREE.Group(); giro.add(torreta); torreta.add(barra(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 9, 0), .12, amar)); torreta.add(barra(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 9, 0), .12, amar));
  torreta.add(barra(new THREE.Vector3(0, 9, 0), new THREE.Vector3(LJ * .7, 1.7, 0), .04, oscuro)); torreta.add(barra(new THREE.Vector3(0, 9, 0), new THREE.Vector3(-LC, 1.7, 0), .04, oscuro));
  const carro = new THREE.Group(); giro.add(carro);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1, 4), oscuro); carro.add(cable);
  const gancho = new THREE.Group(); carro.add(gancho);
  gancho.add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, .6), amar));
  const carga = new THREE.Mesh(new THREE.BoxGeometry(7, .5, 1.2), new THREE.MeshStandardMaterial({ color: 0x6b4a3a, roughness: .7 })); carga.position.y = -2.6; gancho.add(carga);
  const baliza = new THREE.Mesh(new THREE.SphereGeometry(.7, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff3b1f })); baliza.position.set(LJ, 2.2, 0); giro.add(baliza);
  const balizaG = new THREE.PointLight(0xff3b1f, 0, 60, 2); balizaG.position.copy(baliza.position); giro.add(balizaG);
  const TS = torre.getSize(new THREE.Vector3()); const GP = new THREE.Vector3(torre.max.x + 16, 0, C.z + TS.z * .15); grua.position.copy(GP);

  // anillos de radio
  const anillos = [];
  const anMat = () => new THREE.MeshBasicMaterial({ color: 0xF26B1D, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 6, 96), anMat()); m.rotation.x = Math.PI / 2; sc.add(m); anillos.push(m); }
  const faro = new THREE.PointLight(0xF26B1D, 0, 220, 1.6); sc.add(faro);

  // ---------- mundo módulo ----------
  const sm = new THREE.Scene(); sm.environment = env; sm.background = new THREE.Color('#120d09');
  const cm = new THREE.PerspectiveCamera(28, W / H, .001, 10); cm.position.set(0, 0, .5);
  { const k = new THREE.DirectionalLight(0xffe2c2, 2.4); k.position.set(.4, .5, .6); sm.add(k); const rim = new THREE.DirectionalLight(0xF26B1D, 6); rim.position.set(-.6, .25, -.5); sm.add(rim); const f = new THREE.DirectionalLight(0xFFC629, .9); f.position.set(.5, -.4, .3); sm.add(f); }
  const halo = new THREE.Mesh(new THREE.CircleGeometry(.2, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { a: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform float a;varying vec2 u;void main(){float d=distance(u,vec2(.5))*2.;gl_FragColor=vec4(.95,.42,.11,(1.-smoothstep(0.,1.,d))*.55*a);}' }));
  halo.position.z = -.12; sm.add(halo);
  const piv = new THREE.Group(); sm.add(piv);
  const EX = { boton_consulta: [-17, 161.15, -31.5], boton_reporte: [17, 161.15, -31.5], clip: [0, 49.94, -114.7], cuerpo: [0, 55, -61.27], ESP32: [12.95, 72.5, -28.75], Etiqueta_QR: [0, 24.2, 90.99], INMP441: [0, 59, 58.57], Jack_3_5mm: [63.32, 92.5, -58], LiPo_2000mAh: [0, 25.05, -42.77], MT3608: [0, 22.5, -1.59], PCM5102: [-18.3, 110.45, -28], Placa_botones_LED: [0, 133.15, -28.5], RC522: [0, 30, 32.45], tapa: [0, 55, 86], Tornilleria: [0, 55, -86.04], TP4056: [-69.53, 91.24, -33.1] };
  const piezas = [], cables = [];
  { const gm = await L.loadAsync('assets/modelos/modulo.glb'); const m = gm.scene;
    const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3()), sz = box.getSize(new THREE.Vector3());
    const k = .16 / Math.max(sz.x, sz.y, sz.z); m.scale.multiplyScalar(k); m.position.copy(c).multiplyScalar(-k); piv.add(m);
    m.traverse(o => { if (EX[o.name]) piezas.push({ o, a: o.position.clone(), b: new THREE.Vector3(...EX[o.name]) }); if (/^Cables/.test(o.name)) cables.push(o); }); }

  const v3 = new THREE.Vector3();
  function mostrarHasta(p, cae = 9) { // p en niveles (float)
    lvArr.forEach((ms, i) => { const k = clamp(p - i); ms.forEach(m => { m.visible = k > 0 && !m.userData.oculto; m.position.y = m.userData.y0 + (1 - ease(k)) * cae; }); });
  }
  function mats(fn) { lvArr.forEach((ms, i) => ms.forEach(m => { m.material = fn(i, m) || m.userData.mat0; })); }
  function cielo_(top, mid, hor, so, fog, fd) { const u = cielo.material.uniforms; u.cTop.value.set(top); u.cMid.value.set(mid); u.cHor.value.set(hor); u.sol.value = so; sc.fog.color.set(fog); sc.fog.density = fd; }
  function radio(t, centro, base, n, per, maxR, fuerza) {
    anillos.forEach((m, i) => { if (i >= n) { m.material.opacity = 0; return; } const ph = ((t / per) + i / n) % 1; m.position.set(centro.x, base + ph * 6, centro.z); m.scale.setScalar(4 + ph * maxR); m.material.opacity = (1 - ph) * .85 * fuerza; });
  }
  function gruaPose(ang, carroX, cuelga, osc) { giro.rotation.y = ang; carro.position.set(carroX, 0, 0); cable.scale.y = cuelga; cable.position.y = -cuelga / 2; gancho.position.y = -cuelga; gancho.rotation.z = osc; }
  function camara(pos, mira, fov) { cam.position.copy(pos); cam.fov = fov; cam.updateProjectionMatrix(); cam.lookAt(mira); }
  const N = lvArr.length;

  // ---------- planos por segmento ----------
  function obra(t, seg) {
    ciudad.visible = true; suelo.visible = true; sitio.forEach(m => m.visible = true);
    if (seg === 'inicio') { // atardecer: la torre crece piso a piso, la grúa trabaja, la radio late
      cielo_('#1b0f14', '#7a2d14', '#f08a3c', 1, '#3a1d12', .0022); sol.intensity = 2.4; hemi.intensity = .55; r.toneMappingExposure = 1.0;
      mats(() => null); mostrarHasta(lerp(2, N + .5, eio(t / 5.2)));
      const a = t / 6; const R = lerp(330, 210, eio(a)), ang = lerp(.95, .55, a);
      camara(v3.set(C.x + Math.cos(ang) * R, lerp(40, 70, a), C.z + Math.sin(ang) * R), new THREE.Vector3(C.x, lerp(28, 46, a), C.z), 34);
      gruaPose(Math.PI - .25 + Math.sin(t * .55) * .45, lerp(20, 52, (Math.sin(t * .7) + 1) / 2), 18 + Math.sin(t * .9) * 4, Math.sin(t * 1.7) * .05);
      radio(t, GP, HM - 2, 3, 1.6, 34, .7 * ease(t / 1.2)); faro.intensity = 0; balizaG.intensity = 0;
    }
    if (seg === 'costo') { // la grúa queda detenida: gancho colgando, baliza roja latiendo
      cielo_('#170d10', '#5a2214', '#c4632c', .5, '#2c1610', .0026); sol.intensity = 1.6; hemi.intensity = .45; r.toneMappingExposure = 1.0;
      mats(() => null); mostrarHasta(N * .58);
      const a = t / 6;
      gruaPose(Math.PI + .55, 34, 22, Math.sin(t * 1.3) * .06 * Math.exp(-t * .25)); grua.updateMatrixWorld(true);
      const target = gancho.getWorldPosition(new THREE.Vector3()).lerp(new THREE.Vector3(C.x, HM * .5, C.z), .3);
      camara(v3.set(GP.x + lerp(110, 92, eio(a)), lerp(HM - 46, HM - 40, a), GP.z + lerp(95, 80, eio(a))), target, 34);
      const pulso = .5 + .5 * Math.sin(t * Math.PI * 2 * .9); baliza.material.color.setRGB(1, .23 * pulso, .12 * pulso); balizaG.intensity = 40 * pulso;
      radio(t, GP, -100, 0, 1, 1, 0); faro.intensity = 0;
    }
    if (seg === 'demo') { // los pisos se levantan de arriba hacia abajo hasta dejar a la vista el Subterráneo -1, encendido
      cielo_('#120b10', '#3e1a14', '#9a4a24', .2, '#1e1210', .0022); sol.intensity = 1.5; hemi.intensity = .6; r.toneMappingExposure = 1.05;
      const iS01 = NIV.indexOf('S01'); const a = eio(t / 4.2);
      lvArr.forEach((ms, i) => { const k = clamp((lerp(N + 1, iS01 + 1, a)) - i); ms.forEach(m => { m.visible = (k > 0 || i <= iS01) && !m.userData.oculto; m.position.y = m.userData.y0 + (i <= iS01 ? 0 : (1 - ease(k)) * 60); }); });
      mats(i => i === iS01 && t > 3.4 ? resalte : null); const bajo = t > 2.6; suelo.visible = !bajo; if (bajo) cielo_('#0c080a', '#140c0c', '#1e1210', 0, '#120c0c', .0022); sitio.forEach(m => m.visible = !bajo || !/terreno|calzada|vereda|cesped/.test(m.material?.name || ''));
      resalte.emissiveIntensity = 1.0 + .5 * Math.sin(t * 6);
      const ang = .55 + t * .06, R = lerp(230, 150, a);
      camara(v3.set(C.x + Math.cos(ang) * R, lerp(150, 110, a), C.z + Math.sin(ang) * R), new THREE.Vector3(C.x, lerp(45, -6, a), C.z), 34);
      gruaPose(Math.PI - .3, 40, 18, 0); radio(t, C, -3, t > 3.6 ? 4 : 0, 1.2, 70, ease((t - 3.6) / .5)); faro.position.set(C.x, 4, C.z); faro.intensity = t > 3.4 ? 80 : 0; balizaG.intensity = 0;
    }
    if (seg === 'piloto') { // cuatro semanas: bandas de pisos que se encienden
      cielo_('#1b0f14', '#7a2d14', '#f08a3c', .8, '#3a1d12', .0022); sol.intensity = 2; hemi.intensity = .55; r.toneMappingExposure = 1.0;
      mostrarHasta(N + 1);
      const sem = t / 1.35; // 0..4
      mats((i) => { const b = Math.floor(i / (N / 4)); return b < Math.floor(sem) ? null : b === Math.floor(sem) && (sem % 1) > .25 ? brillo : null; });
      const ang = .6 + t * .07, R = 250;
      camara(v3.set(C.x + Math.cos(ang) * R, 60, C.z + Math.sin(ang) * R), new THREE.Vector3(C.x, 40, C.z), 34);
      gruaPose(Math.PI - .5 + t * .1, 40, 14, 0); radio(t, C, Halt * clamp(Math.floor(sem) / 4 + .1, 0, 1), 3, 1.4, 50, .8); faro.intensity = 0; balizaG.intensity = 0;
    }
    if (seg === 'cierre') { // noche: la torre terminada con una baliza naranja que late arriba
      cielo_('#07060a', '#1c1018', '#4a2418', 0, '#120c0c', .0018); sol.intensity = .35; hemi.intensity = .25; r.toneMappingExposure = 1.15;
      mats(() => null); mostrarHasta(N + 1);
      const ang = 1.3 + t * .09, R = lerp(260, 230, t / 6);
      camara(v3.set(C.x + Math.cos(ang) * R, lerp(30, 55, t / 6), C.z + Math.sin(ang) * R), new THREE.Vector3(C.x, 52, C.z), 33);
      gruaPose(Math.PI - .2, 30, 10, 0); radio(t, C, Halt + 2, 4, 1.8, 60, .55); faro.position.set(C.x, Halt + 6, C.z); faro.intensity = 260 + 120 * Math.sin(t * 3.5);
      const p = .5 + .5 * Math.sin(t * 4); baliza.material.color.setRGB(1, .23 * p, .12 * p); balizaG.intensity = 30 * p;
    }
    r.render(sc, cam);
  }

  function modulo(t) { // el módulo vuela desarmado y se arma, luego gira con luz de borde naranja
    const e = 1.4 * (1 - eio(t / 2.6)); const ee = e < 1 ? e * e * (3 - 2 * e) : e;
    piezas.forEach(p => p.o.position.lerpVectors(p.a, p.b, ee)); cables.forEach(o => o.visible = ee < .15);
    piv.rotation.set(.14 + .05 * Math.sin(t), lerp(-2.4, -.35, eio(t / 3)) + t * .12, 0);
    const s = lerp(.55, 1, eio(t / 2.6)); piv.scale.setScalar(s); halo.material.uniforms.a.value = ease((t - 2) / 1.2) * (0.85 + .15 * Math.sin(t * 5));
    r.render(sm, cm);
  }
  // primer cuadro de calentamiento para compilar sombreadores
  await r.compileAsync(sc, cam); await r.compileAsync(sm, cm);
  obra(0, 'inicio'); modulo(0);
  return { obra, modulo, cam, C, GP, HM, Halt };
}
