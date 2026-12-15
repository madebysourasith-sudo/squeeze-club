import {effect} from './sounds.js'

const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x))
const ease=(v,a,b)=>{
 const x=clamp((v-a)/(b-a))
 return x*x*(3-2*x)
}

// Integrated speed ramps keep the shot continuous, including on missed frames.
// Hang on the crest for 250 ms, then repay the lost time on the falling sheet.
// The audio cue, the tab and the long tail on the glass stay at real speed.
function ramp(t,a,b){
 if(t<=a)return 0
 if(t>=b)return t-(a+b)*.5
 const u=(t-a)/(b-a)
 return (b-a)*u*u*u*(1-.5*u)
}
function take(t){
 if(t<=1.29||t>=2.9)return t
 const slow=ramp(t,1.29,1.47)-ramp(t,1.72,1.9)
 const fall=ramp(t,1.72,1.9)-ramp(t,2.58,2.9)
 return t-.92*(slow-fall*(.43/.93))
}

// Only actual window travel can build pressure. The can handle has no
// path to pop(), even when a pointer changes direction very quickly.
export function pressure(reduce,request){
 const hint=document.querySelector('#shake')
 const hero=document.querySelector('#top')
 const dialog=document.querySelector('dialog')
 let struck=-Infinity
 const state={step:0,foamTime:-1,macro:0,sequence:0,drift:0,power:0,swirl:0,glassTime:-1,phase:0,force:0,kick:0,load:0,blast:0}
 let start=-Infinity,burst=false,prevTurn=0,velocity=0,shown=false
 let sx=(window.screenX||0),sy=(window.screenY||0),vx=0,vy=0
 const enabled=()=>!state.introLid&&!document.hidden&&!dialog.open&&!reduce.matches&&scrollY<innerHeight*.14
 function pop(){
   if(!enabled()||burst)return
   start=struck=performance.now()
   state.sequence++
   // Capture only the strokes that actually charged this can. A later
   // move of the browser cannot steer the liquid already in flight.
   const energy=distance/Math.max(120,start-first)
   state.power=ease(energy,.28,2.15)
   state.drift=-x/Math.max(1,Math.hypot(x,y))*(.44+.56*state.power)
   state.swirl=.174*state.drift+.098*Math.sin(2.4*state.sequence)
   burst=true
   hero.classList.add('pressurized')
   effect('swoosh')
   request()
 }
 let first=0,distance=0,ax=0,ay=0,x=0,y=0,last=-Infinity,hits=0
 function resetTravel(){
   distance=hits=ax=ay=x=y=0
   last=-Infinity
 }
 function shifted(dx,dy,now){
   if(burst||Math.hypot(dx,dy)>620){resetTravel();return}
   if(now-last>410)resetTravel()
   if(last===-Infinity)last=now
   x+=dx;y+=dy
   const size=Math.hypot(x,y)
   if(size<24)return
   if(!hits||ax*x+ay*y<-.42*size){
     if(!hits)first=now
     distance+=size
     hits++
     state.load=Math.min(1,state.load+.39)
     if(hits>=3&&now-start>2400){pop();resetTravel();return}
   }
   ax=x/size;ay=y/size;x=y=0;last=now
 }
 function clear(){
   resetTravel()
   start=-Infinity;burst=false
   hero.classList.remove('pressurized')
   hero.style.removeProperty('--recoil')
   hero.style.removeProperty('--shock')
   hero.style.removeProperty('--macro')
 }
 document.addEventListener('visibilitychange',()=>{
   sx=window.screenX||0;sy=window.screenY||0
   if(document.hidden){struck=-Infinity;clear()}
 })
 state.update=(now,dt,turn,pose)=>{
   state.step=dt
   const dx=(window.screenX||0)-sx,dy=(window.screenY||0)-sy
   sx=(window.screenX||0);sy=(window.screenY||0)
   if(!enabled()){
     struck=-Infinity;state.foamTime=state.glassTime=-1
     if(burst)clear()
     else resetTravel()
     state.macro=state.phase=state.force=state.kick=state.load=state.blast=vx=vy=0
     prevTurn=turn;velocity=0
     if(shown){hint.style.removeProperty('--charge');shown=false}
     return
   }
   if(dx||dy)shifted(dx,dy,now)
   vx=clamp(vx*Math.exp(-dt*13)-dx*.0028,-.23,.23)
   vy=clamp(vy*Math.exp(-dt*13)-dy*.0028,-.17,.17)
   // The lens approaches the lid before the metal yields. Use one clock
   // for the opening, acoustic release, spray, ground and camera glass.
   // Vent the headspace before the main jet. Froth outlives the
   // pressure pulse and drains even when the camera has returned.
   const lead=.68
   const real=(now-struck)*.001
   const film=take(real)
   if(burst)state.step=Math.max(0,film-take(real-dt))
   state.foamTime=film-.367
   const wet=film-lead
   state.glassTime=wet>=0&&wet<6.36?wet:-1
   const clock=burst?Math.max(0,film):Infinity
   const age=clock-lead
   if(age>2.3&&burst)clear()
   state.load*=Math.exp(-dt*1.9)
   if(state.load>.01||shown){
     hint.style.setProperty('--charge',state.load.toFixed(3))
     shown=state.load>.01
   }
   // Fast tab release, slow-motion sheet, then gravity takes over.
   const descent=clamp((age-1.29)/1.01)
   const phase=!burst?0:clock<.367?.224*clock/.367:
     clock<.845?.224+.006*ease(clock,.367,.845):
     age<.624?.235+.264*(1-(1-(age-.165)/.459)**1.48):
     age<1.29?.499+.122*(age-.624)/.666:
     .621+.379*descent*(.488+descent*(2.024-1.512*descent))
   if(state.phase<.224&&phase>=.224)effect('uncork')
   const blast=ease(age,.154,.511)*(1-ease(age,1.309,2.286))
   const kick=Math.sin(Math.PI*clamp((age-.154)/.374))
   const wide=innerWidth>innerHeight
   const approach=ease(clock,0,.291)
   const macro=approach*(1-.16*ease(clock,.45,.823))*(1-ease(clock,.79,1.164))
   state.macro=macro
   const snap=Math.max(0,age-.16)
   const recoil=burst?Math.sin(snap*21)*Math.exp(-snap*6.2):0
   const dip=ease(age,.042,.346)*(1-ease(age,1.49,2.295))
   const shake=state.load*.046*Math.sin(now*.078)*(1-macro)
   const radius=pose.s
   pose.x+=radius*(vx+shake-(.06+.127*state.drift)*recoil)+(wide?innerWidth*.054*blast:0)
   pose.y+=radius*(vy+(wide?.666:.542)*dip+.129*recoil)
   pose.z+=shake*.78+vx+.445*blast+(.178+.095*state.drift)*recoil+.087*kick
   pose.rx+=.23*ease(age,.014,.17)*(1-ease(age,.17,.475))
   pose.s*=1-(wide?.365:.267)*dip-.064*kick
   if(burst)pose.yaw+=.36*recoil+.185*Math.sin(age*4.5)*blast
   if(macro){
     // Track the lid in screen space so the mouth stays in frame while
     // its apparent size changes and the body moves beneath the lens.
     const zoom=Math.min(innerWidth*(wide?.207:.304-.031*ease(clock,.35,.816)),innerHeight*(wide?.364:.176-.021*ease(clock,.35,.816)))
     const lid=pose.y-2.011*pose.s*Math.cos(pose.z)*Math.cos(pose.rx)
     pose.s+=(zoom-pose.s)*macro
     pose.rx+=(.98-.37*ease(clock,.47,.90)-pose.rx)*macro
     pose.z+=(-.119-pose.z)*macro
     pose.yaw+=(.046-pose.yaw)*macro
     pose.x+=(innerWidth*(wide?.613:.465)-pose.x)*macro
     pose.y=lid+macro*(innerHeight*(wide?.418:.481+.062*ease(clock,.384,.785))-lid)+2.011*pose.s*Math.cos(pose.z)*Math.cos(pose.rx)
     if(!wide){
       const bottom=pose.y+pose.s*(2.061*Math.cos(pose.rx)+Math.hypot(Math.sin(pose.rx),Math.sin(pose.z)))
       if(bottom>innerHeight*.888)pose.y-=bottom-innerHeight*.888
     }
   }
   const speed=clamp((turn-prevTurn)/Math.max(dt,.008),-14,14)
   state.force=clamp((speed-velocity)*.12+shake*6+vx*5,-1,1)
   prevTurn=turn;velocity=speed
   state.phase=phase;state.blast=blast;state.kick=kick
   if(burst){
     hero.style.setProperty('--macro',macro.toFixed(3))
     hero.style.setProperty('--recoil',blast.toFixed(3))
     hero.style.setProperty('--shock',(kick*.55+blast*.45).toFixed(3))
   }
 }
 return state
}
