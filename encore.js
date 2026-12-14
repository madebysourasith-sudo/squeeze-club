import * as T from 'three'
const {lerp:mix,smoothstep:ease,clamp}=T.MathUtils
const pi=Math.PI
const colors=[0xffef40,0xff6998,0x7bffd2,0xfff4d1,0x5a25ee]
const $=s=>document.querySelector(s)

// The camera tracks the outgoing can from the box. It stays in the same
// coordinate space while the other two models fly in to meet it.
export function solo(L){
 return {x:L.w*.5,y:L.h*.52,s:Math.min(L.w*.18,L.h*.188),z:-.18,rx:.16,yaw:0}
}
export function encore(world,place,photo){
 const stage=$('.party')
 const title=$('.cheer-title')
 const letters=Array.from(title.textContent,c=>{
   const span=document.createElement('span')
   span.textContent=c
   return span
 })
 title.replaceChildren(...letters)
 const root=new T.Group()
 root.visible=false
 world.add(root)
 const obj=new T.Object3D()
 let seed=208
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const paper=new T.InstancedMesh(new T.BoxGeometry(1,1,.082),new T.MeshStandardMaterial({roughness:.38,metalness:.12}),168)
 const bits=Array.from({length:paper.count},(_,j)=>{
   paper.setColorAt(j,new T.Color(colors[j%5]))
   return {a:rand()*pi*2,r:.18+rand()*.62,z:rand(),start:rand()*.089,size:rand()*.018+.008,spin:3+rand()*13}
 })
 paper.frustumCulled=false
 root.add(paper)
 // Rolled paper curls. Each coil unfurls along a separate ballistic path.
 const coils=[]
 for(let j=0;j<10;j++){
   const geom=new T.PlaneGeometry(1,1,1,88)
   const mat=new T.ShaderMaterial({
     uniforms:{tint:{value:new T.Color(colors[j%5])},phase:{value:0},seed:{value:j*4.83}},
     side:T.DoubleSide,
     vertexShader:`
       uniform float phase,seed;
       varying float gloss;
       void main(){
         float s=uv.y, a=s*22.+phase*7.+seed;
         float r=.085+.06*s;
         vec3 p=vec3(.8*s,1.55*s-1.38*s*s,.0);
         p+=vec3(.24*sin(a*.7),cos(a),sin(a))*r;
         p+=vec3(.9,cos(a)*.8,sin(a)*.95)*(uv.x-.5)*.044;
         gloss=.24+.74*abs(cos(a-.52));
         gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
       }`,
     fragmentShader:`
       uniform vec3 tint;
       varying float gloss;
       void main(){
         gl_FragColor=vec4(tint*gloss+.17*pow(gloss,10.),1.);
         #include <colorspace_fragment>
       }`
   })
   const curl=new T.Mesh(geom,mat)
   curl.frustumCulled=false
   root.add(curl);coils.push(curl)
 }
 const flares=$('.comets')
 for(let j=0;j<16;j++){
   const el=document.createElement('i')
   const side=j%2
   el.style.cssText='left:'+(side?81+rand()*17:2+rand()*17)+'%;top:'+(21+rand()*70)+'%;width:'+(1+rand()*4.6)+'vmin;rotate:'+Math.round(rand()*35)+'deg'
   flares.append(el)
 }
 function hide(){
   root.visible=false
   if(stage.style.length)stage.removeAttribute("style")
 }
 function draw(L,follow,selected,pivot,cast,time){
   const {w,h,narrow,encore,end}=L
   const p=clamp((follow-encore.y)/(encore.h-h),0,1)
   const out=clamp((follow-end+h)/h,0,1)
   const arrive=ease(p,0,.255)
   const impact=ease(p,.256,.394)
   const rebound=ease(p,.394,.57)
   const flare=ease(p,.355,.397)*(1-ease(p,.397,.47))
   const show=ease(p,.23,.48)*(1-ease(p,.81,1))
   const breath=Math.sin(pi*ease(p,.5,.985))
   const match=ease(out,.04,.87)
   const stageIn=ease(p,.002,.18)
   const span=Math.min(w*(narrow?.111:.105),h*.143)
   const start=solo(L)
   const center=h*(narrow?.543:.605)
   const unit=Math.min(w,h)
   for(let i=0;i<3;i++){
     const side=i-1,lead=i===selected,can=lead?pivot:cast[i]
     can.visible=true
     // The outside flavors tip in at impact. The peach can sits slightly
     // forward, preserving the silhouettes of the three aluminum rims.
     const offset=side*(3.54-.87*impact+.26*rebound+.04*breath)
     const lean=side*(.12+.246*impact-.123*rebound)
     const from=lead?start.x:w*(i>selected?1.31+.28*Math.abs(i-selected):-.31-.28*Math.abs(i-selected))
     const tx=w*.5+span*offset
     const photoMark=photo(L,i,L.end)
     const bob=show*Math.sin(time*1.8+i*2)
     const peak=1+.074*flare+breath*.045
     const cx=mix(from,tx,arrive)
     const cy=mix(lead?start.y:center+h*.28,center+span*(side===0?.12:-.07),arrive)
     const y=cy+span*(.074*bob-.55*Math.sin(pi*arrive)*(lead?-.28:1)-.32*flare)
     const size=mix(lead?start.s:span*.34,span*peak,arrive)
     const pose={
       x:mix(cx,photoMark.x,match),
       y:mix(y,photoMark.y,match),
       s:mix(size,photoMark.s,match),
       z:mix(mix(lead?start.z:side*.94,lean,arrive)+.04*bob,photoMark.z,match),
       rx:mix(.16-.19*impact+.085*rebound,photoMark.rx,match),
       yaw:(lead?.49:pi*2)*(1-arrive)* (i===2?-1:1)*(lead?Math.sin(pi*arrive):1)+.078*bob
     }
     place(can,pose,1200-(side?span*.78:0))
   }
   stage.style.setProperty('--fly',p)
   stage.style.setProperty('--lights',flare)
   stage.style.setProperty('--hit',show)
   stage.style.setProperty('--from',stageIn)
   letters.forEach((el,j)=>{
     const dir=j-3
     const delay=.024*Math.abs(dir)
     const a=ease(p,.263+delay,.445+delay),b=ease(p,.772+delay,.924+delay)
     const v=a*(1-b),kick=Math.sin(a*pi)
     el.style.opacity=clamp(v*1.8,0,1)
     el.style.transform='translate('+dir*(1-v)*.2+'em,'+(.58*(1-a)-.72*b-.23*kick+.008*dir*dir)+'em) rotate('+(dir*(2+16*(1-v)))+'deg) scale('+(v+.13*kick)+','+(v+.52*kick)+')'
   })
   const progress=ease(p,.361,.605)*.64+ease(p,.6,1)*.36
   root.visible=progress>0&&progress<1
   if(root.visible){
     root.position.set(w/2,-center+span*1.57,1200)
     bits.forEach(({a,r,z,start,size,spin},j)=>{
       const u=clamp((progress-start)/(1-start),0,1)
       const d=unit*size*Math.sin(pi*u)**.47
       const x=Math.cos(a)*r*w*u*1.74
       const y=Math.sin(a)*r*h*u*1.86+.28*h*u-.93*h*u*u
       obj.position.set(x,y,(z-.66)*unit)
       obj.scale.set(d*.63,d*1.45,d)
       obj.rotation.set(spin*u,spin*u*1.4,a+spin*u)
       obj.updateMatrix()
       paper.setMatrixAt(j,obj.matrix)
     })
     paper.instanceMatrix.needsUpdate=true
     coils.forEach((coil,j)=>{
       const dir=j%2?1:-1,k=Math.floor(j/2)
       const u=progress
       const dist=(.36+.073*k)*u
       coil.position.set(dir*dist*w,-h*(u*(.19*k-.3)+.63*u*u),unit*(k%2?.26:-.34))
       coil.scale.setScalar(unit*(.245+.086*(k%3))*Math.sin(pi*u)**.8)
       coil.rotation.set(0,dir===1?0:pi,-.55*k+.92-u)
       coil.material.uniforms.phase.value=u+.026*time
     })
   }
   return 1-ease(out,.775,.97)
 }
 return {draw,hide}
}
