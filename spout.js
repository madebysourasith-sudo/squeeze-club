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
     return vec3(cos(a)*(.14+d),2.008+t*(r-1.87*t),-.355+sin(a)*(.095+d));
   }
   void main(){
     float i=float(gl_InstanceID);
     float a=i*2.4-.31;
     float head=clamp(progress-.044*mod(i,4.),0.,1.);
     float tail=smoothstep(.34,1.,head)*.955;
     float u=.5+.5*position.y;
     float t=mix(tail,head,u);
     float power=2.23+.68*cos(i*3.1);
     float speed=.81+.49*sin(8.*i);
     vec3 tangent=normalize(parcel(t+.001,a,power,speed)-parcel(t-.001,a,power,speed));
     vec3 U=vec3(-sin(a),0.,cos(a)),W=cross(U,tangent);
     float radius=(.024+.015*cos(i*2.1))*(1.-smoothstep(.48,.88,head));
     float width=radius*smoothstep(0.,.061,head)*(1.45-.94*u+.28*sin(t*41.+i)+1.92*exp(-144.*(u-.92)*(u-.92)));
     vec3 normalRadial=U*position.x+W*position.z;
     pos=parcel(t,a,power,speed)+width*normalRadial;
     norm=normalize(normalMatrix*(normalRadial+tangent*(position.y*.14+.22*sin(t*39.+i))));
     vec4 p=modelViewMatrix*vec4(pos,1.);
     eye=-p.xyz;depth=0.;
     gl_Position=projectionMatrix*p;
   }`,
   fragmentShader:glassFragment
 })
 const obj=new T.InstancedMesh(geo,mat,7)
 obj.frustumCulled=false;obj.renderOrder=3.2
 obj.tick=(p,yaw)=>{
   obj.visible=p>.232&&p<.343
   obj.rotation.y=yaw
   progress.value=(p-.232)/.11
   opacity.value=T.MathUtils.smoothstep(p,.232,.247)*(1-T.MathUtils.smoothstep(p,.282,.339))
 }
 return obj
}
