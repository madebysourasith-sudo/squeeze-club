import {waterLens} from './water-lens.js'

const surface='.pill,.cart,.round,#sfx,#dock>button,.ingredient button,#shuffle'
const element=e=>e.target.closest?.(surface)
const clamp=x=>Math.max(0,Math.min(1,x))
export function liquidButtons(reduce){
 let held,point,lastX
 const fine=matchMedia('(hover:hover) and (pointer:fine)')
 const lenses=new WeakMap()
 const sizes=new ResizeObserver(entries=>{
   for(const {target,contentRect:r} of entries)lenses.get(target.parentElement)?.resize(r.width,r.height)
 })
 function install(root){
   for(const b of root.querySelectorAll(surface)){
     if(b.querySelector('.water-lens'))continue
     const canvas=document.createElement('canvas')
     canvas.className='water-lens'
     canvas.setAttribute('aria-hidden','true')
     const lens=waterLens(canvas)
     if(!lens)continue
     b.append(canvas)
     lenses.set(b,lens)
     sizes.observe(canvas)
   }
 }
 install(document)
 // Cart controls are replaced when the user switches panels.
 const content=document.getElementById('content')
 const observe=new MutationObserver(records=>{
   for(const record of records)for(const node of record.removedNodes){
     if(node.nodeType===1)node.querySelectorAll('.water-lens').forEach(canvas=>sizes.unobserve(canvas))
   }
   install(content)
 })
 observe.observe(content,{childList:true})
 reduce.addEventListener('change',()=>{
   for(const b of document.querySelectorAll(surface))lenses.get(b)?.reset()
 })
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
 document.addEventListener('pointermove',e=>{
   if(reduce.matches||e.pointerType==='touch'||!fine.matches)return
   const b=element(e)
   if(!b||b.disabled)return
   const {x}=position(b,e)
   const delta=lastX==null?0:x-lastX
   if(lastX==null||Math.abs(delta)>.012){
     lenses.get(b)?.stir(x,lastX==null ? .14 : Math.min(.095,Math.abs(delta)*.32))
     lastX=x
   }
 })
 document.addEventListener('pointerout',e=>{
   const b=element(e)
   if(!b||b.contains(e.relatedTarget))return
   lastX=null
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
