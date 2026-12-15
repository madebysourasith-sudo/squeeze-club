import {underPressure} from './under-pressure.js'
import {chapters} from './scroll.js'
import { heroType } from './lettering.js'
import { createScene } from './journey.js'
const $=s=>document.querySelector(s)
const flavors=[
 {name:'Yuzu',sun:'#ffcf08',ink:'#00380a',color:'#e9fc05',copy:'A little tart, a little floral. Yuzu brings a bright citrus bite that lingers after the bubbles fade.'},
 {name:'Peach',sun:'#ffacc8',ink:'#57142c',color:'#ffafc9',copy:'Soft peach sweetness meets a sharp burst of fizz. Best enjoyed ice cold, preferably in the sun.'},
 {name:'Lime',sun:'#b5fbc7',ink:'#003c32',color:'#aafbad',copy:'Fresh lime up front, a hint of peel at the finish. Pour it over a mountain of crushed ice.'}
]
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const portrait=matchMedia('(max-aspect-ratio:1/1)')
const type=heroType(portrait,reduce)
const dialog=$('dialog')
const loading=underPressure(reduce,type.start)
// Decode all first-frame textures together so no unlit placeholder
// can reach the hero. Preserve the texture loader's retry on a failed decode.
const labels=new Image()
labels.crossOrigin='anonymous'
labels.src=media.labels
async function decode(key){
  const image=new Image()
  image.crossOrigin='anonymous'
  image.src=media[key]
  await image.decode()
  return image
}
const paint=Promise.all(['probe','orchard','pulp'].map(key=>decode(key).catch(()=>null).finally(()=>loading?.mark(10))))
let current=0, scene, page
function select(i,direction=1){
  current=(i+3)%3
  const flavor=flavors[current], name=flavor.name
  document.body.style.setProperty('--sun',flavor.sun)
  document.body.style.setProperty('--ink',flavor.ink)
  $('meta[name=theme-color]').content=flavor.sun
  $('h1 span').textContent=name+' Pop!'
  const copy=current===1?'Sparkling soda with real peach.':'Sparkling '+name.toLowerCase()+' soda with real fruit.'
  type.set(name.toUpperCase(),copy,direction)
  $('#counter').textContent='0'+(current+1)+' / 03'
  $('#live').textContent=name+' Pop! Flavor '+(current+1)+' of 3.'
  page?.syncFlavor(current,direction)
  scene?.spin(current,direction)
}
select(0)
Promise.all([labels.decode().then(()=>loading?.mark(12)),paint,
  document.fonts.load("64px Bangers").finally(()=>loading?.mark(6))]).then(async ([,maps])=>{
  // Avoid allocating one JS string per byte when unpacking the offline meshes.
  for(const key of ['flight','studio','wings']){
    const data=media[key]
    if(typeof data!=='string')continue
    if(Uint8Array.fromBase64)media[key]=Uint8Array.fromBase64(data)
    else{
      const raw=atob(data),bytes=new Uint8Array(raw.length)
      for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
      media[key]=bytes
    }
  }
  const first=current
  scene=await createScene($('#scene'),labels,reduce,current,maps,loading)
  page.ready(scene)
  if(current!==first)scene.spin(current,1)
  if(!scene.film)loading?.finish()
}).catch(error=>{loading?.finish();console.error(error)})
$('#prev').onclick=()=>select(current-1,-1)
$('#next').onclick=()=>select(current+1)
$('#home').onclick=()=>select(0)
document.addEventListener('keydown',e=>{
 if(scrollY<innerHeight*.6&&!dialog.open&&!(e.ctrlKey||e.metaKey||e.altKey)){
  if(e.key==='ArrowRight')select(current+1)
  if(e.key==='ArrowLeft')select(current-1,-1)
 }
})

const PRICE=18
let cart=[],quantity=1,product=0
const single=i=>flavors.map((_,j)=>i===j?6:0)
const valid=x=>x&&Number.isInteger(x.n)&&x.n>0&&x.n<=999&&Array.isArray(x.mix)&&x.mix.length===3&&x.mix.every(v=>Number.isInteger(v)&&v>=0)&&x.mix.reduce((a,b)=>a+b,0)===6
try{
 const saved=JSON.parse(localStorage.getItem('squeeze-cart-v1'))
 if(Array.isArray(saved)){
   if(saved.length===3&&saved.every(Number.isInteger))cart=saved.map((n,i)=>({n,mix:single(i)})).filter(valid)
   else cart=saved.filter(valid)
 }
}catch{}
const total=()=>cart.reduce((a,b)=>a+b.n,0)
function sync(){
 $('#count').textContent=$('#dock-count').textContent=total()
 try{localStorage.setItem('squeeze-cart-v1',JSON.stringify(cart))}catch{}
}
// Retain a single undo point while the cart stays open.
let previous,notice=''
function remember(message){
 previous=cart.map(({mix,n})=>({mix,n}))
 notice=message
}
function clearNotice(){
 previous=null
 notice=''
 $('#receipt').replaceChildren()
}
function receipt(){
 const status=$('#receipt')
 status.replaceChildren()
 if(!notice)return
 const text=document.createElement('span')
 text.textContent=notice
 const undo=document.createElement('button')
 undo.className='link'
 undo.textContent='Undo'
 undo.onclick=()=>{
   cart=previous
   sync()
   clearNotice()
   openPanel('cart')
   status.textContent='Change undone'
 }
 status.append(text,undo)
}
dialog.addEventListener('close',clearNotice)
function add(mix,n=1){
 const item=cart.find(x=>x.mix.join()===mix.join())
 const amount=Math.min(n,999-(item?.n||0))
 remember(!amount?'Limit of 999 packs reached':amount+(amount===1?' pack':' packs')+' added to cart')
 if(item)item.n+=amount
 else cart.push({mix,n})
 sync()
}
function shop(i){product=i;quantity=1;openPanel('shop')}
page=chapters({select,flavors,labels,reduce,buy:shop,add,openCart:()=>openPanel('cart')})
sync()
const arrow='<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#arrow"/></svg>'
function mascot(i){
 return '<span class="mascot" style="background-image:url('+labels.src+');--pos:'+i*50+'%"></span>'
}
const pill=(text,action)=>'<button class="pill" data-action="'+action+'"><span>'+text+'</span>'+arrow+'</button>'
const stepper=(n,i='')=>{
 const label=i===''?flavors[product].name:'pack '+(+i+1)
 return '<div class="stepper"><button class="round" aria-label="Decrease '+label+' quantity" data-step="-1" data-i="'+i+'" '+(n<=1?'disabled':'')+'>−</button><span aria-live="polite">'+n+'</span><button class="round" aria-label="Increase '+label+' quantity" data-step="1" data-i="'+i+'" '+(n>=999?'disabled':'')+'>+</button></div>'
}
function openPanel(key){
 if(key!=='cart')clearNotice()
 const swapping=dialog.open
 const f=flavors[product]
 const headings={shop:f.name+' Pop!',cart:'Your cart ('+total()+')',checkout:'Demo checkout'}
 $('#panel-title').textContent=headings[key]
 let html=''
 if(key==='shop'){
  html='<div class="product" style="background:'+f.color+'">'+mascot(product)+'</div><p>'+f.copy+'</p><div class="row"><div>6-pack · $'+PRICE+'<small>6 × 355 mL cans</small></div>'+stepper(quantity)+'</div>'+pill('Add to cart · $'+PRICE*quantity,'add')
 }else if(!total()){
  html='<p>Your cart is empty. Pick a flavor to get started.</p>'+pill('Explore flavors','flavors')
 }else{
  const review=key==='checkout'
  html=cart.map(({mix,n},i)=>{
    const plain=mix.indexOf(6)
    const name=plain<0?'Custom box':flavors[plain].name+' Pop!'
    const details=plain>=0?'6-pack':mix.map((k,j)=>k?k+' '+flavors[j].name:'').filter(Boolean).join(' · ')
    return '<div class="line"><div class="item">'+mascot(plain<0?mix.indexOf(Math.max(...mix)):plain)+'<span>'+name+'<small><span class="units">'+n+'</span> × '+details+'</small></span><span class="line-total" style="margin-left:auto">$'+PRICE*n+'</span></div>'+(review?'':'<div class="row">'+stepper(n,i)+'<button class="link" data-remove="'+i+'">Remove</button></div>')+'</div>'
  }).join('')
  html+='<div class="row"><strong>Subtotal</strong><strong>$'+(PRICE*total())+'</strong></div>'
  html+=review?'<p>This is a concept store. No payment will be collected and no order will be placed.</p>'+pill('Back to cart','cart'): '<button class="link" data-action="flavors">Keep shopping</button>'+pill('Demo checkout','checkout')
 }
 $('#content').innerHTML=html
 if(!swapping)dialog.showModal()
 receipt()
 dialog.scrollTop=0
 $('#close').focus({preventScroll:true})
 if(swapping&&!reduce.matches)$('#content').animate([{opacity:.3,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:215,easing:'ease-out'})
}
document.querySelectorAll('[data-panel]').forEach(el=>el.onclick=()=>openPanel(el.dataset.panel))
$('#shop').onclick=()=>shop(current)
$('#close').onclick=()=>dialog.close()
dialog.onclick=e=>{
 if(e.target===dialog){
   const r=dialog.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()
   return
 }
 const b=e.target.closest('button')
 if(!b||b.disabled)return
 const {action,step,i,remove}=b.dataset
 if(action==='flavors'){dialog.close();page.go('flavors');return}
 if(step){
   clearNotice()
   if(i==='')quantity+=Number(step)
   else{cart[i].n+=Number(step);sync()}
   // Keep the pressed control alive to preserve focus and its ripple.
   const n=i===''?quantity:cart[i].n
   const controls=b.closest('.stepper')
   const number=controls.querySelector('span')
   number.textContent=n
   controls.querySelector('[data-step="-1"]').disabled=n<=1
   controls.querySelector('[data-step="1"]').disabled=n>=999
   if(i==='')dialog.querySelector('[data-action="add"] span').textContent='Add to cart · $'+PRICE*n
   else{
     const item=b.closest('.line').querySelector('.item')
     item.querySelector('.units').textContent=n
     item.querySelector('.line-total').textContent='$'+PRICE*n
     $('#panel-title').textContent='Your cart ('+total()+')'
     $('#content strong:last-child').textContent='$'+PRICE*total()
   }
   if(!reduce.matches)number.animate([{scale:.8,opacity:.6},{scale:1.2,offset:.56},{scale:1}],{duration:220})
   if(b.disabled)controls.querySelector('button:enabled')?.focus({preventScroll:true})
 }
 if(remove!=null){
   const n=cart[remove].n
   remember(n+(n===1?' pack':' packs')+' removed')
   cart.splice(+remove,1)
   sync()
   openPanel('cart')
 }
 if(action==='add'){add(single(product),quantity);openPanel('cart')}
 else if(action)openPanel(action)
}
