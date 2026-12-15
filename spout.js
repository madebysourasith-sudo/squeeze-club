import * as T from 'three'
import {glassFragment} from './optics.js'

// The first few milliseconds of the pour are attached to the opening, in
// lid space. Later drops move independently of the rotating shoulder.
export function spout(common){
 const progress={value:0},opacity={value:0}
 const geo=new T.SphereGeometry(1,16,40)
 const mat=new T.ShaderMaterial({
   uniforms:{...common,progress,opacity},defines:{BEAD:1,AERATED:1},transparent:true,depthWrite:false,
   vertexShader:`
   varying vec3 pos,norm,eye,gasCoord;
   varying float depth;
   uniform float progress,heroShot,headroom;
   vec3 parcel(float t,float a,float r,float v){
     float d=v*t*(1.+.32*t);
     float wave=.014*sin(27.*t+a*4.)*smoothstep(0.,.18,t);
     if(heroShot>.5){
       float span=d*(.4+.93*t);
       return vec3(cos(a)*(.097+span)+wave,1.956+headroom*t*(r+1.04-2.54*t),-.271+sin(a)*(.061+.53*span)+wave);
     }
     return vec3(cos(a)*(.118+d)+wave,1.955+t*(r-1.87*t),-.271+sin(a)*(.043+d)+wave);
   }
   void main(){
     float i=float(gl_InstanceID);
     float a=i*2.4-.31;
     float head=clamp(progress-.046*mod(i,5.),0.,1.);
     float tail=smoothstep(.15,.50,head)*max(0.,head-.065);
     if(heroShot>.5)tail=smoothstep(.255,.83,head)*max(0.,head-.13);
     float u=.5+.5*position.y;
     float t=mix(tail,head,u);
     float power=2.37+.76*cos(i*2.63);
     float speed=.81+.49*sin(8.*i);
     vec3 tangent=normalize(parcel(t+.001,a,power,speed)-parcel(t-.001,a,power,speed));
     vec3 U=vec3(-sin(a),0.,cos(a)),W=cross(U,tangent);
     float radius=(.013+.006*cos(i*2.1))*(1.-smoothstep(.43,.80,head));
     if(heroShot>.5)radius=(.038+.018*cos(i*2.1))*(1.-smoothstep(.65,1.,head));
     float width=radius*smoothstep(0.,.061,head)*(1.57-.94*u+.33*sin(t*41.+i)+1.38*exp(-144.*(u-.92)*(u-.92)));
     vec3 normalRadial=U*position.x+W*position.z;
     pos=parcel(t,a,power,speed)+width*normalRadial;
     gasCoord=vec3(i*.361+position.x*.231,t*2.84-.62*head,position.z*.18);
     norm=normalize(normalMatrix*(normalRadial+tangent*(position.y*.14+.22*sin(t*39.+i))));
     vec4 p=modelViewMatrix*vec4(pos,1.);
     eye=-p.xyz;depth=0.;
     gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:glassFragment
 })
 const obj=new T.InstancedMesh(geo,mat,16)
 obj.frustumCulled=false;obj.renderOrder=3.2
 obj.tick=(p,yaw,hero)=>{
   if(hero)p=.245+(p-.239)*.293
   obj.visible=p>.245&&p<.325
   obj.count=hero?16:10
   obj.rotation.y=hero?yaw*(1-T.MathUtils.smoothstep(p,.27,.324)):yaw
   progress.value=(p-.245)/.104
   opacity.value=T.MathUtils.smoothstep(p,.245,.259)*(1-T.MathUtils.smoothstep(p,.282,.325))
 }
 return obj
}

// Thin ropes of soda are fed from the mouth even as the leading sheet
// detaches. Parameter t is flight time along each ballistic trajectory.
export function filaments(common){
 const phase={value:0},opacity={value:0}
 const mat=new T.ShaderMaterial({
   uniforms:{...common,phase,opacity},defines:{BEAD:1,AERATED:1},transparent:true,depthWrite:false,
   vertexShader:`
   varying vec3 pos,norm,eye,gasCoord;
   varying float depth;
   uniform float phase,headroom,thin;
   void main(){
     float i=float(gl_InstanceID);
     float right=mod(i,2.)*2.-1.;
     float jitter=.5+.5*sin(14.73*i+4.);
     float edge=step(9.5,i);
     float delay=.258+.066*jitter+.047*edge;
     float age=max(0.,phase-delay);
     float head=age*(2.41+.34*cos(i*3.7));
     float feed=.226+.108*jitter+.031*cos(i*5.);
     float tail=max(0.,age-feed)*3.68;
     float u=.5+.5*position.y;
     float t=mix(min(tail,head),head,u);
     float a=2.4*i;
     float across=mix(1.,.568,thin);
     float vx=right*across*mix(.17+1.32*jitter,2.32+1.9*jitter,edge);
     float vz=1.64*sin(a)+.25;
     float vy=mix(5.76+.57*cos(i*7.1),4.78+1.08*sin(i*4.8),edge);
     float g=4.6+.38*cos(a);
     float f=22.*t-9.*head+a;
     float curl=.061*t;
     vec3 center=vec3(.082*cos(a)+vx*t+curl*sin(f),
       1.981+headroom*t*(vy-g*t)+.67*curl*cos(f*.74),
       -.271+.063*sin(a)+vz*t+curl*cos(f));
     vec3 tangent=normalize(vec3(vx+22.*curl*cos(f),headroom*(vy-2.*g*t),vz-22.*curl*sin(f)));
     vec3 side=normalize(cross(tangent,vec3(.02,.01,1.)));
     vec3 up=cross(side,tangent);
     float cut=smoothstep(.35,.86,t)*smoothstep(.31,.84,head);
     float swell=sin(36.*t-14.*head+1.7*i+.92*sin(13.*t+i));
     float tip=exp(-137.*(u-.94)*(u-.94));
     float neck=max(.008,1.+.26*swell+cut*(1.18*swell-.52));
     float r=mix(.056,.033,edge)*(.82+.55*jitter)*smoothstep(.015,.125,head);
     r*=1.-smoothstep(1.04,1.43,head);
     r*=1.-smoothstep(.75,.999,tail/max(.001,head));
     r*=neck*(1.25-.79*u)+tip*1.62;
     vec3 radial=position.x*side+position.z*up;
     pos=center+radial*r;
     gasCoord=vec3(i*.37+position.x*.135,3.13*t-.56*head,position.z*.135);
     norm=normalize(normalMatrix*(radial+tangent*(.24*position.y-.17*cos(36.*t-14.*head+1.7*i))));
     vec4 p=modelViewMatrix*vec4(pos,1.);
     eye=-p.xyz;depth=0.;
     gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:glassFragment
 })
 const obj=new T.InstancedMesh(new T.SphereGeometry(1,10,56),mat,26)
 obj.frustumCulled=false;obj.renderOrder=3.12
 obj.tick=(hero,p)=>{
   obj.visible=hero&&p>.258&&p<.768
   phase.value=p
   opacity.value=.96*(1-T.MathUtils.smoothstep(p,.612,.754))
 }
 return obj
}

// Small, backlit gas cells emerge in pulses in the turbulent core. A
// single point batch keeps the foam independent of the menu and scroll UI.
export function effervescence(common){
 const phase={value:0},scale={value:1}
 const geo=new T.BufferGeometry()
 const samples=new Float32Array(3*760)
 let n=49831
 for(let i=0;i<samples.length;i++)samples[i]=(n=Math.imul(n,1664525)+1013904223>>>0)/4294967296
 geo.setAttribute('position',new T.BufferAttribute(samples,3))
 const foam=new T.Points(geo,new T.ShaderMaterial({
   uniforms:{phase,scale,headroom:common.headroom,flavor:common.flavor},
   transparent:true,depthWrite:false,
   vertexShader:`
     uniform float phase,scale,headroom;
     varying float light,alpha;
     void main(){
       float delay=.234+.329*position.x;
       float age=(phase-delay)*3.85;
       float t=max(0.,age);
       float a=position.z*6.28318+4.8*t;
       float y=t*(2.79+1.19*position.y-3.1*t);
       float r=(.041+.174*position.y)*(1.+t*t*5.6)+.033*sin(a+24.*t);
       vec3 p=vec3(r*cos(a)+.1*sin(9.*t)*t,1.99+y*headroom,-.271+r*sin(a)+.58*t);
       light=position.y;
       alpha=smoothstep(0.,.045,t)*(1.-smoothstep(.27,.78,t))*(1.-smoothstep(.552,.702,phase));
       gl_PointSize=max(1.,scale*(.022+.086*pow(position.z,3.))*(.87+.24*sin(25.*t+a)));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     }`,
   fragmentShader:`
     uniform float flavor;
     varying float light,alpha;
     void main(){
       vec2 p=gl_PointCoord*2.-1.;
       float r=length(p);
       if(r>1.)discard;
       float rim=exp(-75.*(r-.78)*(r-.78));
       vec2 d=p+vec2(.32,.39);
       float hot=exp(-18.*dot(d,d));
       vec3 dye=flavor>1.5?vec3(.65,1.,.45):flavor>.5?vec3(1.,.53,.34):vec3(1.,.73,.19);
       vec3 c=mix(dye,vec3(1.,.994,.961),.39+.36*light+.43*rim+.67*hot);
       c*=1.-.28*exp(-34.*(r-.53)*(r-.53));
       gl_FragColor=vec4(c,alpha*(1.-smoothstep(.83,1.,r))*(.46+.51*rim+.37*hot));
     }`
 }))
 foam.frustumCulled=false;foam.renderOrder=3.4
 foam.tick=(hero,p,diameter)=>{
   phase.value=p;scale.value=diameter
   foam.visible=hero&&p>.234&&p<.702
 }
 return foam
}
