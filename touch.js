import {effect,soundSwitch} from './sounds.js'
const palette=['#ff5c31','#ffdb1c','#fa87ba','#55eaa4','#85d9ff']
const $=s=>document.querySelector(s)

export function accents(reduce){
 const sound=soundSwitch()
 const tapSurface=$('.art')
 const magnetic='.round,.pill,.cart,#shuffle,.mix-link'
 const hover=matchMedia('(hover:hover) and (pointer:fine)')
 let lastTick=0
 function spring(b){
   if(reduce.matches)return
   b.animate([{scale:'.87'},{scale:'1.09',offset:.52},{scale:'1'}],{duration:330,easing:'ease-out'})
 }
 document.addEventListener('pointermove',e=>{
   const b=e.target.closest(magnetic)
   if(!b||!hover.matches||reduce.matches)return
   const box=b.getBoundingClientRect()
   b.style.translate=((e.clientX-box.left)/box.width-.5)*10+'px '+((e.clientY-box.top)/box.height-.5)*9+'px'
 })
 document.addEventListener('pointerover',e=>{
   const b=e.target.closest('button')
   if(!b||b.contains(e.relatedTarget)||b.disabled||!hover.matches)return
   if(performance.now()-lastTick>130&&b.matches(magnetic+',.pop,.ingredient button')){
     effect('tick')
     lastTick=performance.now()
   }
 })
 document.addEventListener('pointerout',e=>{
   const b=e.target.closest(magnetic)
   if(b&&!b.contains(e.relatedTarget))b.style.translate=''
 })
 function sprinkle(x,y,large=false){
   if(reduce.matches)return
   const layer=document.createElement('div')
   layer.className='pop-dust'
   layer.style.cssText='left:'+x+'px;top:'+y+'px'
   document.body.append(layer)
   const count=large?21:9
   for(let j=0;j<count;j++){
     const a=j*6.283/count,d=(large?52:24)+(j*17)%31
     const fleck=document.createElement('i')
     fleck.style.color=palette[j%palette.length]
     layer.append(fleck)
     const offset=p=>'translate('+Math.cos(a)*d*p+'px,'+(Math.sin(a)*d*p+16*p*p)+'px) rotate('+(j*37+80*p)+'deg) '
     fleck.animate([{transform:offset(.06)+'scale(.04)'},{transform:offset(.63)+'scale(1.13)',offset:.34},{transform:offset(1)+'scale(0)'}],{duration:470+j%4*46,easing:'ease-out',fill:'both'})
   }
   setTimeout(()=>layer.remove(),720)
 }
 tapSurface.addEventListener('pointerdown',e=>{
   if(tapSurface.hasPointerCapture(e.pointerId)){
     effect('bubble')
     sprinkle(e.clientX,e.clientY)
   }
 })
 document.addEventListener('click',e=>{
   const b=e.target.closest('button')
   if(!b||b===sound||b.id==='listen')return
   const box=b.getBoundingClientRect()
   const plus=b.textContent.trim()==='+'
   const add=b.matches('#add-mix,[data-action="add"]')
   effect(add?'add':b.id==='shuffle'?'box':b.closest('.ingredient')&&!plus?'down':'bubble')
   if(reduce.matches)return
   if(b.matches(magnetic+',.ingredient button')){
     spring(b)
     if(!b.closest('dialog'))sprinkle(e.detail?e.clientX:box.x+box.width/2,e.detail?e.clientY:box.y+box.height/2,b.id==='shuffle')
   }
   if(b.closest('.ingredient'))spring(b.parentElement.querySelector('output'))
   if(b.matches('#shuffle,.ingredient button')){
     $('.pack-print').animate([{scale:.86,rotate:'-12deg'},{scale:1.06,rotate:'5deg'},{scale:1,rotate:'0deg'}],{duration:480,easing:'ease-out'})
   }
   if(b.closest('.questions-list')){
     const i=[...document.querySelectorAll('.questions-list button')].indexOf(b)
     $('#faq').style.setProperty('--paint',palette[(i+2)%palette.length])
   }
 },true)
 // Trigger a cue only on a forward crossing, never in a tight loop
 // around a scroll boundary or when jumping over a whole chapter.
 let history=[]
 return (h,quiet,bridge,mix,show,finish)=>{
   sound.classList.toggle('corner',scrollY>h*.125)
   const markers=[
     [-(bridge.top+.233*(bridge.height-h)),'pop'],
     [-(bridge.top+.37*(bridge.height-h)),'swoosh'],
     [.27*h-mix.top,'box'],
     [.41*h-show.top,'swoosh'],
     [-(show.top+.394*(show.height-h)),'cheers'],
     [.17*h-finish.top,'swoosh']
   ]
   history=markers.map(([n,name],i)=>{
     const previous=history[i]
     const armed=previous?.armed||n<-.11*h
     if(armed&&n>=0){
       if(n<.19*h&&!quiet&&bridge.height&&show.height)effect(name)
       return {armed:false}
     }
     return {armed}
   })
 }
}
