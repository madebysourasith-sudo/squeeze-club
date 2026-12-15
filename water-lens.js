// Small, independent free surfaces inside the controls. The cosine basis
// imposes reflecting walls. Omitting mode zero preserves the water volume.
const pi=Math.PI
const sat=v=>Math.min(1,Math.max(0,v))
const bell=x=>1/(1+x*x)
const N=14
export function waterLens(canvas,phase,hero=false,spill){
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 let w,h,scale,buffer,line,field,frame=0,last=0,pressedAt=0,rebound=null
 let flowing=false,active=false,inside=false
 let restWave=1
 let energy=0,tilt=0,velocity=0,pulse=0,source=.5
 let nextSpill=0,lastStir=0
 const modes=Array.from({length:N},(_,i)=>({k:(i+1)*pi,q:0,v:0}))
 const bubbles=[]
 function resize(width,height){
   if(!width||!height)return
   restWave=parseFloat(getComputedStyle(canvas).getPropertyValue('--rest-wave'))||1
   const d=Math.min(2.5,Math.max(devicePixelRatio,1.75),960/width,192/height)
   w=canvas.width=Math.max(2,Math.round(width*d))
   h=canvas.height=Math.max(2,Math.round(height*d))
   scale=h/height
   buffer=ctx.createImageData(w,h)
   line=new Float32Array(w)
   field=new Float32Array(w)
   for(const m of modes){
     const wave=m.k*h/w
     // Gravity and surface tension restore the slope. Short waves dissipate first.
     m.omega=Math.sqrt((288*wave+5*wave**3)*Math.tanh(.34*wave))
     m.drag=2.75+.23*wave*wave
     m.shape=Float32Array.from(line,(_,i)=>Math.cos(m.k*(i+.5)/w))
   }
   reset()
 }
 function reset(){
   cancelAnimationFrame(frame)
   last=frame=0
   rebound=null
   bubbles.length=0
   for(const m of modes)m.q=m.v=0
   active=inside=false
   tilt=energy=velocity=impulse=0
   if(w)paint(0,performance.now())
   if(flowing&&w)frame=requestAnimationFrame(tick)
 }
 function flow(enabled){
   if(enabled===flowing)return
   flowing=enabled
   reset()
 }
 function stir(x,power){
   if(!w||!flowing)return
   active=true
   // Project a localized pressure impulse onto the natural modes.
   let sum=0
   const spread=Math.min(.15,.106*h/w)
   for(const m of modes){
     m.impulse=Math.cos(m.k*x)*Math.exp(-.5*(m.k*spread)**2)
     sum+=Math.abs(m.impulse)
   }
   for(const m of modes){
     const speed=m.omega*.28
     m.v=Math.max(-speed,Math.min(speed,m.v+m.omega*m.impulse*power/sum))
   }
   if(!frame)frame=requestAnimationFrame(tick)
 }
 // A lateral impulse excites the fundamental rocking mode. The
 // smaller waves propagate separately and reflect at the ends.
 function slosh(x,strength,direction){
   if(!w||!flowing)return
   energy=Math.min(1,energy+strength)
   source=x
   velocity=Math.max(-9,Math.min(9,velocity+direction*strength*7.5))
   impulse=Math.max(impulse,strength)
   stir(x,.46*strength)
 }
 function aerate(x,count){
   for(let i=0;i<count;i++){
     const size=.01+.041*Math.random()**2
     bubbles.push({x:.055+.89*sat(x+(Math.random()-.5)*Math.min(.87,1.62*h/w)),
       y:.955+.042*Math.random(),r:size,age:-Math.random()*.21,drift:Math.random()*6.28})
   }
   if(bubbles.length>28)bubbles.splice(0,bubbles.length-28)
 }
 function hover(x,on){
   inside=on&&flowing
   if(!inside)return
   pulse=0
   // The first wave travels across the button before any water escapes.
   nextSpill=performance.now()+180
   slosh(x,1,x<.5?1:-1)
   aerate(x,w/h>2?13:7)
 }
 function swipe(x,dx){
   const now=performance.now()
   source=x
   if(!inside||Math.abs(dx)<.003||now-lastStir<14)return
   lastStir=now
   slosh(x,Math.min(.61,Math.abs(dx)*2.1),Math.sign(dx))
 }
 function press(x,y){
   slosh(x,.88,x<.5?1:-1)
   impulse=1
   rebound=null
   pressedAt=performance.now()
   stir(x,.48+.17*y)
 }
 function release(x,commit){
   if(!commit||!w||!flowing)return reset()
   active=true
   // Even a very short tap has time to displace the surface before recoil.
   rebound={x,at:pressedAt+88}
   if(!frame)frame=requestAnimationFrame(tick)
   aerate(x,w/h>2?12:6)
 }
 function tick(now){
   if(!canvas.isConnected||document.hidden)return flow(false)
   // Sample the slow swell at 30 Hz. A touch switches to every display frame.
   if(!active&&last&&now-last<32){
     frame=requestAnimationFrame(tick)
     return
   }
   const dt=last?Math.min(.06,(now-last)*.001):1/60
   last=now
   if(rebound&&now>=rebound.at){
     stir(rebound.x,-.5)
     rebound=null
   }
   if(inside){
     // Only a live hover can release water. Keep later drops in time
     // with every other swell, without queuing timers after pointer exit.
     if(now>=nextSpill){
       spill(source)
       nextSpill=now+1460
     }
     pulse+=dt
     if(pulse>=.73){
       pulse-=.73
       aerate(source,3)
       slosh(source,.32,tilt>0?-1:1)
     }
   }
   // Damped pendulum. Keep the liquid moving under a stationary cursor
   // and let the glass settle naturally when the pointer leaves.
   const steps=Math.max(1,Math.ceil(dt/.009))
   const freq=14+3*Math.min(1,h/w)
   for(let j=0;j<steps;j++){
     velocity-=dt/steps*(freq*freq*tilt+6.1*velocity)
     tilt+=dt/steps*velocity
   }
   energy*=Math.exp(-dt*2.22)
   if(inside)energy=Math.max(energy,.46)
   let moving=inside||energy>.003||Math.abs(tilt)>.001||Math.abs(velocity)>.025
   if(active)for(const m of modes){
     const c=Math.cos(m.omega*dt),s=Math.sin(m.omega*dt),decay=Math.exp(-m.drag*dt)
     const a=m.q,b=m.v/m.omega
     m.q=(a*c+b*s)*decay
     m.v=(b*c-a*s)*decay*m.omega
     if(Math.abs(a)+Math.abs(b)>.0008)moving=true
   }
   if(active&&!moving&&!bubbles.length&&!rebound){
     active=false
     for(const m of modes)m.q=m.v=0
   }
   paint(dt,now)
   frame=requestAnimationFrame(tick)
 }
 function paint(dt,now){
   field.fill(0)
   for(const {q,shape} of modes){
     if(Math.abs(q)>.00001)for(let i=0;i<w;i++)field[i]+=q*shape[i]
   }
   const pixels=buffer.data
   pixels.fill(0)
   // One long travelling wave with a slight crest and a softer return.
   // Whole cycles keep the mean water level constant as the phase advances.
   const t=now*.001
   const travel=phase-t*2.62+.16*Math.sin(t*1.21+phase)
   const counter=t*1.76+phase*2
   const cycles=w/h>3?2:1
   // Ease from a quiet surface to the full swell as the pointer stirs it.
   const swell=restWave+(1-restWave)*sat(energy*2.2)
   const amplitude=flowing?(.052+.024*sat((w/h-1)/2))*swell:0
   // Capillary rise follows the curved contact line at the ends of the lens.
   for(let i=0;i<w;i++){
     const edge=Math.min(i,w-1-i)/h
     const wall=.184*Math.exp(-edge*7.6)
     const u=(i+.5)/w
     const drive=tilt*Math.cos(pi*u)+energy*(.107*Math.sin(2*pi*u-t*10.4+phase)+.053*Math.cos(4*pi*u+14.2*t))
     const forced=field[i]+drive
     const limit=forced>0?.161+.096*energy:.438
     const slosh=limit*Math.tanh(forced/limit)
     const angle=2*pi*(i+.5)/w
     const a=angle*cycles+travel
     const wave=amplitude*(Math.sin(a)+.16*Math.cos(2*a)+.22*Math.sin(angle+counter))
     line[i]=h*(.796-.126*energy-wall+slosh+wave)
   }
   for(let i=0;i<w;i++){
     const u=i/w,left=line[Math.max(0,i-1)],right=line[Math.min(w-1,i+1)]
     const top=line[i],slope=(right-left)*.5
     const curvature=(left+right-2*top)*h
     const edge=Math.min(i,w-1-i)/h
     const depth=sat(edge*2.7)
     // A secondary contour is the rear edge of the water, seen through the lens.
     const back=top-h*depth*(.038+.015*Math.sin(5*u)+.032*Math.tanh(slope))
     const ray=2*Math.atan(slope)+1.21*(u-.5)
     const spec=bell((ray+.28)*11)+.92*bell((ray-.36)*18)+.4*bell((ray+.93)*7)
     // Refract a broad strip light at the water-air boundary (n = 1.333).
     const normal=Math.atan(slope)
     const refracted=normal-Math.asin(Math.sin(normal-.39)/1.333)
     const focus=sat(.26/Math.max(.14,Math.abs(1+.14*curvature)))
     const band=top+h*(.082+.036*Math.sin(6*u)+.19*refracted)
     const heel=h*(.93-.10*Math.exp(-edge*5)+.024*Math.sin(u*11+ray*3))
     const key=.42+.58*bell((u-.64)*5)
     for(let j=Math.max(0,Math.floor(back-3*scale));j<h;j++){
       const a=(j-top)/scale,b=(j-back)/scale
       const face=sat(.5+a),surface=sat(.5+b)*(1-face)
       const softer=bell((j-band)/(.05*h))
       const pool=bell((j-heel)/(.023*h))
       const rim=bell(a*1.8)*(.22+.77*spec)
       const rear=bell(b*1.7)*(.11+.28*key)
       const shadow=.31*bell((a-1.22)*1.18)+.17*bell((b+.94)*1.48)
       const light=rim+rear+surface*(.09+.21*spec+.18*energy)+face*(
         .03+.045*key+.045*energy+focus*softer*(.57+.24*energy)+pool*(.08+.41*spec))
       const off=4*(i+j*w),alpha=sat(light+shadow)
       if(alpha<.01)continue
       const white=sat(light/alpha),glow=sat((light-.23)*2)
       pixels[off]=white*(193+62*glow)
       pixels[off+1]=25+white*229
       pixels[off+2]=29+white*224
       pixels[off+3]=255*alpha
     }
   }
   ctx.putImageData(buffer,0,0)
   if(flowing)runoff(dt)
   // Tiny airborne beads crest inside the glass on strong reversals.
   // They land on the current surface and stay clipped by the button.
   if(energy>.32){
     for(let i=0;i<8;i++){
       const f=(t*2.3+phase+i*.382)%1
       const u=sat(source+(Math.sin(6.89*i+phase)*.62+(f-.5)*.28)*h/w)
       const x=u*(w-1)
       const height=(.066+.166*Math.cos(1.34*i)**2)*h
       const lift=4*f*(1-f)*height*energy
       bead(x,line[Math.round(x)]-lift,h*(.013+.018*(i%3)/2)*sat(lift/(.078*h)),sat((energy-.32)*2.48))
     }
   }
   // Pin a few small gas cells to the inner wall. Free bubbles accelerate
   // upwards, drift with the wave, then collapse at the moving surface.
   for(const [x,r,y] of w/h<1.7?smallBeads:beads){
     const i=Math.round(x*(w-1))
     const radius=r*h
     bead(i,Math.max(line[i]+radius,h*y),radius,.84)
   }
   for(let i=bubbles.length-1;i>=0;i--){
     const b=bubbles[i]
     b.age+=dt
     if(b.age<0)continue
     b.y-=dt*(.32+12*b.r)*Math.min(1,b.age*9)
     const x=Math.round(b.x*(w-1))
     b.x=sat(b.x+dt*(.064*Math.sin(16*b.age+b.drift)+field[x]*.38+tilt*.77)*h/w)
     const size=b.r*h
     const gap=b.y*h-line[x]
     if(gap<0||b.age>1.25){bubbles.splice(i,1);continue}
     bead(x,b.y*h,size*sat(b.age*16)*sat(gap/size),1)
   }
 }
 // Condensation gathers on the glass, tears free, and excites the water
 // at the actual wave height. Keep the center of the label clear.
 let elapsed=0,impulse=0
 function runoff(dt){
   elapsed+=dt*(1+impulse*1.9)
   impulse*=Math.exp(-dt*3.4)
   if(hero){
     glassRunoff()
     return
   }
   const wide=w/h>2.1
   const lanes=wide?[.103,.69,.28,.806,.5]:[.26,.72]
   for(let i=0;i<lanes.length;i++){
     const period=3.1+(i*1.19)%1.85
     const f=(elapsed/period+i*.382+.07+phase*.081)%1
     const big=i<2
     const u=lanes[i]+Math.sin(phase+f*4.6+i*3)*.026*h/w
     const x=u*w
     const a=sat((f-.27)/.54)
     const r=h*(big?.072:.041)*Math.min(1,.3+f*2)*sat((1-f)*5)
     const bottom=line[Math.round(x)]
     const y=(.085+.1*f)*h+(a*a*a)*(bottom-.09*h)
     if(r<1)continue
     const stretch=1+.69*a*a*sat((.86-f)*14)
     ctx.save()
     ctx.translate(x,y)
     ctx.scale(1,stretch)
     ctx.fillStyle='#00161040'
     ctx.beginPath();ctx.ellipse(r*.25,r*.3,r,r*1.08,0,0,2*pi);ctx.fill()
     bead(0,0,r,big?.94:.75)
     ctx.restore()
     if(a>.14&&f<.9){
       for(let j=1;j<=3;j++)bead(x-j*.12*r,y-r*(stretch+.64*j),r*(.52-.1*j),.65)
     }
     if(f>=.81&&f-dt*(1+impulse*1.9)/period<.81){
       stir(u,big?.088:.043)
     }
   }
 }
 // Stagger the contact lines. Leave the broadest streams near the
 // padding so the type and centre icons stay easy to read.
 const shop=[.064,.135,.205,.307,.368,.463,.55,.612,.702,.785,.864,.957]
 const cart=[.107,.218,.34,.496,.61,.731,.90]
 const round=[.164,.319,.583,.747,.844]
 const contact=new Float64Array(shop.length).fill(-1)
 function glassRunoff(){
   const lanes=w/h>3.8?shop:w/h>1.65?cart:round
   for(let i=0;i<lanes.length;i++){
     const u=lanes[i]
     const period=2.76+(i*1.19+phase*.16)%1.91
     const cycle=elapsed/period+i*.382+.16+phase*.081
     const f=cycle%1
     const edge=u<.17||u>.74
     const big=edge||i%3===0
     const size=big?(edge?.087:.067):.041
     const r=h*size*sat(f*6)**.5*(.86+.14*Math.sin(i*7.4+phase))
     if(r<.5)continue
     const a=sat((f-.19)/.74)
     const bend=Math.sin(i*7.4+phase+6*a)
     const x=w*u+h*.021*bend*a
     const dx=Math.max(0,h*.5-Math.min(x,w-x))
     const start=h*.56-Math.sqrt(Math.max(0,h*h*.25-dx*dx))+r
     const bottom=line[Math.round(x)]
     const progress=a*a*(1.57-.57*a)
     const y=start+progress*(h*.875-start)
     // Track the first contact per run, even if the wave recedes again.
     if(contact[i]<Math.floor(cycle)&&y+r>=bottom){
       contact[i]=cycle
       stir(x/w,big?.039:.018)
     }
     const merge=contact[i]<Math.floor(cycle)?1:sat(1-(cycle-contact[i])*period*5.8)
     const opacity=(edge?.98:big?.77:.67)*merge*sat((1-f)*9)
     if(opacity<.02)continue
     if(!big){bead(x,y,r,opacity);continue}
     const tail=Math.min((y-start)/r,3.3*a)
     drawStream(x,y,r,tail,bend,opacity)
     if(tail>1.35)bead(x+r*bend*.28,y-r*(1.56+tail),r*.28,opacity*sat(tail-1.35))
   }
 }
 function drawStream(x,y,r,tail,bend,alpha){
   ctx.save()
   ctx.translate(x,y)
   ctx.scale(r,r)
   ctx.globalAlpha=alpha
   const t=-1-tail,dx=bend*tail*.1
   ctx.beginPath()
   ctx.moveTo(dx,t)
   ctx.bezierCurveTo(dx-.64,t,-1,-.54,-1,0)
   ctx.bezierCurveTo(-1,1.51,1,1.51,1,0)
   ctx.bezierCurveTo(1,-.54,dx+.64,t,dx,t)
   const g=ctx.createLinearGradient(.14,t,-.18,1.1)
   g.addColorStop(0,'#ffffff75')
   g.addColorStop(.28,'#04242555')
   g.addColorStop(.64,'#011d17a6')
   g.addColorStop(.91,'#dbfffbc9')
   g.addColorStop(1,'#052023a8')
   ctx.fillStyle=g
   ctx.fill()
   ctx.lineWidth=.14
   ctx.strokeStyle='#ffffff99'
   ctx.stroke()
   ctx.fillStyle='#ffffff'
   ctx.beginPath()
   ctx.ellipse(-.46,-.46,.165,.34,.48,0,2*pi)
   ctx.fill()
   ctx.lineWidth=.18
   ctx.beginPath()
   ctx.arc(0,.06,.77,.16,1.73)
   ctx.strokeStyle='#fffffff2'
   ctx.stroke()
   ctx.restore()
 }
 function bead(x,y,r,alpha){
   if(r<.5)return
   const g=ctx.createRadialGradient(x-.18*r,y-.2*r,0,x,y,r)
   g.addColorStop(0,'#ffffff0d')
   g.addColorStop(.57,'#05231c56')
   g.addColorStop(.81,'#d9fffba6')
   g.addColorStop(1,'#02161b99')
   ctx.globalAlpha=alpha
   ctx.fillStyle=g
   ctx.beginPath();ctx.arc(x,y,r,0,2*pi);ctx.fill()
   ctx.fillStyle='#fff'
   ctx.beginPath();ctx.ellipse(x-r*.35,y-r*.49,r*.29,r*.16,-.56,0,2*pi);ctx.fill()
   ctx.strokeStyle='#eeffffd8'
   ctx.lineWidth=r*.18
   ctx.beginPath();ctx.arc(x,y,r*.74,.32,1.67);ctx.stroke()
   ctx.globalAlpha=1
 }
 return {resize,hover,swipe,press,release,flow}
}
const smallBeads=[[.28,.032,.824],[.36,.016,.879],[.629,.012,.849],[.694,.023,.81]]
const beads=[[.102,.042,.826],[.119,.014,.876],[.142,.01,.805],[.18,.019,.9],
 [.342,.01,.831],[.366,.022,.837],[.633,.014,.892],[.695,.039,.851],
 [.712,.01,.817],[.722,.018,.872],[.806,.012,.816],[.895,.021,.801]]
