import * as T from 'three'

// Keep the physical mass for gravity and inertia. Limit only the size
// of the condensation, leaving streams from the open mouth at full width.
function beadRadius(d){
 return d.pour?d.r:.036*Math.tanh(d.r*.62/.036)
}

// Each runner is a single convex head with a tapered, variable-length tail.
// Its footprint is wrapped onto the sleeve even when the can is tilted.
export function runningDrops(can,labels,flavor,world,water){
 let seed=18923
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 // Angle, spill time and head radius for the streams that clear the seam.
 const pours=[[-1.33,.41,.047],[-.94,.53,.069],[-.79,.68,.034],[-.31,.83,.042],
   [.38,.61,.053],[.97,.39,.073],[1.09,.54,.044],[1.56,.84,.056]]
 const count=162,large=26,capacity=count+large*3+4*pours.length
 const geo=new T.SphereGeometry(1,16,24)
 const flow=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
 flow.setUsage(T.DynamicDrawUsage)
 geo.setAttribute('flow',flow)
 const material=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{labels:{value:labels},flavor,fade:{value:1}},
  vertexShader:`
   attribute vec4 flow;
   varying vec3 N,P,local;
   varying float body;
   void main(){
    mat3 m=mat3(instanceMatrix);
    float y=position.y;
    float t=max(0.,y);
    float neck=t*t*t;
    float tail=flow.x;
    float shape=1.-.135*y-.33*flow.z*t*t;
    float swell=1.+.075*sin(13.*y+flow.y)*neck;
    float width=shape*swell;
    vec3 q=vec3(position.x*width,y+tail*neck,position.z*width);
    // A reversing trail bends towards the previous contact line.
    float bend=flow.w*tail*neck*t;
    q.x+=bend+flow.z*.12*sin(5.*t+flow.y)*neck;
    local=vec3(position.x*width,y,position.z);
    body=1.-neck*.66*flow.z;
    float dw=(-.135-.66*flow.z*t)*swell+
      .075*shape*(13.*cos(13.*y+flow.y)*neck+3.*t*t*sin(13.*y+flow.y));
    vec3 surface=vec3(normal.x,(y*width-(1.-y*y)*dw-4.*normal.x*flow.w*tail*neck)/(1.+3.*tail*t*t),normal.z);
    vec3 dim=vec3(length(m[0]),length(m[1]),length(m[2]));
    P=(instanceMatrix*vec4(q,1.)).xyz;
    float neckRadius=.999-.178*smoothstep(1.738,2.01,P.y);
    neckRadius+=.024*smoothstep(1.99,2.042,P.y);
    P.xz=normalize(P.xz)*(neckRadius+q.z*dim.z);
    N=normalMatrix*m*(surface/max(dim*dim,vec3(.00000001)));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
   }`,
  fragmentShader:`
   varying vec3 N,P,local;
   varying float body;
   uniform sampler2D labels;
   uniform float flavor,fade;
   float band(float x,float w){float u=x/w;return exp(-u*u);}
   void main(){
    vec3 n=normalize(N);
    float facing=clamp(n.z,0.,1.);
    float phi=atan(P.x,P.z);
    // Match the printed sleeve, then refract the ink towards the centre.
    vec2 tc=vec2((fract(.5+phi/3.14159265)-.5)*1.38,(P.y-.058)/3.8);
    tc+=.5-vec2(.022,.014)*local.xy*(.62+facing)*body*.46;
    tc=clamp(tc,.009,.991);
    tc.x=(tc.x+flavor)/3.;
    vec3 ink=texture2D(labels,tc,-.32).rgb;
    ink=mix(ink,vec3(.81,.79,.74),smoothstep(1.976,2.019,P.y));
    float rim=pow(1.-facing,2.3);
    float key=pow(max(0.,dot(n,normalize(vec3(-.42,.52,.8)))),37.);
    float caustic=pow(max(0.,dot(n,normalize(vec3(.28,-.53,.75)))),12.);
    float strip=band(n.x+.69+.14*n.y,.092)*smoothstep(-.4,.24,n.y);
    float fill=band(n.x-.79-.1*n.y,.062);
    float edge=band(facing-.32,.14);
    vec3 col=ink*(.89-.38*n.y)+vec3(.048,.054,.04);
    col*=1.-.59*edge-.24*band(n.y-.39,.23);
    col=mix(col,vec3(.95,.96,.91),rim*.49);
    float shine=1.55*key+.74*strip+.41*fill+.21*rim+.68*caustic;
    col+=vec3(1.,1.,.96)*shine;
    gl_FragColor=vec4(col,fade*min(.98,.38+.18*body+.44*edge+.72*shine+.17*max(n.y,0.)));
   }`
 })
 const mesh=new T.InstancedMesh(geo,material,capacity)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false
 mesh.renderOrder=1
 can.add(mesh)
 const o=new T.Object3D()
 const drops=Array.from({length:count},(_,i)=>{
   const big=i<large
   const a=big?((i%13)-6)*.222+(random()-.5)*.082:6.283*random()
   const y=big?1.62-((i*.382+Math.floor(i/13)*.52)%1)*3.21:random()*3.34-1.68
   return {a,y,r:big?.035+.036*random():.01+.023*random()**2,
     wait:big?random()*2.35-.92:9+random()*24,period:1.6+random()*2.2,
     phase:random()*6.283,run:0,u:0,v:0,trailU:0,trailV:0,wobble:0,k:0,big}
 })
 // Different stages of a run should already be visible on the first frame.
 for(const [i,a,y,r,v] of [[2,-.94,.91,.084,.36],[5,-.33,.25,.064,.24],
      [8,.57,1.32,.073,.32],[11,1.13,-.41,.075,.2],[19,.2,-1.12,.069,.31]]){
   Object.assign(drops[i],{a,y,r,v,wait:-1,run:.46})
 }
 for(const [angle,delay,r] of pours){
   drops.push({pour:true,angle,delay,r,big:true,active:false,sequence:0,period:.94+delay,phase:angle*7})
 }
 // A few small, short-lived flecks leave the low edge on a flick.
 // They share the burst pool but never touch the pressure controller.
 const spray=new T.InstancedMesh(water.geometry,water.material,144)
 spray.frustumCulled=false
 world.add(spray)
 const flying=[],splats=[]
 // Low, elliptical contact ripples share one draw call. A thin wet patch
 // remains after the traveling wave and satellite beads have dissipated.
 const plane=new T.PlaneGeometry(2,2)
 const marks=new T.InstancedBufferAttribute(new Float32Array(40*3),3).setUsage(T.DynamicDrawUsage)
 plane.setAttribute('mark',marks)
 const floor=new T.InstancedMesh(plane,new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:`
     attribute vec3 mark;
     varying vec2 p;
     varying vec3 wet;
     varying vec2 uvScreen;
     void main(){
       p=position.xy;wet=mark;
       gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
       uvScreen=gl_Position.xy*.5+.5;
     }`,
   uniforms:{portrait:{value:0}},
   fragmentShader:`
     uniform float portrait;
     varying vec2 p;
     varying vec3 wet;
     varying vec2 uvScreen;
     float band(float x,float w){return exp(-x*x/(w*w));}
     void main(){
       float t=wet.x;
       float a=atan(p.y,p.x+.0001);
       float r=length(p);
       float clearance=mix(smoothstep(.29,.39,uvScreen.x)*(1.-smoothstep(.728,.776,uvScreen.x))*
         smoothstep(.014,.049,abs(uvScreen.x-.5)),smoothstep(.106,.13,uvScreen.y),portrait);
       float wave=1.-exp(-4.74*t);
       float edge=.14+.298*wave;
       float rim=r-edge*(1.+.142*sin(3.*a+wet.y)+.096*sin(5.*a-.3*wet.y)+.045*cos(9.*a+wet.y));
       float poolMask=1.-smoothstep(-.06,.044,rim);
       float glint=.5+.5*cos(2.*a+1.3+wet.y*.42);
       float pulse=band(r-.92*wave,.036)+.49*band(r-.64*wave,.047);
       float wake=pulse*(1.-wave)*(.38+.62*glint);
       float light=wake*1.36+band(rim,.043)*(.14+.94*pow(glint,4.));
       light+=poolMask*(.038+.55*band(p.y+.127,.072)*glint);
       float shade=poolMask*.096+.31*band(rim-.047,.056)*(1.-glint)+.38*wake;
       gl_FragColor=vec4(mix(vec3(.15,.043,.006),vec3(1.,1.,.95),light/(light+shade+.001)),
         clearance*wet.z*min(.82,light+shade));
     }`
 }),40)
 floor.frustumCulled=false
 floor.renderOrder=-2
 floor.instanceMatrix.setUsage(T.DynamicDrawUsage)
 world.add(floor)
 let previousY=0,lateSpray=0
 function drip(d,s){
   if(flying.length>=90)return
   const position=new T.Vector3(Math.sin(d.a),-1.8,Math.cos(d.a)).applyMatrix4(can.matrixWorld)
   const speed=new T.Vector3(.26*d.u*Math.cos(d.a),-.32-d.v,-.26*d.u*Math.sin(d.a))
   speed.applyMatrix3(orientation)
   flying.push({position,speed,size:beadRadius(d)*s*.86,gravity:11.8*s,age:0,drip:true})
 }
 const orientation=new T.Matrix3()
 function land(f,height,unit){
   if(f.secondary||f.size<unit*.014)return
   const {x,z}=f.position
   const size=Math.min(.075,f.size/unit)
   const power=Math.min(1,Math.abs(f.speed.y)/(5*unit))
   if(splats.length>=40)splats.shift()
   splats.push({x,z,age:0,angle:random()*6.28,r:unit*(.077+size*4.27+.11*power)})
   // The floor absorbs most of the momentum. Only a few pin-sized
   // droplets clear the impact and each can land exactly once.
   const count=2+Math.floor(power*3+size*32)
   for(let j=0;j<count&&flying.length<spray.instanceMatrix.count;j++){
     const side=(j%2?1:-1)*(.44+random()*1.56)
     const speed=new T.Vector3(side,.47+.95*power+random()*.98,random()-.4).multiplyScalar(unit)
     flying.push({position:new T.Vector3(x,height,z),speed,age:0,secondary:true,
       gravity:unit*16,size:unit*(.006+.012*random()+size*.12)})
   }
 }
 function shed(d,s){
   if(flying.length>=spray.instanceMatrix.count)return
   const position=new T.Vector3(Math.sin(d.a),d.y,Math.cos(d.a)).applyMatrix4(can.matrixWorld)
   const speed=new T.Vector3(Math.sin(d.a),0,Math.cos(d.a)).transformDirection(can.matrixWorld)
   speed.multiplyScalar(s*(2+random()*3))
   speed.y+=(random()*3.8-.5)*s
   flying.push({position,speed,size:d.r*s,age:0,gravity:10*s})
 }
 let n,wasBurst=false,splashAt=-1,side=0
 function flick(direction,s,strength){
   // Start at an actual wet spot near the silhouette in camera space.
   const m=can.matrixWorld.elements
   let best=null,score=-Infinity
   for(const d of drops){
     if(!d.big||(d.pour&&!d.active)||Math.abs(d.y)>1.65)continue
     const x=Math.sin(d.a),z=Math.cos(d.a)
     const edge=direction*(m[0]*x+m[8]*z)/s
     const front=(m[2]*x+m[10]*z)/s
     if(front<0||edge<.22)continue
     const rank=edge+.22*front+2*d.r
     if(rank>score){score=rank;best=d}
   }
   if(!best)return
   const a=best.a
   const origin=new T.Vector3(Math.sin(a),best.y,Math.cos(a)).applyMatrix4(can.matrixWorld)
   for(let j=0;j<3+Math.floor(4*strength)&&flying.length<48;j++){
     const speed=new T.Vector3(direction*(1.35+strength*1.65+random()*1.9),
       -.8+random()*3.5,.75+random()*1.6).multiplyScalar(s)
     flying.push({position:origin.clone(),speed,size:s*(j?.014+random()*.023:.047),
       age:0,gravity:13*s,life:.29+random()*.26})
   }
   best.k+=direction*4
 }
 function lens(a,y,r,length,lean,tail,phase,wet,bend=0){
   if(r<.0015)return
   o.position.set(.999*Math.sin(a),y,.999*Math.cos(a))
   o.rotation.set(0,a,lean,'YXZ')
   o.scale.set(r,length,r*.81)
   o.updateMatrix()
   flow.setXYZW(n,tail,phase,wet,bend)
   mesh.setMatrixAt(n++,o.matrix)
 }
 return (dt,t,load,fade,hand,L,scroll,heldOpen)=>{
   const scene=L.hero,unit=Math.min(scene.h*.201,scene.w*.122)
   floor.material.uniforms.portrait.value=+L.narrow
   const ground=-scene.y-.908*scene.h+scroll
   const delta=scroll-previousY
   previousY=scroll
   const visibility=(1-load.macro)*fade*(1-T.MathUtils.smoothstep(scroll,0,L.h*.32))
   mesh.visible=fade>.001
   if(!mesh.visible||!visibility){
     floor.visible=spray.visible=false
     splats.length=flying.length=lateSpray=0
     if(!mesh.visible){wasBurst=false;return}
   }
   const burst=load.phase>.419&&load.phase<.515
   can.updateWorldMatrix(true,false)
   const s=can.matrixWorld.getMaxScaleOnAxis()
   orientation.setFromMatrix4(can.matrixWorld)
   const basis=can.matrixWorld.elements
   if(load.phase<.44)lateSpray=0
   // The leading fans shed real ballistic beads before the sheet folds.
   if(load.phase>.44&&load.phase<.71){
     const count=Math.floor(34*T.MathUtils.smoothstep(load.phase,.44,.67))
     while(lateSpray<count&&flying.length<86){
       const sign=lateSpray++%2?1:-1
       const x=sign*(.56+2.32*random())*(L.narrow?.64:1)
       const position=new T.Vector3(x,2.48+.21*Math.abs(x)+.39*random(),.4+random()).multiplyScalar(s).add(can.parent.position)
       const speed=new T.Vector3(sign*(.41+1.31*random()),.47+random()*1.92,.5).multiplyScalar(s)
       flying.push({position,speed,age:0,size:s*(.015+.035*random()**2),gravity:12.8*s})
     }
   }
   // Brief impact spray from the wet lower rim. Reuse the pooled spray,
   // gravity, floor contacts and secondary droplets of the interactive can.
   if(hand.impact&&visibility>.8&&!load.phase){
     for(let j=0;j<14;j++){
       const side=j%2?1:-1
       const a=side*(.58+.88*random())
       const position=new T.Vector3(.91*Math.sin(a),-1.93,.96*Math.cos(a)).applyMatrix4(can.matrixWorld)
       const speed=new T.Vector3(side*(.92+1.8*random()),.75+2.31*random(),.5+random()).multiplyScalar(s)
       flying.push({position,speed,age:0,size:s*(.014+.034*random()**2),gravity:s*14.8})
     }
   }
   const down=basis[5]/s
   const handling=Math.abs(hand.x)
   const stir=Math.min(1,Math.abs(hand.rate)*.22)
   if(!hand.held||handling<.13)side=0
   const direction=Math.sign(hand.x)
   if(hand.held&&handling>.37&&hand.rate*direction>1.32&&side!==direction&&
      t-splashAt>.215&&!load.phase){
     flick(direction,s,stir)
     splashAt=t;side=direction
   }
   material.uniforms.fade.value=fade
   n=0
   const steps=Math.ceil(dt/.012)||1,h=dt/steps
   for(const [i,d] of drops.entries()){
     if(d.pour){
       if(!heldOpen||load.glassTime<0){d.active=false;continue}
       if(load.sequence!==d.sequence&&load.glassTime>=d.delay){
         Object.assign(d,{sequence:load.sequence,active:true,a:d.angle,y:2.053,
           run:0,u:0,v:.23,k:0,wobble:0,trailU:0,trailV:.23,wait:-1})
       }
       if(!d.active)continue
     }
     d.k+=load.force*(d.big?5:3)
     if(hand.impact){d.k+=3.2*Math.sin(d.phase);if(d.big)d.v+=.31}
     d.wait-=dt*(1+load.load*5+load.kick*10+stir*11+handling*2)
     // Project the hand acceleration onto both tangent directions.
     const tangentX=(basis[0]*Math.cos(d.a)-basis[8]*Math.sin(d.a))/s
     const inertia=hand.impulse*(d.big?.048:.014)
     // A lateral stroke carries water across the label. As the hand
     // settles, the film relaxes and gravity takes over again.
     const sweep=tangentX*(.4*hand.x+.16*hand.rate)
     d.u-=inertia*tangentX
     d.v+=inertia*basis[4]/s
     // Project gravity onto the actual rotating cylinder. Heavier beads
     // break free sooner, hesitate over a dry patch, then collect speed.
     const slope=(basis[1]*Math.cos(d.a)-basis[9]*Math.sin(d.a))/s
     const slip=.5+.5*Math.sin(d.phase+t*6.283/d.period)
     const g=d.pour?(1.91+32*d.r+.92*slip)*(1+.26*stir):d.wait>0?0:d.big?(.32+1.85*slip*slip)*(.6+8*d.r)*(1+.58*handling+.8*stir):.35+.3*handling
     for(let j=0;j<steps;j++){
       d.k+=(-180*d.wobble-11*d.k)*h
       d.wobble=T.MathUtils.clamp(d.wobble+d.k*h,-.8,.8)
       d.v+=(g*down+.64*load.load+4.2*load.kick-3.4*d.v)*h
       // Identical drag along and around the can keeps the fall aligned
       // with gravity on the curved label, including on the far edges.
       d.u+=(g*(sweep-slope)+.1*d.wobble+.034*g*Math.sin(d.phase+d.y*9)-3.4*d.u)*h
       d.trailU+=(d.u-d.trailU)*h*4.1
       d.trailV+=(d.v-d.trailV)*h*4.1
       d.y-=d.v*h
       d.run+=Math.hypot(d.u,d.v)*h
       d.a+=d.u*h
     }
     const thrown=!d.pour&&burst&&!wasBurst&&i%5===0
     if(d.y< -1.8||thrown){
       if(thrown&&load.macro<.45)shed(d,s)
       else if(d.big&&visibility>.1)drip(d,s)
       if(d.pour){d.active=false;continue}
       d.y=1.735
       d.a=d.big?((i%13)-6)*.222+(random()-.5)*.2:d.a+.5*(random()-.5)
       d.u=d.v=d.trailU=d.trailV=d.run=0
       d.wait=.08+random()*(d.big?1.08:19)
     }
     const a=d.a+d.wobble*d.r*.92
     const art=T.MathUtils.smoothstep(Math.hypot(Math.sin(a)*1.2,d.y+.46),.18,.56)
     const lip=d.pour?2.078:1.74
     const r=beadRadius(d)*Math.min(1,(lip-d.y)*11,d.big?1:(d.y+1.81)*9)*(.54+.46*art)
     const speed=Math.hypot(d.u,d.v)
     const wet=d.big?Math.min(1,speed*2.18+Math.min(.19,d.run*.16)):0
     const wobble=Math.abs(d.wobble)
     const length=r*(d.pour?1.12+.49*wet+.41*wobble:1.062+.24*wet+.28*wobble)
     const tilt=Math.atan2(d.u,Math.max(.02,d.v+.014))-.12*d.wobble
     const bend=T.MathUtils.clamp((d.trailV*Math.sin(tilt)-d.trailU*Math.cos(tilt))*1.9,-.53,.53)
     const tail=d.big?Math.max(0,Math.min((d.pour?5.8:1.85)*wet,d.run/Math.max(.002,length),
       (lip+(d.pour?0:.046)-d.y)/Math.max(.002,length)-1)):0
     lens(a,d.y,r,length,tilt,tail,d.phase+1.8*t,wet,bend)
     if(tail>1){
       // Trace the curved tail around the cylinder, not a vertical row.
       const trail=tilt-Math.atan2(bend*tail,tail+1)
       for(let j=0;j<3;j++){
         const z=length*(tail+1.46+.68*j), y=d.y+z*Math.cos(trail)
         if(y>lip)break
         const width=r*(.2-j*.045)*Math.min(1,tail-1)
         lens(a-z*Math.sin(trail),y,width,width*1.3,trail,0,d.phase,0)
       }
     }
   }
   mesh.count=n
   flow.needsUpdate=mesh.instanceMatrix.needsUpdate=true
   wasBurst=burst
   n=0
   for(let i=flying.length-1;i>=0;i--){
     const f=flying[i]
     f.age+=dt
     f.position.y+=delta
     f.position.addScaledVector(f.speed,dt)
     f.position.y-=.5*f.gravity*dt*dt
     f.speed.y-=f.gravity*dt
     const height=ground-unit*.117-.069*(f.position.z-1200)
     if(f.position.y<=height&&f.speed.y<0||f.age>2.4||!visibility){
       flying.splice(i,1)
       if(f.age<=2.4&&visibility)land(f,height,unit)
       continue
     }
     o.position.copy(f.position)
     o.rotation.set(0,0,-Math.atan2(f.speed.x,f.speed.y))
     const stretch=f.drip?1.29+.74*Math.exp(-f.age*8):f.secondary?1.19:f.life?1.55:1.32
     const screenX=f.position.x/L.w
     const clear=L.narrow?1:1-T.MathUtils.smoothstep(screenX,.746,.79)*T.MathUtils.smoothstep(-f.position.y/L.h,.84,.91)
     const radius=f.size*visibility*clear
     if(radius<.34)continue
     o.scale.set(radius,stretch*radius,radius)
     o.updateMatrix()
     spray.setMatrixAt(n++,o.matrix)
   }
   spray.visible=n>0;spray.count=n
   if(n)spray.instanceMatrix.needsUpdate=true
   n=0
   for(let i=splats.length-1;i>=0;i--){
     const m=splats[i]
     m.age+=dt
     if(m.age>1.55){splats.splice(i,1);continue}
     o.position.set(m.x,ground-unit*.117-.069*(m.z-1200),m.z)
     o.rotation.set(0,0,.04*Math.sin(m.angle))
     o.scale.set(m.r,.214*m.r,1);o.updateMatrix()
     floor.setMatrixAt(n,o.matrix)
     marks.setXYZ(n++,m.age,m.angle,visibility*(1-T.MathUtils.smoothstep(m.age,.245,1.55)))
   }
   floor.visible=n>0;floor.count=n
   if(n)marks.needsUpdate=floor.instanceMatrix.needsUpdate=true
 }
}
