import * as T from 'three'
import {splash} from './splash.js'
const {lerp:mix,smoothstep:ease}=T.MathUtils
const sat=v=>Math.min(1,Math.max(0,v))
const pi=Math.PI

// Phase zero and one are matched to the orthographic flights on either
// side. Move the camera along the lens axis while preserving the scale at
// the center of the can. Nearby parts such as the pull tab loom forward.
export function signature(world,model,flavor){
 const stage=document.querySelector('.freeze')
 const reflection=document.createElement('div')
 reflection.className='caustics'
 reflection.style.backgroundImage='url('+media['light-pool']+')'
 stage.append(reflection)
 const perspective=new T.PerspectiveCamera()
 const liquid=splash(world,flavor,model.labelMap)
 const words=[...stage.querySelectorAll('.shout div')]
 const letters=[]
 words.forEach((word,side)=>{
   const chars=[...word.textContent]
   word.replaceChildren()
   chars.forEach((char,i)=>{
     const el=document.createElement('span')
     el.textContent=char
     word.append(el)
     letters.push({el,side,i,index:side?i:chars.length-i-1})
   })
 })
 const stars=stage.querySelector('.flashers')
 for(const [x,y,s] of [[9,15,3.5],[30,77,2],[79,70,4],[93,28,2],[66,13,1.9],[12,83,1.4],[86,81,1.5],[26,21,1.48]]){
   const star=document.createElement('i')
   star.style.cssText='left:'+x+'%;top:'+y+'%;width:'+s+'vmin'
   stars.append(star)
 }
 const anchor=new T.Vector3()
 function compose(L,p,time){
   const {w,h,narrow}=L
   const approach=ease(p,0,.15)
   const recoil=ease(p,.248,.292)*(1-ease(p,.292,.397))
   const burst=ease(p,.27,.518)
   const drift=ease(p,.64,1)
   const close=approach*(1-burst)
   const arc=ease(p,.103,.251)*(1-ease(p,.264,.417))
   const rx=mix(.68,1.052+.085*arc,approach)*(1-burst)+.235*burst+.07*recoil
   const z=mix(.14,-.22,approach)+.012*burst*(1-drift)-.32*Math.sin(pi*burst)+.44*drift
   const scale=mix(mix(Math.min(h*.192,w*.203),Math.min(h*.408,w*.414),approach),
      Math.min(h*.176,w*(narrow?.204:.152)),burst)
   const s=scale*(1+.062*recoil-.14*drift)
   const x=.5*w-(-Math.sin(z))*2.02*s*(1-burst)+.032*w*Math.sin(pi*burst)
   const y=h*(.5-.01*close)+2.02*s*Math.cos(z)*Math.cos(rx)*(1-burst)*(.46+.54*approach)
   const spin=.21*(1-approach)-.83*arc+.16*recoil+pi*2*burst+.28*drift
   return {x,y,s,z:z+.021*Math.sin(time*1.45)*burst,rx,yaw:spin}
 }
 function draw(L,follow,t,camera,quiet,fruit,renderer,pressure,heldOpen){
   const burst=pressure.phase
   const {w,h,bridge,narrow}=L
   const p=sat((follow-bridge.y)/Math.max(1,bridge.h-h))
   const focus=quiet?0:ease(follow,bridge.y-h*.58,bridge.y)*(1-ease(follow,bridge.y+bridge.h-h,bridge.y+bridge.h-.48*h))
   if(!quiet)liquid.warm(renderer,perspective)
   // The metal yields at the click. Pressure can keep feeding foam
   // through the open score while the main jet is still below the rim.
   const tear=pressure.foamTime<0?0:.224+.159*ease(pressure.foamTime,0,.27)
   const lidPhase=pressure.introLid|| (burst?Math.min(.82,Math.max(burst,tear)):heldOpen?.82:p)
   model.light(follow/h,t,focus,lidPhase,burst,pressure.entry)
   if(burst){
     liquid.draw(burst,t,model.pivot,L,renderer,camera,fruit,pressure)
     return camera
   }
   if(quiet||follow<bridge.y-h*1.12||follow>bridge.y+bridge.h+.12*h){
     liquid.hide()
     return camera
   }
   const swell=ease(p,.292,.51)*(1-ease(p,.732,.978))
   const flash=ease(p,.254,.282)*(1-ease(p,.282,.36))
   stage.style.setProperty('--run',p)
   stage.style.setProperty('--flare',flash)
   stage.style.setProperty('--swell',swell)
   const dolly=ease(p,0,.135)*(1-ease(p,.79,1))
   const zoom=ease(p,.22,.52)
   const eye=h*mix(3.25,5.8,zoom)/Math.max(.001,dolly)
   const cam=dolly>.001?perspective:camera
   if(cam===perspective){
     cam.position.set(.5*w,-.5*h,1200+eye)
     cam.aspect=w/h
     cam.near=Math.max(10,eye-2*h)
     cam.far=eye+4200
     cam.fov=2*Math.atan(.5*h/eye)*180/pi
     cam.updateProjectionMatrix()
     cam.updateMatrixWorld()
   }
   liquid.draw(p,t,model.pivot,L,renderer,cam,fruit)
   // Project the orbiting fruit into the same CSS coordinate space as the type.
   const near=[]
   if(swell>.001){
     fruit.updateMatrixWorld()
     for(const node of fruit.children.slice(0,3)){
       anchor.setFromMatrixPosition(node.matrixWorld).project(cam)
       near.push([(1+anchor.x)*w/2,(1-anchor.y)*h/2])
     }
   }
   for(const {el,side,i,index} of letters){
     const dir=side?1:-1
     const shift=.024*index
     const appear=ease(p,.304+shift,.49+shift)
     const exit=ease(p,.737+shift,.91+shift)
     const amount=appear*(1-exit)
     const u=narrow?(side?.23+i*.178:.263+i*.222):(side?.681+i*.078:.084+i*.101)
     const v=narrow?(side?.84:.18):.37
     let push=0
     for(const [fx,fy] of near){
       const d=Math.hypot(fx-w*u,fy-h*v)
       push+=1-ease(d,0,Math.min(w,h)*.29)
     }
     const swing=Math.sin(pi*appear)
     const dx=dir*((appear-1)*w*.24+exit*w*.42+push*w*(.006+.017*swing))
     const dy=h*((1-appear)*.17-.072*swing+.022*push*dir+exit*(.12-.07*i))
     const rotate=dir*((1-appear)*-40+exit*58+push*8+9*swing)
     el.style.opacity=sat(amount*2)
     el.style.transform='translate3d('+dx+'px,'+dy+'px,0) rotate('+rotate+'deg) scale('+(amount+.19*swing)+','+(amount+.46*swing+push*.054)+')'
   }
   return cam
 }
 return {compose,draw}
}

// A feathered projection onto the art behind the can. Fade this plane as the
// real carton takes over occlusion, and bring the grounding ellipse closer
// when the product lands on the illustrated table.
export function productShadows(world){
 const strength={value:0},ground={value:0}
 function plane(floor,power){
   const mat=new T.ShaderMaterial({
     transparent:true,depthWrite:false,uniforms:{power},
     vertexShader:`varying vec2 p;void main(){
       p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,
     fragmentShader:`uniform float power;varying vec2 p;
     void main(){
       vec2 q=abs(p)-vec2(.59,1.52);
       float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.36;
       float f=${floor?'exp(-dot(p,p)*.94)':'1.-smoothstep(-.76,.92,d)'};
       gl_FragColor=vec4(.084,.012,.11,power*f);
     }`
   })
   const plane=new T.Mesh(new T.PlaneGeometry(5,7),mat)
   plane.renderOrder=-3
   world.add(plane)
   return plane
 }
 const soft=plane(false,strength),contact=plane(true,ground)
 // Project the wet objects onto the yellow sweep. Tight contact and
 // broad penumbra are separate, so they can respond to lift independently.
 const floorPower={value:1}
 const floor=new T.Group()
 const oval=new T.PlaneGeometry(2,2)
 const spots=Array.from({length:9},()=>{
   const mesh=new T.Mesh(oval,new T.ShaderMaterial({
     transparent:true,depthWrite:false,
     uniforms:{power:floorPower,alpha:{value:0}},
     vertexShader:`varying vec2 st;
       void main(){st=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
     fragmentShader:`varying vec2 st;uniform float power,alpha;
       void main(){
        float f=exp(-4.5*dot(st,st));
        gl_FragColor=vec4(.295,.125,.001,power*alpha*f);
       }`
   }))
   mesh.renderOrder=-5
   floor.add(mesh)
   return mesh
 })
 world.add(floor)
 const q=new T.Vector3()
 function cast(i,x,y,w,h,angle,a){
   const spot=spots[i]
   spot.position.set(x,y,0)
   spot.scale.set(w,h,1)
   spot.rotation.z=angle
   spot.material.uniforms.alpha.value=a
 }
 return (L,pivot,y,quiet,t,fruit,blast,overhead=0)=>{
   const {x,y:cy,z}=pivot.position,s=pivot.scale.x
   const hero=1-ease(y,0,L.h*.44)
   floor.visible=hero>.001
   if(floor.visible){
     floorPower.value=hero*(1-.69*blast)*(1-overhead)
     const base=L.hero,unit=Math.min(base.h*.201,base.w*.122)
     const fy=-base.y-base.h*.908+y
     const foot=x+Math.sin(pivot.rotation.z)*s*2.04+s*.57
     const w=unit
     const bottom=cy-s*(2.06*Math.cos(pivot.rotation.z)+.83*Math.hypot(Math.sin(pivot.rotation.z),Math.sin(pivot.rotation.x)))
     const lift=Math.max(0,bottom-fy)
     const air=Math.min(1,lift/w)
     const roll=Math.sin(pivot.rotation.z)
     const grounded=x+2.04*s*roll-.77*s*Math.tanh(roll*4.6)
     // The contact follows the lowest point of the rolled rim. As the
     // can rises the soft shadow widens and the contact disappears first.
     cast(0,foot+w*.61,fy-.054*w,(2.08+air)*w,(.281+.18*air)*w,-.082,.34-.15*air)
     cast(1,grounded,Math.min(fy,bottom)+.026*w,(.65+air)*w,(.092+.18*air)*w,-.03,.98/(1+air*13))
     cast(2,foot+.066*w,fy+.012*w,1.66*w,.165*w,-.056,.6/(1+air*4))
     fruit.updateMatrixWorld()
     for(const [idx,id] of [2,4,7].entries()){
       const obj=fruit.children[id]
       q.setFromMatrixPosition(obj.matrixWorld)
       const r=obj.matrixWorld.getMaxScaleOnAxis()
       const h=idx===0?fy-.165*w:fy+(idx===1?.42:.26)*w
       const height=Math.max(0,q.y-r-h)
       const shade=(idx===2?.22:idx===1?.86:1.15)/(1+height*.024)
       const cx=q.x+(idx===1?r*.8:0)
       cast(3+idx*2,cx,h,r*(idx===1?1.97:1.37),r*.19,-.04,.9*shade)
       cast(4+idx*2,cx+w*.31,h-w*.078,1.82*r,r*.31,-.24,.28*shade)
     }
   }
   const table=1-ease(Math.abs(y-L.story)/L.h,.01,.29)
   const focus=ease(y,L.centre-L.h*.4,L.centre)*(1-ease(y,L.exit,L.exit+L.h*.5))
   const floating=1-ease(y,L.packStart,L.shop-.38*L.h)
   const light=.045*Math.sin(2*y/L.h+t*.62)
   const pitch=Math.abs(pivot.rotation.x)
   strength.value=quiet?0:(1-overhead)*(1-hero*.55)*floating*(.19+.12*focus+.44*(1-ease(Math.abs(y-L.stops[0].top)/L.h,0,.47)))*(1-ease(pitch,.46,.85))
   soft.visible=strength.value>.001
   soft.scale.set(s,s*Math.cos(pitch),s)
   soft.rotation.z=pivot.rotation.z
   soft.position.set(x+s*(.24+light),cy-s*(.3+light),z-s*2.36)
   ground.value=.46*table
   contact.visible=ground.value>.001
   contact.scale.set(s*1.28,s*(.103+.065*(1-table)),s)
   contact.position.set(x+s*.08,cy-2.07*s,z-s*1.5)
 }
}
