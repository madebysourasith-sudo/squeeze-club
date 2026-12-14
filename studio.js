import * as T from 'three'
// Blender batches are shared by the hero, flavour shelf and carton.
let batches
export function geometry(key){
 if(!batches){
   batches={}
   const raw=typeof media.studio==='string'?Uint8Array.from(atob(media.studio),x=>x.charCodeAt(0)):media.studio
   const data=new DataView(raw.buffer)
   for(let p=0;p<raw.length;){
     const name=new TextDecoder().decode(raw.subarray(p,p+16)).split('\0')[0]
     const count=data.getUint32(p+16,true),indices=data.getUint32(p+20,true)
     p+=24
     const xyz=new Float32Array(3*count),nor=new Int8Array(3*count),tint=new Uint8Array(3*count)
     for(let i=0;i<count;i++,p+=12)for(let k=0;k<3;k++){
       xyz[i*3+k]=data.getInt16(p+2*k,true)/12000
       nor[i*3+k]=data.getInt8(p+6+k)
       tint[i*3+k]=raw[p+9+k]
     }
     const g=new T.BufferGeometry()
     g.setAttribute('position',new T.BufferAttribute(xyz,3))
     g.setAttribute('normal',new T.BufferAttribute(nor,3,true))
     if(name==='yuzu/fruit')g.setAttribute('skin',new T.BufferAttribute(tint,3,true))
     g.setIndex(new T.BufferAttribute(new Uint16Array(raw.buffer,p,indices),1))
     p+=indices*2
     if(/^(body|seams|yuzu)/.test(name))g.rotateX(-Math.PI/2)
     batches[name]=g
   }
 }
 return batches[key]
}
