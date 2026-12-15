import {buttonDrips} from './button-drips.js'
import {waterLens} from './water-lens.js'

const surface='.pill,.cart,.round,#sfx,#dock>button,.ingredient button,#shuffle'
const element=e=>e.target.closest?.(surface)
const clamp=x=>Math.max(0,Math.min(1,x))
export function liquidButtons(reduce){
 let held,point,lastX,hovered,sequence=0
 const fine=matchMedia('(hover:hover) and (pointer:fine)')
 const lenses=new WeakMap()
 const visible=new Set()
 const dialog=document.querySelector('dialog')
 const drips=buttonDrips(dialog,reduce)
 function sync(b){
   const allowed=!reduce.matches&&!document.hidden&&(!dialog.open||dialog.contains(b))
   lenses.get(b)?.flow(allowed&&visible.has(b))
 }
 function leaveHover(){
   if(!hovered)return
   lenses.get(hovered)?.hover(.5,false)
   drips.withdraw(hovered)
   hovered=null
   lastX=null
 }
 function refresh(){
   drips.stop()
   leaveHover()
   visible.forEach(sync)
 }
 const visibility=new IntersectionObserver(entries=>{
   for(const {target:b,isIntersecting} of entries){
     if(isIntersecting&&b.isConnected)visible.add(b)
     else visible.delete(b)
     sync(b)
   }
 })
 new MutationObserver(refresh).observe(dialog,{attributes:true,attributeFilter:['open']})
 document.addEventListener('visibilitychange',refresh)
 // Give the change listener its own media query. The scene samples the
 // shared query on every frame, including before change events dispatch.
 const motionEvents=matchMedia(reduce.media)
 motionEvents.addEventListener('change',refresh)
 fine.addEventListener('change',leaveHover)
 const sizes=new ResizeObserver(entries=>{
   for(const {target,contentRect:r} of entries)lenses.get(target.parentElement)?.resize(r.width,r.height)
 })
 function install(root){
   for(const b of root.querySelectorAll(surface)){
     if(b.querySelector('.water-lens'))continue
     const canvas=document.createElement('canvas')
     canvas.className='water-lens'
     canvas.setAttribute('aria-hidden','true')
     const lens=waterLens(canvas,sequence++*2.4,!!b.closest('#top')||b.id==='sfx',u=>drips.spill(b,u))
     if(!lens)continue
     b.append(canvas)
     lenses.set(b,lens)
     sizes.observe(canvas)
     visibility.observe(b)
   }
 }
 install(document)
 // Cart controls are replaced when the user switches panels.
 const content=document.getElementById('content')
 const observe=new MutationObserver(records=>{
   for(const record of records)for(const node of record.removedNodes){
     if(node.nodeType!==1)continue
     for(const canvas of node.querySelectorAll('.water-lens')){
       const b=canvas.parentElement
       sizes.unobserve(canvas)
       visibility.unobserve(b)
       visible.delete(b)
       lenses.get(b)?.flow(false)
     }
   }
   install(content)
 })
 observe.observe(content,{childList:true})
 function position(b,e){
   const r=b.getBoundingClientRect()
   const x=e?clamp((e.clientX-r.left)/r.width):.5
   const y=e?clamp((e.clientY-r.top)/r.height):.5
   b.style.setProperty('--glint',15+x*70+'%')
   b.style.setProperty('--rise',y*50+'%')
   return {x,y}
 }
 function press(b,e){
   release(false)
   held=b
   point=null
   b.classList.add('pressed')
   if(reduce.matches)return
   point=position(b,e)
   lenses.get(b)?.press(point.x,point.y)
 }
 function release(commit){
   if(!held)return
   const b=held
   held=null
   b.classList.remove('pressed')
   if(!point||reduce.matches||!b.isConnected)return
   lenses.get(b)?.release(point.x,commit)
   if(commit)b.animate([{scale:'.958 .92'},{scale:'1.018 1.045',offset:.45},{scale:'1 1'}],{duration:300,easing:'ease-out'})
 }
 function hover(e){
   if(reduce.matches||e.pointerType==='touch'||!fine.matches)return
   const b=element(e)
   if(!b||b.disabled)return
   const {x}=position(b,e)
   if(hovered!==b){
     leaveHover()
     hovered=b
     lenses.get(b)?.hover(x,true)
   }else if(lastX!=null)lenses.get(b)?.swipe(x,x-lastX)
   lastX=x
 }
 document.addEventListener('pointerover',hover)
 document.addEventListener('pointermove',hover)
 document.addEventListener('pointerout',e=>{
   const b=element(e)
   if(!b||b.contains(e.relatedTarget))return
   if(hovered===b)leaveHover()
   b.style.removeProperty('--glint')
   b.style.removeProperty('--rise')
   if(b===held&&e.pointerType!=='touch')release(false)
 })
 document.addEventListener('pointerdown',e=>{
   const b=element(e)
   if(e.isPrimary&&e.button===0&&b&&!b.disabled)press(b,e)
 },true)
 document.addEventListener('pointerup',e=>{if(e.isPrimary)release(element(e)===held)},true)
 document.addEventListener('pointercancel',()=>{leaveHover();release(false)},true)
 window.addEventListener('blur',()=>{release(false);refresh()})
 document.addEventListener('keydown',e=>{
   const b=element(e)
   if(!e.repeat&&b&&!b.disabled&&(e.key===' '||e.key==='Enter'))press(b)
 })
 document.addEventListener('keyup',e=>{
   if(e.key===' '||e.key==='Enter')release(element(e)===held)
 })
 document.addEventListener('focusout',e=>{if(e.target===held)release(false)})
}
