// Keep the liquid type moving during WebGL setup. A small glyph atlas
// transfers the page's actual lettering to a short-lived rendering worker.
function meterThread(){
 let canvas,ctx,atlas,widths,goal,value,prev
 function draw(now){
   const dt=Math.max(0,Math.min((now-prev)/1000,.12))
   prev=now
   value=Math.min(goal,value+dt*(78+2.9*(goal-value)))
   const text=String(Math.floor(value))+'%'
   const ids=Array.from(text,c=>c==='%'?10:Number(c))
   const w=ids.reduce((sum,i)=>sum+widths[i],0)
   function ink(row){
     let x=400-w/2
     for(const i of ids){
       ctx.drawImage(atlas,340*i,400*row,340,400,x+widths[i]/2-170,0,340,400)
       x+=widths[i]
     }
   }
   ctx.clearRect(0,0,800,400)
   ink(0)
   ctx.save()
   ctx.beginPath()
   const y=344-3.04*value
   for(let x=0;x<=800;x+=8){
     const wave=12*Math.sin(x*.018+now*.008)+4*Math.sin(x*.031-now*.005)
     ctx.lineTo(x,y+wave)
   }
   ctx.lineTo(800,400);ctx.lineTo(0,400)
   ctx.clip()
   ink(1)
   ctx.globalCompositeOperation='source-atop'
   ctx.fillStyle='rgba(255,246,174,.78)'
   for(let j=0;j<42;j++){
     const x=95+j*159.2%602+8*Math.sin(now*.004+j)
     const b=385-((now*(.124+.021*(j%7))+j*73)%360)
     ctx.beginPath();ctx.arc(x,b,1.5+j%5,0,Math.PI*2);ctx.fill()
   }
   ctx.restore()
   if(value<100)requestAnimationFrame(draw)
 }
 self.onmessage=({data})=>{
   goal=data.goal
   if(!data.canvas)return
   canvas=data.canvas
   atlas=data.atlas
   widths=data.widths
   value=data.value
   ctx=canvas.getContext('2d')
   prev=performance.now()
   draw(prev)
   postMessage('painted')
 }
}
export function meter(counter,getProgress){
 if(!window.Worker||!window.OffscreenCanvas||!HTMLCanvasElement.prototype.transferControlToOffscreen)return
 let worker,url,closed=false
 const canvas=document.createElement('canvas')
 function stop(){
   closed=true
   worker?.terminate()
   if(url)URL.revokeObjectURL(url)
   canvas.remove()
   counter.classList.remove('threaded')
 }
 document.fonts.load('318px Bangers').then(()=>{
   if(closed||!counter.isConnected)return
   const atlas=new OffscreenCanvas(340*11,800)
   const ctx=atlas.getContext('2d')
   if(!ctx||!('font' in ctx))return
   ctx.font='318px Bangers'
   ctx.textAlign='center'
   ctx.lineJoin='round'
   ctx.lineWidth=13
   ctx.strokeStyle='#00380a'
   const widths=Array.from('0123456789%',(c,i)=>{
     const x=i*340+170
     ctx.fillStyle='#fff6b0'
     ctx.strokeText(c,x,306)
     ctx.fillText(c,x,306)
     ctx.fillStyle='#00380a'
     ctx.strokeText(c,x,706)
     ctx.fillText(c,x,706)
     return ctx.measureText(c).width+18
   })
   const bitmap=atlas.transferToImageBitmap()
   url=URL.createObjectURL(new Blob(['('+meterThread.toString()+')()'],{type:'text/javascript'}))
   worker=new Worker(url)
   worker.onerror=stop
   worker.onmessage=()=>{
     if(closed)return
     counter.append(canvas)
     counter.classList.add('threaded')
   }
   canvas.width=800;canvas.height=400
   canvas.setAttribute('aria-hidden','true')
   const port=canvas.transferControlToOffscreen()
   worker.postMessage({...getProgress(),canvas:port,atlas:bitmap,widths},[port,bitmap])
 }).catch(stop)
 return {update(goal){if(!closed)worker?.postMessage({goal})},stop}
}
