import * as T from 'three'
import {glassFragment} from './optics.js'

// The first few milliseconds of the pour are attached to the opening, in
// lid space. Later drops move independently of the rotating shoulder.
export function spout(common){
 const progress={value:0},opacity={value:0}
 const geo=new T.SphereGeometry(1,16,40)
 const mat=new T.ShaderMaterial({
   uniforms:{...common,progress,opacity},defines:{BEAD:1},transparent:true,depthWrite:false,
   vertexShader:`
   varying vec3 pos,norm,eye;
   varying float depth;
   uniform float progress;
   vec3 parcel(float t,float a,float r,float v){
     float d=v*t*(1.+.32*t);
     float wave=.014*sin(27.*t+a*4.)*smoothstep(0.,.18,t);
     return vec3(cos(a)*(.118+d)+wave,1.955+t*(r-1.87*t),-.271+sin(a)*(.043+d)+wave);
   }
   void main(){
     float i=float(gl_InstanceID);
     float a=i*2.4-.31;
     float head=clamp(progress-.046*mod(i,5.),0.,1.);
     float tail=smoothstep(.15,.50,head)*max(0.,head-.065);
     float u=.5+.5*position.y;
     float t=mix(tail,head,u);
     float power=2.37+.76*cos(i*2.63);
     float speed=.81+.49*sin(8.*i);
     vec3 tangent=normalize(parcel(t+.001,a,power,speed)-parcel(t-.001,a,power,speed));
     vec3 U=vec3(-sin(a),0.,cos(a)),W=cross(U,tangent);
     float radius=(.013+.006*cos(i*2.1))*(1.-smoothstep(.43,.80,head));
     float width=radius*smoothstep(0.,.061,head)*(1.57-.94*u+.33*sin(t*41.+i)+1.38*exp(-144.*(u-.92)*(u-.92)));
     vec3 normalRadial=U*position.x+W*position.z;
     pos=parcel(t,a,power,speed)+width*normalRadial;
     norm=normalize(normalMatrix*(normalRadial+tangent*(position.y*.14+.22*sin(t*39.+i))));
     vec4 p=modelViewMatrix*vec4(pos,1.);
     eye=-p.xyz;depth=0.;
     gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:glassFragment
 })
 const obj=new T.InstancedMesh(geo,mat,10)
 obj.frustumCulled=false;obj.renderOrder=3.2
 obj.tick=(p,yaw)=>{
   obj.visible=p>.245&&p<.325
   obj.rotation.y=yaw
   progress.value=(p-.245)/.104
   opacity.value=T.MathUtils.smoothstep(p,.245,.259)*(1-T.MathUtils.smoothstep(p,.282,.325))
 }
 return obj
}
