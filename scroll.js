import {accents} from './touch.js'
import {club} from "./club.js"
import {lettering,crest,fizz} from './motion.js'
const $=s=>document.querySelector(s)
const clamp=x=>Math.min(1,Math.max(0,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const svgArrow='<svg viewBox="0 0 40 40" aria-hidden="true"><use href="#arrow"/></svg>'
export function chapters({select,flavors,labels,reduce,buy,add,openCart}){
 const hero=$('#top'),track=$('#flavors'),showcase=$('.showcase'),story=$('#story'),mix=$('#mix'),end=$('#end')
 const wave=crest(track),pick=lettering($('#pick')),toast=lettering($('.toast h2')),build=lettering($('#mix-title')),spray=fizz($('.toast'))
 const accent=accents(reduce)
 const extra=club(select,labels,reduce)
 const dock=$('#dock')
 const recipe=[2,2,2]
 let scene
 $('.story-art img').src=media.table
 $('.toast img').src=media.cheers
 const notes=['Tart & floral','Soft & juicy','Zesty & bright']
 $('.lineup').innerHTML=flavors.map(({name},i)=>
   '<button class="pop" aria-label="Shop '+name+' Pop!"><span class="flower"></span><span class="pop-name">'+name+' Pop! '+svgArrow+'</span><small>'+notes[i]+'</small></button>').join('')
 const pops=[...document.querySelectorAll('.pop')]
 pops.forEach((b,i)=>b.onclick=()=>buy(i))
 $('.ribbon div').textContent=('  ✳  REAL FRUIT  ✳  BIG FIZZ  ✳  SQUEEZE CLUB').repeat(12)
 const sparks=$('.sparkles')
 for(const [x,y,size] of [[52,24,6],[90,31,4],[63,9,6],[83,17,8],[12,6,4],[55,37,3],[96,7,5]]){
   const a=document.createElement('i')
   a.style.cssText='left:'+x+'%;top:'+y+'%;width:'+size+'%'
   sparks.append(a)
 }
 const burst=$('.price')
 const flower=[...document.querySelectorAll('.flower,.price')]
 flower.forEach(el=>{
  const pts=[]
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20,r=i%2?41:50
    pts.push((50+Math.sin(a)*r)+'% '+(50+Math.cos(a)*r)+'%')
  }
  el.style.clipPath='polygon('+pts.join(',')+')'
 })
 // The full mix is editable on arrival. Every change updates the box and the cart payload together.
 $('#recipe').innerHTML=flavors.map(({name,color},i)=>'<div class="ingredient" style="--chip:'+color+'"><strong>'+name+' Pop!</strong><button aria-label="Remove one '+name+' can">−</button><output>2</output><button aria-label="Add one '+name+' can">+</button></div>').join('')
 const ingredients=[...document.querySelectorAll('.ingredient')]
 function update(){
   const n=recipe.reduce((a,b)=>a+b,0)
   ingredients.forEach((el,i)=>{
     el.querySelector('output').textContent=recipe[i]
     el.children[1].disabled=!recipe[i]
     el.children[3].disabled=n===6
   })
   const chips=flavors.flatMap((f,i)=>Array(recipe[i]).fill(f.color))
   const marks=document.createElement('span')
   marks.className='fill-marks'
   marks.setAttribute('aria-hidden','true')
   for(let j=0;j<6;j++){
     const can=document.createElement('i')
     if(chips[j])can.style.setProperty('--chip',chips[j])
     else can.className='empty'
     marks.append(can)
   }
   $('#filled').replaceChildren(marks,n+' / 6 cans')
   const lead=recipe.indexOf(Math.max(...recipe))
   mix.style.setProperty('--tone',new Set(recipe).size===1?'#9afda8':['#ffdf36','#ffafc9','#aafbad'][lead])
   $('#add-mix').disabled=n!==6
   $('#add-mix span').textContent=n===6?'Add to cart · $18':'Pick '+(6-n)+' more'
   scene?.fill(recipe)
 }
 ingredients.forEach((el,i)=>{
   el.children[1].onclick=()=>{recipe[i]--;update()}
   el.children[3].onclick=()=>{recipe[i]++;update()}
 })
 $('#shuffle').onclick=()=>{
   const previous=recipe.join()
   do{
     recipe.fill(0)
     for(let j=0;j<6;j++)recipe[Math.floor(Math.random()*3)]++
   }while(previous===recipe.join())
   if(!reduce.matches)$('#shuffle svg').animate([{rotate:'0deg'},{rotate:'360deg'}],{duration:460})
   update()
 }
 $('#add-mix').onclick=()=>{add(recipe.slice());openCart()}
 update()
 function go(id){
   const el=document.getElementById(id)
   const y=el.offsetTop+(['big-fizz','encore'].includes(id)?(el.offsetHeight-innerHeight)*.605:el===track?(track.offsetHeight-showcase.offsetHeight)*.45:0)
   if(!['big-fizz','encore'].includes(id))el.tabIndex=-1
   el.focus({preventScroll:true})
   window.scrollTo({top:y,behavior:reduce.matches?'instant':'smooth'})
 }
 document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go))
 // Measure once per frame. Derive every keyframe from position, including reverse scrolling.
 let raf
 function paint(){
   raf=0
   const h=window.innerHeight,quiet=reduce.matches
   const a=hero.getBoundingClientRect(),b=track.getBoundingClientRect(),c=story.getBoundingClientRect(),d=mix.getBoundingClientRect(),e=end.getBoundingClientRect()
   dock.hidden=a.bottom>h*.08 || e.bottom<h+40
   extra.paint(h,quiet)
   const lift=clamp(-a.top/a.height)

   hero.style.setProperty('--leave',quiet?0:lift)
   wave(quiet?0:lift)
   const arrive=quiet?1:ease((.94-b.top/h)/.92)
   const leave=quiet?0:ease(1-b.bottom/h)
   pick(quiet?1:ease((arrive-.79)/.21))

   showcase.style.setProperty('--arrive',arrive)
   showcase.style.setProperty('--out',leave)
   pops.forEach((p,i)=>{
     p.style.setProperty('--r',(quiet?0:(i===1?-1:1)*(b.top/h*85))+'deg')
   })
   const ink=quiet?1:ease((.83-c.top/h)/.74)
   story.style.setProperty('--reveal',ink)
   story.style.setProperty('--slide',quiet?0:c.top/h)
   $('.ribbon div').style.transform='translate3d('+(-24-(quiet?0:42*(1-d.top/h)))+'vw,0,0)'
   const assemble=quiet?1:ease((.92-d.top/h)/.92)
   mix.style.setProperty('--open',assemble)
   burst.style.rotate=(quiet?10:10-d.top/h*62)+'deg'
   build(Math.min(1,assemble*1.35))
   const bridge=$('.bridge')
   const show=$('#encore').getBoundingClientRect()
   accent(h,quiet,bridge.getBoundingClientRect(),d,show,e)
   const rush=quiet?.5:clamp((h-bridge.getBoundingClientRect().top)/(h+bridge.offsetHeight))
   bridge.style.setProperty('--rush',rush)
   scene?.request()
   const cheers=quiet?1:ease(1-e.top/h)
   const finale=quiet?1:clamp((1-e.top/h)/.965)
   const storyExit=quiet?0:clamp(-c.top/h)
   const edge=quiet?0:ease((storyExit-.06)/.19)*(1-ease((storyExit-.52)/.16))
   story.style.setProperty('--edge',edge)
   const liftOut=quiet?0:clamp(1-(show.height?show.top:e.top)/h)
   mix.style.setProperty('--edge',ease(liftOut/.23)*(1-ease((liftOut-.39)/.18)))
   end.style.setProperty('--dissolve',quiet?1:ease((finale-.69)/.25))
   spray(cheers);toast(quiet?1:ease((finale-.75)/.22))
   end.style.setProperty('--cheers',cheers)
 }
 function schedule(){if(!raf)raf=requestAnimationFrame(paint)}
 addEventListener('scroll',schedule,{passive:true})
 addEventListener('resize',schedule)
 reduce.addEventListener('change',schedule)
 new ResizeObserver(schedule).observe(document.body)
 paint()
 return {go,syncFlavor:extra.syncFlavor,ready(model){
   if(model.film){
     const button=document.createElement('button')
     button.textContent='Big Fizz!'
     button.onclick=()=>go('big-fizz')
     $('#jump [data-go=radio]').before(button)
     const last=document.createElement('button')
     last.textContent='Cheers!'
     last.onclick=()=>go('encore')
     $('#jump').append(last)
     function access(){last.hidden=button.hidden=reduce.matches}
     reduce.addEventListener('change',access);access()
   }
   scene=model
   scene.fill(recipe)
   paint()
 }}
}
