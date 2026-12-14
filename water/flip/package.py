"""Store the raw Blender scene beside its FLIP cache with relative paths."""
import bpy,os
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
obj=bpy.data.objects['Big Fizz • FLIP']
d=obj.modifiers['DOMAIN'].domain_settings
print('Cache',d.cache_directory,d.has_cache_baked_data,d.has_cache_baked_mesh)
assert d.has_cache_baked_mesh and d.has_cache_baked_data
bpy.ops.file.make_paths_relative()
for other in scene.objects:
    if other!=obj:other.hide_set(True)
scene.frame_set(13)
obj.display_type='TEXTURED'
for screen in bpy.data.screens:
    for a in screen.areas:
        if a.type=='VIEW_3D':
            vs=a.spaces.active
            vs.overlay.show_overlays=False
            vs.region_3d.view_distance=9.75
            vs.region_3d.view_location=(0,0,-1.)
            vs.region_3d.view_rotation=(.765, .644,0,0)
            vs.region_3d.view_perspective='ORTHO'
            vs.shading.light='STUDIO'
            vs.shading.color_type='SINGLE'
            vs.shading.single_color=(1,.54,.107)
            vs.shading.show_cavity=True
obj.select_set(False)
print('Relative',d.cache_directory)
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('Big Fizz Simulation.blend'),compress=True)
