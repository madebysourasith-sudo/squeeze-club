"""Mantaflow FLIP cache for the slow-motion can splash. Run on Big Fizz.blend."""
import bpy, os, sys, math, time
from pathlib import Path
from math import sin,cos,pi
args=sys.argv[sys.argv.index('--')+1:]
name,res,frames,scale=args[:4]
root=Path.cwd()
folder=root/name
folder.mkdir(exist_ok=True)
start=time.time()
scene=bpy.context.scene
scene.frame_start=1;scene.frame_end=int(frames)
scene.render.fps=48
scene.gravity=(0,0,-9.81)
scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
def select(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active=o
def apply(o):
    select(o)
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
def physics(o,kind):
    mod=o.modifiers.new(kind,'FLUID')
    mod.fluid_type=kind
    bpy.context.view_layer.update()
    return getattr(mod,kind.lower()+'_settings')
def liquid(o,v):
    settings=physics(o,'FLOW')
    settings.flow_type='LIQUID';settings.flow_behavior='GEOMETRY'
    settings.surface_distance=0.25
    settings.use_initial_velocity=True
    settings.velocity_coord=v
    o.display_type='WIRE';o.hide_render=True
    return settings
src=next(o for o in scene.objects if o.type=='MESH')
src.name='Launch surface'
apply(src)
import bmesh,random
from mathutils import Vector
rng=random.Random(324)
src.scale=(.766,.772,.973)
src.location.z=-.256
apply(src)
count=16
for j in range(count):
    # Cut and cap wedges so each source can carry a local initial velocity.
    a=j*2*pi/count
    bm=bmesh.new();bm.from_mesh(src.data)
    for side in [-1,1]:
        edge=a+side*pi/count
        axis=Vector((-sin(edge),cos(edge),0))*side
        part=bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],
             plane_co=(0,0,0),plane_no=axis,clear_outer=True,dist=.00001)
        border=[e for e in part['geom_cut'] if isinstance(e,bmesh.types.BMEdge) and e.is_boundary]
        if border:bmesh.ops.holes_fill(bm,edges=border,sides=0)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    geo=bpy.data.meshes.new('Reservoir');bm.to_mesh(geo);bm.free()
    o=bpy.data.objects.new('Crest %02d'%j,geo)
    bpy.context.collection.objects.link(o)
    o.location.z=src.location.z
    speed=3.62+.39*sin(4*a+.4)+.37*cos(7*a)
    rise=2.56+.55*cos(5*a+.8)+.26*cos(7*a)
    s=liquid(o,(speed*cos(a+.108),speed*.78*sin(a+.108),rise))
    s.surface_distance=.41
src.hide_render=True
src.hide_set(True)
# Spurts tear away from the faster moving crests.
for j,(x,y,z) in enumerate([(-4.26,-.21,-.62),(-3.47,.67,-.33),(-2.92,1.96,.22),(-2.86,-1.42,-1.35),(2.24,2.05,.33),(3.58,.43,-.25),(3.98,.08,-.43),(3.1,-1.28,-.95),(1.58,-1.86,-1.08)]):
    for k in range(2):
        a=math.atan2(y,x)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.121-.027*k,
            location=(x*.766+.13*k*cos(a),y*.772+.12*k*sin(a),z*.973-.192+.33*k))
        o=bpy.context.object
        o.name='Lip %02d.%d'%(j,k)
        speed=3.58+k*.58+rng.uniform(-.4,.4)
        s=liquid(o,(speed*cos(a+.14),speed*.87*sin(a+.14),2.42+k*.95+rng.uniform(-.32,.34)))
        s.surface_distance=.065
bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.92,depth=4.12,location=(0,0,0),rotation=(.20,.23,0))
can=bpy.context.object
can.name='Can collider'
apply(can)
physics(can,'EFFECTOR')
can.display_type='WIRE';can.hide_render=True
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,0,-1.46))
tank=bpy.context.object
tank.name='Big Fizz • FLIP'
tank.dimensions=(10.6,8.9,5.46)
apply(tank)
d=physics(tank,'DOMAIN')
d.domain_type='LIQUID'
d.cache_type='ALL'
d.cache_mesh_format='BOBJECT'
d.cache_data_format='UNI'
d.cache_directory=str(folder)
d.cache_frame_start=1;d.cache_frame_end=int(frames)
d.cache_resumable=False
d.resolution_max=int(res)
d.time_scale=1
d.timesteps_min=1;d.timesteps_max=4
d.simulation_method='FLIP'
d.flip_ratio=.938
d.particle_randomness=.21
d.use_mesh=True
d.mesh_scale=int(scale)
d.mesh_generator='IMPROVED'
d.mesh_particle_radius=1.84
d.mesh_smoothen_pos=4;d.mesh_smoothen_neg=2
for side in ('front','back','left','right','top','bottom'):setattr(d,'use_collision_border_'+side,False)
tank.data.materials.append(src.data.materials[0])
select(tank)
scene.frame_set(1)
def step(s,*a):print('SIM',s.frame_current,round(time.time()-start,2),flush=True)
bpy.app.handlers.frame_change_pre.append(step)
bpy.ops.wm.save_as_mainfile(filepath=str(root/(name+'.blend')))
print('Bake',d.cache_directory,d.resolution_max,d.simulation_method,flush=True)
result=bpy.ops.fluid.bake_all()
print('Finish',result,d.has_cache_baked_data,d.has_cache_baked_mesh,flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(root/(name+'.blend')))
