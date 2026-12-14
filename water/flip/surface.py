import bpy,sys,os,numpy as np,struct
sys.path.insert(0,os.getcwd())
from stats import mesh
name,f,passes=sys.argv[sys.argv.index('--')+1:]
xyz,faces=mesh(name,int(f))
bpy.ops.wm.read_factory_settings(use_empty=True)
m=bpy.data.meshes.new('Mantaflow • surface')
m.from_pydata(xyz.tolist(),[],faces.tolist())
m.update()
obj=bpy.data.objects.new('FLIP • '+f,m)
bpy.context.collection.objects.link(obj)
bpy.context.view_layer.objects.active=obj
obj.select_set(True)
bpy.ops.object.editmode_toggle()
bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.normals_make_consistent(inside=False)
bpy.ops.object.editmode_toggle()
def relax(n,amount=.68):
    mod=obj.modifiers.new('Relax','SMOOTH');mod.iterations=n;mod.factor=amount
    bpy.ops.object.modifier_apply(modifier=mod.name)
relax(int(passes))
mod=obj.modifiers.new('Browser','DECIMATE')
mod.ratio=min(1,113000/len(m.polygons))
bpy.ops.object.modifier_apply(modifier=mod.name)
relax(2,.46)
bpy.ops.object.shade_smooth()
m.calc_loop_triangles()
v=np.empty((len(m.vertices),3),np.float32)
n=np.empty_like(v)
indices=np.empty((len(m.loop_triangles),3),np.int32)
m.vertices.foreach_get('co',v.ravel())
m.vertices.foreach_get('normal',n.ravel())
m.loop_triangles.foreach_get('vertices',indices.ravel())
print(len(v),len(indices),v.min(0),v.max(0))
assert len(v)<65536
np.savez('reference.npz',v=v,f=indices,n=n)
def web(arr):
    return np.stack([arr[:,0],arr[:,2],-arr[:,1]],axis=-1)
a=web(v);a[:,1]-=.21
with open('preview.bin','wb') as b:
    b.write(struct.pack('<II',len(v),len(indices)))
    data=np.zeros((len(v),10),np.uint8)
    data[:,:6]=np.round(a*6100).astype('<i2').view(np.uint8)
    data[:,6:9]=np.round(web(n)*127).astype(np.int8).view(np.uint8)
    b.write(data.tobytes());b.write(indices.astype('<u2').tobytes())
