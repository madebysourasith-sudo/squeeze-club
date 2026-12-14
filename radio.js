// Original eight-bar synth loops. Time the voices on the audio clock so
// scrolling and rendering the product never set the tempo.
const tracks=[
 {name:'Yuzu Disco',bpm:116,roots:[50,55,52,57],third:[3,4,3,3],lead:[14,19,21,26,24,21,19,16],sync:[0,3,6,8,11,14]},
 {name:'Peach Slow Jam',bpm:84,roots:[48,45,41,43],third:[4,3,4,4],lead:[16,19,23,19,14,12,9,14],sync:[0,5,7,11,14]},
 {name:'Lime Shuffle',bpm:132,roots:[45,50,53,52],third:[3,3,4,3],lead:[24,19,22,17,15,19,12,10],sync:[0,2,5,8,10,13,15]}
]
const hz=n=>440*2**((n-69)/12)
export function radioPlayer(labels){
 const section=document.getElementById('radio'),play=section.querySelector('#listen')
 const mascot=section.querySelector('.mascot')
 mascot.style.backgroundImage='url('+labels.src+')'
 for(let j=0;j<49;j++){
   const bar=document.createElement('i')
   bar.style.setProperty('--level',.17+.81*Math.abs(Math.sin(j*.89)*Math.cos(j*.33)))
   bar.style.setProperty('--offset',-j*.083+'s')
   section.querySelector('.levels').append(bar)
 }
 let audio,noise,bus,timer,step=0,next,index=0
 function tone(at,freq,len,vol,type='sine',end){
   const voice=audio.createOscillator(),amp=audio.createGain()
   voice.type=type
   voice.frequency.setValueAtTime(freq,at)
   if(end)voice.frequency.exponentialRampToValueAtTime(end,at+.09)
   amp.gain.setValueAtTime(0,at)
   amp.gain.linearRampToValueAtTime(vol,at+.009)
   amp.gain.exponentialRampToValueAtTime(.0001,at+len)
   voice.connect(amp).connect(bus)
   voice.start(at);voice.stop(at+len+.01)
 }
 function tap(at,snare){
   const voice=audio.createBufferSource(),filter=audio.createBiquadFilter(),amp=audio.createGain()
   voice.buffer=noise
   filter.type='highpass';filter.frequency.value=snare?1350:6800
   amp.gain.setValueAtTime(snare?.135:.075,at)
   amp.gain.exponentialRampToValueAtTime(.0001,at+(snare?.17:.075))
   voice.connect(filter).connect(amp).connect(bus)
   voice.start(at)
 }
 function schedule(){
   const {roots,lead,bpm,sync,third}=tracks[index],unit=15/bpm
   if(next<audio.currentTime)next=audio.currentTime+.02
   while(next<audio.currentTime+.18){
     const k=step%16,bar=Math.floor(step/16),root=roots[bar%4]
     const at=next+(k%2?unit*[.05,.13,.19][index]:0)
     if(k%4===0&&(index!==1||k%8===0))tone(at,150,.32,.42,'sine',44)
     if(k%2===0||k===15)tap(at,k%8===4)
     if(sync.includes(k))tone(at,hz(root-12+(k===14?7:0)),unit*3,.21,'triangle')
     if(k===2||k===10){
       for(const n of [0,third[bar%4],7])tone(at,hz(root+12+n),unit*4,.048)
     }
     if(sync.includes(k)&&k!==0){
       const note=hz(roots[0]+lead[(sync.indexOf(k)+bar*3)%lead.length])
       tone(at,note,unit*3.2,.093,'triangle')
       tone(at+unit*3,note,unit*2,.023)
     }
     step=(step+1)%128
     next+=unit
   }
 }
 function state(playing){
   section.classList.toggle('on-air',playing)
   play.setAttribute('aria-label',playing?'Pause':'Play')
 }
 function stop(){
   if(!bus)return
   clearInterval(timer)
   bus.gain.setTargetAtTime(0,audio.currentTime,.016)
   const last=bus
   setTimeout(()=>last.disconnect(),130)
   bus=null
   state(false)
 }
 function start(){
   bus=audio.createGain()
   bus.gain.value=.65
   bus.connect(audio.destination)
   next=audio.currentTime+.04
   schedule()
   timer=setInterval(schedule,55)
   state(true)
 }
 play.onclick=()=>{
   if(bus)return stop()
   const status=section.querySelector('#sound-status')
   function unavailable(){
     stop()
     status.className=''
     status.textContent='Audio unavailable. Check your browser’s sound settings.'
   }
   try{
     if(!audio){
       audio=new AudioContext()
       noise=audio.createBuffer(1,Math.floor(audio.sampleRate*.18),audio.sampleRate)
       const data=noise.getChannelData(0)
       for(let i=0;i<data.length;i++)data[i]=2*Math.random()-1
     }
     status.textContent=''
     audio.resume().catch(unavailable)
     start()
   }catch{unavailable()}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 window.addEventListener('pagehide',stop)
 function track(i){
   const active=!!bus
   stop()
   index=i;step=0
   const {name,bpm}=tracks[i]
   section.querySelector('#tune').textContent='0'+(i+1)+' / '+name
   section.querySelector('#tempo').textContent=bpm+' BPM'
   section.style.setProperty('--beat',30/bpm+'s')
   mascot.style.setProperty('--pos',i*50+'%')
   if(active)start()
 }
 return {stop,track}
}
