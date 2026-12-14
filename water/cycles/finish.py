"""Save an isolated camera view without changing the Cycles light paths."""
import bpy,os
os.makedirs('studio',exist_ok=True)
sc=bpy.context.scene
sc.frame_set(13)
sc.render.filepath='//frames/'
for ob in sc.objects:
    if ob.type=='MESH' and ob.name!='Squeeze Club • FLIP':ob.hide_set(True)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            sp=area.spaces.active
            sp.region_3d.view_perspective='CAMERA'
            sp.region_3d.view_camera_zoom=12
            sp.overlay.show_overlays=False
            sp.shading.light='STUDIO'
            sp.shading.color_type='SINGLE'
            sp.shading.single_color=(1.,.56,.14)
            sp.shading.show_cavity=True
sc.cycles.samples=16
sc.render.fps=48
bpy.context.preferences.filepaths.save_version=0
assert sc.render.engine=='CYCLES' and sc.camera
assert len(bpy.data.objects['Squeeze Club • FLIP'].data.shape_keys.key_blocks)==33
print('Studio',len(sc.objects),'objects',sc.cycles.max_bounces,'bounces')
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('studio/Big Fizz - Cycles.blend'),compress=True)
