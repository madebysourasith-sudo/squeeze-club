import * as T from 'three'

// Read the apex first, then integrate quantized displacement residuals
// outwards. No fetching, frame stepping, or video seeking on the scroll path.
function readCache(data){
 const raw=typeof data==='string'?Uint8Array.from(atob(data),x=>x.charCodeAt(0)):data
 if(String.fromCharCode(...raw.subarray(0,4))!=='FLP1')throw new Error('Unknown Big Fizz cache')
 const view=new DataView(raw.buffer)
 const [count,triangles,total,apex,spacing]=new Uint32Array(raw.buffer,4,5)
 const indices=new Uint16Array(raw.buffer,24,triangles*3)
 const len=count*3,keys=new Array(total)
 let offset=24+indices.byteLength
 const src=new Int16Array(raw.buffer,offset,len)
 const base=keys[apex]=new Float32Array(len)
 for(let j=0;j<len;j++)base[j]=src[j]/6000
 offset+=src.byteLength
 for(const step of [-1,1]){
   const velocity=new Float32Array(len)
   for(let k=apex+step;k>=0&&k<total;k+=step){
     const scale=view.getFloat32(offset,true)
     const delta=new Int8Array(raw.buffer,offset+4,len)
     const prev=keys[k-step],out=keys[k]=new Float32Array(len)
     for(let j=0;j<len;j++){
       velocity[j]+=delta[j]*scale
       out[j]=prev[j]+velocity[j]
     }
     offset+=4+len
   }
 }
 if(offset!==raw.length)throw new Error('Invalid liquid cache length')
 return {indices,keys,spacing,base}
}

// Compute area-weighted normals once per cached FLIP key.
// Both optical passes and the depth prepass use the very same geometry.
function rebuild(p,idx,n){
 n.fill(0)
 for(let i=0;i<idx.length;i+=3){
   const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
   const x=p[b]-p[a],y=p[b+1]-p[a+1],z=p[b+2]-p[a+2]
   const u=p[c]-p[a],v=p[c+1]-p[a+1],w=p[c+2]-p[a+2]
   const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
   n[a]+=nx;n[a+1]+=ny;n[a+2]+=nz
   n[b]+=nx;n[b+1]+=ny;n[b+2]+=nz
   n[c]+=nx;n[c+1]+=ny;n[c+2]+=nz
 }
}

// Relax only the field used to compute shading normals. The actual positions,
// silhouettes and particle anchors stay locked to the simulation. This linear
// filter is applied once per key. Interpolating the resulting normals is a
// close approximation for these short intervals, with no per-frame triangle walk.
function opticalKeys(keys,idx){
 const counts=new Uint16Array(keys[0].length/3)
 for(const i of idx)counts[i]++
 const temp=new Float32Array(keys[0].length)
 return keys.map(key=>{
   const src=key.slice()
   for(let pass=0;pass<3;pass++){
     temp.fill(0)
     for(let i=0;i<idx.length;i+=3){
       const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3
       for(let j=0;j<3;j++){
         temp[a+j]+=src[b+j]+src[c+j]
         temp[b+j]+=src[a+j]+src[c+j]
         temp[c+j]+=src[a+j]+src[b+j]
       }
     }
     for(let i=0;i<counts.length;i++){
       const w=.34/Math.max(counts[i],1)
       for(let j=i*3;j<i*3+3;j++)src[j]=.32*src[j]+w*temp[j]
     }
   }
   const normals=new Float32Array(src.length)
   rebuild(src,idx,normals)
   return normals
 })
}

export function crown(){
 const {indices,keys,spacing,base}=readCache(media.flight)
 const geometry=new T.BufferGeometry()
 const position=new T.BufferAttribute(base.slice(),3).setUsage(T.DynamicDrawUsage)
 const normal=new T.BufferAttribute(new Float32Array(base.length),3).setUsage(T.DynamicDrawUsage)
 geometry.setAttribute('position',position)
 geometry.setAttribute('rest',new T.BufferAttribute(base,3))
 geometry.setAttribute('normal',normal)
 geometry.setIndex(new T.BufferAttribute(indices,1))
 // Project each of the two neighbouring Cycles exposures in the pose
 // where it was rendered, then move the projection with the actual mesh.
 // Upload only two position buffers and only when the frame pair changes.
 const plates=[0,1].map(i=>{
   const attr=new T.BufferAttribute(new Float32Array(base.length),3).setUsage(T.DynamicDrawUsage)
   geometry.setAttribute('exposure'+i,attr)
   return attr
 })
 const reference=[-1,-1]
 function fillExposure(slot,frame){
   if(reference[slot]===frame)return
   reference[slot]=frame
   const t=frame/spacing,k=Math.min(Math.floor(t),keys.length-2)
   interpolate(keys,k,t-k,plates[slot].array)
   plates[slot].needsUpdate=true
 }
 function interpolate(frames,k,u,out){
   const a=frames[Math.max(0,k-1)],b=frames[k],c=frames[k+1],d=frames[Math.min(k+2,frames.length-1)]
   const wa=-.5*u*(1-u)*(1-u),wb=1-u*u*(2.5-1.5*u)
   const wc=.5*u+u*u*(2-1.5*u),wd=-.5*u*u*(1-u)
   for(let i=0;i<out.length;i++)out[i]=wa*a[i]+wb*b[i]+wc*c[i]+wd*d[i]
 }
 let last=-1,filtered
 const surface=normal.array
 function seek(frame){
   const t=T.MathUtils.clamp((frame-1)/spacing,0,keys.length-1)
   if(last===t)return false
   last=t
   // Odd Blender frames in A, even frames in B. Only the less visible
   // reference changes when crossing an integer, in either direction.
   const half=t*spacing*.5
   fillExposure(0,Math.round(half)*2)
   fillExposure(1,Math.min(15,Math.floor(half))*2+1)
   const k=Math.min(Math.floor(t),keys.length-2)
   interpolate(keys,k,t-k,position.array)
   filtered??=opticalKeys(keys,indices)
   interpolate(filtered,k,t-k,surface)
   position.needsUpdate=normal.needsUpdate=true
   return true
 }
 return {geometry,seek}
}
