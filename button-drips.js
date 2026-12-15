// Keep the waterline clipped to the control. The falling drops live on
// small independent transparent tiles outside that clipping boundary.
const tau=2*Math.PI
const sat=x=>Math.min(1,Math.max(0,x))
const smooth=x=>{x=sat(x);return x*x*(3-2*x)}
const width=166,height=132
function tile(){
 const c=document.createElement('canvas')
 const d=Math.min(2,devicePixelRatio||1)
 c.width=Math.round(width*d)
 c.height=Math.round(height*d)
 c.className='button-drip'
 c.setAttribute('aria-hidden','true')
 c.style.cssText='position:fixed;inset:0 auto auto 0;width:'+width+'px;height:'+height+'px;pointer-events:none;z-index:14;contain:strict'
 const ctx=c.getContext('2d')
 ctx.setTransform(c.width/width,0,0,c.height/height,c.width/2,c.height/2)
 return {c,ctx}
}
function oval(ctx,x,y,w,h,fill,angle=0){
 ctx.beginPath()
 ctx.ellipse(x,y,w,h,angle,0,tau)
 ctx.fillStyle=fill
 ctx.fill()
}
// A refractive rim, bright lower caustic and two studio highlights.
// Positive neck reaches back to the glass until the drop pinches off.
function bead(ctx,x,y,r,aspect,neck=0){
 if(r<.38)return
 ctx.save()
 ctx.translate(x,y)
 ctx.scale(r/Math.sqrt(aspect),r*aspect)
 const t=Math.max(1,neck/(aspect*r))
 const lip=t>1?.81-.67*smooth((t-1)/1.54):0
 ctx.beginPath()
 ctx.moveTo(-lip,-t)
 ctx.bezierCurveTo(-lip,-.82*t,-1,-.63,-1,.05)
 ctx.bezierCurveTo(-1,1.37,1,1.37,1,.05)
 ctx.bezierCurveTo(1,-.63,lip,-.82*t,lip,-t)
 ctx.closePath()
 const water=ctx.createLinearGradient(.28,-t,-.2,1.)
 water.addColorStop(0,'#fffefbc9')
 water.addColorStop(.18,'#7548055e')
 water.addColorStop(.46,'#202e2052')
 water.addColorStop(.62,'#fff6c220')
 water.addColorStop(.81,'#fffffff2')
 water.addColorStop(1,'#6029058e')
 ctx.fillStyle=water
 ctx.fill()
 ctx.lineWidth=.128
 ctx.strokeStyle='#6a43088c'
 ctx.stroke()
 ctx.clip()
 const edge=ctx.createRadialGradient(-.18,-.14,.26,0,0,1.02)
 edge.addColorStop(0,'#fff0')
 edge.addColorStop(.54,'#fff0')
 edge.addColorStop(.8,'#32180292')
 edge.addColorStop(1,'#fffffff5')
 ctx.fillStyle=edge
 ctx.fillRect(-1,-1,2,2)
 oval(ctx,-.42,-.4,.34,.147,'#fffffff5',-.81)
 oval(ctx,.55,-.05,.086,.26,'#fffde7c9',-.16)
 ctx.lineWidth=.135
 ctx.beginPath();ctx.arc(0,.02,.72,.52,2.04)
 ctx.strokeStyle='#fff';ctx.stroke()
 ctx.restore()
}
function landing(ctx,r,t,seed,impact){
 const spread=1-Math.exp(-8*t)
 const size=r*(.98+3.11*spread)*(1+.048*Math.sin(26*t+seed)*Math.exp(-4.9*t))
 const fade=1-smooth((t-.24)/.94)
 ctx.save()
 ctx.globalAlpha=fade
 oval(ctx,1,1.46,size*1.16,size*.185,'#57350a35')
 const g=ctx.createLinearGradient(0,-size*.17,0,size*.19)
 g.addColorStop(0,'#703109a1')
 g.addColorStop(.36,'#fffffaca')
 g.addColorStop(.52,'#fff7bb36')
 g.addColorStop(1,'#fffdebcc')
 // The disturbed contact line spreads at different speeds as it pins.
 ctx.fillStyle=g
 ctx.beginPath()
 for(let i=0;i<=42;i++){
   const a=i*tau/42
   const rim=size*(1+.085*Math.sin(3*a+seed)+.042*Math.cos(5*a+seed-2*t)+.033*Math.sin(8*a+seed))
   ctx.lineTo(rim*Math.cos(a),.183*rim*Math.sin(a))
 }
 ctx.fill()
 oval(ctx,-.4*size,.089*size,.25*size,.022*size,'#fffdf1e8',-.07)
 oval(ctx,.56*size,-.09*size,.115*size,.023*size,'#fff',.13)
 for(let j=0;j<2;j++){
   const a=sat((t-.075*j)/.55)
   if(!a||a>=1)continue
   const wave=(.35+1.21*Math.sqrt(a))*size
   ctx.globalAlpha=fade*(1-a)
   ctx.lineWidth=1.12
   ctx.beginPath();ctx.ellipse(0,.72,wave,.195*wave,0,0,tau)
   ctx.strokeStyle='#50290a8f';ctx.stroke()
   ctx.beginPath();ctx.ellipse(0,0,wave,.195*wave,0,.33,2.76)
   ctx.strokeStyle='#fff';ctx.stroke()
 }
 ctx.globalAlpha=fade
 if(t<.12)bead(ctx,0,-r*(1-t/.12)*.37,r*(1+2.1*t),.45+.23*(1-t/.12))
 for(let i=0;i<7;i++){
   const a=seed+2.4*i
   const speed=(1.79+.64*Math.sin(a*2.6))*impact
   const up=t*(speed-7.48*t)
   if(up<=0)continue
   const dx=r*t*(10+6*Math.cos(a))*(i%2?1:-1)
   bead(ctx,dx,-r*up*6.7,r*(.17+.133*Math.cos(a)**2)*sat(up*28),1.22)
 }
 ctx.restore()
}

export function buttonDrips(dialog,reduce){
 const drops=[],free=[]
 let frame=0,serial=0
 function remove(i){
   const [d]=drops.splice(i,1)
   d.c.remove()
   free.push({c:d.c,ctx:d.ctx})
 }
 function stop(){
   cancelAnimationFrame(frame)
   frame=0
   while(drops.length)remove(drops.length-1)
 }
 function allow(b){
   return b.isConnected&&!b.disabled&&!reduce.matches&&!document.hidden&&(!dialog.open||dialog.contains(b))
 }
 // Retract unfinished beads into the rim. Detached drops finish their
 // free fall and splash even if the pointer moves to a different button.
 function withdraw(b){
   const now=performance.now()
   for(let i=drops.length-1;i>=0;i--){
     const d=drops[i]
     if(d.b!==b||!d.pinned||d.returnAt!=null)continue
     if(d.x==null)remove(i)
     else d.returnAt=now
   }
 }
 function spill(b,u){
   if(!allow(b)||drops.length>=12)return false
   const r=b.getBoundingClientRect()
   if(r.width<12||r.height<10||r.bottom<0||r.bottom>innerHeight-13)return false
   const id=++serial
   const round=r.width/r.height<1.5
   u=Math.min(round?.74:.93,Math.max(round?.26:.07,u))
   const high=r.bottom<innerHeight*.38
   const room=Math.max(12,innerHeight-r.bottom-6)
   const size=Math.min(9,room*.246,r.height*.142)*(.96+.084*Math.sin(id))
   const add=(x,rad,delay)=>{
     const obj=free.pop()||tile()
     const host=dialog.contains(b)?dialog:document.body
     obj.ctx.clearRect(-width/2,-height/2,width,height)
     host.append(obj.c)
     const grow=.39+.052*Math.sin(id)
     drops.push({...obj,b,u:x,r:rad,grow,start:performance.now()+delay,seed:id*2.76+delay,
       pinned:true,high})
   }
   add(u,size,0)
   if(!round&&r.width>100&&drops.length<14)add(u>.52?u-.31:u+.31,size*.69,204)
   if(!frame)frame=requestAnimationFrame(draw)
   return true
 }
 function draw(now){
   frame=0
   const boxes=new Map()
   // Read layout before positioning the tiles. After detachment, each
   // particle has its own velocity and no longer follows the control.
   for(const d of drops)if(d.pinned&&!boxes.has(d.b))boxes.set(d.b,d.b.getBoundingClientRect())
   for(let i=drops.length-1;i>=0;i--){
     const d=drops[i]
     const age=d.returnAt==null?(now-d.start)*.001:
       Math.min(d.grow-.001,(d.returnAt-d.start)*.001)*(1-smooth((now-d.returnAt)/120))
     if(d.returnAt!=null&&age<=0){remove(i);continue}
     if(!allow(d.b)){remove(i);continue}
     if(age<0)continue
     const {ctx,c,seed,r}=d
     if(d.pinned){
       const box=boxes.get(d.b)
       if(box.width<1||box.bottom<0||box.bottom>=innerHeight-9){remove(i);continue}
       const R=box.height*.5
       const dx=Math.max(0,R-box.width*Math.min(d.u,1-d.u))
       d.x=box.left+box.width*d.u
       d.y=box.bottom-R+Math.sqrt(Math.max(0,R*R-dx*dx))-1.3
       d.floor=Math.min(innerHeight-7,Math.max(d.y+4*r,innerHeight*(d.high?.984:.967)))
       d.drop=Math.min(2.7*r,.46*(d.floor-d.y))
       d.gravity=innerHeight*3.62
       d.speed=1.04*r*7
       const dist=d.floor-d.y-d.drop-r
       d.air=(Math.sqrt(d.speed*d.speed+2*d.gravity*Math.max(0,dist))-d.speed)/d.gravity
       if(age>=d.grow)d.pinned=false
     }
     const t=age-d.grow
     const impact=t-d.air
     if(impact>1.18){remove(i);continue}
     const flight=Math.min(d.air,Math.max(0,t))
     const x=d.x+flight*r*1.92*Math.sin(seed)
     const y=d.y+d.drop+flight*(d.speed+.5*d.gravity*flight)
     const origin=impact>=0?d.floor:y
     c.style.transform='translate3d('+(x-width*.5)+'px,'+(origin-height*.5)+'px,0)'
     ctx.clearRect(-width/2,-height/2,width,height)
     if(t<0){
       const a=sat(age/d.grow)
       const neck=d.drop*(.15+.44*smooth(a)+.41*smooth((a-.69)/.31))
       const radius=r*(.11+.89*Math.sqrt(a))
       bead(ctx,0,neck-d.drop,radius,1+.21*a,neck+.96)
     }else if(impact<0){
       const stretch=1+.42*Math.exp(-t*10)*Math.cos(32*t)+.26*flight
       bead(ctx,0,0,r,stretch)
       if(t<.127)bead(ctx,d.x-x,d.y-y+1.2,r*.39*(1-t/.127),1.32)
       if(t>.041&&t<.29)bead(ctx,1.2,-r*(1.87+7*t),r*.26*(1-t/.29),1.38)
       if(d.floor-y<44){
         ctx.globalAlpha=1-(d.floor-y)/44
         oval(ctx,0,d.floor-y,r*1.34,r*.23,'#53250459')
         ctx.globalAlpha=1
       }
     }else landing(ctx,r,impact,seed,Math.min(1.27,.89+d.air))
   }
   if(drops.length)frame=requestAnimationFrame(draw)
 }
 window.addEventListener('resize',stop)
 window.addEventListener('scroll',stop,{passive:true})
 dialog.addEventListener('scroll',stop,{passive:true})
 return {spill,withdraw,stop}
}
