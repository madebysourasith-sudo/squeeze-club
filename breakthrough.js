import * as T from 'three'
import {films} from './carbonation.js'

// A thin, expanding sheet projected onto the lens. Two independent fronts
// let the film break open in the middle while its curled lip is still flying.
export function breakthrough(world){
 const view=new T.Vector2()
 const time={value:-1}
 const mat=new T.ShaderMaterial({
   uniforms:{view:{value:view},time,bubbles:films()},
   transparent:true,depthTest:false,depthWrite:false,
   vertexShader:`
     varying vec2 uv0;
     void main(){uv0=position.xy;gl_Position=vec4(uv0,0.,1.);}
   `,
   fragmentShader:`
     varying vec2 uv0;
     uniform vec2 view;
     uniform float time;
     uniform sampler2D bubbles;
     float sq(float x){return x*x;}
     float bell(float x){return 1./(1.+x*x);}
     void main(){
       if(time<0.)discard;
       float t=time;
       float reach=length(view);
       vec2 q=(uv0*view-vec2(-.045,.251)*(1.-smoothstep(0.,.29,t)));
       float r=length(q);
       float a=atan(q.y,q.x);
       float fold=sin(6.*a+.92*sin(3.*a)+t*3.);
       float curl=sin(13.*a+1.3*fold-t*5.);
       float lace=sin(29.*a+1.68*curl+6.*t);
       float tip=sq(sq(.5+.5*curl));
       float shape=.92+.092*fold+.054*curl+.025*lace+.21*tip;
       float radius=reach*(.027+1.61*smoothstep(-.014,.374,t));
       float rim=radius*shape-r;
       float reveal=reach*1.48*smoothstep(.239,.663,t);
       float inner=r+.29*(1.-smoothstep(.18,.24,t))-reveal*(1.+.114*curl-.03*lace+.12*sin(5.*a-t*4.));
       float d=min(rim,inner);
       if(d<-.125)discard;
       vec2 uv=q/(.35+1.4*t);
       vec4 fine=texture2D(bubbles,uv*2.66+vec2(.14*t,.33*t));
       vec4 gas=texture2D(bubbles,uv*1.05+vec2(.1*fold,.029*curl)*.21);
       float thickness=gas.b*.021+fine.b*.012;
       d+=thickness;
       float bead=0.;
       if(d<0.){
         // Satellites just ahead of the lip, drawn from the same gas field.
         bead=gas.b*gas.a*smoothstep(-.124,0.,d);
         if(bead<.12)discard;
         d=bead*.046;
       }
       float alpha=smoothstep(.0,.006,d)*smoothstep(0.,.052,t);
       float lip=bell((d-.018)*45.);
       float rib=sin(17.*r-24.*t+2.*fold+1.3*curl);
       float glint=sq(sq(.5+.5*sin(a*4.+rib+.8*lace)));
       float milk=smoothstep(.028,.17,d+.036*fold+.048*gas.b+.032*rib);
       vec3 juice=mix(vec3(1.,.55,.029),vec3(1.,.901,.39),.45+.33*fold+.22*rib);
       vec3 col=mix(juice,vec3(1.,.978,.858),milk);
       float froth=.85+.11*sin(8.*uv.x+1.3*rib)*sin(9.*uv.y)+.052*fold;
       col*=froth-.46*gas.r-.21*fine.r-.104*gas.b-.31*bell(d*140.);
       col+=vec3(1.,.988,.936)*(.83*gas.g+.42*fine.g+.68*lip*(.43+.57*glint)+.045*gas.b);
       col+=.25*glint*bell((d-.063)*14.);
       gl_FragColor=vec4(col,alpha*mix(.71+.24*lip,1.,milk));
     }
   `
 })
 const sheet=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 sheet.frustumCulled=false
 sheet.renderOrder=100
 world.add(sheet)
 let primed=false
 return {
   tick(L,age){
     const edge=Math.min(L.w,L.h)
     view.set(L.w/edge,L.h/edge)
     time.value=age
     // Submit one discarded draw before the release. The field texture is shared.
     sheet.visible=age>=0||!primed
     primed=true
   },
   dispose(){world.remove(sheet);sheet.geometry.dispose();mat.dispose()}
 }
}
