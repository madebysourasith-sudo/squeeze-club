import {canEnd,outerShell} from './lid.js'
import {microdew} from './microdew.js'
import {geometry} from './studio.js'
import * as T from 'three'
const tau=Math.PI*2
function rng(seed=138){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}

const vertexShader=`
 varying vec3 N,P;
 void main(){
  N=normalMatrix*normal;
  P=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragmentShader=`
 uniform sampler2D labels,mark,probe;
 uniform float flash;
 uniform vec2 keyCard;
 uniform float flavor, sweep, spotlight;
 uniform bool metal;
 varying vec3 N,P;
 float sq(float x){return x*x;}
 float noise(vec2 co){return fract(52.982*fract(dot(co,vec2(.06711056,.00583715))))-.5;}
 float band(float x,float p,float w){return exp(-sq((x-p)/w));}
 vec3 paint(float phi,float y){
   vec2 tc=vec2(fract(.5+phi/3.14159265)-.5,y/3.80);
   tc.x*=1.38;
   vec2 uv=clamp(tc+.5,vec2(.009),vec2(.991));
   uv.x=(flavor+uv.x)/3.;
   vec3 c=texture2D(labels,uv,-.45).rgb;
   if(abs(tc.x)>.486)c=textureLod(labels,uv,0.).rgb;
   if(tc.y>.025 && flavor<.1)c+=vec3(.0,.185,.018)*(1.-smoothstep(.06,.3,c.g));
   // Side print between the two fronts of the can.
   vec2 st=vec2((fract(phi/3.14159265)-.5)*4.88+.5,y/3.25+.5);
   float stamp=texture2D(mark,clamp(st,.002,.998)).a;
   return mix(c,vec3(.024,.108,.041),stamp);
 }
 void main(){
   vec3 n=normalize(N);
   vec3 r=reflect(vec3(0.,0.,-1.),n);
   vec3 key=normalize(vec3(-.72,.62,.55));
   float phi=atan(P.x,P.z);
   float grain=noise(gl_FragCoord.xy);
   float light=dot(key,n);
   vec3 col;
   vec2 reflectUV=vec2(.5+atan(r.x,-r.z)*.159155,.5+.31831*asin(clamp(r.y,-1.,1.)));
   vec3 studio=texture2D(probe,reflectUV).rgb;
   if(metal){
     // Reflections of broad softboxes, black flags and the warm studio floor.
     float lum=.39+.16*r.y+.31*sin(8.*r.x+2.*r.y)
       +.53*band(r.x,-.48,.15)+.32*band(r.x,.45,.12)
       +.7*band(r.x,.86,.065)+.6*band(r.y,.62,.19)
       +.5*band(r.y,-.38,.07)+.097*sin(34.*r.x+14.*r.y);
     col=mix(vec3(.91,.78,.62),vec3(1.,.985,.96),smoothstep(-.9,.42,r.y))*lum;
     float cap=smoothstep(1.96,2.,P.y);
     float brush=noise(floor(vec2(length(P.xz)*1500.,phi*2.)));
     float angle=phi+sweep*.7;
     float brushed=.57+.064*cos(angle*2.)+.095*sin(angle*4.)+.122*band(P.x,sweep,.33)+.04*brush;
     float radius=length(P.xz);
     brushed+=.31*band(radius,.688,.006)-.12*band(radius,.668,.008)
       -.16*band(radius,.61,.009)+.12*band(radius,.59,.009);
     vec3 plate=vec3(.975,.976,1.)*(brushed+.084*cos(6.*phi)+.06*P.z);
     col=mix(col,plate,cap*(1.-smoothstep(.702,.755,radius)));
     col+=spotlight*(1.-cap*.87)*(.18*band(r.x,sweep,.137)+.19*band(r.z,.9,.065));
     if(abs(P.y)<.8){
       float stamp=.76+.23*cos(13.*P.x+sweep*.57)+.13*sin(8.*P.y);
       col=mix(col,vec3(.94,.96,1.)*stamp,smoothstep(.88,.995,n.z));
       col+=.18*band(n.y,.5,.13);
     }
     if(P.y< -1.8){
       col*=vec3(.96,.946,.926)*(.69+.32*band(P.y,-2.02,.043));
       col+=vec3(.26,.248,.238)*band(P.y,-1.977,.013);
     }
     float roll=1.-smoothstep(.79,.98,abs(n.y));
     col=mix(col,studio*studio*1.24,.31*roll);
     col+=.17*pow(1.-abs(n.z),4.)+grain*.07;
     col*=1.-.39*band(radius,.806,.025)*cap;
     col*=1.-.28*band(P.y,1.987,.025);
     col+=.22*band(P.y,2.054,.007);
     col+=vec3(.21,.171,.116)*band(P.y,-1.971,.018);
     col*=1.-.27*band(P.y,-2.048,.016);
   } else {
     vec3 base=paint(phi,P.y-.113*spotlight-.058*(1.-spotlight));
     float height=P.y;
     float value=.61+.36*smoothstep(-.6,.67,light)+.028*n.z
       +.028*height/2.+.12*band(n.x,.92,.07);
     value-=.13*band(height,1.97,.045)+.08*band(height,-1.86,.035);
     vec3 tint=mix(vec3(1.,.92,.78),vec3(1.),smoothstep(-.3,.48,light));
     col=base*tint*value*(1.-.12*band(n.x,.72,.22)-.07*band(n.x,-.78,.13));
     col+=vec3(1.,.97,.9)*(.19*band(n.x,-.54,.072)*(.62+.38*n.y)
       +.036*band(n.x,-.33,.26)+.12*band(n.x,.82,.04)
       +.31*pow(max(dot(n,normalize(key+vec3(0,0,1))),0.),38.)
       +.72*pow(1.-max(n.z,0.),5.)+.15*band(n.x,-.86,.028)+.13*band(n.x,.65,.064));
     float strip=band(n.x,sweep,.079)+.35*band(n.x,sweep+.19,.038);
     col+=vec3(1.,.95,.82)*(.041+.105*spotlight)*strip*(.75+.25*n.y);
     col+=vec3(.47,.21,1.)*spotlight*(.47*band(n.x,-.93,.087)+.34*band(n.x,.93,.072));
     // Negative fill in the right third, a softbox feathering across the left
     // and a warm reflection at the base of the printed aluminium shoulder.
     float side=band(n.x,.49,.31);
     float low=1.-smoothstep(-2.,-.35,P.y);
     col*=vec3(1.,.986,.956)*(1.-.205*side-.105*low);
     col+=vec3(.10,.082,.022)*low;
     col*=vec3(.965,.946,.982);
     col*=1.-.066*band(n.x,-.57,.38);
     col+=vec3(.53,.442,.245)*band(n.x,.876,.057);
     col+=vec3(.62,.59,.47)*band(P.y,1.817,.039)*band(n.x,-.31,.36);
     col+=vec3(.093,.083,.041)*band(n.x,.75,.14);
     col*=1.-.36*band(P.y,1.935,.058);
     col+=.073*pow(studio,vec3(4.))*(.25+.75*max(0.,n.z));
     col+=vec3(.125,.113,.08)*band(n.x,-.63,.09)*(.65+.35*n.y);
     col+=grain*(.11-.049*flash);
     col*=mix(vec3(1.),vec3(1.,.967,.953),spotlight);
     col+=spotlight*vec3(.093,.037,.004)*band(P.y,-1.43,.48);
     col+=flash*(col*.24*band(n.x,.55,.4)+vec3(.82,.79,.71)*band(P.y,1.81,.048)*band(n.x,-.7,.26));
     col+=flash*vec3(1.,1.,.97)*band(n.x,-.798,.066)*band(P.y,1.8,.15);
   }
   // The strip light has a feathered edge, a narrow hot core and
   // a dark flag alongside it. It glides across ink, water and rolled metal.
   if(keyCard.y>0.){
     float axis=n.x+.073*P.y-keyCard.x;
     float soft=band(axis,0.,.171);
     float streak=band(axis,.031,.034);
     float sky=.52+.48*smoothstep(-1.65,1.97,P.y);
     col*=1.-keyCard.y*.097*band(axis,-.22,.094);
     col+=keyCard.y*vec3(.92,.97,1.)*sky*(soft+.72*streak)
          *(metal?.37:.075+.11*clamp(col.g,0.,1.));
   }
   gl_FragColor=vec4(col,1.);
 }`
function sidePrint(){
 const paper=document.createElement('canvas')
 paper.width=256;paper.height=1280
 const g=paper.getContext('2d')
 g.translate(128,640)
 g.rotate(-Math.PI/2)
 g.textAlign='center'
 g.font='175px Bangers'
 g.lineWidth=6
 g.fillText('Squeeze Club',0,65)
 g.strokeText('Squeeze Club',0,65)
 for(const side of [-1,1]){
    g.save();g.translate(side*518,0)
    for(let j=0;j<8;j++){g.rotate(Math.PI/4);g.fillRect(-9,0,18,70)}
    g.restore()
 }
 return new T.CanvasTexture(paper)
}
export function buildCan(image,probe){
 const pivot=new T.Group(),can=new T.Group()
 pivot.add(can)
 const map=new T.Texture(image)
 map.needsUpdate=true;map.anisotropy=4
 const flavor={value:0}
 const mark=sidePrint()
 const keyCard={value:new T.Vector2()}
 const sweep={value:0},spotlight={value:0},flash={value:0}
 const material=metal=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
    flavor,sweep,spotlight,flash,keyCard,probe:{value:probe},mark:{value:mark},labels:{value:map},metal:{value:metal}
 }})
 const steel=material(true),ink=material(false)
 function part(geo,mat=steel,y=0){
   const mesh=new T.Mesh(geo,mat)
   mesh.position.y=y;can.add(mesh);return mesh
 }
 part(geometry('body/ink'),ink)
 part(outerShell(geometry('body/steel')))
 part(outerShell(geometry('seams/steel')))
 const operate=canEnd(can,sweep,flavor)
 can.add(microdew(rng(138)))
 function light(y,t,focus,phase,burst,entry){
   const fade=1-T.MathUtils.smoothstep(y,0,.51)
   const first=T.MathUtils.smoothstep(entry,.17,1.17)
   const idle=.79+.17*Math.sin(t*.82)-.47*pivot.rotation.z
   const axis=-1.21+(idle+1.21)*first-.37*can.rotation.y
   flash.value=burst?T.MathUtils.smoothstep(phase,.24,.47)*(1-T.MathUtils.smoothstep(phase,.69,.89)):0
   keyCard.value.set(axis,fade*(.58+.42*(1-first)+.42*flash.value))
   sweep.value=-.39+.33*Math.sin(y*2.1+t*.55)+focus*(.5+.69*Math.sin(phase*14.-.93))
   spotlight.value=focus
   operate(phase)
 }
 return {can,pivot,flavor,light,labelMap:map}
}

// Small effervescent bubbles in front of and behind the tin.
export function bubbles(){
 const rand=rng(64),list=[]
 const geometry=new T.SphereGeometry(1,14,10)
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:`varying vec3 v;void main(){v=normal;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 v;
 void main(){vec3 n=normalize(v);
 float edge=pow(1.-n.z,1.8);
 float spot=pow(max(dot(n,normalize(vec3(-.49,.55,.68))),0.),45.);
 float caustic=pow(max(dot(n,normalize(vec3(.44,-.72,.55))),0.),8.);
 float meniscus=exp(-abs(n.z-.465)*9.);
 float glow=spot+caustic*.82+edge*.83;
 vec3 tint=vec3(.21,.116,.025)+glow*1.62;
 tint*=1.-.65*meniscus;
 gl_FragColor=vec4(tint,clamp(glow+.42*meniscus+.16*pow(1.-n.z,.6),0.,1.));
 }`})
 const mesh=new T.InstancedMesh(geometry,mat,105)
 mesh.frustumCulled=false
 for(let i=0;i<mesh.count;i++)list.push({p:rand(),x:(rand()-.5)*.68,z:rand()*3-1.35,size:.009+.057*rand()**3,v:.024+rand()*.075})
 const obj=new T.Object3D()
 function tick(time,pop,strength=1){
   list.forEach(({p,x,z,size,v},i)=>{
     const s=(p+time*v)%1
     obj.position.set((i%2?1:-1)*(1.09+x+.11*Math.sin(tau*s+i))+.32*(s-.5),4.15*(s-.5),z)
     obj.position.x*=1+pop*.34;obj.position.y+=pop*size*7
     obj.scale.setScalar(size*strength*Math.sin(s*Math.PI)**.55*(1+pop*.7))
     obj.updateMatrix()
     mesh.setMatrixAt(i,obj.matrix)
   })
   mesh.instanceMatrix.needsUpdate=true
 }
 return {mesh,tick}
}
