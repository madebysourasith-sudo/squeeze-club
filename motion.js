const clamp=t=>Math.min(1,Math.max(0,t))

// Wrap text nodes only. The story keeps its responsive break and red emphasis,
// and each heading still exposes one complete name to assistive technology.
function split(el){
  el.setAttribute('aria-label',el.textContent.trim().replace(/\s+/g,' '))
  const walker=document.createTreeWalker(el,NodeFilter.SHOW_TEXT)
  const nodes=[],glyphs=[]
  while(walker.nextNode())nodes.push(walker.currentNode)
  for(const node of nodes){
    const parts=node.data.split(/(\s+)/).map(word=>{
      if(!word.trim())return word
      const run=document.createElement('span')
      run.setAttribute('aria-hidden','true')
      run.style.whiteSpace='nowrap'
      for(const c of word){
        const letter=document.createElement('span')
        letter.style.cssText='display:inline-block;transform-origin:50% 85%'
        letter.textContent=c
        run.append(letter)
        glyphs.push(letter)
      }
      return run
    })
    node.replaceWith(...parts)
  }
  return glyphs
}

// Derive the pose from scroll position, so reversing the scroll reverses the wave.
export function lettering(el){
  const glyphs=split(el)
  const radio=el.id==='fm-title',mix=el.id==='mix-title',faq=el.id==='faq-title'
  const pour=el.id==='drink-title',splash=el.id==='splash'
  const firstLine=pour ? el.firstChild.textContent.length : 0
  const poses=glyphs.map((letter,i)=>{
    const side=i%2?1:-1, x=i/Math.max(1,glyphs.length-1)*2-1
    const strong=splash&&letter.closest('em')
    // Lead with the center cans in the mixer. On multi-line titles, let the
    // first line settle before the second one rises into the viewport.
    const rank=mix ? Math.abs(x) : (x+1)/2
    const delay=rank*.34+(strong ? .22 : pour && i>=firstLine ? .13 : 0)
    const dx=mix ? x*.31 : faq ? side*.14 : pour ? .19 : 0
    const dy=radio ? .38+.44*Math.abs(Math.sin(i*1.8)) : pour ? -.37 : strong ? .51 : splash ? .22 : mix ? .32 : .62
    const angle=mix?x*32:radio?side*11:pour?-10:side*(strong?22:12)
    return {letter,delay,dx,dy,angle}
  })
  let prev
  return value=>{
    if(value===prev)return
    prev=value
    for(const {letter,delay,dx,dy,angle} of poses){
      const t=clamp((value-delay)/(1-delay))
      const k=(1-t)**2*Math.cos(t*5.4)
      const lift=radio?Math.sin(t*Math.PI)*.21:0
      letter.style.opacity=Math.min(1,t*5)
      letter.style.transform=t===1?'none':
        'translate('+dx*k+'em,'+(dy*k-lift)+'em) rotate('+angle*k+'deg) scale('+(1-.18*k)+','+(1-.62*k+lift)+')'
    }
  }
}

// Use each title's actual position, since the artwork stacks above it on phones.
export function sectionTitles(reduce){
  const radio=document.querySelector('#fm-title'),drink=document.querySelector('#drink-title')
  const titles=[...document.querySelectorAll('#splash,#fm-title,#faq-title,#mix-title')].map(el=>({el,pose:lettering(el)}))
  const bar={el:drink}
  titles.push(bar)
  const details=[...document.querySelectorAll('.chapter,.questions-list h3')].map(el=>{
    let label=el
    if(el.matches('h3')){
      const button=el.querySelector('button')
      label=document.createElement('span')
      label.textContent=button.textContent
      button.replaceChildren(label)
    }
    return {el,label}
  })
  const playing=new Set()
  function cancel(){
    for(const animation of playing)animation.cancel()
    playing.clear()
  }
  reduce.addEventListener('change',cancel)
  function play(el,frames,delay){
    const animation=el.animate(frames,{delay,duration:420,fill:'backwards'})
    playing.add(animation)
    animation.onfinish=()=>playing.delete(animation)
  }
  function recipe(fruit,name,direction){
    cancel()
    drink.replaceChildren(fruit+' ',document.createElement('br'),name)
    bar.pose=lettering(drink)
    bar.pose(bar.value??1)
    if(!direction||reduce.matches)return
    // The recipe and station share the flavor selector. Animate only the one in view.
    for(const el of [radio,drink]){
      const rect=el.getBoundingClientRect()
      if(rect.bottom<=0||rect.top>=innerHeight)continue
      const letters=el.querySelectorAll('span>span')
      letters.forEach((letter,i)=>{
        const delay=(direction<0?letters.length-1-i:i)*20
        const frames=el===radio?[
          {translate:'0 0',scale:'1',easing:'ease-out'},
          {translate:'0 -.13em',scale:'1 1.12',offset:.32,easing:'ease-in-out'},
          {translate:'0 .03em',scale:'1 .94',offset:.7,easing:'ease-out'},
          {translate:'0 0',scale:'1'}
        ]:[
          {translate:direction*.2+'em .26em',scale:'.84 .28',opacity:0,easing:'cubic-bezier(.18,.74,.24,1)'},
          {translate:'0 -.02em',scale:'1 1.035',opacity:1,offset:.63,easing:'ease-in-out'},
          {translate:'0 0',scale:'1',opacity:1}
        ]
        play(letter,frames,delay)
      })
      if(el===drink)play(document.querySelector('#pour'),[
        {translate:'0 .55em',opacity:0,easing:'ease-out'},{translate:'0 0',opacity:1}
      ],105)
    }
  }
  const items=[...titles,...details]
  function paint(h,quiet){
    for(const item of items)item.rect=item.el.getBoundingClientRect()
    for(const item of items){
      const {top,height}=item.rect
      const multiline=item===bar||item.el.id==='splash'
      const travel=multiline ? .28+.65*height/h : item.pose ? .36 : .15
      const value=quiet ? 1 : clamp((1.015-top/h)/travel)
      if(item.value===value)continue
      item.value=value
      if(item.pose)item.pose(value)
      else{
        item.label.style.translate=(1-value)*-.85+'em 0'
        item.label.style.opacity=.3+.7*value
      }
    }
  }
  return {paint,recipe}
}

// Liquid crest and detached drops are a single SVG surface travelling with the fold.
export function crest(el){
 const wrapper=document.createElement('div')
 wrapper.className='crest'
 wrapper.setAttribute('aria-hidden','true')
 wrapper.innerHTML='<svg viewBox="0 0 1000 120" preserveAspectRatio="none"><path/></svg>'
 el.prepend(wrapper)
 const path=wrapper.querySelector('path')
 const drops=[]
 for(let i=0;i<19;i++){
   const dot=document.createElement('i')
   dot.style.cssText='left:'+((i*13.8+2)%100)+'%;width:'+(0.5+(i*17%7)*.35)+'vw'
   wrapper.append(dot)
   drops.push(dot)
 }
 let prev
 return phase=>{
   if(prev===phase)return
   prev=phase
   const bulge=Math.sin(phase*Math.PI)
   const height=x=>120-bulge*(44+23*Math.cos(x*.014+phase*8)+12*Math.sin(x*.024-phase*9)+8*Math.sin(x*.045+phase*10))
   let points='M0 122'
   for(let x=0;x<=1000;x+=5)points+='L'+x+' '+height(x).toFixed(1)
   path.setAttribute('d',points+'V122Z')
   drops.forEach((dot,i)=>{
     dot.style.transform='translateY('+(-bulge*(20+(i*29)%80))+'px) scale('+bulge+')'
   })
 }
}
export function fizz(el){
 const layer=document.createElement('div')
 layer.setAttribute('aria-hidden','true')
 layer.className='spray'
 el.append(layer)
 const bits=Array.from({length:54},(_,i)=>{
   const dot=document.createElement('i')
   const x=Math.sin(13.37*i)
   dot.style.cssText='width:'+(4+(i*11)%20)+'px;color:'+['#ff8eaf','#ffe138','#f8ffe1','#63ecb3'][i%4]
   layer.append(dot)
   return {dot,x,y:.38+Math.abs(Math.cos(i*15))*.4}
 })
 return phase=>{
   layer.hidden=phase===1||phase===0
   if(layer.hidden)return
   for(const {dot,x,y} of bits){
     const h=phase*(.45+Math.abs(x)*.86)
     dot.style.transform='translate('+x*h*69+'vw,'+(-4*h*(1-h)*y*60)+'vh) rotate('+h*x*670+'deg) scale('+Math.sin(phase*Math.PI)+')'
   }
 }
}
