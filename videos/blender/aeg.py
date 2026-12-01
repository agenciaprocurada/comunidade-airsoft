"""
AEG em corte, renderizada no Blender (Eevee).

Le out/aeg-timeline.json (gerado por `npm run aeg:timeline`, com o estado das
pecas e a camera quadro a quadro - a MESMA logica do video Remotion) e aplica
a cada quadro. Todo o modelo e construido em coordenadas do modelo (X = frente
do cano, Y = para cima, Z = para a camera) dentro de um objeto-raiz girado
90 graus em X; a camera e posta em coordenadas do mundo com P().

Uso:
  blender -b -P blender/aeg.py -- frame 300 out/teste.png [escala] [amostras]
  blender -b -P blender/aeg.py -- anim out/aeg-frames [escala] [amostras] [ini] [fim]
"""
import bpy, bmesh, json, math, os, sys
from mathutils import Vector

RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODO = ARGS[0] if ARGS else "frame"

EIXO_Y = 0.55
PISTAO_COMP = 1.6
SETOR_C, SETOR_R = 0.7, 1.0

TL = json.load(open(os.path.join(RAIZ, "out/aeg-timeline.json"), encoding="utf-8"))
Q = TL["quadros"]


def P(x, y, z):
    """modelo -> mundo"""
    return Vector((x, -z, y))


# ---------------------------------------------------------------- cena base
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.fps = TL["fps"]
scene.frame_start, scene.frame_end = 0, TL["frames"] - 1

col = bpy.data.collections.new("AEG")
scene.collection.children.link(col)

root = bpy.data.objects.new("MODELO", None)
root.rotation_euler = (math.pi / 2, 0, 0)
col.objects.link(root)


def link(o, parent=None):
    col.objects.link(o)
    o.parent = parent or root
    return o


def tirar_das_colecoes(o):
    for c in list(o.users_collection):
        c.objects.unlink(o)


def mat(nome, cor, metal=0.0, rug=0.4, emis=None, emis_f=0.0, alpha=1.0, coat=0.0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (cor[0], cor[1], cor[2], 1)
    b.inputs["Metallic"].default_value = metal
    b.inputs["Roughness"].default_value = rug
    if "Coat Weight" in b.inputs:
        b.inputs["Coat Weight"].default_value = coat
    if emis is not None:
        b.inputs["Emission Color"].default_value = (emis[0], emis[1], emis[2], 1)
        b.inputs["Emission Strength"].default_value = emis_f
    b.inputs["Alpha"].default_value = alpha
    if alpha < 1.0:
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
    return m


def hexc(h):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

    def f(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (f(r), f(g), f(b))


M = {
    "aco": mat("aco", hexc("#d6dade"), 0.85, 0.24),
    "aco_esc": mat("aco_esc", hexc("#6e7478"), 1.0, 0.35),
    "latao": mat("latao", hexc("#d1a13c"), 1.0, 0.25),
    "cobre": mat("cobre", hexc("#c7703a"), 1.0, 0.3),
    "engr": mat("engr", hexc("#7f9a2c"), 0.55, 0.3),
    "engr2": mat("engr2", hexc("#e6d640"), 0.55, 0.28),
    "setor": mat("setor", hexc("#4f86d6"), 0.6, 0.24),
    "cil": mat("cil", hexc("#e8c93a"), 0.6, 0.25, coat=0.6),
    "pist": mat("pist", hexc("#f2efe2"), 0.0, 0.4),
    "poli": mat("poli", hexc("#1b1e1a"), 0.1, 0.45),
    "preto": mat("preto", hexc("#111311"), 0.2, 0.3, coat=0.8),
    "verde": mat("verde", hexc("#2f9e62"), 0.0, 0.4),
    "placa": mat("placa", hexc("#2b2f30"), 0.9, 0.5),
    "vidro": mat("vidro", hexc("#9fb8b0"), 0.0, 0.05, alpha=0.10, coat=1.0),
    "vidro_motor": mat("vidro_motor", hexc("#aab4ba"), 0.5, 0.1, alpha=0.20),
    "borracha": mat("borracha", hexc("#d97a55"), 0.0, 0.55, emis=hexc("#d97a55"), emis_f=0.15),
    "bb": mat("bb", hexc("#f4efd8"), 0.0, 0.3, emis=hexc("#fff3c0"), emis_f=0.6),
    "ponto": mat("ponto", hexc("#d97a55"), 0.0, 0.5),
    "mola": mat("mola", hexc("#e1e5ea"), 0.85, 0.2),
    "fio_v": mat("fio_v", hexc("#b02a22"), 0.0, 0.5, emis=hexc("#d9e04f"), emis_f=0.0),
    "fio_p": mat("fio_p", hexc("#1a1a1a"), 0.0, 0.5, emis=hexc("#d9e04f"), emis_f=0.0),
    "bat": mat("bat", hexc("#16201a"), 0.2, 0.5, emis=hexc("#d9e04f"), emis_f=0.0),
    "bat_et": mat("bat_et", hexc("#3a7a4a"), 0.0, 0.6, emis=hexc("#d9e04f"), emis_f=0.0),
    "corrente": mat("corrente", hexc("#d9e04f"), 0.0, 0.5, emis=hexc("#d9e04f"), emis_f=3.0),
    "ar": mat("ar", hexc("#9fd3ff"), 0.0, 0.2, emis=hexc("#9fd3ff"), emis_f=4.0, alpha=0.5),
    "contorno": mat("contorno", hexc("#9fd9b4"), 0.0, 0.4, emis=hexc("#9fd9b4"), emis_f=0.7),
}


def smooth(o, ang=0.6):
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    try:
        bpy.ops.object.shade_smooth_by_angle(angle=ang)
    except Exception:
        o.data.shade_smooth()
    o.select_set(False)


def bevel(o, w=0.02, seg=2):
    m = o.modifiers.new("bevel", "BEVEL")
    m.width = w
    m.segments = seg
    m.limit_method = "ANGLE"
    m.angle_limit = math.radians(35)


def cil_x(nome, x0, x1, r, y=EIXO_Y, z=0.0, material=None, seg=48, pai=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=max(x1 - x0, 1e-3))
    o = bpy.context.active_object
    o.name = nome
    o.rotation_euler = (0, math.pi / 2, 0)
    o.location = ((x0 + x1) / 2, y, z)
    o.data.materials.append(material)
    tirar_das_colecoes(o)
    link(o, pai)
    smooth(o)
    return o


def box(nome, centro, tam, material, pai=None, bis=0.015):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.active_object
    o.name = nome
    o.scale = tam
    o.location = centro
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(material)
    tirar_das_colecoes(o)
    link(o, pai)
    if bis:
        bevel(o, bis, 2)
    return o


def cil_y(nome, centro, r, h, material, seg=40, pai=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=r, depth=h)
    o = bpy.context.active_object
    o.name = nome
    o.location = centro
    o.data.materials.append(material)
    tirar_das_colecoes(o)
    link(o, pai)
    smooth(o)
    return o


def esfera(nome, centro, r, material, pai=None, seg=32):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(6, seg // 2), radius=r)
    o = bpy.context.active_object
    o.name = nome
    o.location = centro
    o.data.materials.append(material)
    tirar_das_colecoes(o)
    link(o, pai)
    smooth(o)
    return o


def malha(nome, bm, material, pai=None):
    me = bpy.data.meshes.new(nome)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nome, me)
    me.materials.append(material)
    link(o, pai)
    return o


def extrude_poly(nome, pts, esp, material, pai=None):
    bm = bmesh.new()
    vs = [bm.verts.new((x, y, -esp / 2)) for x, y in pts]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    vv = [v for v in r["geom"] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=(0, 0, esp), verts=vv)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return malha(nome, bm, material, pai)


# -------------------------------------------------------------- engrenagens
def gear(nome, raio, prof, passo, esp, eixo, material, janela=None, furos=None, pai=None):
    raiz = raio - prof
    N = 720
    base = janela[1] if janela else 0.0
    pts = []
    for i in range(N):
        a = (i / N) * math.pi * 2
        r = raiz
        if janela is None or (janela[0] - 1e-6 <= a <= janela[1] + 1e-6):
            u = (((base - a) / passo) % 1 + 1) % 1
            if u < 0.2:
                f = u / 0.2
            elif u < 0.5:
                f = 1
            elif u < 0.7:
                f = 1 - (u - 0.5) / 0.2
            else:
                f = 0
            r = raiz + prof * f
        pts.append((math.cos(a) * r, math.sin(a) * r))
    o = extrude_poly(nome, pts, esp, material, pai)
    cortes = [(0, 0, eixo)]
    if furos:
        n, rf, rr = furos
        for k in range(n):
            a = k / n * math.pi * 2
            cortes.append((math.cos(a) * rr, math.sin(a) * rr, rf))
    for k, (cx, cy, cr) in enumerate(cortes):
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=cr, depth=esp * 3, location=(cx, cy, 0))
        c = bpy.context.active_object
        tirar_das_colecoes(c)
        col.objects.link(c)
        c.parent = o
        bm_ = o.modifiers.new("furo%d" % k, "BOOLEAN")
        bm_.operation = "DIFFERENCE"
        bm_.object = c
        bm_.solver = "EXACT"
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=bm_.name)
        bpy.data.objects.remove(c)
    bevel(o, 0.012, 1)
    return o


# =================================================================== MODELO
def fantasma(nome, pts, esp):
    o = extrude_poly(nome, pts, esp, M["vidro"])
    bevel(o, 0.06, 2)
    w = o.modifiers.new("fio", "WIREFRAME")
    w.thickness = 0.008
    w.use_replace = False
    w.material_offset = 1
    o.data.materials.append(M["contorno"])
    return o


RECEPTOR = [(-2.7, 1.8), (7.6, 1.8), (7.6, -0.3), (5.0, -0.3), (5.0, -2.1), (-2.7, -2.1)]
EMPUNHADURA = [(-0.1, -2.0), (-2.3, -2.0), (-3.8, -6.3), (-1.6, -6.3)]
CARREGADOR = [(3.1, -2.0), (5.0, -2.0), (5.6, -6.5), (3.7, -6.7)]
COTA = [(-2.7, 1.9), (-6.4, 2.2), (-12.6, 1.4), (-12.9, -3.0), (-9.8, -3.0), (-6.4, -0.3), (-2.7, -1.0)]
GUARDA = [(0.0, -2.0), (3.2, -2.0), (3.2, -3.4), (0.2, -3.4), (0.2, -3.18), (3.0, -3.18), (3.0, -2.2), (0.0, -2.2)]
fantasma("receptor", RECEPTOR, 1.9)
fantasma("empunhadura", EMPUNHADURA, 1.5)
fantasma("carregador", CARREGADOR, 1.3)
fantasma("coronha", COTA, 1.7)
fantasma("guarda_mato", GUARDA, 0.5)
gm = cil_x("guarda_mao", 7.6, 22, 1.28, seg=6, material=M["vidro"])
w_ = gm.modifiers.new("fio", "WIREFRAME")
w_.thickness = 0.008
w_.use_replace = False
w_.material_offset = 1
gm.data.materials.append(M["contorno"])
cil_x("quebra_chama", 22, 25.2, 0.5, material=M["poli"])

box("placa", (0, -0.3, -0.82), (5.4, 3.7, 0.12), M["placa"])
for px, py in [(-2.4, 1.25), (2.3, 1.25), (-2.4, -1.85), (2.3, -1.85), (0.0, -1.85), (-0.4, 1.25)]:
    cil_x("pino", -0.3, 0.3, 0.12, y=py, z=0.7, material=M["aco"], seg=20).location.x = px

bateria_g = bpy.data.objects.new("bateria", None)
link(bateria_g)
bateria_g.location = (-7.9, 0.9, 0)
box("bat_corpo", (0, 0, 0), (5.4, 1.0, 1.2), M["bat"], bateria_g, 0.05)
box("bat_et", (0, 0, 0.62), (4.6, 0.7, 0.02), M["bat_et"], bateria_g, 0)
box("bat_term", (2.75, 0, 0), (0.2, 0.34, 0.34), M["latao"], bateria_g, 0.01)


def polilinha_curva(nome, pts, mat_, raio=0.055):
    cu = bpy.data.curves.new(nome, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = raio
    cu.bevel_resolution = 4
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, (x, y) in enumerate(pts):
        sp.points[i].co = (x, y, 0.2, 1)
    o = bpy.data.objects.new(nome, cu)
    cu.materials.append(mat_)
    link(o)
    return o


FIO1 = [(-5.2, 0.9), (-2.9, 0.9), (-2.9, -4.9), (-0.5, -4.9), (-0.5, -3.0)]
FIO2 = [(0.3, -3.0), (0.3, -5.3), (-1.35, -5.3), (-1.35, -4.6)]
polilinha_curva("fio1", FIO1, M["fio_v"])
polilinha_curva("fio2", FIO2, M["fio_p"])


def ponto_no_fio(pts, u):
    seg = [math.dist(pts[i], pts[i + 1]) for i in range(len(pts) - 1)]
    d = u * sum(seg)
    for i, s in enumerate(seg):
        if d <= s:
            k = d / s if s else 0
            return (pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k)
        d -= s
    return pts[-1]


NP = 14
pontos1 = [esfera("c1_%d" % i, (0, 0, 0.2), 0.1, M["corrente"], seg=12) for i in range(NP)]
pontos2 = [esfera("c2_%d" % i, (0, 0, 0.2), 0.1, M["corrente"], seg=12) for i in range(NP)]

box("term_a", (-0.5, -3.0, 0), (0.3, 0.3, 0.3), M["latao"], None, 0.02)
box("term_b", (0.3, -3.0, 0), (0.3, 0.3, 0.3), M["latao"], None, 0.02)
placa_pivo = bpy.data.objects.new("placa_pivo", None)
link(placa_pivo)
placa_pivo.location = (-0.5, -2.78, 0)
box("placa_chave", (0.4, 0, 0), (1.0, 0.09, 0.3), M["aco"], placa_pivo, 0.01)
box("bloco_contato", (-0.1, -3.45, -0.15), (1.3, 0.5, 0.6), M["verde"], None, 0.03)

gat_pivo = bpy.data.objects.new("gatilho", None)
link(gat_pivo)
gat_pivo.location = (1.0, -2.15, 0)
GAT = [(-0.18, 0.0), (0.18, 0.0), (0.2, -0.7), (0.5, -1.1), (0.62, -1.3), (0.5, -1.38), (0.22, -1.2), (-0.05, -0.8), (-0.18, -0.3)]
g_ = extrude_poly("gat_corpo", GAT, 0.5, M["preto"], gat_pivo)
bevel(g_, 0.03, 2)
haste = box("haste", (0.5, -2.62, 0), (1.0, 0.07, 0.2), M["aco"], None, 0.01)

cil_y("motor_casca", (-1.35, -3.45, 0), 0.66, 2.3, M["vidro_motor"])
cil_y("motor_tampa", (-1.35, -4.65, 0), 0.7, 0.18, M["poli"])
rotor = bpy.data.objects.new("rotor", None)
link(rotor)
rotor.location = (-1.35, -3.45, 0)
for i in range(6):
    a = i * math.pi / 3
    box("rotor_%d" % i, (math.cos(a) * 0.36, 0, math.sin(a) * 0.36), (0.2, 2.0, 0.2), M["cobre"], rotor, 0.02)
cil_y("eixo_motor", (0, 0, 0), 0.12, 2.4, M["aco"], 20, rotor)

pinhao_pai = bpy.data.objects.new("pinhao_pai", None)
link(pinhao_pai)
pinhao_pai.location = (-1.35, -2.12, 0)
pinhao_pai.rotation_euler = (math.pi / 2, 0, 0)
pinhao = gear("pinhao", 0.24, 0.07, math.tau / 7, 0.3, 0.06, M["latao"], pai=pinhao_pai)
bevel_g = gear("bevel", 0.9, 0.12, math.tau / 30, 0.26, 0.12, M["engr"], furos=(6, 0.13, 0.52))
bevel_g.location = (-0.8, -1.1, -0.35)
spur = gear("spur", 0.58, 0.1, math.tau / 18, 0.3, 0.12, M["engr2"])
spur.location = (-0.8, -1.1, 0.0)
setor = gear("setor", SETOR_R, 0.12, 0.2, 0.34, 0.14, M["setor"], janela=(math.pi / 2 - 1.6, math.pi / 2), furos=(5, 0.14, 0.5))
setor.location = (SETOR_C, -1.1, 0)

cil_x("cilindro", -0.6, 2.5, 0.64, material=M["vidro"], seg=64)
cil_x("cilindro_aro_a", -0.62, -0.5, 0.7, material=M["cil"], seg=64)
cil_x("cilindro_aro_b", 2.3, 2.5, 0.7, material=M["cil"], seg=64)
pist_cab = cil_x("pistao_cabeca", -0.19, 0.19, 0.58, material=M["pist"], seg=64)
pist_grp = bpy.data.objects.new("pistao_corpo", None)
link(pist_grp)
box("pist_corpo", (PISTAO_COMP / 2, 0.2, 0), (PISTAO_COMP, 0.5, 0.62), M["cil"], pist_grp, 0.04)

passo = 0.2
n = round(PISTAO_COMP / passo)
perf = [(0, 0), (PISTAO_COMP, 0)]
for i in range(n, 0, -1):
    x1 = i * passo
    perf += [(x1 - passo * 0.1, 0), (x1 - passo * 0.3, -0.12), (x1 - passo * 0.7, -0.12), (x1 - passo * 0.9, 0)]
extrude_poly("cremalheira", perf, 0.34, M["aco"], pist_grp)

cu = bpy.data.curves.new("mola", "CURVE")
cu.dimensions = "3D"
cu.bevel_depth = 0.06
cu.bevel_resolution = 4
sp = cu.splines.new("POLY")
NM = 360
sp.points.add(NM)
for i in range(NM + 1):
    s = i / NM
    a = s * 12 * math.tau
    sp.points[i].co = (s, math.cos(a) * 0.44, math.sin(a) * 0.44, 1)
mola = bpy.data.objects.new("mola", cu)
cu.materials.append(M["mola"])
link(mola)
mola.location = (-2.35, EIXO_Y, 0)
box("guia_mola", (-2.45, EIXO_Y, 0), (0.18, 1.3, 1.0), M["aco_esc"], None, 0.02)

cil_x("cabeca_cil", 2.5, 2.95, 0.62, material=M["poli"])
cil_x("bico", 2.95, 3.7, 0.22, material=M["latao"], seg=32)
box("camara_hop", (4.5, EIXO_Y, 0), (1.9, 1.1, 1.0), M["vidro"], None, 0.05)
cil_x("bucking", 3.8, 4.9, 0.34, material=M["borracha"], seg=40)
esfera("nub", (4.35, EIXO_Y + 0.2, 0), 0.13, M["borracha"])
dial = cil_y("dial_hop", (4.6, EIXO_Y + 0.85, 0), 0.36, 0.28, M["aco_esc"], 28)
dial.rotation_euler = (math.pi / 2, 0, 0)
mc = M["aco"].copy()
mc.name = "cano_m"
mc.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.35
try:
    mc.surface_render_method = "BLENDED"
except Exception:
    pass
cil_x("cano", 3.7, 24, 0.3, material=mc, seg=32)

ar_tubo = cil_x("ar_tubo", 2.95, 3.95, 0.15, material=M["ar"], seg=20)
ar_bolha = esfera("ar_bolha", (3.9, EIXO_Y, 0), 0.46, M["ar"], seg=24)

bb_grp = bpy.data.objects.new("bb", None)
link(bb_grp)
esfera("bb_esf", (0, 0, 0), 0.17, M["bb"], bb_grp, 40)
for i, (px, py) in enumerate([(0.17, 0), (0, 0.17), (-0.17, 0), (0, -0.17)]):
    esfera("bb_p%d" % i, (px, py, 0), 0.05, M["ponto"] if i % 2 else M["poli"], bb_grp, 12)
extras = []
for k in range(3):
    gx = bpy.data.objects.new("bbx%d" % k, None)
    link(gx)
    esfera("bbx_esf%d" % k, (0, 0, 0), 0.17, M["bb"], gx, 24)
    esfera("bbx_p%d" % k, (0.17, 0, 0), 0.05, M["ponto"], gx, 10)
    extras.append(gx)
rastro = cil_x("rastro", -0.8, 0.8, 0.2, y=0, material=M["ar"], seg=16, pai=bb_grp)
rastro.location = (-0.9, 0, 0)

# ============================================================== luz e camera


def luz(nome, tipo, loc, energia, cor=(1, 1, 1), tam=8):
    l = bpy.data.lights.new(nome, tipo)
    l.energy = energia
    l.color = cor
    if tipo == "AREA":
        l.size = tam
    o = bpy.data.objects.new(nome, l)
    o.location = loc
    scene.collection.objects.link(o)
    direcao = (Vector((0, 0, 0)) - Vector(loc))
    o.rotation_euler = direcao.to_track_quat("-Z", "Y").to_euler()
    return o


luz("key", "AREA", (8, -14, 14), 5200, (1, 0.97, 0.9), 14)
luz("rim_v", "AREA", (-14, 8, 6), 3600, (0.55, 0.95, 0.7), 10)
luz("rim_l", "AREA", (14, 6, -2), 2600, (1.0, 0.55, 0.35), 10)
luz("topo", "AREA", (2, -3, 18), 2400, (0.8, 0.9, 1.0), 20)

cam_d = bpy.data.cameras.new("cam")
cam_d.sensor_fit = "VERTICAL"
cam_d.sensor_height = 24
cam_d.clip_start = 0.1
cam_d.clip_end = 600
cam = bpy.data.objects.new("cam", cam_d)
scene.collection.objects.link(cam)
scene.camera = cam
cam_d.dof.use_dof = True
cam_d.dof.aperture_fstop = 5.6

wd = bpy.data.worlds.new("w")
wd.use_nodes = True
nt = wd.node_tree
for n_ in list(nt.nodes):
    nt.nodes.remove(n_)
saida_w = nt.nodes.new("ShaderNodeOutputWorld")
mix = nt.nodes.new("ShaderNodeMixShader")
lp = nt.nodes.new("ShaderNodeLightPath")
bg_cam = nt.nodes.new("ShaderNodeBackground")
wc = nt.nodes.new("ShaderNodeTexCoord")
wsep = nt.nodes.new("ShaderNodeSeparateXYZ")
nt.links.new(wc.outputs["Window"], wsep.inputs[0])
sub = nt.nodes.new("ShaderNodeMath"); sub.operation = "SUBTRACT"; sub.inputs[1].default_value = 0.42
nt.links.new(wsep.outputs["Y"], sub.inputs[0])
ab = nt.nodes.new("ShaderNodeMath"); ab.operation = "ABSOLUTE"
nt.links.new(sub.outputs[0], ab.inputs[0])
inv = nt.nodes.new("ShaderNodeMath"); inv.operation = "MULTIPLY_ADD"
inv.inputs[1].default_value = -1.4; inv.inputs[2].default_value = 1.0
nt.links.new(ab.outputs[0], inv.inputs[0])
ramp2 = nt.nodes.new("ShaderNodeValToRGB")
ramp2.color_ramp.elements[0].position = 0.0
ramp2.color_ramp.elements[0].color = (*hexc("#080a06"), 1)
ramp2.color_ramp.elements[1].position = 1.0
ramp2.color_ramp.elements[1].color = (*hexc("#222c19"), 1)
nt.links.new(inv.outputs[0], ramp2.inputs["Fac"])
nt.links.new(ramp2.outputs["Color"], bg_cam.inputs["Color"])
bg_env = nt.nodes.new("ShaderNodeBackground")
bg_env.inputs["Strength"].default_value = 2.4
tc = nt.nodes.new("ShaderNodeTexCoord")
sep = nt.nodes.new("ShaderNodeSeparateXYZ")
ramp = nt.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].position = 0.35
ramp.color_ramp.elements[0].color = (*hexc("#2a3326"), 1)
ramp.color_ramp.elements[1].position = 0.85
ramp.color_ramp.elements[1].color = (*hexc("#c8d4b8"), 1)
nt.links.new(tc.outputs["Generated"], sep.inputs[0])
nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
nt.links.new(ramp.outputs["Color"], bg_env.inputs["Color"])
nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
nt.links.new(bg_env.outputs["Background"], mix.inputs[1])
nt.links.new(bg_cam.outputs["Background"], mix.inputs[2])
nt.links.new(mix.outputs["Shader"], saida_w.inputs["Surface"])
scene.world = wd

# ========================================================== render settings
if MODO == "frame":
    escala = float(ARGS[3]) if len(ARGS) > 3 else 1.0
    amostras = int(ARGS[4]) if len(ARGS) > 4 else 48
else:
    escala = float(ARGS[2]) if len(ARGS) > 2 else 1.0
    amostras = int(ARGS[3]) if len(ARGS) > 3 else 48
scene.render.resolution_x = int(1080 * escala)
scene.render.resolution_y = int(1920 * escala)
scene.render.resolution_percentage = 100
scene.eevee.taa_render_samples = amostras
try:
    scene.eevee.use_raytracing = True
except Exception:
    pass
scene.view_settings.view_transform = "Standard"
scene.view_settings.look = "None"


# ============================================================ por quadro
def emissao(m, f):
    m.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = f


def aplicar(f):
    f = max(0, min(TL["frames"] - 1, f))
    q = Q[f]
    e, c = q["e"], q["c"]
    t = f / TL["fps"]

    rear = e["pistao"] - PISTAO_COMP
    pist_cab.location.x = e["pistao"] - 0.19
    pist_grp.location = (rear, EIXO_Y - 0.46, 0)
    mola.scale.x = max(0.2, rear + 2.35)
    th = e["setor"]
    setor.rotation_euler.z = th
    spur.rotation_euler.z = -th * (SETOR_R / 0.58)
    bevel_g.rotation_euler.z = -th * (SETOR_R / 0.58)
    pinhao.rotation_euler.z = th * (SETOR_R / 0.58) * (0.9 / 0.24)
    rotor.rotation_euler.y = e["rotor"]
    gat_pivo.rotation_euler.z = -0.5 * e["gatilho"]
    haste.location.x = 0.5 - 0.45 * e["gatilho"]
    placa_pivo.rotation_euler.z = 0.5 * (1 - e["contato"])

    emissao(M["fio_v"], e["fio1"] * 0.9)
    emissao(M["fio_p"], e["fio2"] * 0.9)
    emissao(M["bat"], e["bateria"] * 0.15)
    emissao(M["bat_et"], e["bateria"] * 0.5)

    for pts, pool, cor in ((FIO1, pontos1, e["fio1"]), (FIO2, pontos2, e["fio2"])):
        for i, p_ in enumerate(pool):
            if cor > 0.02:
                u = ((t * 0.28 + i / NP) % 1 + 1) % 1
                x, y = ponto_no_fio(pts, u)
                p_.location = (x, y, 0.2)
                p_.scale = (cor, cor, cor)
                p_.hide_render = False
            else:
                p_.hide_render = True

    visivel = e["bbVisivel"]
    bb_grp.hide_render = not visivel
    for ch in bb_grp.children:
        ch.hide_render = not visivel
    bb_grp.location = (e["bbX"], EIXO_Y, 0)
    bb_grp.rotation_euler.z = e["bbGiro"]
    rastro.hide_render = not (0 < e["disparoU"] < 1 and visivel)
    for k, g2 in enumerate(extras):
        on = k < len(e["extras"])
        g2.hide_render = not on
        for ch in g2.children:
            ch.hide_render = not on
        if on:
            g2.location = (e["extras"][k], EIXO_Y, 0)
            g2.rotation_euler.z = 14 * t

    a = e["ar"]
    ar_tubo.hide_render = a <= 0
    ar_bolha.hide_render = a <= 0
    if a > 0:
        ar_bolha.location.x = 3.9 + a * 0.8
        s_ = 1 - a * 0.5
        ar_bolha.scale = (s_, s_, s_)

    p0 = P(*c["pos"])
    alvo = P(*c["alvo"])
    cam.location = p0
    dirv = alvo - p0
    cam.rotation_euler = dirv.to_track_quat("-Z", "Y").to_euler()
    cam_d.lens = (cam_d.sensor_height / 2) / math.tan(math.radians(c["fov"]) / 2)
    cam_d.dof.focus_distance = max(0.5, dirv.length)


def antes_do_quadro(scn, *_):
    aplicar(scn.frame_current)


bpy.app.handlers.frame_change_pre.append(antes_do_quadro)

if MODO == "frame":
    f = int(ARGS[1])
    scene.frame_set(f)
    aplicar(f)
    scene.render.image_settings.file_format = "PNG"
    scene.render.filepath = os.path.abspath(ARGS[2])
    bpy.ops.render.render(write_still=True)
else:
    ini = int(ARGS[4]) if len(ARGS) > 4 else 0
    fim = int(ARGS[5]) if len(ARGS) > 5 else TL["frames"] - 1
    scene.frame_start, scene.frame_end = ini, fim
    scene.render.image_settings.file_format = "PNG"
    os.makedirs(os.path.abspath(ARGS[1]), exist_ok=True)
    scene.render.filepath = os.path.join(os.path.abspath(ARGS[1]), "q_")
    bpy.ops.render.render(animation=True)
