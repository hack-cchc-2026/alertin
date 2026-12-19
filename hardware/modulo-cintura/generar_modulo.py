# Alertín · módulo de cintura (versión RC522) · modelo 3D paramétrico
# Hack CChC 2026 (18-20 dic) · fuente: doc de Martín del 15-dic (equipo/fuentes/martin-materiales-y-armado-15dic.*)
#
# Uso (desde la raíz del repo):
#   /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup \
#       -P conocimiento/hardware/modulo-cintura/generar_modulo.py -- [--sin-render] [--muestras=96] [--solo=heroe,frente]
#
# Convenciones: se modela en milímetros (1 unidad = 1 mm), X a la derecha del usuario, la cara frontal mira a -Y,
# Z hacia arriba. Al final todo cuelga de un vacío con escala 0,001 para que el GLB y los renders queden en metros.
# Los STL se escriben en mm, desde las coordenadas locales, ya orientados para imprimir.

import bpy, bmesh, math, os, sys, json, struct, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

AQUI = os.path.dirname(os.path.abspath(__file__))
REPO = os.path.abspath(os.path.join(AQUI, '..', '..', '..'))
FUENTE = os.path.join(REPO, 'conocimiento', 'hardware', 'imprimir-hack', 'scripts', 'fuentes', 'Montserrat-Bold.ttf')
FUENTE_SEMI = os.path.join(REPO, 'conocimiento', 'hardware', 'imprimir-hack', 'scripts', 'fuentes', 'Montserrat-SemiBold.ttf')

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SIN_RENDER = '--sin-render' in argv
MUESTRAS = 96
SOLO = None
for a in argv:
    if a.startswith('--muestras='): MUESTRAS = int(a.split('=')[1])
    if a.startswith('--solo='): SOLO = a.split('=')[1].split(',')

# ============================================================== parámetros (mm)
P = dict(
    W=80.0, H=110.0, D=32.5,          # envolvente: la de la v5 de Martín (80 x 110 x 32,5)
    R=8.0,                            # radio de esquina en vista frontal (dibujo de Martín: rx 18 de 164 → 8,8)
    canto=1.6,                        # redondeo de los cantos frontal y trasero
    pared=2.2,
    y_corte=10.0,                     # la tapa (frente) va de y 0 a 10; el cuerpo de 10 a 32,5
    holgura=0.2,                      # holgura FDM por lado en encajes
    boss=(33.5, 6.5, 103.5),          # tornillos: x = ±33,5; z = 6,5 y 103,5
    boton_x=17.0, boton_y=19.5,
    led_y=(15.0, 24.0),               # naranjo adelante, azul atrás (en el dibujo el azul queda más arriba)
    jack=(18.0, 92.5),                # (y, z) en la pared derecha
    usb=(21.1, 66.0),                 # (y, z) en la pared izquierda
    mic_z=59.0,
    clip_ancho=42.0, clip_t=3.2, clip_luz=6.0,
)
W, H, D, PARED = P['W'], P['H'], P['D'], P['pared']
XI, ZI0, ZI1, YI0, YI1 = W / 2 - PARED, PARED, H - PARED, PARED, D - PARED   # cavidad interior
YC = P['y_corte']

# ============================================================== utilidades
def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def hex_lin(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c) + (1.0,)

MATS = {}
def mat(nombre, color, rough=0.5, metal=0.0, emis=0.0, coat=0.0, trans=0.0):
    if nombre in MATS: return MATS[nombre]
    m = bpy.data.materials.new(nombre); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hex_lin(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if coat: b.inputs['Coat Weight'].default_value = coat
    if trans:
        b.inputs['Transmission Weight'].default_value = trans
    if emis:
        b.inputs['Emission Color'].default_value = hex_lin(color)
        b.inputs['Emission Strength'].default_value = emis
    MATS[nombre] = m
    return m

def poner_mat(obj, m):
    obj.data.materials.clear(); obj.data.materials.append(m)

def nuevo_obj(nombre, bm):
    me = bpy.data.meshes.new(nombre); bm.to_mesh(me); bm.free()
    ob = bpy.data.objects.new(nombre, me); bpy.context.scene.collection.objects.link(ob)
    return ob

def _map(axis, u, v, a):
    if axis == 'y': return (u, a, v)
    if axis == 'z': return (u, v, a)
    return (a, u, v)            # axis x: u = y, v = z

def rr_pts(w, h, r, seg):
    r = min(r, w / 2, h / 2)
    pts = []
    for cx, cy, a0 in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(seg + 1):
            a = math.radians(a0 + 90 * i / seg)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    out = []
    for p in pts:
        if not out or (abs(p[0] - out[-1][0]) > 1e-6 or abs(p[1] - out[-1][1]) > 1e-6): out.append(p)
    if abs(out[0][0] - out[-1][0]) < 1e-6 and abs(out[0][1] - out[-1][1]) < 1e-6: out.pop()
    return out

def prisma_pts(nombre, axis, cu, cv, pts, a0, a1, m=None):
    bm = bmesh.new()
    b = [bm.verts.new(_map(axis, cu + u, cv + v, a0)) for u, v in pts]
    t = [bm.verts.new(_map(axis, cu + u, cv + v, a1)) for u, v in pts]
    n = len(pts)
    bm.faces.new(b[::-1]); bm.faces.new(t)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((b[i], b[j], t[j], t[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = nuevo_obj(nombre, bm)
    if m: poner_mat(ob, m)
    return ob

def rr(nombre, axis, cu, cv, w, h, r, a0, a1, seg=10, m=None):
    return prisma_pts(nombre, axis, cu, cv, rr_pts(w, h, r, seg), a0, a1, m)

def cil(nombre, axis, cu, cv, r, a0, a1, seg=32, m=None, rot=0.0):
    pts = [(r * math.cos(2 * math.pi * i / seg + rot), r * math.sin(2 * math.pi * i / seg + rot)) for i in range(seg)]
    return prisma_pts(nombre, axis, cu, cv, pts, a0, a1, m)

def caja(nombre, x0, x1, y0, y1, z0, z1, m=None, bisel=0.0):
    ob = prisma_pts(nombre, 'z', (x0 + x1) / 2, (y0 + y1) / 2,
                    [(-(x1 - x0) / 2, -(y1 - y0) / 2), ((x1 - x0) / 2, -(y1 - y0) / 2), ((x1 - x0) / 2, (y1 - y0) / 2), (-(x1 - x0) / 2, (y1 - y0) / 2)],
                    z0, z1, m)
    if bisel > 0: biselar(ob, bisel, 2)
    return ob

def biselar(ob, ancho, seg=2, angulo=40):
    md = ob.modifiers.new('bv', 'BEVEL'); md.width = ancho; md.segments = seg
    md.limit_method = 'ANGLE'; md.angle_limit = math.radians(angulo)
    aplicar(ob)

def aplicar(ob):
    bpy.context.view_layer.objects.active = ob
    for md in list(ob.modifiers):
        bpy.ops.object.modifier_apply(modifier=md.name)

def borrar(ob):
    me = ob.data if ob.type == 'MESH' else None
    bpy.data.objects.remove(ob, do_unlink=True)
    if me and me.users == 0: bpy.data.meshes.remove(me)

def booleano(ob, cortador, op='DIFFERENCE', conservar=False):
    md = ob.modifiers.new('b', 'BOOLEAN'); md.operation = op; md.solver = 'EXACT'; md.object = cortador
    md.use_self = cortador.name.startswith('t_')
    aplicar(ob)
    if not conservar: borrar(cortador)
    return ob

def restar(ob, *cs):
    for c in cs: booleano(ob, c, 'DIFFERENCE')
    return ob

def sumar(ob, *cs):
    for c in cs: booleano(ob, c, 'UNION')
    return ob

def unir(objs, nombre):
    objs = [o for o in objs if o]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active; ob.name = nombre; ob.data.name = nombre
    return ob

def girar(ob, eje, grados, pivote):
    M = Matrix.Translation(pivote) @ Matrix.Rotation(math.radians(grados), 4, eje) @ Matrix.Translation(-Vector(pivote))
    ob.data.transform(M)

def mover(ob, v):
    ob.data.transform(Matrix.Translation(v))

def texto(nombre, cuerpo, tam, x, z, y0, y1, fuente=FUENTE, m=None):
    """Texto en el plano XZ, legible desde el frente (-Y), extruido de y0 a y1, centrado en (x, z)."""
    cu = bpy.data.curves.new(nombre, 'FONT'); cu.body = cuerpo; cu.size = tam
    cu.font = bpy.data.fonts.load(fuente, check_existing=True)
    cu.align_x = 'CENTER'; cu.align_y = 'CENTER'; cu.resolution_u = 4
    cu.extrude = 0.5; cu.fill_mode = 'BOTH'
    ob = bpy.data.objects.new(nombre, cu); bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.view_layer.objects.active
    bm = bmesh.new(); bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, 0, 0.5))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free()
    # plano XY (z 0..1) → plano XZ: z_texto → -y
    ob.data.transform(Matrix.Rotation(math.radians(90), 4, 'X'))      # y→z, z→-y : ahora y va de -1 a 0
    ob.data.transform(Matrix.Translation((x, 0, z)))
    # escalar en y de [-1,0] a [y0,y1]
    for v in ob.data.vertices:
        t = v.co.y + 1.0
        v.co.y = y0 + t * (y1 - y0)
    if m: poner_mat(ob, m)
    return ob

def curva(nombre, puntos, r, m):
    cu = bpy.data.curves.new(nombre, 'CURVE'); cu.dimensions = '3D'
    cu.bevel_depth = r; cu.bevel_resolution = 2; cu.resolution_u = 10
    sp = cu.splines.new('BEZIER'); sp.bezier_points.add(len(puntos) - 1)
    for bp, p in zip(sp.bezier_points, puntos):
        bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    cu.use_fill_caps = True
    ob = bpy.data.objects.new(nombre, cu); bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.object.convert(target='MESH')
    ob = bpy.context.view_layer.objects.active
    poner_mat(ob, m)
    return ob

# ============================================================== materiales
def materiales():
    M = {}
    M['petg'] = mat('PETG grafito', '#3b4146', 0.46)
    M['petg_osc'] = mat('PETG grafito oscuro', '#2c3135', 0.5)
    M['boton'] = mat('PETG naranjo', '#e8711a', 0.38)
    M['puerto'] = mat('Puerto', '#1c1f22', 0.6)
    M['led_azul'] = mat('LED azul', '#4fb3e8', 0.15, emis=6.0, trans=0.3)
    M['led_naranjo'] = mat('LED naranjo', '#ffb066', 0.15, emis=0.6, trans=0.3)
    M['pcb_negro'] = mat('PCB negro', '#15181a', 0.45, coat=0.5)
    M['pcb_azul'] = mat('PCB azul', '#1f4fa3', 0.42, coat=0.5)
    M['pcb_morado'] = mat('PCB morado', '#4b2a7a', 0.42, coat=0.5)
    M['pcb_mic'] = mat('PCB micrófono', '#2a3a8c', 0.42, coat=0.5)
    M['perfo'] = mat('Placa perforada', '#c79a52', 0.6)
    M['metal'] = mat('Metal', '#c4c8cc', 0.25, metal=1.0)
    M['oro'] = mat('Dorado', '#d9b45a', 0.25, metal=1.0)
    M['laton'] = mat('Latón', '#c9a24a', 0.3, metal=1.0)
    M['acero'] = mat('Acero', '#9da2a8', 0.3, metal=1.0)
    M['negro'] = mat('Plástico negro', '#141414', 0.5)
    M['chip'] = mat('Chip', '#1b1b1d', 0.35)
    M['cobre'] = mat('Cobre', '#b87333', 0.35, metal=1.0)
    M['bateria'] = mat('LiPo', '#c9ccd2', 0.3, metal=0.6)
    M['etiqueta_bat'] = mat('Etiqueta batería', '#2a5db0', 0.5)
    M['kapton'] = mat('Kapton', '#e3a33b', 0.35, trans=0.2)
    M['espuma'] = mat('Espuma', '#2b2b2b', 0.95)
    M['cable_rojo'] = mat('Cable rojo', '#c62828', 0.55)
    M['cable_negro'] = mat('Cable negro', '#202020', 0.55)
    M['cable_azul'] = mat('Cable azul', '#1e6fd9', 0.55)
    M['cable_amarillo'] = mat('Cable amarillo', '#e6b422', 0.55)
    M['cable_verde'] = mat('Cable verde', '#2e9b4f', 0.55)
    M['cable_morado'] = mat('Cable morado', '#8a55c9', 0.55)
    M['cable_blanco'] = mat('Cable blanco', '#e8e8e8', 0.55)
    M['trimmer'] = mat('Trimmer', '#2459c9', 0.4)
    M['ferrita'] = mat('Ferrita', '#2b2b2d', 0.6)
    M['qr'] = mat_qr()
    M['rotulo'] = mat('Rótulo', '#aab1b8', 0.5)
    M['etiqueta'] = mat('Etiqueta render', '#f4efe8', 0.5, emis=1.0)
    M['linea'] = mat('Línea guía', '#e8711a', 0.5, emis=1.5)
    M['cinturon'] = mat('Cinturón', '#2a2620', 0.7)
    M['tela'] = mat('Tela', '#2e3a4a', 0.95)
    M['hebilla'] = mat('Hebilla', '#8a8f96', 0.3, metal=1.0)
    return M

def mat_qr():
    """Etiqueta 'QR obra': patrón de relleno con los tres buscadores (no es un QR válido: lo pega cada obra)."""
    n, px = 29, 10
    random.seed(7)
    g = [[random.random() < 0.5 for _ in range(n)] for _ in range(n)]
    def finder(ox, oy):
        for i in range(-1, 8):
            for j in range(-1, 8):
                x, y = ox + i, oy + j
                if 0 <= x < n and 0 <= y < n:
                    d = max(abs(i - 3), abs(j - 3))
                    g[y][x] = d in (0, 1, 3) if 0 <= i <= 6 and 0 <= j <= 6 else False
    finder(0, 0); finder(n - 7, 0); finder(0, n - 7)
    q = 3; S = (n + 2 * q) * px
    img = bpy.data.images.new('qr_obra', S, S, alpha=False)
    pix = [1.0] * (S * S * 4)
    for yy in range(S):
        for xx in range(S):
            cx, cy = xx // px - q, (S - 1 - yy) // px - q
            dark = 0 <= cx < n and 0 <= cy < n and g[cy][cx]
            k = (yy * S + xx) * 4
            v = 0.02 if dark else 0.92
            pix[k] = pix[k + 1] = pix[k + 2] = v
    img.pixels = pix; img.pack()
    m = bpy.data.materials.new('Etiqueta QR obra'); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; t.interpolation = 'Closest'
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.5
    return m

def textura_petg(m):
    """Líneas de capa de 0,2 mm (solo render; el GLB lleva el color plano)."""
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    mul = nt.nodes.new('ShaderNodeMath'); mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = 2 * math.pi / 0.2
    sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'
    bump = nt.nodes.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.06; bump.inputs['Distance'].default_value = 0.00002
    nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.4
    nt.links.new(tc.outputs['Object'], sep.inputs[0]); nt.links.new(sep.outputs['Z'], mul.inputs[0])
    nt.links.new(mul.outputs[0], sn.inputs[0]); nt.links.new(sn.outputs[0], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])

def textura_perfo(m):
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Object'], sep.inputs[0])
    def celda(ch):
        d = nt.nodes.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = 2.54
        f = nt.nodes.new('ShaderNodeMath'); f.operation = 'FRACT'
        s = nt.nodes.new('ShaderNodeMath'); s.operation = 'SUBTRACT'; s.inputs[1].default_value = 0.5
        nt.links.new(sep.outputs[ch], d.inputs[0]); nt.links.new(d.outputs[0], f.inputs[0]); nt.links.new(f.outputs[0], s.inputs[0])
        return s
    cx, cy = celda('X'), celda('Y')
    cmb = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(cx.outputs[0], cmb.inputs[0]); nt.links.new(cy.outputs[0], cmb.inputs[1])
    ln = nt.nodes.new('ShaderNodeVectorMath'); ln.operation = 'LENGTH'; nt.links.new(cmb.outputs[0], ln.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].position = 0.0; ramp.color_ramp.elements[0].color = (0.02, 0.015, 0.01, 1)
    e1 = ramp.color_ramp.elements[1]; e1.position = 0.16; e1.color = hex_lin('#b87333')
    e2 = ramp.color_ramp.elements.new(0.33); e2.color = hex_lin('#c79a52')
    nt.links.new(ln.outputs['Value'], ramp.inputs[0]); nt.links.new(ramp.outputs[0], b.inputs['Base Color'])

# ============================================================== carcasa
def carcasa(M):
    seg = 16
    # sólido exterior con cantos redondeados
    ext = rr('ext', 'y', 0, H / 2, W, H, P['R'], 0, D, seg)
    biselar(ext, P['canto'], 4, 40)
    cav = rr('cav', 'y', 0, H / 2, W - 2 * PARED, H - 2 * PARED, P['R'] - PARED, YI0, YI1, seg)
    restar(ext, cav)

    # --------------------------------------------- TAPA (frente)
    tapa = ext.copy(); tapa.data = ext.data.copy(); bpy.context.scene.collection.objects.link(tapa); tapa.name = 'tapa'
    restar(tapa, caja('c', -60, 60, YC - 0.05, 60, -10, 130))          # deja 0,05 mm de junta visible
    bx, bz0, bz1 = P['boss']
    jefes = [cil('boss', 'y', sx * bx, bz, 3.5, YI0 - 0.3, YC - 0.05, 32) for sx in (-1, 1) for bz in (bz0, bz1)]
    sumar(tapa, *jefes)
    # labio que entra en el cuerpo (encaje y sello), recortado alrededor de las columnas del cuerpo
    h = P['holgura']
    labio = rr('labio', 'y', 0, H / 2, W - 2 * PARED - 2 * h, H - 2 * PARED - 2 * h, P['R'] - PARED - h, YC - 0.3, YC + 2.0, seg)
    hueco = rr('lh', 'y', 0, H / 2, W - 2 * PARED - 2 * h - 2.0, H - 2 * PARED - 2 * h - 2.0, P['R'] - PARED - h - 1.0, YC - 1, YC + 3, seg)
    restar(labio, hueco)
    for sx in (-1, 1):
        for bz in (bz0, bz1):
            restar(labio, cil('lc', 'y', sx * bx, bz, 4.5 + 0.4, YC - 1, YC + 3, 32))
    sumar(tapa, labio)
    # bolsillo del micrófono (anillo)
    anillo = cil('mic_anillo', 'y', 0, P['mic_z'], 8.9, YI0 - 0.3, 5.6, 48)
    restar(anillo, cil('mic_in', 'y', 0, P['mic_z'], 7.3, YI0 + 0.0, 6.0, 48))
    restar(anillo, caja('mic_ranura', -3, 3, 0, 8, P['mic_z'] + 4, P['mic_z'] + 10))
    sumar(tapa, anillo)
    # guías en L para el RC522 (60 x 39) en las 4 esquinas
    rx0, rx1, rz0, rz1 = -30.0, 30.0, 10.5, 49.5
    guias = []
    for gx, sxg in ((rx0, -1), (rx1, 1)):
        for gz, szg in ((rz0, -1), (rz1, 1)):
            x_out0 = gx + sxg * h; x_out1 = gx + sxg * (h + 1.4)
            z_out0 = gz + szg * h; z_out1 = gz + szg * (h + 1.4)
            a = caja('ga', min(x_out0, x_out1), max(x_out0, x_out1), YI0 - 0.3, 6.0, min(gz, gz - szg * 6) , max(gz, gz - szg * 6))
            b = caja('gb', min(gx, gx - sxg * 6), max(gx, gx - sxg * 6), YI0 - 0.3, 6.0, min(z_out0, z_out1), max(z_out0, z_out1))
            a2 = caja('gc', min(x_out0, x_out1), max(x_out0, x_out1), YI0 - 0.3, 6.0, min(z_out0, z_out1), max(z_out0, z_out1))
            guias += [a, b, a2]
    sumar(tapa, *guias)
    # rebaje del panel frontal (el rectángulo interior del dibujo)
    restar(tapa, rr('panel', 'y', 0, H / 2, W - 13.6, H - 13.6, P['R'] - 3.1, -1, 0.6, seg))
    # micrófono: agujero de sonido Ø3 y avellanado Ø8,8
    restar(tapa, cil('mic_h', 'y', 0, P['mic_z'], 1.5, -1, YI0 + 1, 32), cil('mic_av', 'y', 0, P['mic_z'], 4.4, -1, 1.0, 48))
    # rótulos en bajo relieve (0,5 mm)
    restar(tapa, texto('t_alertin', 'ALERTÍN', 10.2, 0, 77.5, -1, 1.1))
    restar(tapa, texto('t_consulta', 'CONSULTA', 4.0, -P['boton_x'], 92.0, -1, 1.0))
    restar(tapa, texto('t_reporte', 'REPORTE', 4.0, P['boton_x'], 92.0, -1, 1.0))
    # bolsillo de la etiqueta QR obra (35 x 19,6, 0,5 mm) y zona NFC marcada (ranura de 0,6 mm)
    restar(tapa, rr('qr_bols', 'y', 0, 24.2, 35.0, 19.6, 1.5, -1, 1.1, 6))
    marco = rr('nfc_m', 'y', 0, 30.0, 56.0, 40.0, 5.0, -1, 1.0, 10)
    restar(marco, rr('nfc_mi', 'y', 0, 30.0, 54.8, 38.8, 4.4, -2, 2, 10))
    restar(tapa, marco)
    # ícono NFC (tres arcos) arriba a la derecha dentro del marco
    arcos = []
    for i, rad in enumerate((2.2, 4.0, 5.8)):
        a = cil('arco', 'y', 18.0, 41.0, rad + 0.45, -1, 1.0, 48); restar(a, cil('arco_i', 'y', 18.0, 41.0, rad - 0.45, -2, 2, 48))
        restar(a, caja('arco_c', 18.0 - 20, 18.0 + 0.6, -3, 3, 20, 60))           # solo la mitad derecha
        restar(a, caja('arco_c2', 10, 30, -3, 3, 41.0 + rad * 0.72, 60)); restar(a, caja('arco_c3', 10, 30, -3, 3, 20, 41.0 - rad * 0.72))
        arcos.append(a)
    restar(tapa, *arcos)
    restar(tapa, cil('nfc_p', 'y', 18.0, 41.0, 0.9, -1, 1.0, 24))
    # insertos térmicos M3 (Ø4,0 x 5,7) en los jefes de la tapa
    for sx in (-1, 1):
        for bz in (bz0, bz1):
            restar(tapa, cil('ins', 'y', sx * bx, bz, 2.0, YC - 5.7, YC + 3, 24))
    poner_mat(tapa, M['petg'])

    # --------------------------------------------- CUERPO
    cuerpo = ext; cuerpo.name = 'cuerpo'
    restar(cuerpo, caja('c', -60, 60, -10, YC + 0.05, -10, 130))
    cols = [cil('col', 'y', sx * bx, bz, 4.5, YC + 0.05, YI1 + 0.3, 40) for sx in (-1, 1) for bz in (bz0, bz1)]
    # repisa del cargador TP4056, apoyos de la placa perforada, apoyos de la ESP32, tuercas del clip
    repisa = caja('repisa', -XI - 0.3, -32.5, 12.6, 29.6, 60.6, 62.8)
    ap_iz = caja('ap_iz', -XI - 0.3, -35.3, 13.0, 27.0, 94.6, 97.0)
    ap_de = caja('ap_de', 35.3, XI + 0.3, 23.0, 29.6, 94.6, 97.0)
    esp_ap1 = caja('esp_ap1', 4.0, 22.0, 11.1, YI1 + 0.3, 50.0, 53.0)
    esp_ap2 = caja('esp_ap2', 4.0, 22.0, 11.1, YI1 + 0.3, 92.6, 95.6)
    tuercas = [cil('tb', 'y', sx * 8.0, 42.0, 4.5, 26.6, YI1 + 0.3, 40) for sx in (-1, 1)]
    sumar(cuerpo, *cols, repisa, ap_iz, ap_de, esp_ap1, esp_ap2, *tuercas)
    for sx in (-1, 1):
        for bz in (bz0, bz1):
            restar(cuerpo, cil('pas', 'y', sx * bx, bz, 1.7, YC - 1, 20.2, 24), cil('cb', 'y', sx * bx, bz, 3.3, 20.0, D + 1, 32))
    for sx in (-1, 1):
        restar(cuerpo, cil('hx', 'y', sx * 8.0, 42.0, 3.35, 26.0, 29.0, 6, rot=math.radians(30)),
               cil('hp', 'y', sx * 8.0, 42.0, 1.7, 26.0, D + 1, 24))
    # botones (20,6 x 12,6) y LED (Ø3,2) arriba
    for sx in (-1, 1):
        restar(cuerpo, rr('bh', 'z', sx * P['boton_x'], P['boton_y'], 20.6, 12.6, 2.3, ZI1 - 1, H + 1, 6))
    for ly in P['led_y']:
        restar(cuerpo, cil('lh', 'z', 0, ly, 1.6, ZI1 - 1, H + 1, 24))
    # jack 3,5 mm de panel (rosca M6 → Ø6,2) en la pared derecha
    jy, jz = P['jack']
    restar(cuerpo, cil('jh', 'x', jy, jz, 3.1, XI - 1, W / 2 + 1, 32))
    # USB-C de carga en la pared izquierda: ranura pasante 9,8 x 4,0 y rebaje exterior 13 x 7,2 (1 mm) para la funda del enchufe
    uy, uz = P['usb']
    restar(cuerpo, rr('usb', 'x', uy, uz, 9.8, 4.0, 1.9, -W / 2 - 1, -XI + 1, 8),
           rr('usb_r', 'x', uy, uz, 13.0, 7.2, 3.0, -W / 2 - 1, -W / 2 + 1.0, 8))
    poner_mat(cuerpo, M['petg'])
    return tapa, cuerpo

def botones(M):
    out = []
    for sx, nombre in ((-1, 'boton_consulta'), (1, 'boton_reporte')):
        bx, by = sx * P['boton_x'], P['boton_y']
        cuerpo = rr(nombre, 'z', bx, by, 20.0, 12.0, 2.0, 107.2, 117.0, 6)
        biselar(cuerpo, 1.2, 3, 40)
        ala = rr('ala', 'z', bx, by, 22.0, 14.0, 2.6, 104.7, 107.4, 6)
        sumar(cuerpo, ala)
        restar(cuerpo, cil('enc', 'z', bx, by, 1.9, 104.0, 105.9, 24))
        # marca táctil: CONSULTA con un punto en relieve, REPORTE con dos (se distinguen con guante)
        for k in ([0] if sx < 0 else [-3.0, 3.0]):
            p = cil('pt', 'z', bx + k, by, 1.2, 116.5, 117.6, 24); sumar(cuerpo, p)
        poner_mat(cuerpo, M['boton'])
        out.append(cuerpo)
    return out

def clip(M):
    t, luz, A = P['clip_t'], P['clip_luz'], P['clip_ancho']
    y0 = D                       # cara trasera de la caja
    yb1 = y0 + t                 # cara exterior de la base
    yl0 = yb1 + luz              # cara interior de la lengüeta
    yl1 = yl0 + t
    zt = 100.0                   # eje de la curva superior
    base = caja('clip', -A / 2, A / 2, y0, yb1, 25.0, zt)
    leng = caja('leng', -A / 2, A / 2, yl0, yl1, -5.9, zt)
    # medio anillo superior (curva en U)
    rc_i, rc_o, yc = luz / 2, luz / 2 + t, yb1 + luz / 2
    pts = []
    n = 24
    for i in range(n + 1):
        a = math.pi * i / n
        pts.append((yc - rc_o * math.cos(a), zt + rc_o * math.sin(a)))
    for i in range(n, -1, -1):
        a = math.pi * i / n
        pts.append((yc - rc_i * math.cos(a), zt + rc_i * math.sin(a)))
    arco = prisma_pts('arco', 'x', 0, 0, pts, -A / 2, A / 2)
    sumar(base, leng, arco)
    # labio de entrada abierto hacia afuera en la punta
    lab = caja('lab', -A / 2, A / 2, yl0, yl1, -5.9, 6.0); girar(lab, 'X', -14, (0, yl0, 6.0)); sumar(base, lab)
    # resalte que sujeta el cinturón
    sumar(base, cil('res', 'x', yl0, 22.0, 1.4, -A / 2 + 2, A / 2 - 2, 24))
    # dos patas abajo (dibujo de Martín): ranura central
    restar(base, caja('ranura', -11.7, 11.7, y0 - 1, yl1 + 6, -12, 3.0))
    # tornillos M3x8 avellanados a las tuercas del cuerpo + agujeros de acceso en la lengüeta
    for sx in (-1, 1):
        restar(base, cil('ch', 'y', sx * 8.0, 42.0, 1.7, y0 - 1, yb1 + 1, 24))
        av = bpy.data.meshes.new('av'); bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=32, radius1=1.7, radius2=3.3, depth=1.6)
        bm.to_mesh(av); bm.free(); ob = bpy.data.objects.new('av', av); bpy.context.scene.collection.objects.link(ob)
        ob.data.transform(Matrix.Rotation(math.radians(-90), 4, 'X')); ob.data.transform(Matrix.Translation((sx * 8.0, yb1 - 0.8 + 0.01, 42.0)))
        restar(base, ob)
        restar(base, cil('acc', 'y', sx * 8.0, 42.0, 3.8, yl0 - 1, yl1 + 3, 32))
    biselar(base, 0.6, 2, 50)
    poner_mat(base, M['petg_osc'])
    return base

# ============================================================== electrónica (medidas en MEDIDAS.md)
def esp32(M):
    x0, x1, z0, z1 = 1.5, 24.4, 50.0, 95.6           # 22,9 x 45,6 (medida de Martín), parada en columna
    yf = 6.0
    p = [caja('esp_pcb', x0, x1, yf + 3.1, yf + 4.7, z0, z1, M['pcb_negro'], 0.3)]
    xc = (x0 + x1) / 2
    # módulo WROOM (18 x 25,5 x 3,1) arriba, con su lata
    p.append(caja('wroom_pcb', xc - 9, xc + 9, yf + 2.3, yf + 3.1, z1 - 25.5, z1, M['pcb_negro']))
    p.append(caja('wroom_lata', xc - 8, xc + 8, yf + 0.0, yf + 2.3, z1 - 25.5 + 0.8, z1 - 7.5, M['metal'], 0.2))
    # USB-C de la placa abajo (queda adentro), chip USB, regulador, botones EN e IO0
    p.append(caja('esp_usb', xc - 4.47, xc + 4.47, yf - 0.2, yf + 3.1, z0 - 0.6, z0 + 6.8, M['metal'], 0.6))
    p.append(caja('esp_ch340', xc - 2.5, xc + 2.5, yf + 1.9, yf + 3.1, z0 + 10, z0 + 15, M['chip']))
    p.append(caja('esp_ams', xc - 3.3, xc + 3.3, yf + 1.5, yf + 3.1, z0 + 16.5, z0 + 20, M['chip']))
    for bxx in (x0 + 2.2, x1 - 5.2):
        p.append(caja('esp_bt', bxx, bxx + 3, yf + 1.6, yf + 3.1, z0 + 7.5, z0 + 11.5, M['metal']))
        p.append(caja('esp_bt2', bxx + 0.8, bxx + 2.2, yf + 1.0, yf + 1.6, z0 + 8.5, z0 + 10.5, M['negro']))
    # pines hacia atrás: 2 x 15, separación 20,32; con cables jumper (carcasa hembra 2,5 x 2,5 x 14)
    yb = yf + 4.7
    usados = {0: [1, 3, 4, 6, 7, 9, 10, 12], 1: [0, 2, 3, 5, 8, 9, 11, 13, 14]}
    for k, xr in enumerate((xc - 10.16, xc + 10.16)):
        zs = [z0 + 4.0 + 2.54 * i + 1.27 for i in range(15)]
        p.append(caja('hdr', xr - 1.27, xr + 1.27, yb, yb + 2.5, zs[0] - 1.27, zs[-1] + 1.27, M['negro']))
        for i, zz in enumerate(zs):
            if i in usados[k]:
                p.append(caja('dup', xr - 1.25, xr + 1.25, yb + 2.5, yb + 17.0, zz - 1.25, zz + 1.25, M['negro']))
            else:
                p.append(caja('pin', xr - 0.32, xr + 0.32, yb + 2.5, yb + 8.5, zz - 0.32, zz + 0.32, M['oro']))
    ob = unir(p, 'ESP32')
    return ob

def rc522(M):
    x0, x1, z0, z1 = -30.0, 30.0, 10.5, 49.5         # 60 x 39 (supuesto de la carcasa de Martín)
    y0 = YI0 + 0.05
    p = [caja('rc_pcb', x0, x1, y0, y0 + 1.6, z0, z1, M['pcb_azul'], 0.3)]
    yb = y0 + 1.6
    # antena (pista de cobre en espiral) en la mitad izquierda
    for i in range(3):
        o = 2.0 + i * 1.6
        ring = rr('ant', 'y', -10.0, (z0 + z1) / 2, 38.0 - 2 * o + 4, 37.0 - 2 * o + 2, 3.0, yb, yb + 0.08, 6)
        restar(ring, rr('ant_i', 'y', -10.0, (z0 + z1) / 2, 38.0 - 2 * o + 4 - 1.6, 37.0 - 2 * o + 2 - 1.6, 2.2, yb - 1, yb + 1, 6))
        poner_mat(ring, M['cobre']); p.append(ring)
    p.append(caja('rc_chip', 14.0, 19.0, yb, yb + 1.0, 26.0, 31.0, M['chip']))
    p.append(caja('rc_xtal', 15.0, 19.6, yb, yb + 3.5, 33.0, 44.0, M['metal'], 0.6))
    for (cx, cz) in ((12.0, 22.0), (12.0, 35.0), (21.5, 24.0), (21.5, 37.0), (10.0, 28.5)):
        p.append(caja('rc_c', cx, cx + 1.6, yb, yb + 0.8, cz, cz + 0.8, M['chip']))
    # 8 pines en el borde corto derecho, hacia atrás, con jumpers
    xr = 27.5
    zs = [(z0 + z1) / 2 + (i - 3.5) * 2.54 for i in range(8)]
    p.append(caja('rc_hdr', xr - 1.27, xr + 1.27, yb, yb + 2.5, zs[0] - 1.27, zs[-1] + 1.27, M['negro']))
    for i, zz in enumerate(zs):
        if i == 4:      # IRQ sin conectar
            p.append(caja('pin', xr - 0.32, xr + 0.32, yb + 2.5, yb + 8.5, zz - 0.32, zz + 0.32, M['oro']))
        else:
            p.append(caja('dup', xr - 1.25, xr + 1.25, yb + 2.5, yb + 17.0, zz - 1.25, zz + 1.25, M['negro']))
    return unir(p, 'RC522')

def inmp441(M):
    zc = P['mic_z']; y0 = YI0 + 1.05
    p = [cil('mic_pcb', 'y', 0, zc, 7.0, y0, y0 + 1.0, 40, M['pcb_mic'])]
    p.append(caja('mic_can', -2.36, 2.36, y0 - 0.95, y0, zc - 1.88, zc + 1.88, M['metal']))
    for i in range(6):
        xx = -3.2 + i * 1.28 * 1.0
        p.append(caja('mic_pad', xx - 0.4, xx + 0.4, y0 + 1.0, y0 + 1.3, zc + 4.0, zc + 5.4, M['oro']))
    return unir(p, 'INMP441')

def pcm5102(M):
    x0, x1, y0, y1 = -34.0, -2.0, 6.0, 26.0          # 32 x 20, colgando bajo la placa perforada, componentes hacia abajo
    zt = 97.0 - 2.5                                   # separador de los pines
    p = [caja('dac_pcb', x0, x1, y0, y1, zt - 1.6, zt, M['pcb_morado'], 0.3)]
    zb = zt - 1.6
    p.append(caja('dac_chip', -20.0, -13.5, 13.0, 17.4, zb - 1.1, zb, M['chip']))
    p.append(caja('dac_jack', x0 + 0.5, x0 + 12.5, 12.5, 18.5, zb - 5.0, zb, M['negro'], 0.4))
    p.append(cil('dac_jack_b', 'x', 15.5, zb - 2.5, 2.4, x0 - 0.6, x0 + 0.5, 24, M['negro']))
    for i in range(6):
        cx = -9.0 + 0.0; cy = 8.0 + i * 2.54
        p.append(caja('dac_pin', cx - 1.27, cx + 1.27, cy - 1.27, cy + 1.27, zt, zt + 2.5, M['negro']))
    for (cx, cy) in ((-26, 9), (-26, 23), (-8, 22), (-30, 22)):
        p.append(caja('dac_c', cx, cx + 2, cy, cy + 1.2, zb - 1.2, zb, M['ferrita']))
    return unir(p, 'PCM5102')

def perfo(M):
    x0, x1, y0, y1, z0 = -35.5, 35.5, 4.0, 29.0, 97.0
    pl = caja('placa_perforada', x0, x1, y0, y1, z0, z0 + 1.6, M['perfo'])
    zt = z0 + 1.6
    p = [pl]
    for sx in (-1, 1):
        bx, by = sx * P['boton_x'], P['boton_y']
        p.append(caja('sw', bx - 6, bx + 6, by - 6, by + 6, zt, zt + 3.5, M['negro'], 0.3))
        p.append(caja('sw_m', bx - 5.6, bx + 5.6, by - 5.6, by + 5.6, zt + 3.5, zt + 3.8, M['metal']))
        p.append(cil('sw_a', 'z', bx, by, 1.75, zt + 3.8, zt + 7.3, 24, M['negro']))
        for dx in (-6.2, 6.2):
            for dy in (-2.5, 2.5):
                p.append(caja('sw_l', bx + dx - 0.4, bx + dx + 0.4, by + dy - 0.3, by + dy + 0.3, z0 - 1.0, zt + 0.5, M['metal']))
    # LED 3 mm con patas largas hasta la tapa superior (domo 0,3 mm afuera)
    for ly, m in ((P['led_y'][0], M['led_naranjo']), (P['led_y'][1], M['led_azul'])):
        p.append(cil('led_pata', 'z', -0.6, ly, 0.22, z0 - 1.0, 104.2, 8, M['metal']))
        p.append(cil('led_pata2', 'z', 0.6, ly, 0.22, z0 - 1.0, 104.2, 8, M['metal']))
        p.append(cil('led_aro', 'z', 0, ly, 1.9, 104.2, 105.2, 24, m))
        cuerpo = cil('led', 'z', 0, ly, 1.5, 105.2, 108.8, 24, m)
        dom = bpy.data.meshes.new('dom'); bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=12, radius=1.5)
        bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -1e-4], context='VERTS')
        bm.to_mesh(dom); bm.free(); od = bpy.data.objects.new('dom', dom); bpy.context.scene.collection.objects.link(od)
        od.data.transform(Matrix.Translation((0, ly, 108.8))); poner_mat(od, m)
        p += [cuerpo, od]
    # resistencias 330 Ω acostadas
    for sx in (-1, 1):
        r = cil('res', 'x', 9.0, zt + 0.9, 0.9, sx * 4.0 - 3, sx * 4.0 + 3, 16, mat('Resistencia', '#d8c7a0', 0.5))
        p.append(r)
    return unir(p, 'Placa_botones_LED')

def bateria(M):
    x0, x1, y0, y1, z0, z1 = -25.0, 25.0, 19.3, 29.3, 2.8, 36.8     # 103450: 50 x 34 x 10
    b = caja('LiPo', x0, x1, y0, y1, z0, z1 - 4.0, M['bateria'], 1.6)
    et = caja('bat_et', x0 + 2, x1 - 2, y0 - 0.05, y0 + 0.2, z0 + 4, z1 - 9, M['etiqueta_bat'])
    pcm = caja('bat_pcm', x0 + 3, x1 - 3, y0 + 2.0, y1 - 2.0, z1 - 4.0, z1, M['kapton'], 0.4)
    jst = caja('bat_jst', -22.0, -16.0, 21.0, 25.5, z1 + 6.0, z1 + 10.5, mat('JST', '#efe7d6', 0.5), 0.2)
    p = [b, et, pcm, jst]
    p.append(curva('bat_r', [(-18.0, 23.0, z1 - 0.5), (-18.6, 23.0, z1 + 3.0), (-18.0, 23.0, z1 + 6.2)], 0.6, M['cable_rojo']))
    p.append(curva('bat_n', [(-20.0, 24.0, z1 - 0.5), (-20.6, 24.0, z1 + 3.0), (-20.0, 24.0, z1 + 6.2)], 0.6, M['cable_negro']))
    p.append(caja('bat_esp', x0 + 4, x1 - 4, y1, YI1 - 0.02, z0 + 4, z1 - 8, M['espuma']))
    return unir(p, 'LiPo_2000mAh')

def tp4056(M):
    x0, x1, y0, y1, z0 = -37.4, -9.4, 12.6, 29.6, 62.85        # 28 x 17
    p = [caja('tp_pcb', x0, x1, y0, y1, z0, z0 + 1.6, M['pcb_azul'], 0.3)]
    zt = z0 + 1.6; uy, uz = P['usb']
    p.append(rr('tp_usb', 'x', uy, uz, 8.94, 3.26, 1.2, x0 - 0.2, x0 + 7.15, 6, M['metal']))
    p.append(rr('tp_usb_i', 'x', uy, uz, 6.8, 0.7, 0.3, x0 - 0.25, x0 + 6.0, 4, M['negro']))
    p.append(caja('tp_chip', -26, -21, 17.5, 21.5, zt, zt + 1.5, M['chip']))
    p.append(caja('tp_dw01', -17, -14, 15.0, 16.6, zt, zt + 1.0, M['chip']))
    p.append(caja('tp_8205', -17, -13, 22.0, 25.0, zt, zt + 1.0, M['chip']))
    p.append(caja('tp_led1', -28.5, -27.0, 14.0, 15.0, zt, zt + 0.6, mat('LED rojo smd', '#ff3030', 0.3, emis=2.0)))
    p.append(caja('tp_led2', -28.5, -27.0, 26.5, 27.5, zt, zt + 0.6, mat('LED azul smd', '#3080ff', 0.3)))
    for py in (14.0, 18.0, 23.5, 27.5):
        p.append(caja('tp_pad', -11.2, -9.6, py - 0.8, py + 0.8, zt, zt + 0.1, M['oro']))
    return unir(p, 'TP4056')

def mt3608(M):
    x0, x1, z0, z1 = -18.0, 18.0, 14.0, 31.0                    # 36 x 17, pegado con espuma a la batería
    yb = 19.3 - 1.0
    p = [caja('mt_esp', -16, 16, yb, 19.3 - 0.02, z0 + 1, z1 - 1, M['espuma'])]
    p.append(caja('mt_pcb', x0, x1, yb - 1.6, yb, z0, z1, M['pcb_azul'], 0.3))
    yf = yb - 1.6
    p.append(caja('mt_trim', -15.5, -6.0, yf - 4.8, yf, 17.5, 27.5, M['trimmer'], 0.3))
    p.append(cil('mt_tornillo', 'z', -14.2, yf - 2.4, 1.1, 27.5, 28.6, 16, M['oro']))
    p.append(caja('mt_l', -2.0, 4.0, yf - 3.0, yf, 19.5, 25.5, M['ferrita'], 0.4))
    p.append(caja('mt_ic', 6.0, 9.0, yf - 1.0, yf, 21.0, 23.0, M['chip']))
    p.append(caja('mt_d', 10.5, 14.5, yf - 2.2, yf, 18.0, 21.0, M['chip']))
    p.append(caja('mt_c', 10.5, 14.0, yf - 1.6, yf, 24.0, 26.0, mat('Condensador', '#c8a36a', 0.5)))
    for px in (-16.5, 16.5):
        for pz in (16.5, 28.5):
            p.append(cil('mt_pad', 'y', px, pz, 0.9, yf - 0.1, yf, 16, M['oro']))
    return unir(p, 'MT3608')

def jack(M):
    jy, jz = P['jack']
    p = [cil('jk_rosca', 'x', jy, jz, 3.0, XI - 0.5, W / 2 + 1.6, 32, M['metal'])]
    p.append(cil('jk_tuerca', 'x', jy, jz, 4.3, W / 2 + 0.02, W / 2 + 1.8, 6, M['metal'], rot=math.radians(30)))
    restar(p[-1], cil('jk_ti', 'x', jy, jz, 3.0, W / 2 - 1, W / 2 + 3, 24))
    p.append(cil('jk_hueco', 'x', jy, jz, 1.8, W / 2 + 0.3, W / 2 + 1.85, 24, M['negro']))
    p.append(caja('jk_cuerpo', XI - 10.5, XI - 0.02, jy - 4, jy + 4, jz - 4, jz + 4, M['negro'], 0.4))
    for dz in (-2.5, 0.0, 2.5):
        p.append(caja('jk_lug', XI - 13.0, XI - 10.5, jy - 0.3 + 0.0, jy + 0.3, jz + dz - 0.9, jz + dz + 0.9, M['metal']))
    return unir(p, 'Jack_3_5mm')

def tornilleria(M):
    bx, bz0, bz1 = P['boss']
    p = []
    for sx in (-1, 1):
        for bz in (bz0, bz1):
            ins = cil('inserto', 'y', sx * bx, bz, 2.3, YC - 5.6, YC - 0.1, 24, M['laton'])
            restar(ins, cil('ins_i', 'y', sx * bx, bz, 1.5, YC - 7, YC + 1, 16))
            p.append(ins)
            sh = cil('m3x12', 'y', sx * bx, bz, 1.45, 8.2, 20.0, 16, M['acero'])
            hd = cil('m3_cab', 'y', sx * bx, bz, 2.75, 20.0, 21.7, 24, M['acero'])
            restar(hd, caja('ranura', sx * bx - 1.6, sx * bx + 1.6, 21.1, 22, bz - 0.4, bz + 0.4))
            p += [sh, hd]
    # clip: M3x8 avellanados + tuercas
    yb1 = D + P['clip_t']
    for sx in (-1, 1):
        p.append(cil('m3x8', 'y', sx * 8.0, 42.0, 1.45, yb1 - 8.0, yb1 - 1.5, 16, M['acero']))
        cab = bpy.data.meshes.new('cab'); bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=1.5, radius2=2.9, depth=1.5)
        bm.to_mesh(cab); bm.free(); ob = bpy.data.objects.new('cab', cab); bpy.context.scene.collection.objects.link(ob)
        ob.data.transform(Matrix.Rotation(math.radians(-90), 4, 'X')); ob.data.transform(Matrix.Translation((sx * 8.0, yb1 - 0.75 - 0.02, 42.0)))
        poner_mat(ob, M['acero']); p.append(ob)
        tu = cil('tuerca', 'y', sx * 8.0, 42.0, 3.15, 26.3 + 0.0, 28.7, 6, M['acero'], rot=math.radians(30))
        restar(tu, cil('tu_i', 'y', sx * 8.0, 42.0, 1.5, 25, 30, 16))
        p.append(tu)
    return unir(p, 'Tornilleria')

def cables(M):
    """Cableado simplificado (26 AWG ≈ Ø1,2): solo para que se entienda qué va con qué."""
    r = 0.6
    C = []
    def c(nombre, pts, m): C.append(curva(nombre, pts, r, m))
    # batería → TP4056 (B+ / B-)
    c('w_bat_r', [(-18.0, 23.0, 47.3), (-19.0, 22.5, 54.0), (-12.0, 18.0, 62.0), (-10.6, 14.6, 64.7)], M['cable_rojo'])
    c('w_bat_n', [(-20.0, 24.0, 47.3), (-21.0, 23.5, 55.0), (-13.0, 19.5, 62.0), (-10.6, 18.0, 64.7)], M['cable_negro'])
    # TP4056 OUT → MT3608 IN
    c('w_tp_mt_r', [(-10.6, 23.5, 64.7), (-8.0, 22.0, 56.0), (-14.0, 15.5, 36.0), (-16.5, 12.6, 29.5)], M['cable_rojo'])
    c('w_tp_mt_n', [(-10.6, 27.5, 64.7), (-7.0, 24.0, 52.0), (-15.0, 16.5, 34.0), (-16.5, 12.6, 16.5)], M['cable_negro'])
    # MT3608 OUT (5 V) → ESP32 5V / GND
    c('w_5v', [(16.5, 12.6, 29.5), (19.0, 17.0, 40.0), (20.0, 27.0, 48.0), (23.5, 28.6, 56.0), (22.7, 27.7, 59.6)], M['cable_rojo'])
    c('w_gnd', [(16.5, 12.6, 16.5), (24.0, 18.0, 22.0), (25.0, 28.6, 44.0), (21.5, 28.6, 54.0), (22.7, 27.7, 54.5)], M['cable_negro'])
    # RC522 → ESP32 (SPI)
    cols = [M['cable_morado'], M['cable_morado'], M['cable_azul'], M['cable_verde'], M['cable_blanco'], M['cable_rojo'], M['cable_negro']]
    zs = [30.0 + (i - 3.5) * 2.54 for i in range(8)]
    k = 0
    for i, zz in enumerate(zs):
        if i == 4: continue
        c('w_rc_%d' % i, [(27.5, 20.7, zz), (27.5 - 0.3 * k, 24.5, zz + 6), (26.6 - 0.5 * k, 28.6, 52.0 + k), (22.7, 27.7, 62.0 + 2.54 * k)], cols[k])
        k += 1
    # micrófono → ESP32 (corto)
    for i, m in enumerate((M['cable_azul'], M['cable_amarillo'], M['cable_verde'], M['cable_negro'], M['cable_rojo'])):
        xx = -3.2 + i * 1.28
        c('w_mic_%d' % i, [(xx, 5.0, P['mic_z'] + 5.6), (xx * 0.5, 6.0, 70.0), (-1.0 + 0.5 * i, 28.6, 74.0 + i * 1.2), (2.9, 27.7, 76.0 + i * 2.54)], m)
    # DAC → ESP32 e interfaz; DAC → jack (220 Ω en la placa)
    for i, m in enumerate((M['cable_amarillo'], M['cable_verde'], M['cable_azul'], M['cable_rojo'], M['cable_negro'])):
        c('w_dac_%d' % i, [(-9.0, 8.0 + i * 2.54, 99.2), (-5.0, 12.0 + i * 2.0, 100.2), (-1.0, 28.6, 92.0 - i * 1.2), (2.9, 27.7, 86.0 - i * 2.54)], m)
    c('w_jack_t', [(-3.0, 24.0, 98.0), (0.0, 28.6, 91.0), (20.0, 28.8, 90.0), (24.8, 18.0, 92.5 + 2.5)], M['cable_blanco'])
    c('w_jack_g', [(-3.0, 26.0, 98.0), (1.0, 28.9, 89.5), (20.0, 29.0, 89.0), (24.8, 18.0, 92.5 - 2.5)], M['cable_negro'])
    # placa de botones y LED → ESP32
    for i, m in enumerate((M['cable_amarillo'], M['cable_blanco'], M['cable_azul'], M['cable_morado'], M['cable_negro'])):
        c('w_bt_%d' % i, [(25.0 + i * 1.3, 28.0, 98.6), (25.5 + i * 0.9, 29.2, 96.5), (24.8, 28.9, 93.0 - i), (22.7, 27.7, 90.0 - i * 2.54)], m)
    tapa_c = [o for o in C if o.name.startswith(('w_rc_', 'w_mic_'))]
    resto = [o for o in C if o not in tapa_c]
    return unir(resto, 'Cables'), unir(tapa_c, 'Cables_tapa')

# ============================================================== verificación
def bvh(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); bm.transform(ob.matrix_world)
    t = BVHTree.FromBMesh(bm); bm.free(); return t

def no_manifold(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data)
    n = sum(1 for e in bm.edges if not e.is_manifold); bm.free(); return n

def volumen_cm3(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); v = bm.calc_volume(signed=False); bm.free(); return v / 1000.0

def escribir_stl(ob, ruta, rot):
    me = ob.data
    R = rot
    vs = [R @ v.co for v in me.vertices]
    zmin = min(v.z for v in vs); xc = (min(v.x for v in vs) + max(v.x for v in vs)) / 2; yc = (min(v.y for v in vs) + max(v.y for v in vs)) / 2
    vs = [Vector((v.x - xc, v.y - yc, v.z - zmin)) for v in vs]
    me.calc_loop_triangles()
    tris = me.loop_triangles
    with open(ruta, 'wb') as f:
        f.write(b'Alertin modulo de cintura - mm'.ljust(80, b' '))
        f.write(struct.pack('<I', len(tris)))
        for t in tris:
            a, b, c = (vs[i] for i in t.vertices)
            n = (b - a).cross(c - a); n = n.normalized() if n.length > 0 else n
            f.write(struct.pack('<12fH', n.x, n.y, n.z, a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, 0))
    dims = [max(v[i] for v in vs) - min(v[i] for v in vs) for i in range(3)]
    return dims

# ============================================================== escena y render
def raiz_y_jerarquia(objs):
    root = bpy.data.objects.new('Alertin_modulo', None); bpy.context.scene.collection.objects.link(root)
    root.scale = (0.001, 0.001, 0.001)
    for o in objs:
        o.parent = root
    return root

def preparar_render(muestras):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'; prefs.get_devices()
        for d in prefs.devices: d.use = True
        sc.cycles.device = 'GPU'
    except Exception:
        pass
    sc.cycles.samples = muestras; sc.cycles.use_denoising = True
    sc.render.resolution_x = 1600; sc.render.resolution_y = 1100; sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGB'
    sc.render.image_settings.compression = 90
    w = bpy.data.worlds.new('mundo'); sc.world = w; w.use_nodes = True
    bg = w.node_tree.nodes['Background']; bg.inputs['Color'].default_value = hex_lin('#2a2219'); bg.inputs['Strength'].default_value = 0.35
    # compositor: fondo #17120d exacto bajo la imagen (con sombra del piso atrapasombras)
    sc.use_nodes = True; nt = sc.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    rl = nt.nodes.new('CompositorNodeRLayers'); comp = nt.nodes.new('CompositorNodeComposite')
    rgb = nt.nodes.new('CompositorNodeRGB')
    # AgX desplaza el color: se compensa con el valor lineal que AgX devuelve como #17120d (medido)
    rgb.outputs[0].default_value = BG_LIN
    ao = nt.nodes.new('CompositorNodeAlphaOver')
    nt.links.new(rgb.outputs[0], ao.inputs[1]); nt.links.new(rl.outputs['Image'], ao.inputs[2]); nt.links.new(ao.outputs[0], comp.inputs[0])
    return sc

BG_LIN = (0.0105, 0.0078, 0.0052, 1.0)

def luces():
    def area(nombre, loc, tam, pot, color='#fff4e6'):
        l = bpy.data.lights.new(nombre, 'AREA'); l.size = tam; l.energy = pot; l.color = hex_lin(color)[:3]
        o = bpy.data.objects.new(nombre, l); bpy.context.scene.collection.objects.link(o); o.location = loc
        d = Vector((0, 0.016, 0.055)) - Vector(loc); o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return o
    area('clave', (-0.32, -0.35, 0.42), 0.35, 7.0)
    area('relleno', (0.42, -0.25, 0.12), 0.45, 2.2, '#e8eef8')
    area('contra', (0.05, 0.45, 0.35), 0.25, 6.0)
    area('base', (0.0, -0.3, -0.05), 0.3, 0.5)

def piso(z=0.0):
    me = bpy.data.meshes.new('piso'); bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=2.0); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('piso', me); bpy.context.scene.collection.objects.link(o)
    o.location = (0, 0, z); o.is_shadow_catcher = True
    return o

def camara(nombre, objetivo, direccion, dist, lente=85, fstop=8.0):
    c = bpy.data.cameras.new(nombre); c.lens = lente; c.clip_start = 0.005; c.clip_end = 10
    c.dof.use_dof = True; c.dof.aperture_fstop = fstop; c.dof.focus_distance = dist
    o = bpy.data.objects.new(nombre, c); bpy.context.scene.collection.objects.link(o)
    d = Vector(direccion).normalized()
    o.location = Vector(objetivo) + d * dist
    o.rotation_euler = (-d).to_track_quat('-Z', 'Y').to_euler()
    return o

def render(cam, ruta):
    sc = bpy.context.scene; sc.camera = cam
    sc.render.filepath = ruta
    bpy.ops.render.render(write_still=True)
    print('[render]', ruta)

# ============================================================== principal
def main():
    limpiar()
    sc = bpy.context.scene
    sc.unit_settings.system = 'METRIC'; sc.unit_settings.scale_length = 0.001; sc.unit_settings.length_unit = 'MILLIMETERS'
    M = materiales()
    textura_petg(M['petg']); textura_petg(M['petg_osc']); textura_petg(M['boton']); textura_perfo(M['perfo'])

    tapa, cuerpo = carcasa(M)
    bt = botones(M)
    cl = clip(M)
    # etiqueta QR en su bolsillo
    qr = rr('Etiqueta_QR', 'y', 0, 24.2, 34.4, 19.0, 1.2, 0.62, 0.70, 6)
    bm = bmesh.new(); bm.from_mesh(qr.data)
    uv = bm.loops.layers.uv.new()
    for f in bm.faces:
        for lp in f.loops:
            x, z = lp.vert.co.x, lp.vert.co.z
            # cuadrado QR 17 x 17 a la izquierda, el resto blanco
            u = (x - (-17.2 + 0.6)) / 17.0; v = (z - (24.2 - 8.5)) / 17.0
            lp[uv].uv = (min(max(u, 0.0), 1.0) if u <= 1.0 else 0.999, min(max(v, 0.0), 1.0))
    bm.to_mesh(qr.data); bm.free(); poner_mat(qr, M['qr'])
    # etiqueta pegada al fondo del bolsillo (fondo en y = 1,1): ocupa y 0,95..1,08
    for v in qr.data.vertices:
        v.co.y = 0.95 if v.co.y < 0.66 else 1.08
    elec = [esp32(M), rc522(M), inmp441(M), pcm5102(M), perfo(M), bateria(M), tp4056(M), mt3608(M), jack(M)]
    torn = tornilleria(M)
    cab, cab_t = cables(M)
    piezas = [tapa, cuerpo, cl] + bt
    todos = piezas + [qr] + elec + [torn, cab, cab_t]

    # --------------------------------------------- informe: medidas, manifold, choques, peso
    informe = {'piezas': {}, 'choques': [], 'electronica': {}}
    PETG = 1.27
    for o in piezas:
        v = volumen_cm3(o)
        informe['piezas'][o.name] = {'volumen_cm3': round(v, 2), 'masa_solida_g': round(v * PETG, 1), 'aristas_no_manifold': no_manifold(o)}
    pares_ok = {frozenset(p) for p in [('tapa', 'Tornilleria'), ('cuerpo', 'Tornilleria'), ('clip', 'Tornilleria'),
                                       ('cuerpo', 'Jack_3_5mm'), ('tapa', 'Etiqueta_QR'), ('cuerpo', 'TP4056'),
                                       ('Placa_botones_LED', 'PCM5102'), ('cuerpo', 'LiPo_2000mAh'), ('cuerpo', 'Placa_botones_LED'),
                                       ('LiPo_2000mAh', 'MT3608'), ('cuerpo', 'ESP32'),
                                       ('cuerpo', 'clip'), ('boton_consulta', 'Placa_botones_LED'), ('boton_reporte', 'Placa_botones_LED')]}
    sol = [o for o in todos if not o.name.startswith('Cables')]
    T = {o.name: bvh(o) for o in sol}
    nombres = list(T)
    for i in range(len(nombres)):
        for j in range(i + 1, len(nombres)):
            a, b = nombres[i], nombres[j]
            ov = T[a].overlap(T[b])
            if ov:
                informe['choques'].append({'a': a, 'b': b, 'triangulos': len(ov), 'esperado': frozenset((a, b)) in pares_ok})
    for o in elec:
        bb = [o.matrix_world @ Vector(c) for c in o.bound_box]
        informe['electronica'][o.name] = [round(max(c[i] for c in bb) - min(c[i] for c in bb), 1) for i in range(3)]
    print('[informe]', json.dumps(informe, ensure_ascii=False, indent=1))

    # --------------------------------------------- STL (mm, orientados para imprimir)
    stl_dir = os.path.join(AQUI, 'stl'); os.makedirs(stl_dir, exist_ok=True)
    rots = {
        'tapa': Matrix.Rotation(math.radians(90), 3, 'X'),            # frente sobre la cama
        'cuerpo': Matrix.Rotation(math.radians(-90), 3, 'X'),         # espalda sobre la cama, abierto hacia arriba
        'clip': Matrix.Rotation(math.radians(90), 3, 'Y'),            # de costado: las capas siguen la curva
        'boton_consulta': Matrix.Identity(3),                        # ala sobre la cama (los puntos táctiles quedan arriba)
        'boton_reporte': Matrix.Identity(3),
    }
    nombres_stl = {'tapa': 'alertin-modulo-tapa', 'cuerpo': 'alertin-modulo-cuerpo', 'clip': 'alertin-modulo-clip',
                   'boton_consulta': 'alertin-modulo-boton-consulta', 'boton_reporte': 'alertin-modulo-boton-reporte'}
    informe['stl'] = {}
    for o in piezas:
        dims = escribir_stl(o, os.path.join(stl_dir, nombres_stl[o.name] + '.stl'), rots[o.name])
        informe['stl'][nombres_stl[o.name]] = [round(d, 1) for d in dims]
    with open(os.path.join(AQUI, 'informe.json'), 'w') as f:
        json.dump(informe, f, ensure_ascii=False, indent=1, default=list)

    # --------------------------------------------- GLB armado y explotado (metros)
    root = raiz_y_jerarquia(todos)
    def exportar(ruta):
        bpy.ops.object.select_all(action='DESELECT')
        root.select_set(True)
        for o in todos: o.select_set(True)
        bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True, export_apply=True,
                                  export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                                  export_yup=True, export_materials='EXPORT')
        print('[glb]', ruta, os.path.getsize(ruta))
    exportar(os.path.join(AQUI, 'modulo.glb'))

    EXPL = {
        'tapa': (0, -92, 0), 'Etiqueta_QR': (0, -92, 0), 'INMP441': (0, -62, 0), 'RC522': (0, -44, 0),
        'MT3608': (0, -14, 0), 'ESP32': (0, 12, 0), 'LiPo_2000mAh': (0, 18, 0), 'cuerpo': (0, 40, 0),
        'clip': (0, 76, 0), 'TP4056': (-46, 12, 26), 'Jack_3_5mm': (30, 40, 0),
        'Placa_botones_LED': (0, 12, 30), 'PCM5102': (0, 12, 18), 'boton_consulta': (0, 12, 50), 'boton_reporte': (0, 12, 50),
        'Tornilleria': (0, 66, 0),
    }
    for o in todos:
        o.location = Vector(EXPL.get(o.name, (0, 0, 0)))
    for c in (cab, cab_t): c.hide_render = True; c.hide_set(True)
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for o in todos:
        if o not in (cab, cab_t): o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(AQUI, 'modulo-explotado.glb'), export_format='GLB', use_selection=True,
                              export_apply=True, export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
                              export_yup=True)
    print('[glb]', 'modulo-explotado.glb', os.path.getsize(os.path.join(AQUI, 'modulo-explotado.glb')))
    for o in todos: o.location = (0, 0, 0)
    for c in (cab, cab_t): c.hide_render = False; c.hide_set(False)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(AQUI, 'modulo.blend'), compress=True)
    b1 = os.path.join(AQUI, 'modulo.blend1')
    if os.path.exists(b1): os.remove(b1)
    if SIN_RENDER:
        return

    # --------------------------------------------- renders
    preparar_render(MUESTRAS)
    luces()
    rd = os.path.join(AQUI, 'renders'); os.makedirs(rd, exist_ok=True)
    pis = piso(-0.0060)        # z del piso: bajo las patas del clip (-5,9 mm)
    centro = (0.0, 0.020, 0.052)
    def quiero(n): return SOLO is None or n in SOLO

    if quiero('heroe'):
        cam = camara('cam_heroe', centro, (0.62, -1.0, 0.42), 0.50, 85, 5.6)
        render(cam, os.path.join(rd, 'alertin-modulo-heroe.png'))
    if quiero('frente'):
        cam = camara('cam_frente', (0.0, 0.016, 0.054), (0.0, -1.0, 0.05), 0.62, 100, 11)
        render(cam, os.path.join(rd, 'alertin-modulo-frente.png'))
    if quiero('interior'):
        # tapa abierta como libro sobre la bisagra izquierda (con el lector y el micrófono que van en ella)
        piv = Vector((-W / 2, 0.0, 0.0))
        for o in (tapa, qr, todos[todos.index(elec[1])], elec[2]):
            o.matrix_basis = Matrix.Translation(piv) @ Matrix.Rotation(math.radians(-150), 4, 'Z') @ Matrix.Translation(-piv)
        cab_t.hide_render = True
        tor = torn; tor.hide_render = True
        cam = camara('cam_interior', (-0.012, 0.012, 0.055), (0.25, -1.0, 0.55), 0.44, 70, 8)
        render(cam, os.path.join(rd, 'alertin-modulo-interior.png'))
        for o in (tapa, qr, elec[1], elec[2]): o.matrix_basis = Matrix.Identity(4)
        cab_t.hide_render = False; tor.hide_render = False
    if quiero('cinturon'):
        cin = escena_cinturon(M)
        cam = camara('cam_cint', (0.008, 0.03, 0.060), (0.24, -1.0, 0.16), 0.40, 70, 5.6)
        pis.hide_render = True
        render(cam, os.path.join(rd, 'alertin-modulo-cinturon.png'))
        for o in cin: bpy.data.objects.remove(o, do_unlink=True)
        pis.hide_render = False
    if quiero('explotado'):
        for o in todos:
            o.location = Vector(EXPL.get(o.name, (0, 0, 0)))
        cab.hide_render = True; cab_t.hide_render = True
        obj_expl = (0.0, 0.026, 0.074); dir_expl = (1.0, -0.62, 0.50)
        cam = camara('cam_expl', obj_expl, dir_expl, 0.50, 50, 16)
        encuadrar(cam, [o for o in todos if not o.name.startswith('Cables')], obj_expl, dir_expl)
        cam.data.dof.use_dof = False
        pis.hide_render = True
        etiquetas(M, cam, EXPL)
        render(cam, os.path.join(rd, 'alertin-modulo-explotado.png'))

def escena_cinturon(M):
    """Cinturón de obra pasando por el clip, con el pantalón detrás."""
    objs = []
    t, luz = P['clip_t'], P['clip_luz']
    yb1 = D + t
    yc = yb1 + luz / 2
    # cinturón: banda de 38 x 4 mm curvada alrededor de la cadera (radio 160 mm)
    Rr = 160.0
    me = bpy.data.meshes.new('cinturon'); bm = bmesh.new()
    n = 40; th = 3.6; z0, z1 = 58.0, 96.0
    ring = []
    for i in range(n + 1):
        a = -1.4 + 2.8 * i / n
        for (rr_, zz) in ((Rr - th / 2, z0), (Rr + th / 2, z0), (Rr + th / 2, z1), (Rr - th / 2, z1)):
            ring.append(bm.verts.new((rr_ * math.sin(a), yc + Rr - rr_ * math.cos(a), zz)))
    for i in range(n):
        for k in range(4):
            a0 = ring[i * 4 + k]; a1 = ring[i * 4 + (k + 1) % 4]; b0 = ring[(i + 1) * 4 + k]; b1 = ring[(i + 1) * 4 + (k + 1) % 4]
            bm.faces.new((a0, a1, b1, b0))
    bm.faces.new(ring[0:4]); bm.faces.new(ring[-4:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('cinturon', me); bpy.context.scene.collection.objects.link(o); poner_mat(o, M['cinturon'])
    o.parent = bpy.data.objects['Alertin_modulo']; objs.append(o)
    # pantalón: superficie cilíndrica detrás de la lengüeta, más alta y más baja que el cinturón
    me = bpy.data.meshes.new('pantalon'); bm = bmesh.new()
    Rp = Rr + 9.0; verts = []
    for i in range(n + 1):
        a = -1.5 + 3.0 * i / n
        for zz in (-160.0, 220.0):
            verts.append(bm.verts.new((Rp * math.sin(a), yc + Rr - Rp * math.cos(a) + 0.0 + 9.0 * 0 + (Rp - Rr) * 0, zz)))
    for i in range(n):
        bm.faces.new((verts[2 * i], verts[2 * i + 2], verts[2 * i + 3], verts[2 * i + 1]))
    bm.to_mesh(me); bm.free()
    o2 = bpy.data.objects.new('pantalon', me); bpy.context.scene.collection.objects.link(o2); poner_mat(o2, M['tela'])
    for v in o2.data.vertices: v.co.y += 10.5
    o2.parent = bpy.data.objects['Alertin_modulo']; objs.append(o2)
    # costura del cinturón: puntadas claras a 3 mm de cada borde, por la cara exterior
    pts_ = []
    for zz in (z0 + 3.0, z1 - 3.0):
        k = 0
        while True:
            a = -1.34 + k * 0.02
            if a > 1.34: break
            if abs(Rr * math.sin(a)) > 24 or True:
                r_ = Rr + th / 2 + 0.05
                x_, y_ = r_ * math.sin(a), yc + Rr - r_ * math.cos(a)
                st = caja('pt', -0.7, 0.7, -0.25, 0.25, zz - 0.25, zz + 0.25)
                st.data.transform(Matrix.Rotation(a, 4, 'Z')); st.data.transform(Matrix.Translation((x_, y_, 0)))
                pts_.append(st)
            k += 1
    co = unir(pts_, 'costura'); poner_mat(co, mat('Hilo', '#b8a98a', 0.6))
    co.parent = bpy.data.objects['Alertin_modulo']; objs.append(co)
    return objs

def encuadrar(cam, objs, objetivo, direccion, margen_x=(0.26, 0.74), margen_y=(0.05, 0.95)):
    """Aleja la cámara hasta que todas las piezas quepan en la franja central (los lados quedan para los rótulos)."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    d = Vector(direccion).normalized(); dist = 0.25
    bpy.context.view_layer.update()
    pts = []
    for o in objs:
        pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    for _ in range(80):
        cam.location = Vector(objetivo) + d * dist; bpy.context.view_layer.update()
        ok = True
        for p_ in pts:
            u, v, z = world_to_camera_view(sc, cam, p_)
            if not (margen_x[0] < u < margen_x[1] and margen_y[0] < v < margen_y[1]): ok = False; break
        if ok: break
        dist *= 1.04
    cam.data.dof.focus_distance = dist
    return dist

def etiquetas(M, cam, EXPL):
    """Rótulos en dos columnas (izquierda y derecha) con línea guía a la cara visible de cada componente."""
    from bpy_extras.object_utils import world_to_camera_view
    sc = bpy.context.scene
    root = bpy.data.objects['Alertin_modulo']
    bpy.context.view_layer.update()
    cam_w = cam.matrix_world.translation
    items = [
        ('tapa', 'Tapa · frente', (0, 0, -20)), ('INMP441', 'Micrófono INMP441', (0, 0, 0)),
        ('RC522', 'Lector NFC RC522', (0, 0, -8)), ('MT3608', 'Elevador MT3608 · 5 V', (0, 0, 0)),
        ('ESP32', 'ESP32 WROOM del kit', (0, 0, 10)), ('LiPo_2000mAh', 'LiPo 3,7 V · 2.000 mAh', (0, 0, -4)),
        ('cuerpo', 'Cuerpo', (0, 0, -36)), ('clip', 'Clip de cinturón', (0, 0, -30)),
        ('Tornilleria', 'Tornillos M3 + insertos', (33.5, 0, 103.5 - 55)), ('TP4056', 'Cargador TP4056 · USB-C', (0, 0, 0)),
        ('Jack_3_5mm', 'Jack 3,5 mm · audífono', (0, 0, 0)), ('Placa_botones_LED', 'Placa de botones y LED', (6, -4, 0)),
        ('PCM5102', 'DAC PCM5102', (0, 0, 0)), ('boton_consulta', 'Botones CONSULTA · REPORTE', (0, 0, 0)),
    ]
    dg = bpy.context.evaluated_depsgraph_get()
    def visible(o, p_):
        d = (p_ - cam_w); dist = d.length
        ok, loc, nor, idx, hit, mtx = sc.ray_cast(dg, cam_w, d.normalized(), distance=dist + 1e-4)
        return ok and hit.original == o
    anc = []
    for nombre, txt, desp in items:
        o = bpy.data.objects[nombre]
        mw = o.matrix_world
        bb = [Vector(c) for c in o.bound_box]
        c0 = sum(bb, Vector()) / 8
        cands = [c0 + Vector(desp)] + [c0 + (c - c0) * f for f in (0.6, 0.85) for c in bb]
        a = None
        for c_loc in cands:
            org = mw.inverted() @ cam_w
            ok, loc, nor, idx = o.ray_cast(org, (c_loc - org).normalized())
            if ok and visible(o, mw @ loc):
                a = mw @ loc; break
        if a is None: a = mw @ (c0 + Vector(desp)); print('[rotulo oculto]', nombre)
        u, v, z = world_to_camera_view(sc, cam, a)
        anc.append([nombre, txt, a, u, v, z])
    frame = cam.data.view_frame(scene=sc)          # esquinas en coordenadas de cámara (sup-der, inf-der, inf-izq, sup-izq)
    fz = -frame[0].z
    def punto(u, v, prof):
        x = frame[2].x + (frame[0].x - frame[2].x) * u
        y = frame[2].y + (frame[0].y - frame[2].y) * v
        return cam.matrix_world @ (Vector((x, y, -fz)) * (prof / fz))
    fuente = bpy.data.fonts.load(FUENTE_SEMI, check_existing=True)
    por_u = sorted(anc, key=lambda a: a[3])
    izq = set(a[0] for a in por_u[:len(anc) // 2])
    for lado in ('L', 'R'):
        grupo = sorted([a for a in anc if (a[0] in izq) == (lado == 'L')], key=lambda a: -a[4])
        if not grupo: continue
        vs = [g[4] for g in grupo]
        paso = 0.075
        pos = []
        for v in vs:
            pos.append(v if not pos else min(v, pos[-1] - paso))
        sh = sum(vs) / len(vs) - sum(pos) / len(pos)
        pos = [p_ + sh for p_ in pos]
        if pos[0] > 0.93: pos = [p_ - (pos[0] - 0.93) for p_ in pos]
        if pos[-1] < 0.07: pos = [p_ + (0.07 - pos[-1]) for p_ in pos]
        for g, vl in zip(grupo, pos):
            nombre, txt, a, u, v, prof = g
            prof = 0.12                          # todo el rótulo en un plano cercano a la cámara: siempre encima
            a = punto(u, v, prof)
            ul = 0.235 if lado == 'L' else 0.765
            l = punto(ul, vl, prof)
            cu = bpy.data.curves.new('lbl', 'FONT'); cu.body = txt; cu.size = 0.0042 * prof / 0.5; cu.font = fuente
            cu.align_x = 'RIGHT' if lado == 'L' else 'LEFT'; cu.align_y = 'CENTER'
            ob = bpy.data.objects.new('lbl_' + nombre, cu); sc.collection.objects.link(ob)
            ob.data.materials.append(M['etiqueta'])
            ob.location = punto(ul - 0.008 if lado == 'L' else ul + 0.008, vl, prof)
            ob.rotation_euler = cam.rotation_euler
            d = l - a; L = d.length
            me = bpy.data.meshes.new('ln'); bm = bmesh.new()
            r_ = 0.00018 * prof / 0.5
            bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=r_, radius2=r_, depth=L)
            bm.to_mesh(me); bm.free()
            ln = bpy.data.objects.new('ln_' + nombre, me); sc.collection.objects.link(ln); poner_mat(ln, M['linea'])
            ln.location = (a + l) / 2; ln.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
            pt = bpy.data.meshes.new('pt'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=6, radius=0.0008 * prof / 0.5); bm.to_mesh(pt); bm.free()
            po = bpy.data.objects.new('pt_' + nombre, pt); sc.collection.objects.link(po); poner_mat(po, M['linea']); po.location = a

main()
