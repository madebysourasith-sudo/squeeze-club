"""Transport a stable web mesh with Blender's particle velocities and surface samples."""
from stats import mesh,points
from pathlib import Path
import sys, numpy as np, struct, time
from scipy.spatial import cKDTree
from scipy.sparse import csr_matrix
from scipy.ndimage import gaussian_filter1d
name,apex,end=sys.argv[1:4]
apex,end=int(apex),int(end)
ref=np.load('reference.npz')
v,f=ref['v'],ref['f']
x,y=f.ravel(),np.roll(f,1,axis=1).ravel()
W=csr_matrix((np.ones(len(x),np.float32),(x,y)),shape=(len(v),len(v)))
W=W+W.T
W=W.multiply(1./np.maximum(W.sum(1),1.)).tocsr()
def blend(a,weight,n=1):
    for _ in range(n):
        a=(1-weight)*a+weight*(W@a)
    return a
def sample(p,pts,values,k,r):
    dist,j=cKDTree(pts).query(p,k=k,workers=3)
    weight=np.exp((dist[:,0:1]**2-dist**2)/(2*r*r))
    weight/=weight.sum(1,keepdims=True)
    return np.einsum('ik,ikj->ij',weight,values[j]).astype(np.float32)
def step(p,i,stepdir):
    # FLIP particle speeds are in grid cells per solver time unit. Advance
    # one 48 fps interval, then register to the actual next isosurface.
    pp,vel=points(name,i)
    pred=sample(p,pp,vel,18,.088)*(stepdir/48.)
    pred=blend(pred,.53,2)
    surf,_=mesh(name,i+stepdir)
    estimate=p+pred
    delta=sample(estimate,surf,surf,5,.041)-estimate
    length=np.linalg.norm(delta,axis=1,keepdims=True)
    delta*=np.minimum(.37,.016/np.maximum(length,.0001))
    return estimate+blend(delta,.53,3)
frames=np.empty((end,len(v),3),np.float32)
frames[apex-1]=v
for direction in (-1,1):
    for i in range(apex,1 if direction<0 else end,direction):
        while not Path(name,'mesh','fluid_mesh_%04d.bobj.gz'%(i+direction)).exists():time.sleep(1)
        try: frames[i-1+direction]=step(frames[i-1],i,direction)
        except EOFError:
            time.sleep(2)
            frames[i-1+direction]=step(frames[i-1],i,direction)
        print('Transfer',i+direction,frames[i-1+direction].mean(0),flush=True)
frames[1:-1]=gaussian_filter1d(frames,.68,axis=0)[1:-1]
np.save('motion.npy',frames)
# Store the apex and bidirectional 8-bit residuals. Predict each new
# interval with the last one. Quantize against the decoded position to
# prevent accumulating drift, including when the reel is played in reverse.
samples=frames[::4][:,:,[0,2,1]].copy()
samples[:,:,2]*=-1
samples[:,:,1]-=.19
a=(apex-1)//4
assert (apex-1)%4==0 and (end-1)%4==0
decoded=np.zeros_like(samples)
start=np.round(samples[a]*6000.).astype('<i2')
decoded[a]=start/6000.
with open('flight.bin','wb') as dst:
    dst.write(struct.pack('<4sIII',b'FLP1',len(v),len(f),len(samples)))
    dst.write(struct.pack('<II',a,4))
    dst.write(f.astype('<u2').tobytes())
    dst.write(start.tobytes())
    for stepdir in (-1,1):
        velocity=0.
        for i in range(a+stepdir,-1 if stepdir<0 else len(samples),stepdir):
            pos=decoded[i-stepdir]+velocity
            delta=samples[i]-pos
            factor=max(float(np.max(np.abs(delta)))/127.,.00002)
            digits=np.round(delta/factor).astype('i1')
            dst.write(struct.pack('<f',factor))
            dst.write(digits.tobytes())
            decoded[i]=pos+factor*digits
            velocity=decoded[i]-decoded[i-stepdir]
print('Largest key error',np.max(np.abs(decoded-samples)))
