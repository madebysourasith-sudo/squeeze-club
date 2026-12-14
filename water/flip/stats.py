import gzip,numpy as np,sys
from pathlib import Path
def mesh(name,frame):
 d=gzip.open(f'{name}/mesh/fluid_mesh_{frame:04d}.bobj.gz').read()
 n=int.from_bytes(d[:4],'little')
 v=np.frombuffer(d,'<f',offset=4,count=n*3).reshape(-1,3)
 f=np.frombuffer(d,'<i',offset=12+n*24).reshape(-1,3)
 return v*10.6+np.array([0,0,-1.46]),f
def points(name,f):
 v=np.frombuffer(gzip.open(f'{name}/data/pVel_{f:04d}.uni').read(),'<f',offset=292).reshape(-1,3)
 p=gzip.open(f'{name}/data/pp_{f:04d}.uni').read()
 dims=np.frombuffer(p,'<i',offset=8,count=3)
 xyz=np.frombuffer(p,'<f',offset=292).reshape(-1,4)[:,:3]
 h=10.6/dims[0]
 return (xyz-dims*.5)*h+np.array([0,0,-1.46]),v*h*2.
if __name__=='__main__':
 for f in map(int,sys.argv[2:]):
  v,t=mesh(sys.argv[1],f)
  p,vel=points(sys.argv[1],f)
  print(f,len(v),len(p),np.round(v.min(0),2),np.round(v.max(0),2),np.round(v.mean(0),2),np.round(vel.std(0),2))
