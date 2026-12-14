"""Big Fizz • Cycles studio. Run from a folder containing the FLP1 playback cache."""
import bpy, numpy as np, os, sys, math, struct, time
from pathlib import Path
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
samples=int(args[0]) if args else 16
frames=list(map(int,args[1:])) or list(range(1,34))
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.engine='CYCLES'
sc.render.resolution_x=1280;sc.render.resolution_y=576
sc.render.resolution_percentage=100
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.color_mode='RGBA'
sc.render.image_settings.compression=20
sc.render.film_transparent=True
sc.render.use_persistent_data=True
sc.render.fps=48
sc.frame_start=1;sc.frame_end=33
sc.cycles.samples=samples
sc.cycles.use_denoising=True
sc.cycles.denoiser='OPENIMAGEDENOISE'
sc.cycles.use_adaptive_sampling=False
sc.cycles.max_bounces=14
sc.cycles.transmission_bounces=12
sc.cycles.glossy_bounces=10
sc.cycles.diffuse_bounces=2
sc.cycles.sample_clamp_indirect=32
sc.cycles.blur_glossy=.075
sc.cycles.pixel_filter_type='BLACKMAN_HARRIS'
sc.cycles.filter_width=1.27
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=-.32
try:
    p=bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type='METAL'
    p.refresh_devices()
    for d in p.devices:d.use=d.type=='METAL'
    if any(d.use for d in p.devices):
        sc.cycles.device='GPU'
        sc.cycles.denoising_use_gpu=True
except (TypeError,AttributeError):pass
# Reconstruct the same cubic poses as the browser. XYZ in Blender is X,-Z,Y on the web.
with open('flight.bin','rb') as f:
    tag,n,tri,count,anchor,spacing=struct.unpack('<4s5I',f.read(24))
    assert tag==b'FLP1'
    faces=np.fromfile(f,'<u2',tri*3).reshape(-1,3)
    keys=np.empty((count,n,3),np.float32)
    keys[anchor]=np.fromfile(f,'<i2',n*3).reshape(-1,3)/6000
    for delta in (-1,1):
        v=np.zeros_like(keys[0])
        for i in range(anchor+delta,-1 if delta<0 else count,delta):
            scale=struct.unpack('<f',f.read(4))[0]
            v+=np.fromfile(f,'i1',n*3).reshape(-1,3)*scale
            keys[i]=keys[i-delta]+v
def pose(t):
    q=(t-1)/spacing;i=min(int(q),count-2);u=q-i
    a,b,c,d=keys[[max(0,i-1),i,i+1,min(i+2,count-1)]]
    p=-.5*u*(1-u)**2*a+(1-u*u*(2.5-1.5*u))*b+(.5*u+u*u*(2-1.5*u))*c-.5*u*u*(1-u)*d
    return np.stack([1.052*p[:,0],-p[:,2],.918*p[:,1]+.055],axis=1)
m=bpy.data.meshes.new('Mantaflow • tracked surface')
m.from_pydata(pose(1).tolist(),[],faces.tolist());m.update()
o=bpy.data.objects.new('Squeeze Club • FLIP',m);sc.collection.objects.link(o)
bpy.context.view_layer.objects.active=o;o.select_set(True)
bpy.ops.object.shade_smooth()
o.shape_key_add(name='Launch')
for t in range(2,34):
    key=o.shape_key_add(name='Frame %02d'%t,from_mix=False)
    key.data.foreach_set('co',pose(t).ravel())
    for delta in (-1,0,1):
        key.value=float(delta==0);key.keyframe_insert('value',frame=t+delta)
for k in o.data.shape_keys.animation_data.action.fcurves:
    for p in k.keyframe_points:p.interpolation='LINEAR'
smooth=o.modifiers.new('Surface tension','SMOOTH');smooth.factor=.43;smooth.iterations=2
sub=o.modifiers.new('Macro polish','SUBSURF');sub.levels=1;sub.render_levels=1
def mat(name):
    x=bpy.data.materials.new(name);x.use_nodes=True
    tree=x.node_tree;tree.nodes.clear()
    out=tree.nodes.new('ShaderNodeOutputMaterial');out.location=(280,0)
    return x,tree,out
water,tree,out=mat('Sparkling citrus • IOR 1.338')
glass=tree.nodes.new('ShaderNodeBsdfGlass')
glass.inputs['Color'].default_value=(1,.988,.966,1)
glass.inputs['Roughness'].default_value=.018
glass.inputs['IOR'].default_value=1.338
tree.links.new(glass.outputs[0],out.inputs['Surface'])
absorb=tree.nodes.new('ShaderNodeVolumeAbsorption');absorb.location=(0,-225)
absorb.inputs['Color'].default_value=(1,.78,.07,1)
absorb.inputs['Density'].default_value=1.28
tree.links.new(absorb.outputs[0],out.inputs['Volume'])
m.materials.append(water)
# The camera sees the isolated splash. All other rays see a full 360 degree set.
sc.world=bpy.data.worlds.new('Cove');sc.world.color=(.034,.013,.098)
D=5.8/.176
W=11.8
Z=-1.08
bpy.ops.object.camera_add(location=(0,-D,0),rotation=(math.pi/2,0,0))
cam=bpy.context.object;sc.camera=cam;cam.name='Macro • projection plate'
cam.data.lens=cam.data.sensor_width*D/W
cam.data.shift_y=Z/W
def point(obj,target=(0,0,-1)):
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('Z','Y').to_euler()
def panel(name,loc,width,height,c,power,roll=0,target=(0,0,-1)):
    bpy.ops.mesh.primitive_plane_add(size=1,location=loc)
    obj=bpy.context.object;obj.name=name
    point(obj,target)
    obj.rotation_euler.rotate_axis('Z',roll)
    obj.scale=(width,height,1)
    obj.visible_camera=False
    x,tree,out=mat(name)
    em=tree.nodes.new('ShaderNodeEmission')
    em.inputs[0].default_value=(*c,1);em.inputs[1].default_value=power
    tree.links.new(em.outputs[0],out.inputs['Surface']);obj.data.materials.append(x)
    return obj
white=(1,.976,.91);warm=(1,.77,.21);cool=(.64,.80,1)
panel('Violet cyclorama',(0,10,-.8),42,24,(.155,.037,.638),.62)
panel('Backlight • lower strip',(0,7,-3.25),17,.56,warm,13,-.09)
panel('Backlight • edge',(0,7,1.7),13,.36,white,20,.08)
panel('Overhead diffusion',(-1,0,7),10,4,cool,3.6,.24)
panel('Key • double strip',(-6,-5,4),2.3,8,white,22,.48)
panel('Key • edge',(-7.4,-4,3),.42,7,cool,34,.48)
panel('Rim • right',(7,2,3),1.3,10,white,29,-.34)
panel('Rim • right edge',(7,1,3),.15,11,warm,38,-.34)
panel('Black flag',(5,-6,.9),5,9,(0,0,0),0)
panel('Bounce • lower',(1,-3,-5.2),13,3.3,warm,3.5,.24)
panel('Negative fill',(-5,1,-4.6),7,3,(.018,.003,.001),1)
panel('Floor • kicker',(-1,4,-5.1),13,.37,white,20,-.32)
panel('Floor • amber',(4,1,-5.4),8,1.2,warm,7,.37)
panel('Camera side reflection',(1,-9,1.2),8,1.48,cool,4.6,-.23)
panel('Left blade',(-7,1,1.2),.36,9,warm,26,.25)
sc.frame_set(13)
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Big Fizz - Cycles.blend'),compress=True)
Path('frames').mkdir(exist_ok=True)
for i in frames:
    start=time.time();sc.frame_set(i)
    sc.render.filepath=os.path.abspath('frames/%02d.png'%i)
    bpy.ops.render.render(write_still=True)
    print('PLATE',i,time.time()-start,flush=True)
