import * as T from 'three'

// The two stages share the same can geometry. Only the ink changes per flavor.
export function canLibrary(can){
 return [0,1,2].map(index=>{
   const model=can.clone()
   const label=model.children[0]
   const src=label.material
   label.material=new T.ShaderMaterial({vertexShader:src.vertexShader,fragmentShader:src.fragmentShader,
     uniforms:{...src.uniforms,opened:{value:0},spotlight:{value:0},flavor:{value:index}}})
   return model
 })
}

function boxPrint(side){
 const c=document.createElement('canvas')
 c.width=side?720:1120;c.height=322
 const ctx=c.getContext('2d')
 ctx.fillStyle='#ffdc33';ctx.fillRect(0,0,c.width,c.height)
 ctx.fillStyle='#09391e'
 for(let i=0;i<c.width/28;i++)for(let j=0;j<2;j++)if((i+j)%2===0)ctx.fillRect(i*28,266+j*28,28,28)
 ctx.textAlign='center'
 ctx.translate(c.width/2,136)
 if(side){
  ctx.font='160px Bangers';ctx.fillText('6 × POP!',0,52)
 }else{
  ctx.font='165px Bangers'
  ctx.lineWidth=5;ctx.strokeStyle=ctx.fillStyle
  ctx.strokeText('Squeeze Club',0,59);ctx.fillText('Squeeze Club',0,59)
  for(const x of [-480,480]){
    ctx.save();ctx.translate(x,0)
    for(let j=0;j<8;j++){ctx.rotate(Math.PI/4);ctx.fillRect(-9,0,18,65)}
    ctx.restore()
  }
 }
 const t=new T.CanvasTexture(c)
 t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
 return t
}
export function carton(group){
 const printed=new T.MeshStandardMaterial({map:boxPrint(false),roughness:.82})
 const edge=new T.MeshStandardMaterial({map:boxPrint(true),roughness:.82})
 const kraft=new T.MeshStandardMaterial({color:0xc2884c})
 function panel(w,h,d,x,z,mat){
   const wall=new T.Mesh(new T.BoxGeometry(w,h,d),mat)
   wall.position.set(x,-1.19,z)
   group.add(wall)
 }
 panel(6.38,1.88,.075,0,2.14,printed)
 panel(6.38,1.88,.075,0,-2.14,kraft)
 for(const s of [-1,1])panel(.075,1.88,4.25,s*3.16,0,edge)
 const floor=new T.Mesh(new T.BoxGeometry(6.38,.1,4.36),kraft)
 floor.position.y=-2.11;group.add(floor)
}

