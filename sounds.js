// Synthesised cues. All timing is relative to the audio clock, including
// the separate impact and decaying metallic overtones of the pull tab.
export function soundBank(ctx,output){
 const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
 const samples=noise.getChannelData(0)
 let seed=31415
 for(let i=0;i<samples.length;i++){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0
   samples[i]=seed/2147483648-1
 }
 function cue(kind,at=ctx.currentTime){
   function tone(delay,start,end,len,level,type='sine'){
     const t=at+delay
     const gain=ctx.createGain()
     const hiss=type==='hiss'
     const src=hiss?ctx.createBufferSource():ctx.createOscillator()
     const filter=hiss?ctx.createBiquadFilter():src
     if(hiss){
       src.buffer=noise
       filter.type='bandpass'
       filter.Q.value=.78
       src.connect(filter)
     }else src.type=type
     filter.frequency.setValueAtTime(start,t)
     filter.frequency.exponentialRampToValueAtTime(end,t+len)
     filter.connect(gain).connect(output)
     gain.gain.setValueAtTime(.00001,t)
     gain.gain.linearRampToValueAtTime(level,t+Math.min(.009,len*.15))
     gain.gain.exponentialRampToValueAtTime(.00001,t+len)
     src.start(t);src.stop(t+len+.01)
   }
   if(kind==='pop'||kind==='uncork'){
     if(kind==='uncork'){
       // Pressure release followed by isolated splats on the glass.
       tone(.041,158,44,.45,.17)
       tone(.067,4100,1180,.69,.137,'hiss')
       tone(.466,2360,390,1.54,.26,'hiss')
       for(const [delay,hz] of [[.323,520],[.491,840],[.64,420],[.94,667],[1.13,352],[1.37,491]]){
         tone(delay+.42,hz,hz*2.23,.104,.070)
         tone(delay+.42,4300,960,.127,.095,'hiss')
       }
     }
     tone(0,2650,1100,.063,.19,'triangle')
     tone(.024,5660,3210,.18,.052)
     tone(.046,280,62,.34,.32)
     tone(.051,8200,1050,1.42,.32,'hiss')
     for(let j=0;j<17;j++){
       const f=510+j*37+(j*149)%380
       tone(.08+j*.046+(j%3)*.011,f,f*2.2,.063,.053*(1-j/19))
     }
   }else if(kind==='cheers'){
     for(const base of [880,1318.5,1760]){
       const delay=(base-880)*.000095
       tone(delay,base,base*.994,1.3,.12)
       tone(delay,base*2.71,base*2.64,.53,.052)
       tone(delay,5900,1700,.16,.17,'hiss')
     }
     tone(.14,6600,2300,1.62,.115,'hiss')
   }else if(kind==='swoosh'){
     tone(0,580,3480,.52,.1,'hiss')
     tone(.065,1200,220,.7,.15,'hiss')
   }else if(kind==='box'){
     for(let j=0;j<3;j++){
       tone(.054*j,225+j*37,78,.17,.22)
       tone(.054*j,1370+j*128,1220,.23,.044,'triangle')
     }
   }else if(kind==='add'){
     for(const [j,n] of [523,659,784].entries())tone(.06*j,n,n*1.01,.42,.125)
   }else if(kind==='tick'){
     tone(0,485,1180,.084,.054)
   }else{
     const f=kind==='down'?400:620
     tone(0,f,f*1.9,.123,.165)
     tone(.025,1790,3300,.086,.036,'hiss')
   }
 }
 return cue
}

let enabled=false,ctx,master,play
export function effect(name){
 if(enabled&&!document.hidden&&ctx.state==='running')play(name)
}
export function soundSwitch(){
 const btn=document.querySelector('#sfx')
 const label=btn.querySelector('span')
 function render(){
   btn.setAttribute('aria-pressed',enabled)
   label.textContent=enabled?'FX on':'FX off'
   btn.title=enabled?'Mute sound effects':'Enable sound effects'
 }
 btn.onclick=async()=>{
   try{
     if(enabled){
       enabled=false
       master.gain.cancelScheduledValues(0)
       master.gain.value=0
       master.disconnect()
       ctx.close().catch(()=>{})
       ctx=master=play=null
       render()
       return
     }
     if(!ctx){
       ctx=new AudioContext()
       master=ctx.createGain()
       master.connect(ctx.destination)
       play=soundBank(ctx,master)
     }
     enabled=true
     master.gain.value=.47
     render()
     await ctx.resume()
     effect('bubble')
   }catch{
     enabled=false
     render()
     btn.disabled=true
     btn.title=btn.ariaLabel='Sound effects unavailable'
   }
 }
 document.addEventListener('visibilitychange',()=>{
   if(ctx&&enabled)master.gain.setTargetAtTime(document.hidden?0:.47,ctx.currentTime,.01)
 })
 return btn
}
