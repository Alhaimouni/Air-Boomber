"""Pictures of the models for checking them: faces seen from behind come out magenta."""
import math, os
import bpy
from mathutils import Vector


def draw(show, folder, col, srgb):
    os.makedirs(folder, exist_ok=True)
    sc = bpy.context.scene
    m = bpy.data.materials.new('look')
    m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    N = lambda k: t.nodes.new('ShaderNode' + k)
    c, k, d, e, g, mix, o = N('VertexColor'), N('VertexColor'), N('BsdfDiffuse'), N('Emission'), N('NewGeometry'), N('MixShader'), N('OutputMaterial')
    c.layer_name, k.layer_name = 'col', 'mask'
    gl, mg, sep = N('BsdfGlossy'), N('MixShader'), N('SeparateColor')
    gl.inputs['Roughness'].default_value, gl.inputs['Color'].default_value = 0.05, (0.35, 0.4, 0.45, 1)
    e.inputs[0].default_value = (1, 0, 1, 1)
    L = t.links.new
    L(k.outputs[0], sep.inputs[0]); L(c.outputs[0], d.inputs[0]); L(sep.outputs[0], mg.inputs[0]); L(d.outputs[0], mg.inputs[1]); L(gl.outputs[0], mg.inputs[2])
    L(g.outputs['Backfacing'], mix.inputs[0]); L(mg.outputs[0], mix.inputs[1]); L(e.outputs[0], mix.inputs[2]); L(mix.outputs[0], o.inputs[0])
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.45, 0.6, 0.85, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.7
    s = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); s.data.energy = 3.5; s.rotation_euler = (0.85, 0.1, -0.6); sc.collection.objects.link(s)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.angle = math.radians(35)
    sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples = 760, 560, 16
    sc.view_settings.view_transform = 'Standard'
    for hi, lo in show:
        lo.hide_render = hi.hide_render = True
    for hi, lo in show:
        hi.data.materials.clear(); hi.data.materials.append(m); hi.hide_render = False
        P = [Vector(v) for v in hi.bound_box]
        mid = (P[0] + P[6]) / 2; r = (P[6] - P[0]).length / 2
        for n, d in (('front', (0.55, -1, 0.38)), ('back', (-0.7, 1, 0.55))):
            v = Vector(d).normalized()
            cam.location = mid + v * r * 3.7
            cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler()
            sc.render.filepath = os.path.join(os.path.abspath(folder), hi.name + '-' + n + '.png')
            bpy.ops.render.render(write_still=True)
        hi.hide_render = True
