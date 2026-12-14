// Small, independent free surfaces inside the controls. The cosine basis
// imposes reflecting walls. Omitting mode zero preserves the water volume.
const pi=Math.PI
const sat=v=>Math.min(1,Math.max(0,v))
const bell=x=>1/(1+x*x)
const N=14
export function waterLens(canvas,phase){
 const ctx=canvas.getContext('2d')
 if(!ctx)return
 let w,h,scale,buffer,line,field,frame=0,last=0,pressedAt=0,rebound=null
 let flowing=false,active=false
 const modes=Array.from({length:N},(_,i)=>({k:(i+1)*pi,q:0,v:0}))
 const bubbles=[]
 function resize(width,height){
   if(!width||!height)return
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
   active=false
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
 function press(x,y){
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
   const count=w/h>2?12:6
   for(let i=0;i<count;i++){
     const size=.009+.047*Math.random()**2
     bubbles.push({x:.08+.84*sat(x+(Math.random()-.5)*Math.min(.8,1.3*h/w)),
       y:.93+.04*Math.random(),r:size,age:-Math.random()*.2,drift:Math.random()*6.28})
   }
   if(bubbles.length>28)bubbles.splice(0,bubbles.length-28)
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
   let moving=false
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
   const amplitude=flowing?(.052+.024*sat((w/h-1)/2)):0
   // Capillary rise follows the curved contact line at the ends of the lens.
   for(let i=0;i<w;i++){
     const edge=Math.min(i,w-1-i)/h
     const wall=.184*Math.exp(-edge*7.6)
     const limit=field[i]>0?.164:.36
     const slosh=limit*Math.tanh(field[i]/limit)
     const angle=2*pi*(i+.5)/w
     const a=angle*cycles+travel
     const wave=amplitude*(Math.sin(a)+.16*Math.cos(2*a)+.22*Math.sin(angle+counter))
     line[i]=h*(.796-wall+slosh+wave)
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
       const light=rim+rear+surface*(.09+.21*spec)+face*(
         .03+.045*key+focus*softer*.57+pool*(.08+.41*spec))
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
     b.x=sat(b.x+dt*(.064*Math.sin(16*b.age+b.drift)+field[x]*.38)*h/w)
     const size=b.r*h
     const gap=b.y*h-line[x]
     if(gap<0||b.age>1.25){bubbles.splice(i,1);continue}
     bead(x,b.y*h,size*sat(b.age*16)*sat(gap/size),1)
   }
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
 return {resize,stir,press,release,flow}
}
const smallBeads=[[.28,.032,.824],[.36,.016,.879],[.629,.012,.849],[.694,.023,.81]]
const beads=[[.102,.042,.826],[.119,.014,.876],[.142,.01,.805],[.18,.019,.9],
 [.342,.01,.831],[.366,.022,.837],[.633,.014,.892],[.695,.039,.851],
 [.712,.01,.817],[.722,.018,.872],[.806,.012,.816],[.895,.021,.801]]
