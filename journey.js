import {breakthrough} from './breakthrough.js'
import {overflow} from './overflow.js'
import {wetLid} from './froth.js'
import {glassDrops} from './lens.js'
import {pressure as shakePressure} from './pressure.js'
import {runningDrops} from './patina.js'
import {turntable} from './deck.js'
import {encore,solo} from './encore.js'
import {signature,productShadows} from './cut.js'
import {orchard} from './fruit.js'
import * as T from 'three'
import {buildCan,bubbles} from './scene.js'
import {canLibrary,carton} from './display.js'

const $=s=>document.querySelector(s)
const lerp=T.MathUtils.lerp
const range=(v,a,b)=>T.MathUtils.clamp((v-a)/(b-a),0,1)
const smooth=t=>t*t*(3-2*t)
const ease=(v,a,b)=>smooth(range(v,a,b))
const pi=Math.PI
const flavors=['yuzu','peach','lime']

// One coordinate system for the DOM and the orthographic camera. Cache the
// anchor points in document space so that scrolling itself needs no reflow.
function measure(canvas){
 const w=canvas.clientWidth,h=canvas.clientHeight,narrow=matchMedia('(max-aspect-ratio:1/1)').matches
 function box(selector){
   const rect=$(selector).getBoundingClientRect()
   return {x:rect.left,y:scrollY+rect.top,w:rect.width,h:rect.height}
 }
 const hero=box('.art'),gallery=box('#flavors'),table=box('.story-art'),pack=box('.pack-art'),bridge=box('.bridge')
 const story=box('#story').y,shop=box('#mix').y,end=box('#end').y
 const toast=box('.toast')
 const image=$('.toast img')
 const iw=image.offsetWidth,ih=image.offsetHeight
 const cover=Math.max(iw/1672,ih/941)
 const stops=['radio','bar','faq'].map(id=>{
   const section=box('#'+id),selector='#'+id+' .mark',m=box(selector)
   const tilt=parseFloat(getComputedStyle($(selector)).getPropertyValue('--tilt'))*pi/180
   return {top:section.y,hold:section.y+Math.max(0,section.h-h),
     x:m.x+m.w/2,y:m.y-section.y+m.h/2,w:m.w,tilt}
 })
 // Untransformed layout bounds keep the orbits clear of the reading area,
 // even while the headlines themselves are easing into view.
 const copy=Array.from(document.querySelectorAll('.feature-copy,.builder,.tale'),el=>({
   x:el.offsetLeft,y:el.offsetTop+el.offsetParent.offsetTop,w:el.offsetWidth,h:el.offsetHeight
 }))
 for(const id of ['#shop','.controls','nav','#summary'])copy.push(box(id))
 return {record:box(".record"),encore:box("#encore"),copy,stops,packStart:stops[2].hold,w,h,narrow,hero,gallery,story,table,bridge,shop,pack,end,
   pinned:$('.showcase').offsetHeight,centre:bridge.y,exit:bridge.y+bridge.h-h,
   photo:{x:toast.x+iw/2,y:toast.y+toast.h-ih/2,cover}}
}
const pose=(x,y,s,z=0,rx=.15,yaw=0)=>({x,y,s,z,rx,yaw})
// Endpoints have zero angular and zoom velocity. The normal to the path
// supplies an arc and the near-camera scale gives the move a sense of depth.
function fly(a,b,p,{arc=0,rise=0,roll=0,pitch=0,zoom=0,turn=0}={}){
 const t=smooth(p),lift=Math.sin(t*pi)
 const blend=k=>lerp(a[k],b[k],t)
 return pose(blend('x')+arc*lift,blend('y')-rise*lift,blend('s')+zoom*lift,
  blend('z')+roll*lift,blend('rx')+pitch*lift,blend('yaw')+turn*t)
}
function setPose(group,p,z){
 group.position.set(p.x,-p.y,z)
 group.scale.setScalar(p.s)
 group.rotation.set(p.rx,0,p.z)
 group.children[0].rotation.y=p.yaw
}
function rack(L,i,scroll,time,hover){
 const {w,gallery,pinned:h,narrow,story}=L,n=i-1
 const offset=Math.max(gallery.y-scroll,0)+Math.min(story-scroll-h,0)
 const bob=Math.sin(time*1.72+i*2)
 const size=narrow?Math.min(w*.081,h*.047):Math.min(w*.08,h*.111)
 return pose(w*(.5+(narrow?(i===1?.243:-.243):n*.305)),
   offset+h*((narrow?.55+n*.2333:.497)-bob*.008-.024*hover),
   size*(1+.095*hover),-n*.205+.022*bob,.13+hover*.08,.22*hover+.064*bob)
}
function bottleOnTable(L,y){
 const {table}=L
 return pose(table.x+table.w*.491,table.y-y+table.h*.554,table.w*.134,0,.092)
}
function toastPose(L,i,y){
 const {x,cover,y:cy}=L.photo
 // The front label in the photograph is the last mark for the live model.
 const [dx,dy,s,angle]=[[-308,55,135,-.29],[0,99,143,-.032],[309,69,133,.24]][i]
 return pose(x+cover*dx,cy-y+cover*dy,cover*s,angle,-.087)
}
function opening(L){
 const {hero}=L
 const wide=L.w/L.h>1.95
 return pose(wide?L.w*.61:hero.x+hero.w*.61,hero.y+hero.h*(wide?.515:.487),
   Math.min(hero.w*.122,hero.h*(wide?.179:.201)),-.323,.209)
}
function route(L,i,y,first,focus,t){
 const {gallery,story,pinned,centre,w,h,narrow}=L
 if(y<gallery.y){
   const dest=rack(L,i,gallery.y,t,focus)
   const p=range(y,0,gallery.y)
   const stage=fly(first,dest,p,{arc:(narrow?.13:i===0?.12:-.19)*w,
      rise:-h*.055,roll:i===2?-.58:.64,zoom:h*.042,pitch:.26,turn:-pi})
   // Clear the incoming title before settling into the selected sunburst.
   stage.y+=Math.sin(pi*p)**2*(narrow?.04:.05)*h
   return stage
 }
 if(y<=story-pinned)return rack(L,i,y,t,focus)
 if(y<story){
   const p=range(y,story-pinned,story)
   const origin=rack(L,i,story-pinned,t,focus)
   return fly(origin,bottleOnTable(L,story),p,{arc:w*(narrow?.17:.106),rise:-.052*h,
     roll:-.56,pitch:-.27,zoom:h*(narrow?.027:.097),turn:pi})
 }
 const rest=bottleOnTable(L,y)
 const midway=L.shot.compose(L,0,t)
 const launch=story+Math.min(.06*h,Math.max(0,L.bridge.y-story-h))
 if(y<launch)return rest
 const p=range(y,launch,centre)
 if(narrow){
   // Slip along the outer margin, leaving the story copy readable on phones.
   const edge=pose(w*.926,h*.39,w*.043,-.14,.06)
   if(p<.46){
     const q=fly(bottleOnTable(L,launch),edge,p/.46,{pitch:.23,roll:-.38,turn:pi,rise:h*.076})
     q.x=lerp(L.table.x+L.table.w*.491,edge.x,ease(p,0,.32))
     q.s=lerp(L.table.w*.134,edge.s,ease(p,.02,.29))
     return q
   }
   return fly(edge,midway,(p-.46)/.54,{arc:w*.024,rise:-.14*h,roll:.62,turn:pi})
 }
 return fly(bottleOnTable(L,launch),midway,p,{arc:-w*.073,rise:.075*h,roll:.54,pitch:.26,turn:-pi})
}

// The marks stay in the layout while the artwork rotates around them.
// On a short screen let the product leave with its artwork, then bank
// around the text instead of hovering over the copy.
function stopPose(stop,time){
 const {x,y,w,tilt}=stop
 return pose(x,y+w*.021*Math.sin(time*1.7),w/2,tilt+.018*Math.sin(time*1.35),.218,.048*Math.sin(time*1.1))
}
function onTour(L,from,scroll,t){
 let start=L.exit
 for(const [i,stop] of L.stops.entries()){
   const dest=stopPose(stop,t)
   if(scroll<=stop.top){
     const raw=range(scroll,start,stop.top)
     // Slow the first and last few centimeters of the desktop moves.
     const q=L.narrow?raw:lerp(raw,smooth(raw),.34),side=i===1?1:-1
     if(L.narrow&&i>0){
       const edge=pose(L.w*(side>0?.94:.06),L.h*.43,L.w*.043,side*-.1)
       if(q<.43){
         const p=fly(from,edge,q/.43,{roll:-side*.4,turn:pi})
         p.s=lerp(from.s,edge.s,ease(q,0,.21))
         p.x=lerp(from.x,edge.x,ease(q,0,.27))
         return p
       }
       const p=fly(edge,dest,range(q,.43,1),{pitch:.24,turn:-pi,roll:side*.51})
       p.y+=L.h*.18*Math.sin(range(q,.43,1)*pi)
       return p
     }
     return fly(from,dest,q,{roll:.52*side,pitch:i===1?-.37:.24,arc:side*.064*L.w,
       rise:(i===1?-.09:.08)*L.h,zoom:(L.narrow?.028:.041)*L.h,turn:pi*side})
   }
   if(scroll<=stop.hold){
     dest.y-=scroll-stop.top
     return dest
   }
   start=stop.hold
   from=dest
   from.y-=stop.hold-stop.top
 }
 return from
}

export async function createScene(canvas,image,reduce,index,maps=[],loading=null){
 let constructing=true
 // Separate the costly batches so the meter and skip control get a paint
 // between the mesh decode, normals, and upload of the fluid buffers.
 async function stage(n){
   if(!loading?.active)return
   loading.mark(n)
   await new Promise(resolve=>requestAnimationFrame(resolve))
 }
 await stage(3)
 const ctx=canvas.getContext('webgl2',{alpha:true,antialias:true})
 if(!ctx)return fallback(canvas,index,reduce)
 const renderer=new T.WebGLRenderer({canvas,context:ctx,alpha:true,antialias:true})
 const world=new T.Scene(),camera=new T.OrthographicCamera(0,1,0,-1,.1,12000)
 camera.position.z=6000
 document.documentElement.classList.add('film')
 const loader=new T.TextureLoader()
 function readyMap(i,key){
   if(!maps[i])return loader.load(media[key],request)
   const texture=new T.Texture(maps[i])
   texture.needsUpdate=true
   return texture
 }
 const probe=readyMap(0,'probe'),atlas=readyMap(1,'orchard')
 probe.wrapS=T.RepeatWrapping
 atlas.anisotropy=4
 await stage(3)
 const model=buildCan(image,probe),deck=turntable(world,image)
 const {pivot,can,flavor}=model
 const finish=encore(world,setPose,toastPose)
 await stage(3)
 const shot=signature(world,model,flavor)
 const shadows=productShadows(world)
 const pulp=readyMap(2,'pulp')
 pulp.anisotropy=4
 await stage(6)
 const models=canLibrary(can),fizz=bubbles()
 const runoff=runningDrops(can,model.labelMap,flavor,world,fizz.mesh)
 const fizzUp=shakePressure(reduce,request)
 const lens=glassDrops(renderer,flavor)
 await stage(2)
 const cascade=overflow(world,can,flavor,reduce.matches?null:renderer)
 const foam=wetLid(can,flavor,renderer,reduce)
 if(!reduce.matches)lens.prime()
 await stage(3)
 const fruit=orchard(world,flavor,pulp,fizz.mesh,atlas,probe)
 const cast=models.map(m=>{
   const holder=new T.Group()
   holder.add(m.clone());world.add(holder);return holder
 })
 const tray=new T.Group(),lamp=new T.DirectionalLight(0xfff3e2,2.15)
 lamp.position.set(-5,6,7)
 world.add(pivot,fizz.mesh,tray,new T.HemisphereLight(0xfffcf4,0xffddaf,1.62),lamp)
 carton(tray)
 const slots=Array.from({length:6},(_,j)=>{
   const slot=new T.Group()
   slot.position.set((j%3-1)*2.07,0,j<3?1.04:-1.04)
   tray.add(slot)
   return slot
 })
 const changed=Array(6).fill(-10000),row=[]
 let opened=-1,selected=index,transition,clock=0,frame=0,last=0,L,scroll=scrollY,hover=-1
 const hero=$('#top'),art=$('.art')
 let wipe=loading?.active?breakthrough(world):null
 // A single product and camera carry both shots. Lock the projected
 // centre of the lid while the optical axis swings down to the label.
 function closeup(p){
   const t=loading.time
   const size=L.narrow?Math.min(.82*L.w,.47*L.h):Math.min(.4*L.w,.74*L.h)
   const shock=ease(t,.54,.61)*(1-ease(t,.62,.79))
   const rattle=ease(t,.17,.54)*(1-ease(t,.54,.63))*Math.sin(t*115)
   const pull=ease(t,.505,.845)
   const radius=size*(.144+.211*ease(t,.088,.295)+.329*pull+.045*shock)
   const k=loading.mix
   const angle=1.568-.031*Math.sin(t*5)+.015*rattle
   p.rx=lerp(p.rx,angle,k)
   p.z*=1-k
   p.yaw=lerp(p.yaw,.44-.72*ease(t,0,.74)+.021*rattle-.12*shock,k)
   p.s=lerp(p.s,radius,k)
   p.x=lerp(p.x,L.w*.5+size*.004*rattle,k)
   p.y=lerp(p.y,L.h*.5+2.011*radius*Math.cos(angle),k)
 }
 const hand={x:0,rate:0,impulse:0,held:false}
 let hintTimer,entryStart,landed=false,heroTime=0,painted=0
 const title=hero.querySelector('h1')
 // Start the fall after the initial shader and texture uploads.
 // Restoring scroll, switching flavours or grabbing the can skips the take.
 function entrance(p,now,quiet,y){
   if(entryStart===undefined&&painted>=2&&(!loading?.active||loading.time>.945))entryStart=now
   if(quiet||drag||transition||dialog.open||y>4||fizzUp.phase||document.hidden)entryStart=-Infinity
   const t=(now-(entryStart??now))*.001
   hand.impact=false
   hand.entry=t
   if(!landed&&t>=.49){
     landed=true
     art.classList.add('settled')
     if(t<.61){
       hand.impact=true
       title.animate([
         {transform:'none'},
         {transform:'translateY(1.1%) scale(1.019,.95)',offset:.16},
         {transform:'translateY(-1.1%) scale(.991,1.028)',offset:.49},
         {transform:'none'}
       ],{duration:365,easing:'ease-out'})
     }
   }
   if(t>=1.31)return
   const u=range(t,0,.49),remaining=1-u
   const fall=1-u*u,age=Math.max(0,t-.49)
   const settle=1-ease(age,.42,.82)
   const hop=Math.abs(Math.sin(age*9.7))*Math.exp(-age*6.4)*settle
   const rock=Math.sin(age*14)*Math.exp(-age*6.6)*settle
   const s=p.s
   p.x+=s*(L.narrow?.21:.31)*(1-smooth(u))-s*.069*rock
   p.y-=s*((L.narrow?.31:.43)*fall+.32*hop-.081*ease(t,.37,.49)*(1-ease(age,0,.09)))
   p.z-=.42*remaining-.103*rock
   p.rx+=.29*remaining-.042*rock
   p.yaw+=.86*(1-smooth(u))-.155*rock
   p.s*=1-.29*fall+.024*rock
 }
 let pressed=-10,drag,turn=0,tilt=0,aimX=0,aimY=0,px=0,py=0,lean=0,aim=0
 let packTilt=0,tiltTarget=0,rollStart=-5000
 const highlight=[0,0,0]
 const pos=new T.Vector3(),rot=new T.Quaternion(),lift=new T.Vector3()
 // Keep the primary canvas sharp. When sustained frame misses occur in the
 // splash, trim supersampling in two steps. Restore it outside the shot.
 let density=1,pressure=0,quality=0
 function budget(dt,y){
   const inShot=fizzUp.glassTime>=0 || (y>L.centre-.35*L.h && y<L.exit+.35*L.h)
   if(!inShot){
     if(quality)renderer.setDrawingBufferSize(L.w,L.h,density)
     quality=pressure=0
     return
   }
   if(quality===2)return
   pressure=Math.max(0,pressure+(dt>.024?1:-.12))
   if(pressure<3)return
   pressure=0
   quality++
   const scale=Math.min(density,Math.max(.93,density*(quality===1?.82:.68)))
   if(scale<renderer.getPixelRatio())renderer.setDrawingBufferSize(L.w,L.h,scale)
 }
 function resize(){
   L=measure(canvas)
   L.shot=shot
   scroll=scrollY
   density=Math.min(2,Math.max(1.35,devicePixelRatio),2240/L.w,2150/L.h)
   quality=pressure=0
   renderer.setDrawingBufferSize(L.w,L.h,density)
   camera.right=L.w;camera.bottom=-L.h;camera.updateProjectionMatrix()
   request()
 }
 function request(){
   if(!constructing&&!document.hidden&&!frame)frame=requestAnimationFrame(draw)
 }
 function fill(recipe){
   const next=[]
   if(row.length)rollStart=performance.now()
   for(let j=0;j<6;j++)recipe.forEach((n,i)=>{if(n>j)next.push(i)})
   slots.forEach((slot,j)=>{
     if(next[j]===row[j])return
     changed[j]=performance.now()+j*36
     slot.clear()
     if(next[j]!=null)slot.add(models[next[j]].clone())
   })
   row.splice(0,row.length,...next)
   request()
 }
 function draw(now){
   frame=0
   const dt=Math.min(.055,(now-last)*.001)
   last=now
   const quiet=reduce.matches
   const {w,h,story,shop,pack,centre,end}=L
   // A short, bounded follow-through damps trackpad noise. DOM anchors still
   // use native scroll position, including browser jumps and keyboard scrolling.
   const y=scrollY
   if(!quiet)budget(dt,y)
   scroll=quiet?y:lerp(scroll,y,1-Math.exp(-dt*17))
   if(Math.abs(y-scroll)<.2)scroll=y
   const follow=y+T.MathUtils.clamp(scroll-y,-h*.075,h*.075)
   clock+=quiet?0:dt
   const t=quiet?0:clock
   const ambient=quiet?0:heroTime
   const intro=opening(L)
   let spin=0,bounce=0,ink=selected
   if(transition){
     const phase=range(now,transition.start,transition.start+720)
     if(phase<.325)ink=transition.from
     spin=smooth(phase)*pi*2*transition.dir
     bounce=Math.sin(pi*phase)
     if(phase===1)transition=null
   }
   if(drag&&(quiet||y>=.14*h||fizzUp.phase||dialog.open))releaseCan()
   // Horizontal travel banks the cylinder. Keep the wordmark in view even
   // at full travel and keep a held pose until the pointer is released.
   const oldX=hand.x, oldRate=hand.rate
   const response=quiet?1:1-Math.exp(-dt*(drag?22:5.6))
   hand.x=lerp(oldX,drag?.target??0,response)
   hand.rate=quiet?0:lerp(oldRate,(hand.x-oldX)/Math.max(dt,.005),1-Math.exp(-dt*19))
   hand.impulse=T.MathUtils.clamp(hand.rate-oldRate,-4,4)
   hand.held=!!drag
   turn=.22*hand.x
   tilt=lerp(tilt,drag?.pitch??0,response)
   const amount=Math.abs(hand.x)
   const bank=hand.x*(hand.x<0?1.12:.52)
   // Reserve the headline on desktop and keep both rims in the phone viewport.
   const travel=L.narrow?.34:hand.x<0?.46:.78
   intro.x+=intro.s*hand.x*travel
   intro.z-=bank
   const edge=L.narrow?.02*w:.36*w
   const room=Math.min(intro.x-edge,.98*w-intro.x)
   const reach=2.16*Math.abs(Math.sin(intro.z))+1.06*Math.cos(intro.z)
   const fit=Math.max(.61,room/(reach*intro.s))
   const scale=1-(L.narrow?.185:.085)*amount
   intro.s*=lerp(scale,Math.min(scale,fit),ease(amount,.05,.5))
   px=lerp(px,aimX,1-Math.exp(-dt*6));py=lerp(py,aimY,1-Math.exp(-dt*6))
   const tap=quiet?0:Math.sin(pi*range(t,pressed,pressed+.74))
   const float=quiet?0:1-amount
   intro.y-=intro.s*(.026*Math.sin(ambient*1.35)+tap*.062)
   intro.rx+=tilt+float*(py*.06+.014*Math.cos(ambient*.94))
   intro.z+=float*.017*Math.sin(ambient*1.2)+bounce*.22+tap*.045
   intro.s*=1-bounce*.108
   intro.yaw=turn+spin+float*(px*.16+.041*Math.sin(ambient*.85))
   loading?.advance(now,painted)
   const loadingShot=!!loading?.active
   const macro=loadingShot?loading.mix:0
   fizzUp.introLid=loadingShot?loading.lid*(1-ease(loading.time,.88,1.025)):0
   entrance(intro,now,quiet,y)
   if(loadingShot)closeup(intro)
   fizzUp.update(now,dt,turn,intro)
   if(!quiet)heroTime+=fizzUp.step
   fizzUp.entry=hand.entry
   // A torn score cannot reseal. Keep the tab down until another can
   // spins into view, the hero exits, or a new take begins.
   if(quiet||ink!==opened||y>.72*h)opened=-1
   if(fizzUp.phase&&fizzUp.foamTime>.079)opened=ink
   const heldOpen=opened===ink
   if(heldOpen&&fizzUp.foamTime>1.38){
     // Keep a gap between the base and the ground for the draining foam.
     const hover=ease(fizzUp.foamTime,1.38,2.65)*(1-ease(fizzUp.foamTime,5.09,6.37))
     intro.s*=1-(L.narrow?.089:.122)*hover
     intro.y-=intro.s*(L.narrow?.118:.167)*hover
   }
   const arrival=ease(follow,L.gallery.y-.55*h,L.gallery.y)
   const departure=ease(follow,story-L.pinned,story-.34*h)
   cast.forEach((other,i)=>{
     highlight[i]=lerp(highlight[i],!quiet&&i===hover?1:0,1-Math.exp(-dt*10))
     const pose=rack(L,i,y,t,highlight[i])
     const hidden=(!quiet&&i===selected)||pose.y<-h*.36||pose.y>h*1.36
     other.visible=!hidden
     if(hidden)return
     if(!quiet){
       const enter=1-arrival,side=i===0?-1:1
       pose.y+=h*(enter*.25-departure*.085)
       pose.x+=w*side*enter*.1
       pose.z+=side*(enter*.55+departure*.38)
       pose.yaw+=side*(enter*pi-departure*1.65)
       pose.s*=1-enter*.54-departure*.22
     }
     setPose(other,pose,0)
   })

   const unit=Math.min(pack.w/8.7,pack.h/8.5)
   const enter=quiet?1:ease(follow,L.packStart,shop)
   const release=quiet?0:range(follow,L.encore.y-h,L.encore.y)
   const takeoff=quiet?0:range(follow,L.packStart,shop)
   const slotId=row.includes(selected)?row.indexOf(selected):0
   const inBox=row[slotId]??selected
   lean=lerp(lean,quiet?0:aim,1-Math.exp(-dt*6))
   tray.visible=y>pack.y-h-.65*h&&y<pack.y+pack.h+.25*h
   const hold=L.narrow?h*.106*ease(release,0,.15)*(1-ease(release,.16,.32)):0
   tray.position.set(pack.x+pack.w*.5,y-pack.y-pack.h*.537+unit*.07*Math.sin(t*1.6)-hold-unit*1.8*(1-ease(enter,0,.46)),0)
   tray.scale.setScalar(unit)
   packTilt=lerp(packTilt,quiet?0:tiltTarget,1-Math.exp(-dt*7))
   const pulse=quiet?0:Math.sin(pi*range(now,rollStart,rollStart+560))
   tray.rotation.set(.4+.055*Math.sin(t)+.14*(1-enter)+.21*packTilt,-.32-.58*lean-.52*(1-enter)+.18*pulse,-.105+Math.sin(t*.93)*.048+.084*pulse,'ZXY')
   slots.forEach((slot,i)=>{
     slot.visible=quiet||i!==slotId
     const incoming=quiet?0:1-ease(enter,i*.052,.56+i*.07)
     const swap=quiet?0:Math.sin(pi*range(now,changed[i],changed[i]+430))
     slot.position.y=(i===slotId?0:incoming*3.25)+swap*.75
     slot.rotation.set(0,.21+incoming*pi+swap*2*pi,incoming*(i%3-1)*.24)
   })
   if(release<1)finish.hide()
   pivot.visible=true
   let visibility=1
   let jet=0
   if(quiet){
     // No fixed flights for reduced motion. The regular products stay in flow.
     intro.y-=y
     setPose(pivot,intro,1200)
     if(y>h)setPose(pivot,bottleOnTable(L,y),1200)
     for(const stop of L.stops){
       const p=stopPose(stop,0)
       p.y+=stop.top-y
       if(p.y>-p.s*2.6&&p.y<h+p.s*2.6)setPose(pivot,p,1200)
     }
   }else if(follow<=centre){
     const p=route(L,selected,follow,intro,highlight[selected],t)
     setPose(pivot,p,1200)
     jet=1-ease(Math.abs(follow-centre),0,.51*h)
   }else if(follow<L.exit){
     const phase=range(follow,centre,L.exit)
     const p=shot.compose(L,phase,t)
     setPose(pivot,p,1200)
     jet=(1-ease(phase,0,.12))+.75*ease(phase,.36,.53)*(1-ease(phase,.71,.97))
   }else if(follow<=L.packStart){
     const p=onTour(L,shot.compose(L,1,t),follow,t)
     p.y+=(follow-y)*ease(follow,L.exit,L.exit+.32*h)
     p.yaw+=spin
     p.s*=1-bounce*.108
     setPose(pivot,p,1200)
     jet=Math.max(1-ease(follow,centre,centre+.51*h),bounce)
   }else if(release>=1){
     visibility=finish.draw(L,follow,selected,pivot,cast,t)
   }else{
     // Move the actual hero object into the slot's world matrix. The carton
     // lip and the other five cans occlude it through the same depth buffer.
     const slot=slots[slotId]
     slot.getWorldPosition(pos)
     slot.getWorldQuaternion(rot)
     // First clear the front wall along the tray's local up axis. Finish
     // the lateral motion and orientation before crossing the top of the box.
     const liftIn=1-ease(takeoff,.67,.995)
     const liftOut=ease(release,0,.14)
     lift.set(0,unit*2.52*(liftIn+liftOut),0).applyQuaternion(rot)
     pos.add(lift)
     const dock=pose(pos.x,-pos.y,unit)
     if(release===0){
       const start=onTour(L,null,L.packStart,t)
       start.y+=follow-y
       const progress=range(takeoff,.015,L.narrow?.805:.695)
       let p
       if(L.narrow){
         // Keep the FAQ controls clear as the carton rises into view.
         const edge=pose(w*.942,h*.405,w*.042,-.1,.16)
         if(takeoff<.44){
           const q=range(takeoff,0,.44)
           p=fly(start,edge,q,{roll:-.25,rise:h*.044})
           p.x=lerp(start.x,edge.x,ease(q,0,.57))
           p.s=lerp(start.s,edge.s,ease(q,0,.47))
         }else{
           p=fly(edge,dock,range(takeoff,.44,.805),{rise:-h*.095,roll:-.35,pitch:.24})
         }
       }else{
         p=fly(start,dock,progress,{arc:w*.095,rise:h*.132,roll:-.53,pitch:.18})
       }
       const settle=L.narrow?ease(takeoff,.59,.805):ease(takeoff,.42,.69)
       if(takeoff>(L.narrow?.41:.24))ink=inBox
       setPose(pivot,p,lerp(1200,pos.z,settle))
       pivot.quaternion.slerp(rot,settle)
       // Spin is measured in whole turns, keeping the label facing forward at rest.
       can.rotation.y=pi*2*smooth(progress)+(start.yaw+spin)*(1-smooth(progress))
       jet=Math.sin(pi*progress)*.75
       if(!row.length)pivot.scale.multiplyScalar(1-settle)
     }else{
       const dest=solo(L)
       const out=range(release,.105,.84)
       let p
       if(L.narrow){
         const edge=pose(w*.066,h*.32,w*.044,.09,.07)
         if(release<.42){
           const q=range(release,.09,.42)
           p=fly(dock,edge,q,{pitch:.18,roll:.26,turn:-pi})
           p.x=lerp(dock.x,edge.x,ease(q,0,.8))
           p.y=lerp(Math.max(h*.119,dock.y),edge.y,ease(q,0,.82))
           p.s=lerp(unit,edge.s,ease(q,0,.7))
         }else{
           // Clear the quantity controls before the last close-up.
           const mid=pose(w*.54,h*.735,w*.165,-.24,.15)
           if(release<.72)p=fly(edge,mid,range(release,.42,.72),{rise:-h*.11,roll:-.45,pitch:.22,turn:pi})
           else p=fly(mid,dest,range(release,.72,.92),{rise:h*.04,roll:.23})
         }
       }else{
         p=fly(dock,dest,out,{arc:w*(selected===2?-.104:.096),rise:h*.038,
              roll:.52,pitch:-.31,zoom:h*.036,turn:-pi})
         const centreFrame=ease(release,.16,.48)*(1-ease(release,.52,.84))
         p.y=lerp(p.y,h*.49,centreFrame)
         p.s=Math.min(p.s,.196*h)
         p.s=lerp(p.s,dest.s,ease(release,.74,.86))
       }
       setPose(pivot,p,lerp(pos.z,1200,ease(release,.105,.28)))
       pivot.quaternion.slerp(rot,1-ease(release,.1,.34))
       if(release<(L.narrow?.25:.51))ink=inBox
       if(!row.length)pivot.scale.multiplyScalar(ease(release,0,.35))
       jet=Math.sin(pi*release)

     }
   }
   if(!loadingShot&&(+canvas.style.opacity!==visibility||!canvas.style.opacity))canvas.style.opacity=String(visibility)
   flavor.value=ink
   fizz.mesh.visible=!quiet&&jet>.001
   if(fizz.mesh.visible){
     fizz.mesh.position.copy(pivot.position)
     fizz.mesh.scale.setScalar(pivot.scale.x)
     fizz.mesh.rotation.z=pivot.rotation.z+.11
     fizz.tick(t,Math.max(tap,bounce,jet*(1-jet)*3),jet)
   }
   deck(L,y,t,dt,quiet,ink)
   const heroWeight=1-ease(follow,0,.76*h)
   if(loadingShot&&loading.time<.956)foam({foamTime:loading.time-.557,phase:1,power:.83,drift:.06,swirl:.12},true)
   else foam(fizzUp,heldOpen)
   cascade(fizzUp,heldOpen,L,follow)
   runoff(fizzUp.step,ambient,fizzUp,quiet?0:heroWeight*(!painted?1:1-macro),hand,L,follow,heldOpen)
   fruit(L,pivot,follow,ambient,dt,quiet,spin,bounce,turn,px,py,fizzUp,hand.x)
   if(loadingShot){
     // Warm the fruit and condensation shaders once while the canvas is
     // transparent, before the close-up excludes them from the shot.
     fruit.parent.visible=!painted||loading.time>.91
     fruit.parent.scale.multiplyScalar(.54+.46*ease(loading.time,.91,1.27))
     canvas.style.opacity=ease(loading.time,.075,.238)
     wipe?.tick(L,loading.spray)
   }else if(wipe){wipe.dispose();wipe=null;loading=null}
   if(y<h){
     const offset=quiet?0:px*w*.037
     art.style.setProperty('--parallax',offset.toFixed(1)+'px')
   }
   shadows(L,pivot,follow,quiet,t,fruit.parent,Math.max(fizzUp.blast,fizzUp.macro),macro)
   renderer.render(world,shot.draw(L,follow,ambient,camera,quiet,fruit.parent,renderer,fizzUp,heldOpen))
   if(!loadingShot&&!painted&&entryStart!==-Infinity){
     // Let the compositor carry the reveal while the first buffers settle.
     canvas.animate([{opacity:0},{opacity:1}],{duration:255,easing:'ease-out'})
   }
   if(painted<2)painted++
   lens(L,fizzUp)
   if((!quiet&&visibility>0)||transition||scroll!==y||Math.abs(turn)+Math.abs(tilt)>.002)request()
 }
 const dialog=$('dialog')
 function atCan(e){
   if(loading?.active||reduce.matches||scrollY>=.14*L.h||fizzUp.phase||dialog.open)return
   // Hit-test against the live pose, including the settling motion.
   const x=(e.clientX-pivot.position.x)/pivot.scale.x
   const y=(e.clientY+pivot.position.y)/pivot.scale.x
   const c=Math.cos(pivot.rotation.z),s=Math.sin(pivot.rotation.z)
   const side=x*c-y*s
   if(Math.abs(side)<=1.09&&Math.abs(y*c+x*s)<=2.18)return {side}
 }
 art.onpointerdown=e=>{
   if(!e.isPrimary||e.button!==0||drag)return
   const hit=atCan(e)
   if(!hit)return
   pressed=clock
   const initial=hand.x
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,initial,side:hit.side,
     target:T.MathUtils.clamp(initial+.61*hit.side,-1,1),pitch:tilt,startPitch:tilt}
   art.setPointerCapture(e.pointerId)
   hero.classList.remove('tilted')
   hero.classList.add('handling')
   art.style.cursor='grabbing'
   request()
 }
 art.onpointermove=e=>{
   if(!e.isPrimary)return
   const a=opening(L)
   if(drag){
     if(e.pointerId!==drag.id)return
     const dx=(e.clientX-drag.x)/a.s
     const local=drag.initial+.61*drag.side*(1-ease(Math.abs(dx),0,.64))
     drag.target=Math.tanh(dx*1.62+Math.atanh(T.MathUtils.clamp(local,-.985,.985)))
     drag.pitch=T.MathUtils.clamp(drag.startPitch+(e.clientY-drag.y)/a.s*.26,-.31,.32)
     request()
   }else{
     art.style.cursor=atCan(e)?'grab':''
     aimX=T.MathUtils.clamp((e.clientX-a.x)/a.s*.4,-1,1)
     aimY=T.MathUtils.clamp((e.clientY-a.y)/a.s*.5,-1,1)
   }
 }
 art.onpointerleave=()=>aimX=aimY=0
 function releaseCan(e){
   if(!drag||e?.pointerId!=null&&e.pointerId!==drag.id)return
   const {id}=drag
   drag=null
   if(art.hasPointerCapture(id))art.releasePointerCapture(id)
   art.style.cursor=''
   hero.classList.remove('handling')
   if(e?.type==='pointerup'&&e.pointerType!=='touch'&&!reduce.matches&&!fizzUp.phase&&scrollY<.14*L.h){
     clearTimeout(hintTimer)
     hero.classList.add('tilted')
     hintTimer=setTimeout(()=>hero.classList.remove('tilted'),6100)
   }
   request()
 }
 art.onpointerup=art.onpointercancel=art.onlostpointercapture=releaseCan
 window.addEventListener('blur',releaseCan)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)releaseCan()})
 document.querySelectorAll('.pop').forEach((button,i)=>{
   button.onpointerenter=button.onfocus=()=>hover=i
   button.onpointerleave=button.onblur=()=>hover=-1
 })
 $('.pack-art').onpointermove=e=>{
   aim=(e.clientX-L.pack.x)/L.pack.w-.5
   tiltTarget=(e.clientY+scrollY-L.pack.y)/L.pack.h-.5
 }
 $('.pack-art').onpointerleave=()=>aim=tiltTarget=0
 constructing=false
 loading?.mark(2)
 const watch=new ResizeObserver(resize)
 for(const el of [...document.querySelectorAll('.feature,.feature-copy'),canvas,document.body,$('#story'),$('.pack-art'),$('.art')])watch.observe(el)
 document.addEventListener('visibilitychange',()=>{entryStart=-Infinity;request()})
 reduce.addEventListener('change',resize)
 window.addEventListener('resize',resize)
 resize()
 return {film:true,request,fill,spin(i,dir){
   transition=reduce.matches?null:{start:performance.now(),dir,from:flavor.value}
   selected=i
   request()
 }}
}

// Keep the selection and shopping controls usable on non-WebGL browsers.
function fallback(canvas,index,reduce){
 const img=new Image()
 img.alt='';img.className='stage-still'
 const flat=document.createElement('div');flat.className='flat-pack'
 $('.pack-art').append(flat)
 document.querySelectorAll('.pop').forEach((b,i)=>{
   const item=new Image();item.alt='';item.src=media[flavors[i]+'-still'];b.append(item)
 })
 canvas.after(img)
 const storyCan=img.cloneNode();storyCan.className='kitchen-still';$('.story-art').after(storyCan)
 let L,mx=0,my=0
 const art=$('.art')
 art.onpointermove=e=>{
   mx=e.clientX/L.w-.5;my=e.clientY/L.h-.5;request()
 }
 art.onpointerleave=()=>{mx=my=0;request()}
 function request(){
   const y=scrollY,a=opening(L),b=bottleOnTable(L,y)
   if(!reduce.matches){
     a.x+=mx*a.s*.18;a.y+=my*a.s*.13
     a.z+=mx*.17+.15*Math.min(1,y/L.h)
   }
   a.y-=y
   const p=a
   storyCan.style.width=b.s*4.18+'px'
   storyCan.style.transform='translate(-50%,-50%) translate('+b.x+'px,'+(b.y+y-L.story)+'px) rotate(-19deg)'
   img.style.width=p.s*4.18+'px'
   img.style.transform='translate(-50%,-50%) translate('+p.x+'px,'+p.y+'px) rotate('+(19*-1-p.z*180/pi)+'deg)'
 }
 const marks=Array.from(document.querySelectorAll('.mark'),el=>{
   const still=new Image();still.alt='';el.append(still);return still
 })
 function spin(i){for(const el of [img,storyCan,...marks])el.src=media[flavors[i]+'-still']}
 function resize(){L=measure(canvas);request()}
 const watch=new ResizeObserver(resize)
 watch.observe(canvas);watch.observe(document.body)
 reduce.addEventListener('change',resize)
 resize();spin(index)
 return {request,spin,fill(recipe){
   const row=[]
   for(let j=0;j<6;j++)recipe.forEach((n,i)=>{if(n>j)row.push(i)})
   flat.innerHTML=row.map((k,i)=>'<img alt="" style="--i:'+i%3+';--j:'+Math.floor(i/3)+'" src="'+media[flavors[k]+'-still']+'">').join('')+'<b>Squeeze Club</b>'
 }}
}
