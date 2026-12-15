import {films,frothField} from './carbonation.js'
import * as T from 'three'

// Material coordinates run from the torn panel to the rolled rim and
// continue down the can. The foam and its bubbles use the same surface.
const surface=`
 uniform float time,power,drift,swirl;
 float sq(float x){return x*x;}
 float bump(float d){return exp(-d*d);}
 vec3 blanket(float a,float u,out vec2 uv,out float thickness){
   float t=time;
   vec2 dir=vec2(cos(a),sin(a));
   float gas=smoothstep(.041,.188,t);
   float grow=smoothstep(.042,.425,t);
   float release=smoothstep(.36,.615,t)*(1.-smoothstep(.62,1.38,t));
   float spent=smoothstep(1.1,3.7,t);
   float scallop=.037*sin(5.*a+swirl)+.027*sin(9.*a-3.*t)+.021*cos(17.*a+.5*t);
   float bank=.059*drift*dir.x;
   // Distance to the seam measured from the off-centre aperture.
   float edge=.313*dir.y+sqrt(.821*.821-.313*.313*dir.x*dir.x);
   float score=.282-.026*dir.y-.03*dir.y*dir.y;
   float front=smoothstep(.126,.791+.065*(1.-power),t+.021*dir.x);
   float tilt=.031*sin(3.*a+swirl)+.034*sin(5.*a+3.*t)+.042*sin(2.*a-4.*t);
   float fingers=pow(.5+.5*sin(6.*a+swirl+1.67*sin(3.*a)+.44*cos(11.*a)),4.);
   float spill=(.075+.35*fingers+.15*sq(cos(4.*a))+.18*power)*smoothstep(.34,.98,t);
   float wave=mix(score*(.78+.29*gas),1.11+tilt+bank,front);
   float overlap=max(0.,.174-abs(wave-edge-spill));
   float reach=min(wave,edge+spill)-overlap*overlap/.696;
   reach*=1.+scallop*(.25+grow)+.044*sin(4.*a+swirl)*front;
   // Pockets collapse asynchronously once pressure subsides.
   float drain=smoothstep(1.58+.24*sin(5.*a),3.87+.56*cos(4.*a),t);
   reach*=1.-drain*(.85+.15*fingers);
   float d=u*reach;
   float lip=smoothstep(edge-.166,edge+.02,d);
   float drop=max(0.,d-edge);
   float fall=smoothstep(0.,.085,drop);
   vec2 xz=vec2(0.,-.313)+dir*min(d,edge);
   vec2 xy=dir*d;
   float pocketA=length((xy-vec2(.188,-.02))*vec2(1.,1.32));
   float pocketB=length((xy-vec2(-.172,.104))*vec2(.97,1.));
   float lobes=.119*bump(pocketA/.173)+.096*bump(pocketB/.151)-.044*bump((xy.x+.081)/.084);
   float wobble=.51*sin(17.*xy.x+2.*t)*sin(18.*xy.y-4.*t)
      +.33*cos(28.*xy.x-12.*xy.y+4.*t)+.16*sin(41.*xy.y+19.*xy.x+3.*t);
   float jet=bump((length(xy-vec2(.08*drift,.047)*release))/.29);
   float pressure=gas*(.034+.13*grow+.068*power+.045*sin(t*19.)+.098*wobble);
   float mound=pressure*bump(d/(.22+.154*grow))*(1.-smoothstep(.53,1.62,t));
   mound+=jet*release*(.13+.045*power);
   mound+=lobes*gas*(1.-smoothstep(.7,1.49,t));
   float film=(.017+.046*gas+.022*front+.041*wobble+.016*sin(9.*d-6.*t))*(1.-.78*spent);
   float boundary=sqrt(max(0.,1.-u*u));
   thickness=boundary*gas*(1.-drain)*(.91+.29*wobble);
   float pocket=smoothstep(-.34,.35,wobble+.41*sin(13.*d+3.*a+time)+.51);
   float trough=smoothstep(.16,.71,d)*smoothstep(.246,.72,t);
   thickness*=mix(1.,.04+.79*pocket,trough);
   float depth=(film+mound)*boundary*(1.-drain);
   depth*=mix(1.,.21+.79*pocket,trough);
   float y=2.017+.061*lip-.110*(1.-gas)+depth-.006*pow(u,15.);
   // Flow rolls over the bead, wets the shoulder and drains in lobes.
   float skirt=2.061-drop+.032*boundary;
   float radius=.841+.161*smoothstep(.04,.35,drop);
   xz+=normalize(xz+.00001)*fall*(radius-.821+depth*.48);
   y=mix(y,skirt,fall);
   uv=dir*(d-.044*gas*u-.055*front*u)+vec2(.12,.21)*depth;
   return vec3(xz.x,y,xz.y);
 }
`

const shade=`
 uniform float flavor;
 vec3 hue(){
   return flavor>1.5?vec3(.746,.88,.433):flavor>.5?vec3(1.,.612,.421):vec3(1.,.76,.261);
 }
 vec2 hash(vec2 p){
   vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
   q+=dot(q,q.yzx+19.19);
   return fract((q.xx+q.yz)*q.zy);
 }
`

// Each large film is a spherical cap over the foam. Centres move slowly
// outwards, while a short contraction ends each bubble's lifetime.
export function wetLid(can,flavor,renderer,reduce){
 const uniforms={bubbleMap:films(),time:{value:0},power:{value:0},swirl:{value:0},drift:{value:0},flavor}
 const raft=new T.Mesh(new T.PlaneGeometry(1,1,144,56),new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:true,side:T.DoubleSide,forceSinglePass:true,
   vertexShader:surface+`
     varying vec2 cells;
     varying vec3 eye;
     varying float depth;
     void main(){
       vec3 p=blanket(6.2831853*uv.x,uv.y,cells,depth);
       vec4 v=modelViewMatrix*vec4(p,1.);
       eye=v.xyz;
       gl_Position=projectionMatrix*v;
     }`,
   fragmentShader:shade+frothField+`
     varying vec2 cells;
     varying vec3 eye;
     varying float depth;
     uniform float time;
     void main(){
       vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
       float rim=smoothstep(.0,.41,depth);
       vec2 q=cells+.004*sin(59.*cells.yx+1.73*time);
       vec4 film=wetCells(q*vec2(.845,.93),time*.56);
       float grain=.54*film.g-.48*film.r-.122*film.b+.064*film.a;
       float key=dot(n,normalize(vec3(-.53,.64,.61)));
       float milk=.035+.857*smoothstep(.135,.86,depth)+.084*key;
       vec3 c=mix(hue(),vec3(1.,.995,.97),milk);
       c*=.716+.201*key+.071*rim+.92*grain;
       c*=.66+.34*smoothstep(.04,.51,depth);
       c+=.125*pow(1.-abs(n.z),2.)*rim;
       c+=.14*pow(max(0.,key),9.)+.035*hash(gl_FragCoord.xy).x;
       float alpha=.95*smoothstep(.005,.48,depth);
       if(alpha<.02)discard;
       gl_FragColor=vec4(c,alpha);
     }`
 }))
 raft.frustumCulled=false
 raft.renderOrder=1.31
 const count=3000
 const geo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(2,2))
 const data=new Float32Array(count*4)
 let seed=19441
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<count;i++){
   const u=Math.sqrt(random())
   data.set([i*2.39996323%(2*Math.PI),u,random(),random()],i*4)
 }
 geo.instanceCount=count
 geo.setAttribute('film',new T.InstancedBufferAttribute(data,4))
 const caps=new T.Mesh(geo,new T.ShaderMaterial({
   uniforms,transparent:true,depthWrite:false,
   vertexShader:surface+`
     attribute vec4 film;
     varying vec2 q;
     varying float light,alive;
     void main(){
       float frozen=min(time,1.28+film.z*.68);
       float cycle=fract(film.w+frozen*(.61+film.z*1.64));
       float t=smoothstep(0.,.49,cycle)*(1.-smoothstep(.93,1.,cycle));
       float collapse=smoothstep(1.43+film.w*1.97,1.52+film.w*1.97,time);
       float u=film.y*(.87+.129*cycle);
       vec2 unused;
       float density;
       vec3 centre=blanket(film.x,u,unused,density);
       float emerge=smoothstep(.056,.366,density);
       float groupSize=.69+.27*sin(centre.x*13.+2.*time)*sin(centre.z*19.)+.08*cos(centre.z*7.+time);
       float size=(.008+.048*pow(film.z,5.))*groupSize*(.18+.82*t)*emerge;
       size*=.56+.44*smoothstep(.07,.53,time);
       size*=1.-.91*collapse;
       // Rupture leaves a tiny jet droplet leaving the bubble. It loses
       // its speed and falls back, well before the main surge.
       if(film.z>.91&&cycle>.69&&time<1.38){
         float age=(cycle-.69)*.57;
         centre.y+=age*(.7+2.11*film.w-10.*age);
         centre.xz+=age*.48*vec2(cos(film.x),sin(film.x));
         size*=1.-.75*smoothstep(.69,.72,cycle);
       }
       vec4 v=modelViewMatrix*vec4(centre,1.);
       q=position.xy;
       size*=length(modelViewMatrix[0].xyz);
       v.xy+=q*size;
       v.z+=.79*size;
       light=film.w;
       alive=emerge*(.46+.54*t)*(1.-collapse);
       gl_Position=projectionMatrix*v;
     }`,
   fragmentShader:shade+`
     varying vec2 q;
     varying float light,alive;
     void main(){
       float r=length(q);
       if(r>=1.)discard;
       float z=sqrt(max(0.,1.-r*r));
       vec3 n=vec3(q,z);
       float ring=exp(-46.*(r-.73)*(r-.73));
       float spec=pow(max(0.,dot(n,normalize(vec3(-.37,.56,.74)))),38.);
       float foot=pow(max(0.,dot(n,normalize(vec3(.22,-.76,.63)))),12.);
       float gleam=smoothstep(.74,.988,r);
       vec3 col=mix(hue(),vec3(1.,.99,.942),.35+.62*light);
       col*=.91-.52*ring-.095*q.y;
       col+=.58*gleam+1.16*spec+.51*foot;
       float alpha=(.31+.56*ring+.31*gleam+spec+.52*foot)*(1.-smoothstep(.89,1.,r));
       gl_FragColor=vec4(col,alive*min(.982,alpha));
     }`
 }))
 caps.frustumCulled=false
 caps.renderOrder=1.39
 // Compile and issue both first draws on the same multisampled canvas
 // before the first visible frame. No GPU readback in the gesture loop.
 if(!reduce.matches){
   const vp=renderer.getViewport(new T.Vector4())
   const box=renderer.getScissor(new T.Vector4())
   const test=renderer.getScissorTest()
   const view=new T.OrthographicCamera(-1,1,1,-1,.01,10)
   view.position.set(0,5,2)
   view.lookAt(0,2,0)
   const primer=new T.Scene()
   primer.add(raft,caps)
   try{
     uniforms.time.value=.52
     renderer.setScissorTest(true)
     renderer.setScissor(0,0,12,12)
     renderer.setViewport(0,0,12,12)
     renderer.render(primer,view)
   }finally{
     renderer.setViewport(vp)
     renderer.setScissor(box)
     renderer.setScissorTest(test)
   }
 }
 raft.visible=caps.visible=false
 can.add(raft,caps)
 return (state,heldOpen)=>{
   const t=state.foamTime
   raft.visible=caps.visible=t>0&&t<4.48&&(heldOpen||state.phase>0)
   if(!raft.visible)return
   uniforms.time.value=t
   uniforms.power.value=state.power
   uniforms.drift.value=state.drift
   uniforms.swirl.value=state.swirl
 }
}
