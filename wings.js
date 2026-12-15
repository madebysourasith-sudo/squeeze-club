import {frothField,gasVertex} from './carbonation.js'
import {controlsMask} from './optics.js'
import * as T from 'three'

// Positions and shading normals of the two welded rims, exported in can
// radii by water/burst.py. Keep the reference pose for the Cycles UVs.
function load(data){
 const b=typeof data==='string'?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength)
 const count=v.getUint32(0,true),indices=3*v.getUint32(4,true)
 const p=new Float32Array(count*3),n=new Int8Array(count*3)
 let offset=8
 for(let i=0;i<count;i++,offset+=9){
   for(let j=0;j<3;j++){
     p[3*i+j]=v.getInt16(offset+2*j,true)/7000
     n[3*i+j]=v.getInt8(offset+6+j)
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(p,3))
 g.setAttribute('normal',new T.BufferAttribute(n,3,true))
 g.setIndex(new T.BufferAttribute(new Uint16Array(b.buffer,b.byteOffset+offset+(offset&1),indices),1))
 return g
}

export function wings(common,baked){
 baked.anisotropy=2
 const phase={value:.54}
 const obj=new T.Mesh(load(media.wings),new T.ShaderMaterial({
   transparent:true,depthWrite:true,uniforms:{bubbleMap:common.bubbleMap,behind:common.behind,lens:common.lens,phase,headroom:common.headroom,resolution:common.resolution,lightMapWing:{value:baked},flavor:common.flavor,thin:common.thin},
   vertexShader:`
    ${gasVertex}
    uniform float phase,thin,headroom;
    varying vec3 rest,N;
    varying float mass;
    void main(){
      rest=position;
      float x=rest.x;
      float wing=sign(x);
      float height=clamp((rest.y+1.6)*.24,0.,1.);
      float u=smoothstep(.339,.55+.036*wing,phase);
      float freeTime=max(0.,phase-.51-.036*wing-.016*cos(rest.x*3.));
      float end=freeTime*freeTime*14.8;
      float arc=(phase-.538)*5.;
      float lift=smoothstep(.292,.492-.022*wing,phase);
      float radial=(.018+.982*u+.092*arc*u)*mix(.968,.564,thin)*(.27+.8*smoothstep(-1.64,1.74,rest.y));
      float a=4.*rest.x+3.8*rest.y+4.*arc;
      float b=7.*rest.y-2.*rest.x-5.*arc;
      vec3 q=rest;
      q.x=radial*(x+wing*height*(.032*sin(a)+.018*sin(b))+.13*arc*height);
      float rise=(.065+(.365-.073*wing)*lift)*headroom;
      q.y=1.97+(rest.y+1.57)*rise;
      q.y+=height*lift*(.057*sin(a*1.3)+.028*cos(b)+.11*arc-.38*arc*arc);
      q.y+=height*lift*(.185*sin(2.64*x+arc*4.)+.11*cos(6.1*x+2.*arc));
      q.y-=end*(3.24+.74*cos(x*2.));
      q.x+=wing*height*freeTime*2.29;
      float curl=smoothstep(2.85,3.85,-x)*smoothstep(1.23,2.19,rest.y);
      q.xy+=vec2(-.49,.19)*curl*u*(1.-thin*.85);
      q.z=mix(-.28,rest.z,u)+u*(.14*cos(a)+.17*sin(b));
      float roll=.12*sin(3.2*x+rest.y*2.6-7.8*arc)+.046*cos(9.*x-4.2*rest.y+8.4*arc);
      q.xy+=height*lift*vec2(.53*roll,roll*headroom);
      vec3 wave=vec3(-.08*sin(b)-.07*cos(a),.09*cos(b)-.05*sin(a),.04*sin(b+a));
      N=normalMatrix*normalize(normal/vec3(max(radial,.12),rise,1.)+wave);
      mass=smoothstep(.354,.463,phase)*(1.-smoothstep(.611,.738,phase));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      #ifdef BUBBLE_PASS
        float age=(phase-.33)*3.6;
        float split=sin(5.6*rest.x+3.4*rest.z)+.62*sin(8.1*rest.y+4.8*rest.x);
        float neck=.63+.29*split-1.2*smoothstep(.528,.732,phase+.022*wing);
        entrain(rest*vec3(.9,.58,.82)-vec3(0.,.22*age,0.),N,neck,age,mass);
      #endif
    }`,
   fragmentShader:`
    varying vec3 rest,N;
    varying float mass;
    uniform float phase,flavor;
    uniform vec2 resolution;
    ${controlsMask}
    ${frothField}
    uniform sampler2D lightMapWing,behind;
    uniform vec2 lens;
    float band(float x,float w){
      float v=inversesqrt(w*w+.15*pow(fwidth(x),2.));
      return exp(-(x*v)*(x*v))*w*v;
    }
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));a+=dot(a,a.yzx+19.);
      return fract((a.x+a.y)*a.z);
    }
    // Bubbles are embedded in material space. Their centres rise slightly
    // relative to the sheet and neck down before the crest breaks.
    vec2 fizz(vec2 xy,float freq){
      vec2 uv=xy*freq;
      vec2 id=floor(uv);
      float q=hash(id);
      vec2 p=fract(uv)-.5+.5*(vec2(hash(id+3.),hash(id-9.))-.5);
      float r=length(p);
      float s=.064+.166*q*q;
      float life=smoothstep(.37,.74,q);
      float white=band(r-s,.034)*.55+band(length(p+vec2(.48,-.65)*s),.063)*1.3;
      float shadow=band(r-s*.81,.041)*smoothstep(-.04,.1,p.x-p.y);
      return vec2(.79*white,1.68*shadow)*life;
    }
    void main(){
      float split=sin(5.6*rest.x+3.4*rest.z)+.62*sin(8.1*rest.y+4.8*rest.x);
      float neck=.63+.29*split-1.2*smoothstep(.528,.732,phase+.022*sign(rest.x));
      if(neck<0.)discard;
      vec2 uv=(rest.xy-vec2(0.,.25))/vec2(8.,5.)+.5;
      vec4 plate=texture2D(lightMapWing,uv,-.5);
      vec3 n=normalize(N);
      vec3 r=reflect(vec3(0.,0.,-1.),n);
      vec3 gold=flavor>1.5?vec3(.66,1.,.17):flavor>.5?vec3(1.,.375,.18):vec3(1.,.67,.058);
      float luminance=dot(plate.rgb,vec3(.32,.56,.12));
      float light=mix(.64,luminance,plate.a);
      vec3 tint=mix(gold,vec3(1.),.117+.86*smoothstep(.772,.975,light));
      float energy=clamp(.897+(light-.764)*2.47,.11,1.13);
      vec3 c=tint*energy;
      float sheet=smoothstep(.34,.96,abs(n.z));
      float sunlight=smoothstep(.23,.97,abs(rest.x)*.31-.18*rest.y);
      c=mix(c,mix(mix(gold,vec3(1.),.37),gold*.77,sunlight),.32*sheet);
      c+=vec3(.0,.013,.066)*smoothstep(.52,.99,light);
      float edge=1.-smoothstep(.02,.66,abs(n.z));
      float ribbon=band(r.y+.51-.27*r.x,.066)+band(r.x-.7,.036)+band(r.x+.81,.052);
      c*=1.-.31*band(r.y-.49-.23*r.x,.078)-.34*edge;
      c+=vec3(1.,.99,.94)*(.65*ribbon*(.13+.87*edge)+.16*band(r.y+.02,.023)+.42*edge*edge);
      c+=gold*.116*band(r.y-.33,.1);
      vec2 xy=rest.xy+.23*rest.z-vec2(0.,(phase-.51)*.57);
      vec2 bubbles=fizz(xy,9.6)+.73*fizz(xy+3.,21.);
      c*=1.-.48*bubbles.y;
      c+=vec3(1.,.996,.93)*bubbles.x;
      float meniscus=band(abs(n.z)-.285,.083);
      c*=1.-.47*meniscus;
      c+=vec3(1.,.94,.81)*.51*band(abs(n.z)-.109,.056);
      c+=.57*(1.-smoothstep(0.,.095,neck));
      vec2 screen=gl_FragCoord.xy/resolution;
      vec2 offset=refract(vec3(0.,0.,-1.),n,1./1.334).xy*vec2(resolution.y/resolution.x,1.)*lens.x;
      vec4 view=texture2D(behind,clamp(screen+offset*(.13+.36*sheet),.003,.997));
      c=mix(c,view.rgb*mix(gold,vec3(1.),.83),view.a*sheet*.8);
      float t=(phase-.33)*3.6;
      vec3 flow=rest*vec3(.9,.58,.82)-vec3(0.,.22*t,0.);
      vec4 cells=wetCells(flow.xy*.68+vec2(-.16,.32)*flow.z,t);
      float tear=1.-smoothstep(.02,.34,neck);
      float foam=smoothstep(.49,.94,pockets(flow,t)+.23*edge+.22*tear-.15*sheet);
      foam*=.56+.42*cells.a;
      c=mix(c,scum(cells,gold,foam,.56+.41*n.y-.11*n.x),foam);
      float clarity=.265+.69*clamp(edge+ribbon+bubbles.x+abs(light-.7)*2.5+view.a*.75,0.,1.);
      gl_FragColor=vec4(c,mass*controlsMask(screen)*mix(clarity,.98,foam));
    }`
 }))
 obj.frustumCulled=false
 obj.renderOrder=1.8
 obj.tick=(hero,p)=>{
   obj.visible=hero&&p>.297&&p<.815
   phase.value=p
 }
 return obj
}
