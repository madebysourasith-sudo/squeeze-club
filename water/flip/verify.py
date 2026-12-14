import bpy
obj=bpy.data.objects['Big Fizz • FLIP']
d=obj.modifiers['DOMAIN'].domain_settings
print('Cache',d.cache_directory,d.has_cache_baked_data,d.has_cache_baked_mesh)
seen=[]
for t in (1,13,25,33,8):
    bpy.context.scene.frame_set(t)
    ev=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    seen.append(len(ev.data.vertices))
    print('Frame %d: %d vertices'%(t,seen[-1]))
assert len(set(seen))==len(seen) and min(seen)>10000
