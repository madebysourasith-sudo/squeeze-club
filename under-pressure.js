import {meter} from './pressure-meter.js'
const sat=x=>Math.max(0,Math.min(1,x))
const ease=(x,a,b)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const $=s=>document.querySelector(s)

// The counter is weighted by milestones, including the first two GPU frames.
// Its easing can lag behind the work, but never advances beyond it.
export function underPressure(reduce,startTitle){
 const root=document.documentElement,cover=$('#under-pressure')
 if(!root.classList.contains('charging')||reduce.matches||scrollY>4){
   root.classList.remove('charging')
   cover.remove()
   requestAnimationFrame(startTitle)
   return null
 }
 const main=$('main'),sound=$('#sfx'),skip=$('#skip-pressure')
 const stage=$('.up-stage'),dial=$('.up-dial'),counter=$('.up-count')
 const arc=$('#up-arc'),digit=$('#up-digit'),wave=$('#up-wave')
 const words=[...cover.querySelectorAll('.up-word')]
 const born=performance.now()
 let target=6,value=0,last=born,frame,ready=0,started,done=false,title=false
 const state={active:true,time:0,lid:0,mix:1,spray:-1,mark,advance,finish}
 const events=new AbortController()
 const signal=events.signal
 main.inert=sound.inert=true
 $('.up-brand').innerHTML=$('#home').innerHTML
 const gas=$('.up-gas')
 for(let j=0;j<37;j++){
   const b=document.createElement('i')
   const r=.35+2.34*(.5+.5*Math.sin(j*5.481))**4
   b.style.cssText='left:'+(j*61.803%100)+'%;font-size:'+r+'vmin;width:1em;animation-duration:'+(2.03+j%8*.34)+'s;animation-delay:-'+(j*.773%4)+'s'
   gas.append(b)
 }
 const ink=meter(counter,()=>({goal:target,value}))
 function mark(weight){
   target=Math.min(100,target+weight)
   ink?.update(target)
 }
 function count(now){
   if(done)return
   if(scrollY>4||reduce.matches||!root.classList.contains('charging'))return finish()
   const dt=Math.max(0,Math.min(.12,(now-last)*.001))
   last=now
   value=Math.min(target,value+dt*(78+2.9*(target-value)))
   const percent=Math.floor(value)
   if(counter.getAttribute('aria-valuenow')!==String(percent)){
     digit.textContent=percent+'%'
     counter.setAttribute('aria-valuenow',percent)
     arc.style.strokeDashoffset=100-percent
   }
   if(!counter.classList.contains('threaded')){
     const y=167-1.57*value,amp=10*Math.cos(now*.011)
     wave.setAttribute('d','M0 '+y+'q50 '+amp+' 100 0t100 0t100 0t100 0V210H0Z')
   }
   if(value<100)frame=requestAnimationFrame(count)
 }
 function reveal(){
   if(title)return
   title=true
   main.inert=sound.inert=false
   stage.style.pointerEvents='none'

   startTitle()
   for(const canvas of document.querySelectorAll('.hero .water-lens,#sfx .water-lens')){
     if(!reduce.matches)canvas.animate([{clipPath:'inset(100% 0 0)'},{clipPath:'inset(0% 0 0)'}],{duration:610,easing:'cubic-bezier(.2,.7,.25,1)'})
   }
 }
 function finish(){
   if(done)return
   done=true
   state.active=false
   state.mix=state.lid=0
   state.spray=-1
   cancelAnimationFrame(frame)
   ink?.stop()
   clearTimeout(timeout)
   events.abort()
   main.inert=sound.inert=false
   root.classList.remove('charging')

   const focused=document.activeElement===skip
   cover.remove()
   try{sessionStorage.setItem('sc-pressure-v1','1')}catch{}
   reveal()
   if(focused&&document.activeElement===document.body)$('#home').focus({preventScroll:true})
 }
 function advance(now,painted){
   if(done)return
   if(scrollY>4||reduce.matches||document.hidden)return finish()
   if(!ready&&painted>=2){ready=now;mark(24)}
   if(!started&&ready&&value>=54&&now-born>=590)started=now
   const t=state.time=started?(now-started)*.001:0
   const enter=ease(t,0,.183)
   const stress=ease(t,.14,.58)
   const tear=ease(t,.54,.665)
   const clear=ease(t,.48,.715)
   if(enter>0){
     const portrait=innerHeight>=innerWidth
     const size=Math.min(innerWidth*(portrait?.82:.40),innerHeight*(portrait?.47:.74))
     counter.style.transform='translate3d(0,'+size*enter*(portrait?.535:.589)+'px,0) scale('+(1-.67*enter)+')'
     counter.style.opacity=1-ease(t,.43,.565)
     skip.style.opacity=1-ease(t,.64,.796)
     if(t>.796)skip.style.visibility='hidden'
     dial.style.opacity=1-clear
     dial.style.transform='scale('+(1+.055*stress+.65*clear)+')'
     const tremor=stress*(1-tear)*Math.sin(t*111)
     for(let j=0;j<2;j++){
       const dir=j?1:-1
       words[j].style.transform='translateX('+(dir*(clear*69+tremor*1.4))+'%) scale('+(1-.059*stress+.19*tear)+','+(1+.105*stress)+')'
       words[j].style.opacity=1-clear
     }
     if(!gas.classList.contains('fast')&&t>.28){
       gas.classList.add('fast')
       for(const a of gas.getAnimations({subtree:true}))a.updatePlaybackRate(2.7)
     }
   }
   state.lid=.13+.074*stress+.055*ease(t,.525,.64)+.113*ease(t,.69,.83)
   state.spray=t-.694
   state.mix=1-ease(t,.78,1.275)
   stage.style.opacity=1-ease(t,.892,1.008)
   if(t>.902)reveal()
   if(t>=1.34)finish()
 }
 const timeout=setTimeout(finish,6200)
 skip.addEventListener('click',finish,{signal})
 window.addEventListener('keydown',e=>{
   if(['Escape','ArrowLeft','ArrowRight','PageDown','ArrowDown','End'].includes(e.key))finish()
 },{capture:true,signal})
 window.addEventListener('scroll',()=>{if(scrollY>4)finish()},{passive:true,signal})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()},{signal})
 reduce.addEventListener('change',finish,{signal})
 frame=requestAnimationFrame(count)
 return state
}
