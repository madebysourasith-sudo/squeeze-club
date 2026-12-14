import * as T from 'three'
import {geometry} from './studio.js'

const vertexShader=`
varying vec3 N,P;
void main(){
 N=normalMatrix*normal;
 P=position;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader=`
 varying vec3 P,N;
 uniform float light,spin;
 float beam(float x,float w){return exp(-x*x/(w*w));}
 void main(){
  vec3 n=normalize(N);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  vec3 color;
  #ifdef LACQUER
   float d=length(P.xy);
   float a=atan(P.y,P.x)-light;
   float cut=beam(d-.575,.008)+beam(d-.803,.007)+beam(d-.931,.003)+beam(d-.412,.004);
   float groove=d*544.+.62*sin(52.*d)+.29*sin(a+spin);
   float grooves=sin(groove)*.155+sin(2.*groove+.6)*.069+sin(173.*d)*.042;
   float reflectance=.18+.8*d*d;
   float soft=beam(sin(a-1.22),.215)+.75*beam(sin(a+.97),.17);
   float white=beam(sin(a-1.2),.078)+.74*beam(sin(a+.98),.056);
   float diff=abs(abs(a)-2.73);
   vec3 rainbow=vec3(beam(diff-.075,.064),.63*beam(diff-.018,.095),beam(diff,.112));
   color=vec3(.034,.032,.061)+(.05+.044*sin(7.*a+4.*d))*vec3(.85,.83,.91);
   color+=mix(vec3(1.,.94,.93),vec3(.98,.94,1.),d)*(.35*soft+.52*white)*(.32+reflectance)*.79;
   color+=rainbow*vec3(.62,.87,1.27)*reflectance*.73;
   color+=vec3(.45,.41,.39)*beam(sin(a-.21),.18)*reflectance;
   color*=1.+grooves-.54*cut;
   color+=.02*grain+.16*beam(d-.968,.003);
   color*=.62+.38*abs(n.z);
  #else
   vec3 r=reflect(vec3(0.,0.,-1.),n);
   vec2 delta=P.xy-vec2(.802,.895);
   float a=atan(delta.y,delta.x);
   float b=r.x*.92+r.y*.37+light;
   float v=.24+.13*r.y+.085*cos(14.*b)+.041*sin(28.*b);
   v+=.84*beam(b+.44,.16)+.87*beam(b-.65,.12)+.6*beam(b+.88,.052)+.47*beam(r.y-.75,.12)+.39*beam(r.y+.68,.088);
   v+=.3*beam(r.z-.97,.08)+.18*pow(1.-abs(n.z),2.);
   v+=grain*.046;
   #ifdef NICKEL
    v=mix(v,.51+.29*cos(2.*a-1.2)+.14*cos(4.*a)+.06*grain+.046*sin(length(delta)*1680.),smoothstep(.93,1.,n.z));
   #endif
   color=mix(vec3(1.,.84,.67),vec3(.9,.94,1.04),smoothstep(-.94,.21,r.y))*v;
   #ifdef RUBBER
    color=vec3(.025,.026,.052)+color*color*.16+.03*grain;
   #endif
   #ifdef RUBY
    color=vec3(.48,.004,.013)+v*vec3(.64,.03,.02)+.28*pow(max(0.,v),4.);
   #endif
  #endif
  gl_FragColor=vec4(color,1.);
 }`
function paper(image,i){
 const c=document.createElement('canvas')
 c.width=c.height=512
 const g=c.getContext('2d')
 g.translate(256,256)
 g.fillStyle=['#ffe500','#ffacc7','#82ffac'][i];g.fillRect(-256,-256,512,512)
 const w=image.width/3,h=image.height/2
 g.save();g.beginPath();g.ellipse(0,0,241,181,0,0,7);g.clip()
 g.drawImage(image,i*w,h,w,h,-230,-172,460,376)
 g.restore()
 // Preserve white gloves and ink while matching the paper to the centre crop.
 const bitmap=g.getImageData(0,0,512,512),pixels=bitmap.data
 for(let k=0;k<pixels.length;k+=4){
   if(i===0&&pixels[k+1]>207&&pixels[k+2]<56&&pixels[k]<249){
     pixels[k]=255;pixels[k+1]=229;pixels[k+2]=0
   }
 }
 g.putImageData(bitmap,0,0)
 function type(text,start,direction,angle,r){
   g.font='1000 40px Outfit, Arial Black, sans-serif'
   g.textAlign='center';g.fillStyle='#0a0805';g.strokeStyle=g.fillStyle;g.lineWidth=1.8
   Array.from(text).forEach((ch,k)=>{
      g.save();g.rotate(start+direction*(k-(text.length-1)/2)*angle)
      g.translate(0,-direction*r);g.strokeText(ch,0,0);g.fillText(ch,0,0);g.restore()
   })
 }
 type('SQUEEZE CLUB',0,1,.153,195)
 type('SIDE '+['A','B','C'][i],0,-1,.145,230)
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
// The shadow travels with the cartridge, just above the record surface.
function shade(){
 const c=document.createElement('canvas');c.width=c.height=512
 const ctx=c.getContext('2d')
 ctx.translate(160,280);ctx.scale(210,-210)
 ctx.shadowColor='black';ctx.shadowBlur=13;ctx.shadowOffsetX=11;ctx.shadowOffsetY=20
 ctx.beginPath();ctx.moveTo(.8,.9);ctx.bezierCurveTo(.7,.52,.32,.54,.39,.24)
 ctx.bezierCurveTo(.5,-.03,.32,-.18,.2,-.41)
 ctx.lineCap='round';ctx.lineWidth=.083;ctx.stroke()
 ctx.beginPath();ctx.arc(.802,.895,.218,0,7);ctx.fill()
 const m=new T.Mesh(new T.PlaneGeometry(512/210,512/210),new T.MeshBasicMaterial({
   map:new T.CanvasTexture(c),transparent:true,depthWrite:false,opacity:.85}))
 m.position.set(96/210,24/210,.061);m.renderOrder=-5
 return m
}
export function turntable(world,image){
 const root=new T.Group(),needle=new T.Group(),arm=new T.Group()
 const disc=document.querySelector('.record'),radio=document.querySelector('#radio')
 const light={value:0},spin={value:0}
 world.add(root);root.add(needle);needle.add(arm)
 needle.position.set(.802,.895,0);arm.position.set(-.802,-.895,0)
 for(const type of ['steel','rubber','nickel','ruby','lacquer']){
   const mat=new T.ShaderMaterial({uniforms:{light,spin},vertexShader,fragmentShader,defines:{[type.toUpperCase()]:1}})
   for(const [name,set] of [['deck',root],['arm',arm]]){
     const g=geometry(name+'/'+type)
     if(g)set.add(new T.Mesh(g,mat))
   }
 }
 const covers=[0,1,2].map(i=>paper(image,i))
 const label=new T.Mesh(new T.CircleGeometry(.353,96),new T.MeshBasicMaterial({map:covers[0]}))
 label.position.z=.06;root.add(label);arm.add(shade())
 disc.onclick=()=>document.querySelector('#listen').click()
 let speed=0,phase=0
 return (L,y,t,dt,quiet,index)=>{
   const {x,y:top,w}=L.record
   root.visible=top-y<L.h+.3*w&&top+w*1.25>y
   if(!root.visible)return
   const playing=radio.classList.contains('on-air')
   speed+=((playing?1:0)-speed)*(1-Math.exp(-dt*5.6))
   if(!quiet)phase+=speed*dt*3.49
   const glide=quiet?0:T.MathUtils.clamp((y-L.stops[0].top)/L.h,-1,1)
   root.position.set(x+w/2,y-top-w/2,340)
   root.scale.setScalar(w*.5)
   root.rotation.set(.076+.135*glide,.18*glide,.12*glide)
   spin.value=phase+glide*1.32
   label.material.map=covers[index]
   label.rotation.z=-spin.value
   light.value=.128*glide+.016*Math.sin(t*.83)
   needle.rotation.z=quiet?0:.205*speed+.096*glide
 }
}
