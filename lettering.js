// A compact set of custom block letters. Each glyph is drawn on a 60 x 100 grid.
const shapes = {
 Y:'M0 0H29L33 33L41 0H64L46 62V100H16V60Q5 41 0 0',
 U:'M0 0H28V68Q28 75 32 75Q36 75 36 68V0H63L62 64Q61 100 31 100Q0 100 0 67Z',
 Z:'M0 0H54L53 21L28 76L54 75V100H-1V80L26 24L0 25Z',
 P:'M0 100V0H28Q58 0 58 30Q58 68 24 69V100ZM24 21V49Q35 49 35 31Q35 21 24 21Z',
 O:'M31 0Q61 0 61 44Q61 100 30 100Q0 100 0 54Q0 0 31 0ZM32 22Q24 22 24 59Q24 78 29 78Q37 78 37 41Q37 22 32 22Z',
 '!':'M-1 0H31L24 66H4ZM13 73C32 72 30 100 12 100C-5 101 -4 74 13 73',
 E:'M0 0H52V24H27V37H48V60H27V76H53V100H0Z',
 A:'M15 0H53L68 100H40L39 83H24L22 100H-4ZM31 21L26 62H37L34 21Z',
 C:'M61 38L36 40Q39 22 32 22Q24 22 24 55Q24 79 30 79Q37 79 37 58L61 57Q61 100 30 100Q0 100 0 51Q0 0 32 0Q61 0 61 38',
 H:'M0 0H26V35H37V0H63V100H37V60H26V100H0Z',
 L:'M0 0H29V74H52V100H0Z',I:'M0 0H28V100H0Z',
 M:'M0 0H32L40 36L50 0H81V100H56V47L45 91H33L23 47V100H0Z'
}
const spacing={Y:70,U:69,Z:60,P:64,O:67,'!':34,E:64,A:72,C:66,H:68,L:60,I:35,M:88}
function word(str,x,y,width,height,slant){
  let dx=0
  const paths=Array.from(str,c=>{
    const shape='<g transform="translate('+dx+' 0)"><path d="'+shapes[c]+'"/></g>'
    dx+=spacing[c]
    return shape
  }).join('')
  return '<g stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" fill-rule="evenodd" transform="translate('+x+' '+y+') skewY('+slant+') skewX(-10) scale('+width/(dx-5)+' '+height/100+')">'+paths+'</g>'
}
// Keep the drawing transforms on the parents. Each ink shape can then
// squash about its own baseline without changing the type or scroll layout.
function draw(svg,name,compact){
  svg.setAttribute('viewBox',compact?'0 0 1130 305':'0 0 575 540')
  const rays='<g class="accent"><use href="#rays" transform="translate('+(compact?'1040 130':'501 355')+') rotate(-6) scale(1.04 1.28)"/></g>'
  svg.innerHTML=(compact
    ?word(name,50,47,510,242,-4.5)+word('POP!',601,47,468,242,-4.5)
    :word(name,38,72,520,227,-7.4)+word('POP!',47,314,473,223,-7.4))+rays
}

export function heroType(portrait,reduce){
  const svg=document.querySelector('#type'),summary=document.querySelector('#summary')
  let current,ready=false
  function stop(){
    for(const node of [svg,summary]){
      node.getAnimations({subtree:true}).forEach(a=>a.cancel())
      node.querySelectorAll('.transient').forEach(el=>el.remove())
    }
  }
  const enabled=()=>!reduce.matches && scrollY<innerHeight*.6 && !document.hidden
  function play(el,frames,delay,duration,fill='backwards'){
    return el.animate(frames,{duration,delay,fill})
  }
  function rise(letter,delay,dir,lower=false){
    // The lower word has only a narrow slanted gap above it.
    const peak=lower?'translateY(-.4%) scale(.97,1.014)':'translateY(-3%) rotate('+-dir*2+'deg) scale(.95,1.08)'
    play(letter,[
      {transform:'translate('+dir*8+'%,5%) rotate('+dir*6+'deg) scale(.72,.09)',opacity:0,easing:'cubic-bezier(.22,.72,.33,1)'},
      {transform:peak,opacity:1,offset:.46,easing:'ease-in-out'},
      {transform:'scale(1.012,.94)',offset:.72,easing:'ease-out'},
      {transform:'none'}
    ],delay,450)
  }
  // A short spray from the dot of the exclamation mark, in viewBox units.
  function fizz(hit){
    const group=document.createElementNS(svg.namespaceURI,'g')
    group.setAttribute('transform',portrait.matches?'translate(990 223)':'translate(440 455)')
    group.classList.add('transient','type-fizz')
    svg.append(group)
    const drops=[[45,-15,5],[114,4,10],[84,39,0],[115,64,6],[37,57,5]]
    drops.forEach(([x,y,r],i)=>{
      const drop=document.createElementNS(svg.namespaceURI,i===2?'path':'circle')
      if(i===2)drop.setAttribute('d','M0 -18Q2 -2 15 0Q2 2 0 18Q-2 2 -15 0Q-2 -2 0 -18')
      else drop.setAttribute('r',r)
      group.append(drop)
      const a=play(drop,[
        {transform:'scale(0)',easing:'cubic-bezier(.17,.64,.34,1)'},
        {transform:'translate('+x*.8+'px,'+(y*.8-13)+'px) scale(1)',offset:.52,easing:'ease-in'},
        {transform:'translate('+x+'px,'+y+'px) scale(0)'}
      ],hit+i*21,390,'both')
      if(i===drops.length-1)a.onfinish=()=>group.remove()
    })
  }
  function animate(dir,previous){
    const [name,pop,rays]=svg.children
    const rank=(i,n)=>dir>0?i:n-1-i
    const switching=!!previous
    if(previous){
      previous.classList.add('transient')
      svg.append(previous)
      // Clear each position just before its replacement springs into view.
      const letters=previous.querySelectorAll('path')
      letters.forEach((letter,i)=>{
        const a=play(letter,[
          {transform:'none',opacity:1,easing:'ease-in'},
          {transform:'translate('+-dir*15+'%,-25%) rotate('+-5*dir+'deg) scale(.8,.1)',opacity:0}
        ],rank(i,letters.length)*22,140,'both')
        if(rank(i,letters.length)===letters.length-1)a.onfinish=()=>previous.remove()
      })
    }
    const letters=name.querySelectorAll('path')
    letters.forEach((letter,i)=>rise(letter,(switching?143:0)+rank(i,letters.length)*(switching?29:50),dir))
    pop.querySelectorAll('path').forEach((letter,i)=>{
      if(!switching)return rise(letter,209+i*52,1,true)
      play(letter,[
        {transform:'none',easing:'ease-in-out'},
        {transform:'scale(1.02,.74) rotate('+dir*2+'deg)',offset:.32,easing:'cubic-bezier(.2,.7,.35,1)'},
        {transform:'translateY(-.4%) scale(.95,1.014)',offset:.62,easing:'ease-in-out'},
        {transform:'none'}
      ],105+rank(i,4)*46,405)
    })
    const hit=switching?(dir>0?384:245):500
    play(rays,[
      {transform:'scale('+(switching?1:0)+')',easing:'ease-in'},
      {transform:'scale(0) rotate(-16deg)',offset:.3,easing:'cubic-bezier(.16,.85,.34,1)'},
      {transform:'scale(1.28) rotate(4deg)',offset:.68,easing:'ease-in-out'},
      {transform:'none'}
    ],hit-100,333)
    fizz(hit)
    Array.from(summary.children).forEach((word,i)=>play(word,[
      {transform:'translateY(96%)',opacity:0,easing:'cubic-bezier(.15,.77,.25,1)'},
      {transform:'none',opacity:1}
    ],(switching?160:340)+i*34,340))
  }
  function set(name,copy,dir){
    stop()
    const previous=svg.firstElementChild
    current=name
    draw(svg,name,portrait.matches)
    summary.replaceChildren()
    copy.split(' ').forEach((word,i)=>{
      const span=document.createElement('span')
      span.textContent=word
      if(i)summary.append(' ')
      summary.append(span)
    })
    if(ready && enabled())animate(dir,previous)
  }
  function start(){
    if(ready)return
    ready=true
    svg.closest('.intro').classList.remove('waiting')
    if(enabled())animate(1)
  }
  portrait.addEventListener('change',()=>{stop();draw(svg,current,portrait.matches)})
  reduce.addEventListener('change',()=>{stop();if(reduce.matches)start()})
  if(enabled())svg.closest('.intro').classList.add('waiting')
  // Keep the copy available even if the 3D scene fails to load.
  setTimeout(()=>{if(!document.documentElement.classList.contains('charging'))start()},1800)
  return {set,start}
}
