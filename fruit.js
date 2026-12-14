import {geometry} from './studio.js'
import * as T from 'three'

const pi=Math.PI, tau=2*pi
const vertexShader=`
 attribute vec3 skin;
 varying vec3 P,N,peel;
 varying vec2 st;
 void main(){
   peel=skin;st=uv;
   P=position;
   N=normalMatrix*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`

// Object-space pores and blush stay attached as the fruit tumbles.
const fragmentShader=`
 varying vec3 P,N,peel;
 varying vec2 st;
 uniform sampler2D pulp;
 uniform float flavor;
 uniform int part;
 float hash(vec3 p){
   p=fract(p*.1031);
   p+=dot(p,p.yzx+33.33);
   return fract((p.x+p.y)*p.z);
 }
 float noise(vec3 p){
   vec3 i=floor(p), f=fract(p);
   f=f*f*(3.-2.*f);
   vec3 d=vec3(1.,0.,0.);
   vec4 q=vec4(hash(i),hash(i+d.xyy),hash(i+d.yxy),hash(i+d.xxy));
   i.z+=1.;
   vec4 r=vec4(hash(i),hash(i+d.xyy),hash(i+d.yxy),hash(i+d.xxy));
   q=mix(q,r,f.z);
   return mix(mix(q.x,q.y,f.x),mix(q.z,q.w,f.x),f.y);
 }
 void main(){
   vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
   vec3 key=normalize(vec3(-.72,.77,.62));
   vec3 halfV=normalize(key+vec3(0.,0.,1.));
   float peach=1.-step(.1,abs(flavor-1.));
   float lime=step(1.5,flavor);
   float spec=.48, shine=29.;
   float m=noise(P*6.)*.65+noise(P*16.)*.35;
   float grain=noise(P*64.);
   vec3 base;
   if(part==1){
     // Use local XY on the domed cut surface, including the peach stone.
     vec2 uv=P.xy*vec2(.467,.466)+vec2(.5,.5);
     uv.x=(flavor+uv.x)/3.;
     vec2 texel=1./vec2(textureSize(pulp,0));
     base=texture2D(pulp,uv).rgb;
     vec3 blur=(texture2D(pulp,uv+texel*2.).rgb+texture2D(pulp,uv-texel*2.).rgb)*.5;
     base=clamp(base+1.69*(base-blur)+.081*(grain-.5),0.,1.);
     float pulpEdge=abs(fract(atan(P.y,P.x)*1.59155+.022*m)-.5);
     base+=vec3(.38,.34,.21)*(1.-smoothstep(.001,.027,pulpEdge))*smoothstep(.065,.23,length(P.xy))*(1.-smoothstep(.81,.91,length(P.xy)))*(1.-peach);
     base+=.23*smoothstep(.77,.94,grain);
     base+=vec3(.04,.022,.012)*smoothstep(.81,.91,length(P.xy));
     spec=.19;
     shine=16.;
   }else if(part==2){
     float rib=abs(st.y-.5);
     float veins=abs(fract(st.x*9.-rib*1.7)-.5);
     base=mix(vec3(.045,.26,.003),vec3(.58,.79,.04),st.x*.35+m*.53);
     base*=.82+.25*step(.5,st.y)+.28*(1.-smoothstep(.01,.095,veins));
     base+=vec3(.39,.36,.08)*(1.-smoothstep(.003,.018,rib));
     spec=.79;
   }else{
     vec3 gold=mix(vec3(1.,.52,.004),vec3(1.,.91,.015),m);
     vec3 green=mix(vec3(.09,.36,.006),vec3(.67,.94,.03),m);
     float blush=smoothstep(-.6,.62,P.x+.4*P.y+m*.65-.22);
     vec3 rose=mix(vec3(1.,.67,.12),vec3(.94,.055,.12),blush);
     base=mix(mix(gold,green,lime),rose,peach);
     if(part==3){
       float organic=smoothstep(-.07,.045,peel.g-peel.r);
       vec3 natural=mix(gold*vec3(1.10,.84,.64),vec3(.35,.57,.025),organic);
       base=mix(natural,peel*1.07,.55);
     }
     base*=.88+.24*grain;
     spec=mix(.65,.085,peach);
   }
   float rough=(part==0||part==3)?mix(.35,.04,peach):.055;
   vec3 detail=vec3(grain,noise(P*51.+13.),noise(P*39.+11.))-.5;
   n=normalize(n+detail*rough);
   float l=dot(key,n);
   float rim=pow(1.-abs(n.z),3.);
   float h=pow(max(dot(n,halfV),0.),shine);
   vec3 fill=mix(vec3(.68,.45,.29),vec3(1.10,1.09,1.03),smoothstep(-.9,.81,l));
   if(part==1)fill=mix(fill,vec3(1.04,.99,.94),.38);
   vec3 color=base*fill;
   if(part==3)color*=.59+.44*smoothstep(-.57,.66,l);
   color+=vec3(1.,.98,.87)*(h*spec+rim*(.23+peach*.23));
   color+=vec3(1.,.81,.34)*.18*pow(max(dot(n,normalize(vec3(.86,-.4,.23))),0.),14.);
   gl_FragColor=vec4(color,1.);
 }`

function deform(geometry,fn){
 const {position:p,uv}=geometry.attributes
 for(let i=0;i<p.count;i++){
   p.setXYZ(i,...fn(p.getX(i),p.getY(i),p.getZ(i),uv.getX(i),uv.getY(i)))
 }
 geometry.computeVertexNormals()
 return geometry
}

function fruitSet(material,kind,leaf,stem){
 const peach=kind===1
 const full=new T.Group(),half=new T.Group(),wheel=new T.Group()
 const shape=deform(new T.SphereGeometry(1,72,48),(x,y,z)=>{
   const seam=peach?.098*Math.exp(-50*x*x)*Math.max(0,z):0
   const bump=kind===0?.022*Math.sin(11*x+7*z)*Math.sin(10*y+5*z):0
   const r=1+bump-seam+(peach?.073*y:0)
   const pole=Math.exp(-12*(1-y*y))
   return [x*r,y*r*([.93,1,1.09][kind]-pole*(peach?.21:.10)),z*r]
 })
 if(kind===0)full.add(new T.Mesh(geometry('yuzu/fruit'),material(3)))
 else {
 full.add(new T.Mesh(shape,material(0)))
 const sprig=new T.Mesh(stem,new T.MeshStandardMaterial({color:0x704719}))
 sprig.position.y=peach?.8:kind===2?.96:.84
 full.add(sprig)
 const attached=leaf.clone()
 attached.position.set(-.06,sprig.position.y+.25,0)
 attached.rotation.set(-.15,.32,.25)
 full.add(attached)
 }
 const face=deform(new T.RingGeometry(0,1,80,24),(x,y)=>{
   const pit=peach?.29*Math.sqrt(Math.max(0,1-10*x*x-5*y*y)):0
   return [x,y,pit+.018*(1-x*x-y*y)]
 })
 const cut=new T.Mesh(face,material(1))
 const shell=new T.SphereGeometry(1,80,28,0,tau,0,pi/2)
 shell.rotateX(-pi/2)
 shell.scale(1,1,kind===2?1.1:.87)
 const back=new T.Mesh(shell,material(0))
 back.position.z=cut.position.z=.32
 half.add(cut,back)
 // A bevel joins both cut faces to a narrow band of rind.
 const profile=[[.986,-.19],[1,-.166],[1,.166],[.986,.19]]
 const band=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),80)
 band.rotateX(pi/2)
 const a=cut.clone(),b=cut.clone()
 a.position.z=.19;b.position.z=-.19;b.rotation.y=pi
 wheel.add(new T.Mesh(band,material(0)),a,b)
 return [half,full,peach?half.clone():wheel,leaf.clone(),leaf.clone()]
}

export function orchard(world,flavor,map,bubbles){
 const target=new T.Vector3(),goal=new T.Quaternion(),facing=new T.Euler()
 const parent=new T.Group()
 world.add(parent)
 const materials=[0,1,2,3].map(part=>new T.ShaderMaterial({
   vertexShader,fragmentShader,side:part===2?T.DoubleSide:T.FrontSide,
   uniforms:{part:{value:part},flavor,pulp:{value:map}}
 }))
 const leaf=new T.Mesh(deform(new T.PlaneGeometry(1,1,24,10),(x,y,z,u)=>{
   const edge=Math.sin(pi*u)
   return [-2*u,(y*.97-.08)*edge**.72,.5*edge+.32*Math.abs(y)*edge+.49*u*y]
 }),materials[2])
 const stem=new T.TubeGeometry(new T.QuadraticBezierCurve3(
   new T.Vector3(0,-.1,0),new T.Vector3(0,.19,0),new T.Vector3(-.12,.41,0)),8,.061,8)
 const sets=[0,1,2].map(k=>fruitSet(i=>materials[i],k,leaf,stem))
 const carriers=sets[0].map(()=>new T.Group())
 parent.add(...carriers)
 // Reuse the sparkling water shader in a single instanced draw.
 const mist=new T.InstancedMesh(bubbles.geometry,bubbles.material,36)
 const drop=new T.Object3D()
 mist.frustumCulled=false
 parent.add(mist)
 let active=-1
 function show(i){
   if(active===i)return
   active=i
   carriers.forEach((c,j)=>{c.clear();c.add(sets[i][j])})
 }
 // Each leg has its own orbit width. Let the fruit expand in open
 // space and tuck in at the gallery, the table and the carton.
 const ease=T.MathUtils.smoothstep
 const mix=T.MathUtils.lerp
 let speed=0,prior
 function animate(L,pivot,y,time,dt,quiet,spin,bounce,twist){
   if(quiet){parent.visible=false;prior=undefined;speed=0;return}
   const {h,w,story,shop,end,narrow}=L
   const centre=(L.centre+L.exit)/2
   const finish=L.encore.y
   const shot=T.MathUtils.clamp((y-L.centre)/(L.exit-L.centre),0,1)
   const velocity=T.MathUtils.clamp((y-(prior??y))/Math.max(1,h*dt),-2,2)
   prior=y
   speed=mix(speed,velocity,1-Math.exp(-dt*7))
   const stops=[0,L.gallery.y,story-L.pinned,story,centre,...L.stops.map(s=>s.top),shop,finish-h,finish]
   let leg=0
   while(leg<stops.length-2&&y>=stops[leg+1])leg++
   const q=T.MathUtils.clamp((y-stops[leg])/Math.max(1,stops[leg+1]-stops[leg]),0,1)
   const beat=Math.sin(pi*q)**2
   const amount=[.53,0,0,0,1,.46,.48,.48,0,0,0]
   const swell=[.54,0,.84,1,.29,.69,.68,.42,0,1.02]
   let size=mix(amount[leg],amount[leg+1],ease(q,0,1))+swell[leg]*beat
   // Leave room for the surrounding cans and the final toast photo.
   if(leg===0)size*=1-ease(q,.61,.92)
   if(leg===2)size*=ease(q,.06,.28)
   if(leg===7)size*=1-ease(q,.52,.75)
   if(leg===9)size*=ease(q,.12,.43)*(1-ease(q,.67,.88))
   if(narrow){
     if(leg===3)size*=ease(q,.37,.66)
     if(leg===5||leg===6||leg===7)size*=1-.94*ease(q,.03,.24)*(1-ease(q,.44,.7))
     if(leg===9)size*=ease(q,.37,.61)
   }
   const calm=ease(y,L.centre-h*.58,L.centre)*(1-ease(shot,.33,.535))
   const peak=ease(shot,.346,.527)*(1-ease(shot,.704,1))
   size=mix(size*(1-calm),.88,peak)
   if(leg>=4&&leg<=7)size*=1-.26*(1-beat)*ease(y,L.exit,L.exit+h*.55)
   parent.visible=size>.012
   if(!parent.visible)return
   show(flavor.value)
   parent.position.copy(pivot.position)
   const s=Math.min(pivot.scale.x,w*(narrow?.176:.148),h*.21)
   parent.scale.setScalar(s)
   size=Math.min(size,1.24)
   const surge=Math.min(1,Math.abs(speed)*.52)
   const energy=Math.min(1,beat+.36*surge)*(1-peak*.91)
   const bank=mix(.18*Math.sin(3*y/h)+.36*speed+.24*pivot.rotation.z,.13,peak)
   parent.rotation.z=bank
   const radius=mix(1.62,narrow?2.22:2.5,Math.min(size,1))+.27*surge+.19*bounce
   const stretch=1+peak*.16
   const base=.42+time*.278+tau*(y/h*.59-.77*ease(shot,.33,.85))+speed*.21
   const phase=base+.4*Math.sin(twist)+spin
   const depth=1.96-.66*energy
   const offsets=[0,2.19,4.16,1.12,5.24]
   const widths=[.71,.59,.6,.48,.39]
   const cos=Math.cos(bank),sin=Math.sin(bank)
   mist.visible=energy>.02
   carriers.forEach((obj,j)=>{
     const leaf=j>2
     const angle=phase+offsets[j]+.15*Math.sin(phase*2+4*j)
     const near=Math.sin(angle)
     const r=radius+(leaf?.45:0)
     const x=r*Math.cos(angle)*stretch
     const z=2.54*near
     const altitude=-depth*near+.17*Math.cos(time*1.3+j)+.15*Math.sin(phase+j)
     obj.position.set(x,altitude,z)
     // Approximate a short lens in the orthographic product camera.
     const lens=1+near*(.21+.17*energy)
     let scale=size*widths[j]*lens*(1+surge*.19)
     if(leaf)scale*=1.12
     // Keep the edge of the orbit out of the headlines at the resting poses.
     const sx=parent.position.x+s*(x*cos-altitude*sin)
     const sy=scrollY-parent.position.y-s*(x*sin+altitude*cos)
     const margin=Math.max(14,s*scale*1.32)
     for(const box of L.copy){
       const dx=Math.max(box.x-sx,sx-box.x-box.w,0)
       const dy=Math.max(box.y-sy,sy-box.y-box.h,0)
       const dist=Math.hypot(dx,dy)
       if(dist<margin)scale*=ease(dist,0,margin)
     }
     if(leaf)scale*=.7+.3*energy
     obj.scale.setScalar(scale)
     if(!leaf&&mist.visible){
       for(let k=0;k<12;k++){
         const pulse=(.619*k+.29*time)%1
         const theta=k*2.4+j+phase*.32
         const spread=scale*(.78+.95*pulse)
         drop.position.set(x+spread*Math.sin(theta),altitude+spread*Math.cos(theta),z+scale*Math.sin(3*theta))
         drop.scale.setScalar(energy*scale*(.027+.056*(k%4)/3)*Math.sin(pi*pulse))
         drop.updateMatrix()
         mist.setMatrixAt(12*j+k,drop.matrix)
       }
     }
     const turn=base*.9+j*2.3
     if(leaf)obj.rotation.set(turn*1.2,Math.sin(turn),turn*.76)
     else if(j===1)obj.rotation.set(.3+.45*Math.sin(turn),turn*.75,.68*Math.cos(turn))
     else obj.rotation.set(.62*Math.cos(turn)+.34,.76*Math.sin(turn*.87),turn*.54)
     // Hold the citrus clear of the wordmarks at the peak of the spray.
     const radio=1-ease(Math.abs(y-L.stops[0].top)/h,.018,.4)
     if(peak>0||radio>0){
       const pose=peak>0?[
         [-1.27,1.49,-.4,.47,.45,-.34,-.61],
         [2.68,.12,.47,.54,.1,.16,-.14],
         [-1.04,-1.55,2.62,.55,.45,-.87,.56],
         [2.29,2.175,-.37,.36,.34,.22,.66],
         [-2.14,-.79,1.4,.39,-.41,.13,.86]
       ][j]:[
         [-.11,-1.89,.57,.27,.54,.02,-.34],
         [-1.06,1.46,-.13,.16,-.04,.14,-.35],
         [1.73,.49,-.1,.048,.14,.42,.42],
         [1.59,-1.23,-.2,.172,.6,.86,.54],
         [0,0,0,0,0,0,0]
       ][j]
       const f=Math.max(peak,radio)
       const [dx,dy,dz,sz,rx,ry,rz]=pose
       const px=dx*(narrow&&peak>0?.76:1),py=dy+.055*Math.sin(time*1.27+j)
       obj.position.lerp(target.set(px*cos+py*sin,py*cos-px*sin,dz),f)
       obj.scale.setScalar(mix(scale,sz,f))
       obj.quaternion.slerp(goal.setFromEuler(facing.set(rx+.084*Math.sin(turn),ry+.09*Math.cos(turn),rz-bank)),f)
     }
   })
   if(mist.visible)mist.instanceMatrix.needsUpdate=true
 }
 animate.parent=parent
 return animate
}
