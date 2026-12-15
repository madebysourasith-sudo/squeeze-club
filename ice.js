import * as T from 'three'
import {geometry} from './studio.js'

// The visible boundary is the Blender mesh. Once inside, trace a ray
// through an inset rounded box and sample the Cycles studio at each exit.
export function ice(atlas,probe){
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   uniforms:{atlas:{value:atlas},probe:{value:probe}},
   vertexShader:`
    varying vec3 P,N,incident;
    varying mat3 basis;
    void main(){
      P=position;N=normal;
      basis=mat3(modelViewMatrix)/max(.0001,length(modelViewMatrix[0].xyz));
      incident=vec3(0.,0.,-1.)*basis;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
    }`,
   fragmentShader:`
    varying vec3 P,N,incident;
    varying mat3 basis;
    uniform sampler2D atlas,probe;
    vec3 light(vec3 v){
      vec3 r=normalize(basis*v);
      vec2 uv=vec2(atan(r.x,-r.z)*.159155+.5,.5+.31831*asin(clamp(r.y,-1.,1.)));
      vec3 col=texture2D(probe,uv).rgb;
      // Suppress bright floor spill at grazing incidence. A dark card
      // reflected at either side articulates the internal return paths.
      float flags=1.-.69*smoothstep(.44,.57,abs(r.x))*(1.-smoothstep(.71,.86,abs(r.x)));
      vec3 light=pow(col,vec3(2.28))*1.04*flags;
      light=mix(light,vec3(dot(light,vec3(.27,.61,.12))),.49);
      light+=vec3(.92,.94,1.)*(.58*exp(-abs(r.x+.17*r.y-.27)*57.)+.44*exp(-abs(r.y+.15)*36.));
      return light*vec3(.99,1.,1.01)+.044;
    }
    float iceField(vec3 q){
      vec2 st=q.xy+q.z*vec2(.27,-.32);
      return texture2D(atlas,vec2(.75,.25)+clamp(st*.382,-.243,.243)).r;
    }
    void main(){
      vec3 d=normalize(incident);
      vec3 n=normalize(N);
      float f=iceField(P);
      float core=1.-smoothstep(.18,.58,length(P-d*dot(d,P)));
      vec3 etch=vec3(iceField(P+vec3(.008,0.,0.)),iceField(P+vec3(0.,.008,0.)),iceField(P+vec3(0.,0.,.008)))-f;
      n=normalize(n+(.48-.31*core)*etch);
      float fres=.04+.95*pow(1.-clamp(dot(-d,n),0.,1.),4.);
      vec3 spec=light(reflect(d,n));
      vec3 col=spec*fres;
      vec3 v=refract(d,n,1./1.31);
      // A fracture plane and tiny gas pockets are seen at a different
      // depth from the outer frost as the chip turns.
      vec3 inset=P+v*.36;
      float bubble=texture2D(atlas,vec2(.71,.19)+clamp(inset.xz*.26+inset.y*.09,-.169,.166),-.7).r;
      vec3 hit=P*.95;
      float energy=1.-fres;
      float depth=0.;
      for(int j=0;j<4;j++){
        vec3 reach=(sign(v)*.51-hit)/(v+vec3(.00001));
        float dist=max(.01,min(reach.x,min(reach.y,reach.z)));
        hit+=v*dist;
        depth+=dist*energy;
        vec3 corner=hit-clamp(hit,-.323,.323);
        vec3 face=normalize(corner+.021*sin(hit.yzx*32.+hit*7.)+.044*etch);
        float edge=iceField(hit);
        vec3 outRay=refract(v,-face,1.31);
        float exitWeight=step(.1,dot(outRay,outRay))*(.91-.32*pow(1.-abs(dot(v,face)),2.));
        vec3 radiance=light(outRay+face*.0001);
        col+=energy*(radiance*exitWeight+vec3(.036,.046,.058)*edge);
        energy*=1.-exitWeight;
        if(energy<.055)break;
        v=reflect(v,face);
        hit=clamp(hit*.95,-.479,.479);
      }
      col+=energy*light(v)*.89;
      float vein=smoothstep(.36,.76,f);
      float cracks=smoothstep(.44,.82,bubble);
      col+=(cracks*.42+vein*.12)*(1.-.68*core);
      col-=.18*exp(-abs(f-.29)*27.)+.095*exp(-abs(bubble-.36)*24.);
      col=mix(col,vec3(1.06,1.09,1.12),vein*(.78-.48*core));
      col+=.13*spec*spec+.06*max(n.y,0.);
      float soft=1.-smoothstep(.07,.47,length(P-incident*dot(incident,P)));
      // More path length filters out warm bounce. Trapped air at
      // two depths keeps the centre clear with a blue edge on return.
      col*=vec3(1.)-vec3(.16,.088,.015)*smoothstep(.28,1.65,depth);
      col+=soft*vec3(.091,.116,.146);
      col+=vec3(.3,.39,.48)*smoothstep(.58,.87,bubble)*core;
      col+=vec3(.23,.27,.29)*fres*smoothstep(.21,.64,n.y-n.x);
      col+=.37*smoothstep(.77,1.06,spec.r)*vec3(.97,.98,1.);
      float line=smoothstep(.36,.52,abs(dot(d,n)));
      col=mix(col*vec3(.79,.78,.78),col,line);
      float a=clamp(.76+.36*fres+.28*vein+.27*abs(col.r-.6)-.22*core,.35,.98);
      gl_FragColor=vec4(col,a);
    }`
 })
 return new T.Mesh(geometry('ice/ice'),mat)
}
