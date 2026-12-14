import {beads} from './patina.js'
import {geometry} from './studio.js'
import * as T from 'three'
const tau=Math.PI*2
function rng(seed=138){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}

// Bake a field of tiny lenses in cylinder coordinates. RG stores local position
// across the bead, B is coverage and A is its small displaced contact shadow.
function condensation(){
  const w=2048,h=1344, pixels=new Uint8Array(w*h*4),rand=rng()
  for(let n=0;n<9250;n++){
    const x=Math.floor(rand()*w),y=Math.floor(rand()*h)
    const r=1.1+Math.pow(rand(),6)*(n<1220?16:6)
    const a=r*(.9+rand()*.2), b=r*(1+rand()*.48)
    for(let i=-Math.ceil(a*1.6);i<=a*1.6;i++){
      for(let j=-Math.ceil(b*1.6);j<=b*1.6;j++){
        const u=i/a,v=j/b,k=4*(((x+i+w)%w)+w*((y+j+h)%h))
        const edge=1-u*u-v*v
        const shadow=1-(u-.26)**2-(v+.26)**2
        if(shadow>0)pixels[k+3]=Math.max(pixels[k+3],Math.min(210,shadow*410))
        if(edge>0){
          pixels[k]=127+u*127; pixels[k+1]=127+v*127
          pixels[k+2]=Math.min(255,edge*r*220)
        }
      }
    }
  }
  const map=new T.DataTexture(pixels,w,h)
  map.wrapS=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true;map.needsUpdate=true
  return map
}
const vertexShader=`
 varying vec3 N,P;
 void main(){
  N=normalMatrix*normal;
  P=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragmentShader=`
 uniform sampler2D labels,dew,mark;
 uniform float flavor, sweep, spotlight, opened;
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
   vec3 c=texture2D(labels,uv).rgb;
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
     float depression=length((P.xz+vec2(0.,.355))*vec2(.785,1.));
     brushed-=.15*band(depression,.269,.009);
     brushed+=.16*band(depression,.235,.011);
     vec3 plate=vec3(.975,.976,1.)*(brushed+.084*cos(6.*phi)+.06*P.z);
     vec2 shade=(P.xz-vec2(.024,.235+opened*.035))/vec2(.23,.44);
     plate*=1.-.51*(1.-smoothstep(.76,1.31+opened*.25,length(shade)));
     vec3 hole=vec3(.06,.032,.015)+vec3(.2,.175,.15)*band(depression,.225,.017);
     // Condensation on the lid catches the moving key during the close-up.
     if(cap>.5&&radius<.61&&depression>.29&&length(shade)>1.06){
       vec4 bead=texture2D(dew,P.xz*vec2(.32,.45)+.5);
       vec2 droplet=bead.rg*2.-1.;
       float edge=length(droplet);
       float lightspot=exp(-38.*dot(droplet-vec2(-.3,.41),droplet-vec2(-.3,.41)));
       vec3 tinted=plate*(.71-.27*droplet.y)+.63*band(edge,.84,.125)+lightspot;
       plate=mix(plate*(1.-.26*bead.a),tinted,bead.b);
     }
     plate=mix(plate,hole,opened*(1.-smoothstep(.233,.25,depression)));
     col=mix(col,plate,cap*(1.-smoothstep(.702,.755,radius)));
     col+=spotlight*(1.-cap*.87)*(.18*band(r.x,sweep,.137)+.19*band(r.z,.9,.065));
     if(abs(P.y)<.8){
       float stamp=.76+.23*cos(13.*P.x+sweep*.57)+.13*sin(8.*P.y);
       col=mix(col,vec3(.94,.96,1.)*stamp,smoothstep(.88,.995,n.z));
       col+=.18*band(n.y,.5,.13);
     }
     col+=.26*pow(1.-abs(n.z),4.)+grain*.042;
   } else {
     vec4 drop=texture2D(dew,vec2(phi/6.283185+.5,P.y/4.13+.5));
     vec2 q=drop.rg*2.-1.;
     float d=min(length(q),1.);
     // Keep the mascot readable beneath the fine condensation.
     float clearArt=smoothstep(.24,.56,length(vec2(phi+.09,1.44*(P.y+.46))));
     float cover=drop.b*mix(.09,1.,clearArt);
     vec3 base=paint(phi-.009*q.x*cover,P.y-.009*q.y*cover-.113*spotlight);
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
     col*=1.-.42*drop.a*clearArt*(1.-cover);
     // A bright caustic opposite the light and a small specular reflection.
     float glint=exp(-62.*dot(q-vec2(-.39,.47),q-vec2(-.39,.47)));
     float crescent=band(d,.77,.17)*smoothstep(-.12,.9,dot(q,vec2(.6,-.92)));
     float rim=band(d,.93,.055);
     vec3 water=col*(.94-.51*pow(d,2.)-.15*q.y)+1.8*glint+1.18*crescent+.28*rim;
     water+=.32*band(d,.8,.07)*smoothstep(.24,.78,q.y-q.x);
     col=mix(col,water,cover)+grain*.062;
     col*=mix(vec3(1.),vec3(1.,.967,.953),spotlight);
     col+=spotlight*vec3(.093,.037,.004)*band(P.y,-1.43,.48);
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
let sharedDew
export function buildCan(image){
 const pivot=new T.Group(),can=new T.Group()
 pivot.add(can)
 const map=new T.Texture(image)
 map.needsUpdate=true;map.anisotropy=4
 const flavor={value:0}
 const dew=sharedDew??=condensation()
 const mark=sidePrint()
 const sweep={value:0},spotlight={value:0},opened={value:0}
 const material=metal=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:{
    flavor,sweep,spotlight,opened,mark:{value:mark},labels:{value:map},metal:{value:metal},dew:{value:dew}
 }})
 const steel=material(true),ink=material(false)
 function part(geo,mat=steel,y=0){
   const mesh=new T.Mesh(geo,mat)
   mesh.position.y=y;can.add(mesh);return mesh
 }
 part(geometry('body/ink'),ink)
 part(geometry('body/steel'))
 part(geometry('seams/steel'))
 const dark=new T.MeshBasicMaterial({color:0x524636})
 const opening=part(new T.TorusGeometry(.255,.006,12,80),dark,2.019)
 opening.rotation.x=Math.PI/2;opening.scale.x=1.28;opening.position.z=-.355
 const ring=part(geometry('tab/steel'),steel,2.035)
 ring.rotation.x=-Math.PI/2
 can.add(beads(rng(239)))
 function light(y,t,focus,phase){
   sweep.value=-.39+.33*Math.sin(y*2.1+t*.55)+focus*(.5+.69*Math.sin(phase*14.-.93))
   spotlight.value=focus
   const up=T.MathUtils.smoothstep(phase,.135,.256)
   const down=T.MathUtils.smoothstep(phase,.263,.395)
   ring.rotation.x=-Math.PI/2-(up-down)*.95
   opened.value=T.MathUtils.smoothstep(phase,.203,.267)*(1-T.MathUtils.smoothstep(phase,.855,.99))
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
 float glow=spot+caustic*.83+edge;
 gl_FragColor=vec4(vec3(.23,.16,.08)+glow*1.6,clamp(glow+.32*pow(1.-n.z,.6),0.,1.));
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
