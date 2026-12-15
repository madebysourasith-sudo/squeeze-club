import {films as packedFilms} from './carbonation.js'
import * as T from 'three'

const {smoothstep:ease}=T.MathUtils
const tau=2*Math.PI
// Soft wet film under a much finer layer of hemispherical CO2 cells.
// All positions are in world space, so detachment needs no camera switch.
function batch(world,flavor,films,capacity){
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
 const where=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 const shape=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('where',where)
 geo.setAttribute('shape',shape)
 geo.instanceCount=0
 const mesh=new T.Mesh(geo,new T.ShaderMaterial({
   uniforms:{flavor,bubbleMap:packedFilms()},defines:films?{FILM:1}:{},transparent:true,depthWrite:false,
   vertexShader:`
     attribute vec4 where,shape;
     varying vec2 q;
     varying vec3 state;
     void main(){
       q=position.xy;
       vec4 v=viewMatrix*vec4(where.xyz,1.);
       v.xy+=q*where.w*vec2(1.,shape.x);
       v.z+=.76*where.w;
       state=shape.yzw;
       gl_Position=projectionMatrix*v;
     }`,
   fragmentShader:`
     varying vec2 q;
     varying vec3 state;
     uniform float flavor;
     uniform sampler2D bubbleMap;
     float band(float d,float k){return exp(-d*d*k);}
     void main(){
       float life=state.x,seed=state.y,pop=state.z;
       float r=length(q);
       if(r>=1.)discard;
       vec3 tint=flavor>1.5?vec3(.74,.89,.37):flavor>.5?vec3(1.,.565,.34):vec3(.99,.72,.16);
       vec3 head=vec3(1.,.993,.949);
       #ifdef FILM
         vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));
         float hot=pow(max(0.,dot(n,normalize(vec3(-.31,.49,.77)))),38.);
         float glow=pow(max(0.,dot(n,normalize(vec3(.25,-.69,.6)))),9.);
         float ring=band(r-.724,57.);
         float glint=band(r-.914,139.);
         vec3 c=mix(tint,head,.49+.45*seed)*(.954-.49*ring-.135*q.y);
         c+=1.42*hot+.52*glow+.61*glint;
         float a=(.31+.48*ring+.31*glint+.79*hot+.55*glow);
         // A hole opens and the retracting film catches one last highlight.
         float open=pop*1.14;
         c+=.56*band(r-open,115.)*pop;
         a*=smoothstep(open-.11,open+.03,r);
         gl_FragColor=vec4(c,life*min(.98,a)*(1.-smoothstep(.86,1.,r)));
       #else
         float edge=r+.106*sin(q.x*9.+seed*6.)*sin(7.*q.y+seed*8.);
         float opacity=(1.-smoothstep(.57,1.,edge))*life;
         float rim=band(edge-.7,32.);
         float light=.868+.083*q.y-.084*q.x+.055*seed;
         vec3 c=mix(tint,head,.46+.48*life)*light;
         c*=1.-.23*rim;
         // The wet head carries smaller films between the visible cells.
         // Advect them with each clump, keeping the contact shadow clear.
         vec4 pore=texture2D(bubbleMap,.187*q+vec2(seed,seed*.37+.059*life));
         c*=.991+.046*pore.a-.176*pore.b-.352*pore.r;
         c+=.46*pore.g;
         c+=.092*band(edge-.48,20.);
         if(pop<0.){
           // Wet contact shadow and a bright ring expanding around each impact.
           float wave=band(r-.7,212.);
           float bright=wave*(.51-.42*q.y)*(-pop);
           c=mix(vec3(.33,.145,.036),head,bright);
           opacity=life*((1.-smoothstep(.16,.98,r))*.41+.37*wave*(-pop));
         }else if(pop>0.){
           // A low, spreading lens at the foot of the can.
           c=mix(tint,head,.48+.22*q.y)*(.73+.37*rim);
           opacity*=.52+.36*rim;
           c+=.49*band(r-.74,179.)+.34*band(q.y-.23,99.);
         }
         gl_FragColor=vec4(c,opacity);
       #endif
     }`
 }))
 mesh.frustumCulled=false
 mesh.visible=false
 mesh.renderOrder=films?1.53:1.44
 world.add(mesh)
 let n=0
 return {
   mesh,
   start(){n=0},
   put(x,y,z,r,aspect,alpha,seed,pop=0){
     if(r<.38||alpha<.018||n>=capacity)return
     where.setXYZW(n,x,y,z,r)
     shape.setXYZW(n++,aspect,alpha,seed,pop)
   },
   finish(){
     mesh.visible=n>0
     geo.instanceCount=n
     if(n)where.needsUpdate=shape.needsUpdate=true
   }
 }
}

const steps=132, length=3.925, spacing=length/steps
// Position on the rim, release time, terminal speed and stream half-width.
const outlets=[
 [-1.39,.55,1.51,.089],[-1.04,.64,2.04,.136],[-.77,.78,1.12,.068],
 [-.305,.86,1.65,.073],[.23,.915,1.21,.058],[.679,.707,1.76,.106],
 [.914,.654,2.26,.14],[1.36,.52,1.32,.085]
]

export function overflow(world,can,flavor,renderer){
 const film=batch(world,flavor,true,10000),body=batch(world,flavor,false,1800)
 // Both transparent passes first appear during the eruption. Prime
 // their actual instanced draw in the same context as the foam cap.
 if(renderer){
   const vp=renderer.getViewport(new T.Vector4())
   const box=renderer.getScissor(new T.Vector4())
   const test=renderer.getScissorTest()
   const view=new T.OrthographicCamera(-2,2,2,-2,.01,10)
   view.position.z=4
   const primer=new T.Scene()
   for(const layer of [film,body]){
     layer.put(0,0,0,1,1,.8,.6)
     layer.finish()
     primer.add(layer.mesh)
   }
   try{
     renderer.setScissorTest(true)
     renderer.setScissor(0,0,12,12)
     renderer.setViewport(0,0,12,12)
     renderer.render(primer,view)
   }finally{
     renderer.setViewport(vp)
     renderer.setScissor(box)
     renderer.setScissorTest(test)
     for(const layer of [film,body]){
       layer.start();layer.finish()
       world.add(layer.mesh)
     }
   }
 }
 let seed=451321
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const groups=outlets.map(([a,at,speed,width],i)=>({
   a,at,speed,width,i,
   rows:Array.from({length:steps+1},()=>({
     phase:random(),span:.72+.52*random(),
     cells:Array.from({length:6},()=>({
       x:random()*2-1,y:random()-.5,r:.009+.032*random()**2,
       light:random(),life:random(),rate:random()
     }))
   }))
 }))
 const beads=Array.from({length:156},()=>({
   angle:random()*tau,r:random(),height:random(),size:.008+.035*random()**2,
   life:random(),light:random(),speed:random()
 }))
 const v=new T.Vector3()
 let last=-1,previous=0
 const impacts=[]
 function reset(seq){
   last=seq
   previous=0
   impacts.length=0
   for(const g of groups){
     g.distance=g.u=g.v=g.used=g.shed=0
     g.angle=g.a
     g.end=Infinity
   }
 }
 function bubble(x,y,z,r,life,limit,alpha,light){
   if(life>=limit)return
   const pop=ease(life,limit-.078,limit)
   const size=r*(.86+.24*ease(life,0,limit)+.23*pop)
   film.put(x,y,z,size,1-.112*pop,alpha,light,pop)
   if(pop>.35&&r>2.2){
     const d=r*(.5+2.3*pop)
     film.put(x+d*(light-.5),y+d,z,.28*r,1.18,alpha*(1-pop),light)
   }
 }
 // Leave the head's actual contact path on the curved label. A change
 // of tilt turns only the advancing part, preserving the film behind it.
 function advance(g,t,dt,m,s,power){
   const age=t-g.at
   if(age<0||g.end<Infinity)return
   let rest=Math.min(dt,age)
   while(rest>0){
     const h=Math.min(rest,.012)
     const slope=(m[1]*Math.cos(g.angle)-m[9]*Math.sin(g.angle))/s
     const target=g.speed*(.89+.19*power)*(.93+.09*Math.sin(7*g.distance+g.i))
     g.v+=(target*m[5]/s-g.v)*5*h
     g.u+=(-slope*target+.103*Math.sin(9*g.distance+g.i*3)-g.u)*5*h
     const dd=h*Math.max(.1,g.v)
     g.distance+=dd
     g.angle+=h*(g.u+.148*Math.cos(4*g.distance+2*g.i)+.087*Math.sin(14*g.distance+g.i))
     while(g.used<=steps&&g.used*spacing<=g.distance){
       const row=g.rows[g.used++]
       row.a=g.angle
       row.birth=t-rest
     }
     if(g.distance>=length){g.end=t-rest+h;break}
     rest-=h
   }
 }
 function trace(g,t,s,m){
   for(let j=0;j<g.used;j++){
     const row=g.rows[j]
     const y=2.064-j*spacing
     const age=t-row.birth
     const life=1.13+.54*row.phase+.28*Math.cos(11*y+g.i)
     if(age>life+1.26)continue
     const head=1-ease(age,.046,.182)
     const feed=1-ease(age,.42,life+.39)
     const neck=Math.min(1,.46+.27*Math.sin(8*y+g.i)+.15*Math.cos(15*y+g.i*2)+.12*Math.cos(31*y))
     const surge=.5+.5*Math.cos(7.7*age+2.4*y)
     const round=ease(age,-.019,.055)
     const width=g.width*(.23+.57*neck+.42*surge+.47*head)*round
     const a=row.a+.021*Math.sin(y*11+g.i)+.017*Math.sin(17*y+age*2)
     const radius=.999-.179*ease(y,1.735,2.009)+.025*ease(y,1.99,2.047)-.046*ease(-y,1.78,1.88)
     const x=Math.sin(a),z=Math.cos(a)
     v.set(x*(radius+.026),y,z*(radius+.026)).applyMatrix4(can.matrixWorld)
     const facing=ease((m[2]*x+m[10]*z)/s,-.18,.245)
     const alpha=facing*feed
     body.put(v.x,v.y,v.z,s*width*row.span,1.17,alpha*(.65+.22*head+.12*surge),row.phase)
     for(const b of row.cells){
       const death=.24+b.life*1.68+.52*neck+.15*Math.cos(16*y+g.i)
       if(age>=death)continue
       // Cells slow as the liquid drains. The centre stays thicker than
       // the two edges, where a few isolated bubbles pin to the metal.
       const h=width*b.x*(1.06+.21*Math.sin(row.phase*11+age*4))+.021*Math.sin(j*.51+b.light)*(1-feed)
       const down=Math.min((steps-j)*spacing,.103*b.rate*(1-Math.exp(-age*3.2)))
       const depth=.023+.44*width*(1-b.x*b.x)
       const dx=z*h+x*depth, dz=-x*h+z*depth, dy=spacing*b.y-down
       bubble(v.x+m[0]*dx+m[4]*dy+m[8]*dz,v.y+m[1]*dx+m[5]*dy+m[9]*dz,
         v.z+m[2]*dx+m[6]*dy+m[10]*dz,s*b.r*round*(.59+.245*feed+.34*head),
         age,death,facing*ease(age,-.02,.053),b.light)
     }
   }
 }
 function detach(g,s,scroll,m,t){
   if(g.end===Infinity)return
   // Three increasingly small clumps neck off from the bottom seam.
   while(g.shed<3&&t-g.end>=g.shed*(.23+.05*Math.sin(g.i))+.08){
     const delay=.049+.033*Math.sin(g.i+g.shed)
     const i=g.shed++
     const a=g.angle+.043*i*Math.cos(g.i)
     v.set(.954*Math.sin(a),-1.857,.954*Math.cos(a)).applyMatrix4(can.matrixWorld)
     impacts.push({x:v.x,y:v.y-scroll,z:v.z,r:g.width*(1.14-.245*i)*s,s,
       born:t,delay,a,vx:.21*g.u*m[0]-.21*g.v*m[4],vy:-s*(.75+.42*g.v),
       src:g.i*17+i,hit:Infinity})
   }
 }
 function rain(t,scroll,ground,unit){
   for(const p of impacts){
     const age=Math.max(0.,t-p.born-p.delay)
     if(t-p.born<p.delay){
       // A pendant bead stretches at the seam before the neck snaps.
       v.set(.954*Math.sin(p.a),-1.857,.954*Math.cos(p.a)).applyMatrix4(can.matrixWorld)
       const u=(t-p.born)/p.delay
       p.x=v.x;p.z=v.z;p.y=v.y-scroll-p.r*u*.89
       body.put(v.x,v.y-.42*p.r*u,v.z,p.r*(.58-.42*u),1.37+u*2,.87,.35)
     }
     const w=p.s
     if(p.hit===Infinity){
       const y=p.y+p.vy*age-7.7*w*age*age
       if(y>ground-.069*(p.z-1200)){
         const x=p.x+p.vx*age
         const r=p.r*(.79+.17*ease(age,0,.16))
         body.put(x,y+scroll,p.z,r,1.43,.92,.48)
         for(let i=0;i<37;i++){
           const b=beads[(p.src+i)%beads.length]
           const dx=r*b.r*Math.cos(b.angle),dy=r*b.r*Math.sin(b.angle)*1.15
           bubble(x+dx,y+scroll+dy,p.z+.63*r,r*(.115+.184*b.light),age,
             .23+.41*b.life,.96,b.light)
         }
         continue
       }
       p.x+=p.vx*age
       p.hit=t
     }
     const u=t-p.hit
     if(u>=2.84)continue
     const y=ground+scroll-.069*(p.z-1200)
     const spread=1-Math.exp(-u*9.1)
     const life=1-ease(u,1.06,2.84)
     const size=(.097*unit+2.89*p.r)*(.28+.72*spread)
     if(p.src%17===0){
       const ring=1-Math.exp(-5.3*u)
       body.put(p.x,y-.011*unit,p.z,size*(1.51+.55*ring),.184,life,.57,-1.82+1.81*ring)
     }
     body.put(p.x,y,p.z,size*1.34,.201,.91*life,.52,1)
     body.put(p.x,y+.13*p.r,p.z+1,size*.94,.26+.51*(1-spread),life*.83,.64)
     for(let i=0;i<beads.length;i++){
       const b=beads[(p.src+i)%beads.length]
       if(i>111||i>62&&p.src%17!==0)continue
       const limit=.17+2.55*b.life
       if(u>=limit)continue
       const x=Math.cos(b.angle),z=Math.sin(b.angle)
       const d=(.24+.74*b.r)*(1+.16*Math.sin(b.angle*4.2+p.src))
       let dx=size*x*d,dy=size*(.19*z*d+.24*(1-d*d)*b.height)
       // Tiny satellites jump on impact and merge with the puddle.
       if(i<15){
         dx*=1.64
         dy+=Math.max(0.,unit*u*(.65+1.27*b.speed-u*6.8))
       }
       bubble(p.x+dx,y+dy,p.z+unit*.11,p.r*(.083+.174*b.speed),u,limit,
         life,b.light)
     }
   }
 }
 return (state,held,L,scroll)=>{
   const t=state.foamTime
   const active=held&&t>.45&&t<9.7
   if(!active){
     film.mesh.visible=body.mesh.visible=false
     if(last!==-1)reset(-1)
     return
   }
   if(last!==state.sequence||t<previous)reset(state.sequence)
   can.updateWorldMatrix(true,false)
   const m=can.matrixWorld.elements,s=can.matrixWorld.getMaxScaleOnAxis()
   const dt=Math.min(.1,t-previous)
   previous=t
   const unit=Math.min(L.hero.h*.201,L.hero.w*.122)
   const ground=-L.hero.y-.908*L.hero.h+unit*(L.narrow?-.117:.079)
   film.start();body.start()
   for(const g of groups){
     advance(g,t,dt,m,s,state.power)
     trace(g,t,s,m)
     detach(g,s,scroll,m,t)
   }
   rain(t,scroll,ground,unit)
   film.finish();body.finish()
 }
}
