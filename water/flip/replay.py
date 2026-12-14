"""Animated, self-contained Blender preview of the tracked splash."""
import bpy,os,numpy as np
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.fps=24
motion=np.load('motion.npy')
m=bpy.data.meshes.new('Fitted liquid surface')
m.from_pydata(motion[0].tolist(),[],np.load('reference.npz')['f'].tolist())
m.update()
o=bpy.data.objects.new('Squeeze Club • FLIP playback',m)
sc.collection.objects.link(o)
bpy.context.view_layer.objects.active=o
o.select_set(True)
bpy.ops.object.shade_smooth()
sc.frame_start=1;sc.frame_end=len(motion)
o.shape_key_add(name='Launch')
for t,v in enumerate(motion[1:],2):
    k=o.shape_key_add(name='Frame %02d'%t,from_mix=False)
    k.data.foreach_set('co',v.ravel())
    for delta in [-1,0,1]:
        k.value=float(delta==0);k.keyframe_insert('value',frame=t+delta)
for k in o.data.shape_keys.animation_data.action.fcurves:
    for p in k.keyframe_points:p.interpolation='LINEAR'
material=bpy.data.materials.new('Citrus • IOR 1.338')
material.use_nodes=True
bs=material.node_tree.nodes.get('Principled BSDF')
bs.inputs['Transmission Weight'].default_value=1
bs.inputs['Base Color'].default_value=(1.,.83,.445,1.)
bs.inputs['Roughness'].default_value=.048
bs.inputs['IOR'].default_value=1.338
m.materials.append(material)
sc.world=bpy.data.worlds.new('Ultraviolet')
sc.world.color=(.103,.021,.48)
sc.render.engine='CYCLES'
sc.cycles.samples=40;sc.cycles.use_denoising=True
sc.render.resolution_x=1600;sc.render.resolution_y=900
target=Vector((0,0,-1.02))
def point(obj):
    obj.rotation_euler=(target-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,-16,2.12))
cam=bpy.context.object;point(cam);sc.camera=cam
cam.data.lens=52
for xyz,w,h,p in [((-4,-3,6),5,.8,1300),((4,2,4),2,5,1100),((0,4,.6),8,.54,1110),((1,-3,-4),6,.38,820)]:
    bpy.ops.object.light_add(type='AREA',location=xyz)
    lamp=bpy.context.object;point(lamp)
    lamp.data.shape='RECTANGLE';lamp.data.size=w;lamp.data.size_y=h;lamp.data.energy=p
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=o
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            vs=a.spaces.active
            vs.overlay.show_overlays=False
            vs.region_3d.view_distance=9.8
            vs.region_3d.view_location=target
            vs.region_3d.view_rotation=cam.rotation_euler.to_quaternion()
            vs.region_3d.view_perspective='ORTHO'
            vs.shading.light='STUDIO'
            vs.shading.color_type='SINGLE'
            vs.shading.single_color=(1,.55,.09)
            vs.shading.show_cavity=True
sc.frame_set(13)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Big Fizz - Replay.blend'),compress=True)
