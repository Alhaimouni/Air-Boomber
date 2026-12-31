"""Pictures of the model straight from Blender: python look.py <work folder> out.png [view ...]"""
import bpy, sys, math, os
from mathutils import Vector
W = sys.argv[1]; out = sys.argv[2]; views = sys.argv[3:] or ['left', 'top', 'q', 'rear']
bpy.ops.wm.open_mainfile(filepath=os.path.join(W, 'f16jo.blend')); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.render.resolution_x = 1100; sc.render.resolution_y = 620
w = bpy.data.worlds.new('q'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .65, .8, 1)
s = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); s.data.energy = 3; s.rotation_euler = (.7, .3, .6); sc.collection.objects.link(s); sc.view_settings.view_transform = 'Standard'
C = dict(skin=(.18, .2, .22), light=(.5, .5, .5), glass=(.3, .25, .1), smoke=(.02, .02, .02), dark=(.02, .02, .02), hole=(0, 0, 0), frame=(.05, .05, .05), tire=(.02, .02, .02), missile=(.6, .6, .6), white=(.7, .7, .7), hub=(.7, .7, .7), bay=(.6, .6, .5), grey=(.2, .2, .23))
for m in bpy.data.materials:
    m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF')
    if b: b.inputs['Base Color'].default_value = (*C.get(m.name, (.3, .3, .3)), 1); b.inputs['Roughness'].default_value = .5
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
P = {'left': ((-30, 0, 0), 28, 0), 'top': ((0, 0, 40), 28, 0), 'q': ((-12, 17, 5), 28, 0), 'rear': ((-9, -17, 6), 28, 0), 'under': ((-9, 9, -10), 26, 0), 'front': ((0, 30, 1), 20, 0), 'cock': ((-5, 9, 3.4), 24, 3.3), 'low': ((-7, 8, -1.2), 34, 1.0)}
# nose to +y, right wing to +x
# the root turns the game's frame into Blender's: nose to +y
from PIL import Image
ims = []
for v in views:
    p, f, ty = P[v]; t = Vector((0, ty, .3 if v != 'low' else -1)); cam.location = Vector(p); d = t - cam.location; cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler() if v != 'top' else (0, 0, math.pi/2); cam.data.angle = math.radians(f); sc.render.filepath = f'/tmp/_{v}.png'; bpy.ops.render.render(write_still=True); ims.append(Image.open(f'/tmp/_{v}.png').convert('RGB'))
n = 2 if len(ims) > 1 else 1; r = -(-len(ims)//n); S = Image.new('RGB', (1100*n, 620*r)); [S.paste(i, (k % n*1100, k//n*620)) for k, i in enumerate(ims)]; S.save(out)
