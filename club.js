import {radioPlayer} from './radio.js'

const $=s=>document.querySelector(s)
const drinks=[
 ['Yuzu','Sunrise!', 'Fill a tall glass with ice. Add 30 mL of mandarin juice and 180 mL of Yuzu Pop. Finish with a mandarin wheel and a sprig of rosemary.', '#ff873e','#42133e'],
 ['Peach','Tea Twist!', 'Pour 90 mL of chilled black tea over ice. Add three thin peach slices, then top with 150 mL of Peach Pop and stir once.', '#ffa5c4','#54122c'],
 ['Lime','Crush!', 'Press six mint leaves with two lime wedges in a glass. Pack with crushed ice, add 180 mL of Lime Pop and tuck in a mint sprig.', '#91e7cc','#003c32']
]
export function club(select,labels,reduce){
 const features=[...document.querySelectorAll('.feature')]
 const photos=[...document.querySelectorAll('.snap div')]
 photos.forEach((p,i)=>{
   p.style.backgroundImage='url('+media.drinks+')'
   p.style.backgroundPosition=i*50+'% center'
 })
 const radio=radioPlayer(labels)
 let current=0
 function syncFlavor(i){
   const [fruit,name,recipe,bg,ink]=drinks[i]
   const bar=$('#bar')
   bar.style.setProperty('--back',bg)
   bar.style.setProperty('--type',ink)
   photos.forEach((p,k)=>p.classList.toggle('show',i===k))
   $('#drink-title').innerHTML=fruit+'<br>'+name
   $('#pour').textContent=recipe
   $('#drink-number').textContent='0'+(i+1)+' / 03'
   if(i!==current&&!reduce.matches){
     $('#drink-title').parentElement.animate([{transform:'translateY(14px)',opacity:.2},{transform:'none',opacity:1}],{duration:400,easing:'ease-out'})
   }
   current=i
   radio.track(i)
 }
 syncFlavor(0)
 $('#backtrack').onclick=$('#previous-drink').onclick=()=>select(current-1,-1)
 $('#skip').onclick=$('#next-drink').onclick=()=>select(current+1)
 const questions=[...document.querySelectorAll('.questions-list button')]
 for(const q of questions)q.onclick=()=>{
   const opening=q.getAttribute('aria-expanded')==='false'
   for(const b of questions){
     const open=opening&&b===q
     b.setAttribute('aria-expanded',open)
     document.getElementById(b.getAttribute('aria-controls')).toggleAttribute('inert',!open)
   }
   if(!reduce.matches&&opening) $('.questions').animate([{scale:1},{scale:1.08},{scale:1}],{duration:390})
 }
 const explore=$('#explore'),jump=$('#jump')
 for(const button of document.querySelectorAll('.footer-nav button:not(.round,.footer-logo)'))jump.append(button.cloneNode(true))
 function menu(open){
   jump.hidden=!open
   explore.setAttribute('aria-expanded',open)
   explore.firstChild.data=open?'Explore −':'Explore +'
 }
 explore.onclick=()=>menu(jump.hidden)
 document.addEventListener('click',e=>{if(!jump.hidden&&e.target!==explore)menu(false)})
 document.addEventListener('focusin',e=>{if(!jump.hidden&&e.target!==explore&&!jump.contains(e.target))menu(false)})
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!jump.hidden){menu(false);explore.focus()}
 })
 function paint(h,quiet){
   const rects=features.map(s=>s.getBoundingClientRect())
   features.forEach((s,i)=>{
     const {top,bottom}=rects[i]
     const slide=Math.min(1,Math.max(-1,top/h))
     s.style.setProperty('--glide',quiet?0:slide)
     s.style.setProperty('--delay',quiet?0:Math.min(1,Math.max(0,(slide-.18)*1.25)))
     if(i===0&&(bottom<.1*h||top>.9*h))radio.stop()
   })
   if(!jump.hidden&&$('#dock').hidden)menu(false)
 }
 return {paint,syncFlavor}
}
