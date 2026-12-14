// Kinetic lettering on entry. Keep a single accessible heading for screen readers.
export function lettering(el){
  const name=el.textContent
  el.setAttribute('aria-label',name)
  el.textContent=''
  const glyphs=[]
  for(const [i,word] of name.split(' ').entries()){
    if(i)el.append(' ')
    const line=document.createElement('span')
    line.setAttribute('aria-hidden','true')
    line.style.whiteSpace='nowrap'
    for(const c of word){
      const letter=document.createElement('span')
      letter.style.display='inline-block'
      letter.textContent=c
      line.append(letter)
      glyphs.push(letter)
    }
    el.append(line)
  }
  let prev
  return value=>{
    if(value===prev)return
    prev=value
    glyphs.forEach((letter,i)=>{
      const t=Math.max(0,Math.min(1,value*1.65-i/glyphs.length*.65))
      const rest=1-t
      const spring=rest*rest*Math.cos(4.9*t)
      letter.style.transform='translateY('+spring*1.25+'em) rotate('+spring*(i%2?24:-24)+'deg)'
      letter.style.opacity=Math.min(1,4*t)
    })
  }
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
   const height=x=>114-bulge*(44+23*Math.cos(x*.014+phase*8)+12*Math.sin(x*.024-phase*9)+8*Math.sin(x*.045+phase*10))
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
