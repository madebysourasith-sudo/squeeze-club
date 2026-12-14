// A button owns its lens. No full-page animation loop or simulated clicks.
const surface='.pill,.cart,.round,#sfx,#dock>button,.ingredient button,#shuffle'
const element=e=>e.target.closest?.(surface)
const clamp=x=>Math.max(0,Math.min(1,x))
export function liquidButtons(reduce){
 let held,point
 const fine=matchMedia('(hover:hover) and (pointer:fine)')
 function position(b,e){
   const r=b.getBoundingClientRect()
   const x=e?clamp((e.clientX-r.left)/r.width):.5
   const y=e?clamp((e.clientY-r.top)/r.height):.5
   b.style.setProperty('--glint',15+x*70+'%')
   b.style.setProperty('--rise',y*50+'%')
   return {x,y,w:r.width,h:r.height}
 }
 function press(b,e){
   release(false)
   held=b
   point=null
   b.classList.add('pressed')
   if(reduce.matches)return
   point=position(b,e)
   const {w,h,x,y}=point
   // The first bright rim expands from the point of contact.
   const d=2*Math.hypot(w*Math.max(x,1-x),h*Math.max(y,1-y))
   b.querySelector('.wavelet')?.remove()
   const wave=document.createElement('i')
   wave.className='wavelet'
   wave.setAttribute('aria-hidden','true')
   wave.style.cssText='left:'+x*100+'%;top:'+y*100+'%;width:'+d+'px'
   b.append(wave)
   const a=wave.animate([{transform:'scale(.02)',opacity:.98},{opacity:.68,offset:.29},{transform:'scale(1)',opacity:0}],{duration:590,easing:'cubic-bezier(.15,.62,.32,1)',fill:'both'})
   a.onfinish=()=>wave.remove()
 }
 function release(committed){
   if(!held)return
   const b=held
   held=null
   b.classList.remove('pressed')
   if(!committed||reduce.matches||!point||!b.isConnected){
     b.querySelector('.wavelet')?.remove()
     return
   }
   const {x,y,w,h}=point
   b.animate([{scale:'.958 .92'},{scale:'1.018 1.045',offset:.45},{scale:'1 1'}],{duration:300,easing:'ease-out'})
   // Rising beads remain clipped inside the lens, even in the modal top layer.
   for(let i=0;i<(w>100?8:4);i++){
     const drop=document.createElement('i')
     drop.className='microbubble'
     drop.setAttribute('aria-hidden','true')
     const r=(i*3)%7+4
     drop.style.cssText='width:'+r+'px;left:'+clamp(x+Math.cos(i*2.4)*Math.min(.36,58/w))*100+'%;top:'+Math.min(.94,y+.18+i*.065)*100+'%'
     b.append(drop)
     const dx=8*Math.sin(i*3.8)
     const a=drop.animate([{transform:'scale(.1)',opacity:0},{transform:'translate('+dx+'px,-7px)',opacity:.92,offset:.26},{transform:'translate('+(-dx)+'px,'+(-h)+'px) scale(.45)',opacity:0}],{duration:430+i%4*76,delay:i*18,fill:'both',easing:'ease-out'})
     a.onfinish=()=>drop.remove()
   }
 }
 document.addEventListener('pointermove',e=>{
   if(!fine.matches||reduce.matches||e.pointerType==='touch')return
   const b=element(e)
   if(b&&!b.disabled)position(b,e)
 })
 document.addEventListener('pointerout',e=>{
   const b=element(e)
   if(!b||b.contains(e.relatedTarget))return
   b.style.removeProperty('--glint')
   b.style.removeProperty('--rise')
   if(b===held&&e.pointerType!=='touch')release(false)
 })
 document.addEventListener('pointerdown',e=>{
   const b=element(e)
   if(e.isPrimary&&e.button===0&&b&&!b.disabled)press(b,e)
 },true)
 document.addEventListener('pointerup',e=>{if(e.isPrimary)release(element(e)===held)},true)
 document.addEventListener('pointercancel',()=>release(false),true)
 window.addEventListener('blur',()=>release(false))
 document.addEventListener('keydown',e=>{
   const b=element(e)
   if(!e.repeat&&b&&!b.disabled&&(e.key===' '||e.key==='Enter'))press(b)
 })
 document.addEventListener('keyup',e=>{
   if(e.key===' '||e.key==='Enter')release(element(e)===held)
 })
 document.addEventListener('focusout',e=>{if(e.target===held)release(false)})
}
