import * as T from 'three'

const tau=Math.PI*2
const smooth=T.MathUtils.smoothstep
const hinge=.568
// Local lid coordinates use +y toward the mouth and +z out of the can.
// The tab's bridge bends just beyond the rivet. The scored metal folds
// on the opposite side of the aperture and stays attached at the chord.
export function openingPose(p){
 const lift=smooth(p,.132,.212)
 const press=smooth(p,.206,.247)
 const vent=smooth(p,.222,.244)
 const settle=smooth(p,.262,.377)
 const active=1-smooth(p,.86,1)
 const spring=smooth(p,.237,.252)*(1-smooth(p,.252,.273))
 const tab=(.23*lift+.55*press+.044*spring-.74*settle)*active
 // The underside of the nose first takes up clearance. Its travel sets
 // the panel angle until the vent releases pressure and the score tears.
 const indent=Math.max(0,.128*Math.sin(tab)+.006*Math.cos(tab)-.029)
 const contact=Math.atan2(indent,.374)
 const flap=(contact*(1-smooth(p,.229,.26))+1.31*smooth(p,.227,.259)
   +.052*smooth(p,.253,.264)*(1-smooth(p,.264,.28)))*active
 return [tab,flap,vent*active,smooth(p,.232,.273)*(1-smooth(p,.288,.37))]
}

// Keep the rolled outer rim, but remove the old center fan, embossed rings
// and solid rivet from the Blender batches. The new opening has physical depth.
export function outerShell(g){
 const a=g.attributes.position,idx=g.index.array,keep=[]
 const center=i=>a.getY(i)>1.999&&Math.hypot(a.getX(i),a.getZ(i))<.684
 for(let i=0;i<idx.length;i+=3){
   if(center(idx[i])&&center(idx[i+1])&&center(idx[i+2]))continue
   keep.push(idx[i],idx[i+1],idx[i+2])
 }
 const shell=new T.BufferGeometry()
 shell.setAttribute('position',a)
 shell.setAttribute('normal',g.attributes.normal)
 shell.setIndex(keep)
 return shell
}

function mouth(scale=1){
 const points=[]
 for(let j=0;j<120;j++){
   const a=tau*j/120,c=Math.cos(a),s=Math.sin(a)
   const x=.303*c*(1+.15*s)*scale,y=Math.min(hinge,.318+.259*s*scale)
   // Keep the hinge chord fixed even though the score offsets both outlines.
   if(j===30)points.push(new T.Vector2(.068,hinge),new T.Vector2(-.068,hinge))
   if(y>.548&&Math.abs(x)<.081)continue
   points.push(new T.Vector2(x,y))
 }
 return points
}
function ellipse(x,y,w,h){
 return Array.from({length:96},(_,i)=>new T.Vector2(x+w*Math.cos(tau*i/96),y+h*Math.sin(tau*i/96)))
}
function stamp(shape,z,thick,round){
 const g=new T.ExtrudeGeometry(shape,{depth:thick-2*round,steps:1,curveSegments:15,
   bevelSegments:4,bevelThickness:round,bevelSize:round,bevelEnabled:true})
 return g.translate(0,0,z+round)
}
function drawTab(){
 // A rolled, broad finger loop, a pierced U-slot and a short pressing nose.
 const tab=new T.Shape()
 tab.moveTo(0,.192)
 tab.bezierCurveTo(.106,.192,.151,.102,.161,.039)
 tab.bezierCurveTo(.17,-.064,.207,-.201,.211,-.337)
 tab.bezierCurveTo(.216,-.487,.17,-.566,0,-.566)
 tab.bezierCurveTo(-.17,-.566,-.216,-.487,-.211,-.337)
 tab.bezierCurveTo(-.207,-.201,-.17,-.064,-.161,.039)
 tab.bezierCurveTo(-.151,.102,-.106,.192,0,.192)
 const pull=new T.Path()
 pull.moveTo(0,-.491)
 pull.bezierCurveTo(.114,-.491,.151,-.442,.15,-.343)
 pull.bezierCurveTo(.149,-.265,.109,-.224,0,-.224)
 pull.bezierCurveTo(-.109,-.224,-.149,-.265,-.15,-.343)
 pull.bezierCurveTo(-.151,-.442,-.114,-.491,0,-.491)
 const slot=new T.Path()
 slot.moveTo(-.078,.087)
 slot.bezierCurveTo(-.12,.075,-.132,-.016,-.134,-.063)
 slot.bezierCurveTo(-.136,-.197,.136,-.197,.134,-.063)
 slot.bezierCurveTo(.132,-.016,.12,.075,.078,.087)
 slot.lineTo(-.078,.087)
 tab.holes.push(pull,slot)
 return stamp(tab,.014,.03,.012)
}
function tongue(){
 const anchor=new T.Shape()
 anchor.moveTo(-.072,.08);anchor.lineTo(.072,.08)
 anchor.lineTo(.086,-.024)
 anchor.bezierCurveTo(.088,-.141,-.088,-.141,-.086,-.024)
 anchor.closePath()
 const g=stamp(anchor,.006,.012,.004)
 const a=g.attributes.position
 for(let i=0;i<a.count;i++)a.setZ(i,a.getZ(i)+.018*smooth(a.getY(i),.016,.075))
 g.computeVertexNormals()
 return g
}
function rivet(){
 const points=[[0,.0],[.045,0],[.045,.015],[.061,.019],[.066,.024],[.066,.031],
 [.062,.038],[.052,.043],[.042,.044],[.036,.041],[.028,.041],[0,.043]]
 return new T.LatheGeometry(points.map(([r,h])=>new T.Vector2(r,h)),72)
   .rotateX(Math.PI/2).translate(0,-.026,0)
}

// Batch the sheet, score, moving pieces and soda surface in a single draw.
function makeLid(){
 const xyz=[],norm=[],part=[],indices=[]
 function append(g,k){
   const a=g.attributes.position,n=g.attributes.normal,offset=part.length
   for(let i=0;i<a.count;i++){
     xyz.push(a.getX(i),a.getY(i),a.getZ(i))
     norm.push(n.getX(i),n.getY(i),n.getZ(i))
     part.push(k)
   }
   if(g.index)for(const i of g.index.array)indices.push(offset+i)
   else for(let i=0;i<a.count;i++)indices.push(offset+i)
   g.dispose()
 }
 const deck=new T.Shape(ellipse(0,0,.685,.685))
 deck.holes.push(new T.Path(mouth(1.012)))
 append(stamp(deck,-.014,.014,.003),0)
 append(stamp(new T.Shape(mouth(.979)),-.014,.012,.0035),1)
 append(drawTab(),2)
 append(tongue(),3)
 append(rivet(),4)
 append(new T.CircleGeometry(.63,80).translate(0,.17,-.119),5)
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(norm,3))
 geo.setAttribute('piece',new T.Float32BufferAttribute(part,1))
 geo.setIndex(indices)
 return geo
}

const vertexShader=`
attribute float piece;
uniform vec4 action;
varying vec3 eye,N,local,point;
varying float kind,land;
mat2 turn(float a){
 float s=sin(a),c=cos(a);
 return mat2(c,s,-s,c);
}
void main(){
 vec3 p=position,n=normal;
 kind=piece;local=p;land=abs(n.z);
 if(piece==2. || piece==1.){
   vec2 pin=piece==2.?vec2(.074,.029):vec2(.568,-.002);
   mat2 r=turn(piece==2.?-action.x:action.y);
   p.yz=pin+r*(p.yz-pin);
   n.yz=r*n.yz;
 }
 if(piece==5.)p.z+=.094*action.w;
 point=p;
 vec4 v=modelViewMatrix*vec4(p,1.);
 eye=-v.xyz;N=normalMatrix*n;
 gl_Position=projectionMatrix*v;
}`

const fragmentShader=`
uniform vec4 action;
uniform sampler2D dew;
uniform float sweep,flavor;
varying vec3 eye,N,local,point;
varying float kind,land;
float band(float x,float r,float w){float d=(x-r)/w;return exp(-d*d);}
float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))))-.5;}
float aperture(vec2 p){
 float y=(p.y-.318)/.259;
 return length(vec2(p.x/(.303*(1.+.15*y)),y));
}
vec3 studio(vec3 r){
 float a=r.x+.22*r.y;
 float l=.28+.13*r.y+.09*r.z+.1*sin(8.*a)+.045*sin(23.*r.y);
 l+=.81*band(a,-.42,.18)+.59*band(r.y,.41,.095)+.77*band(a,.73,.085)
  +.54*band(r.y,-.84,.076)+.25*band(a,.035,.23);
 vec3 c=mix(vec3(.77,.81,1.),vec3(1.,.965,.885),smoothstep(-.66,.24,r.y))*l;
 return c+vec3(.87,.68,.49)*.38*band(a,-.84,.075);
}
// Fine, irregular gas cells collect at the liquid's edge. Only the small
// exposed drink surface needs this extra work.
float cells(vec2 uv,float seed){
 vec2 id=floor(uv),q=fract(uv)-.5;
 float r=.16+.56*(noise(id+seed)+.5);
 q+=vec2(noise(id.yx+seed*2.),noise(id*3.-seed))*(.93-r);
 float dist=length(q)/r;
 float crescent=band(dist,.78,.15)*(.36+.32*cos(atan(q.y,q.x)*2.+1.2));
 float glint=band(length(q/r+vec2(.24,-.24)),0.,.21);
 return (crescent+1.2*glint)*(1.-smoothstep(.41,.53,max(abs(fract(uv).x-.5),abs(fract(uv).y-.5))));
}
void main(){
 vec2 p=local.xy;
 vec3 v=normalize(eye),n=normalize(N);
 if(!gl_FrontFacing)n=-n;
 vec3 R=reflect(-v,n);
 float rad=length(p),d=aperture(p);
 float grain=noise(gl_FragCoord.xy);
 float streak=noise(floor(vec2((p.y+.06*p.x)*1990.,p.x*10.)));
 vec3 dye=flavor<.5?vec3(1.,.56,.09):flavor<1.5?vec3(1.,.26,.105):vec3(.63,.93,.11);
 float h=action.x;
 if(kind>4.5){
   // Meniscus in shadow behind the torn edge, with a moving reflected strip.
   float ripples=sin(57.*p.x+sin(34.*p.y)+action.w*11.)*.017+sin(87.*p.y+action.w*6.)*.008;
   float line=p.y+.22*p.x+ripples;
   float flow=action.w;
   vec2 q=p+vec2(ripples*.23,.036*flow);
   float foam=cells(q*20.,4.)+.61*cells(mat2(.7,.71,-.71,.7)*q*43.,11.);
   float eddy=.17*sin(23.*p.y+flow*4.+4.*p.x)+.13*sin(38.*p.x+9.*p.y-flow*6.);
   float lace=smoothstep(.49,.86,d+ripples*6.+eddy);
   float occlusion=1.-.79*smoothstep(.74,1.04,d);
   float surge=smoothstep(.02,.84,flow);
   float crest=lace*(.16+.84*surge)*occlusion;
   vec3 soda=vec3(.044,.028,.024)+dye*(.047+.026*sin(14.*p.y)+.11*surge);
   soda+=vec3(1.,.93,.8)*(.43*band(line,.396,.009)+.13*band(line,.358,.008))*(.21+.71*surge);
   soda+=mix(dye,vec3(.95,.88,.78),.62)*(.29*crest+.06*surge);
   soda+=mix(dye,vec3(1.,.97,.9),.86)*foam*(.075+.95*crest+.49*surge);
   soda*=.64+.36*occlusion;
   soda=mix(vec3(.091,.074,.065),soda,action.z);
   gl_FragColor=vec4(soda+.015*grain,1.);return;
 }
 vec3 env=studio(R);
 float face=smoothstep(.68,.99,land);
 float brush=.031*grain+.049*streak;
 vec3 col=env;
 if(kind<1.5){
   float phi=atan(p.y,p.x);
   float wash=.565+.065*cos(2.*phi+sweep*.5)+.047*sin(4.*phi-.5)+.125*band(p.x,sweep*.47,.21)
      +.056*sin(7.*p.y+2.*p.x)+.09*band(p.x+.3*p.y,-.39,.12);
   wash+=.022*noise(floor(vec2(rad*1940.,phi*6.)));
   // Rolled annular ribs, a pressed finger well and a hairline score.
   wash+=.12*band(rad,.646,.009)-.18*band(rad,.633,.007)+.07*band(rad,.618,.009);
   float well=length((p-vec2(0.,-.383))/vec2(.236,.209));
   float bevel=band(well,1.,.091);
   wash+=bevel*clamp(1.22*p.x-1.5*(p.y+.383),-.29,.26)-.095*(1.-smoothstep(.88,1.,well));
   wash+=.098*band(d,1.072,.027)-.14*band(d,1.043,.024);
   if(kind>.5){
     wash+=.19*band(d,.876,.036)-.15*band(d,.828,.042)+.04*band(d,.75,.055);
     wash+=.13*band(p.x+.25*p.y,.045,.128);
   }
   // The tab's projected shadow foreshortens and softens as the handle rises.
   float len=.36*cos(h);
   vec2 s=p-vec2(.02+.056*h,.071-len-.088*h);
   float outside=length(s/vec2(.217,len+.024));
   float inner=length((s+vec2(0.,len*.21))/vec2(.145,len*.35));
   float penumbra=.10+h*.44;
   float shade=(1.-smoothstep(.83-penumbra,1.08+penumbra,outside))
       *(.14+.86*smoothstep(.81-penumbra,1.06+penumbra,inner));
   wash*=1.-shade*(.63-.12*h);
   wash*=1.-.52*band(length(p-vec2(0.,-.026)),.073,.049);
   wash*=1.-.25*band(length((p-vec2(.012,.115))*vec2(.78,1.)),.089,.049);
   col=mix(env,vec3(.966,.977,1.)*(wash+brush)+.085*env,face);
   if(kind>.5){
     col*=mix(vec3(1.),vec3(.10,.083,.072),smoothstep(.002,.105,-point.z));
     col+=dye*.041*action.z;
   }
   if(kind<.5&&rad<.615&&d>1.1&&outside>1.04){
     vec4 bead=texture2D(dew,p*vec2(.32,-.45)+.5);
     vec2 uv=bead.rg*2.-1.;
     vec3 wet=col*(.66-.26*uv.y)+.59*band(length(uv),.84,.125)+1.1*band(length(uv-vec2(-.3,.41)),0.,.17);
     col=mix(col*(1.-.28*bead.a),wet,bead.b);
   }
 }else{
   // Brushed flat lands between the rolled, highly specular edges.
   float satin=.53+.17*cos(14.*p.x+1.4*p.y+sweep)+.15*band(p.x+.31*p.y,-.21,.09)
     +.093*sin(11.*p.y+9.*p.x)+.05*sweep+brush;
   float facing=abs(dot(n,v));
   float broad=face;
   float pull=length((p-vec2(0.,-.357))/vec2(.153,.135));
   if(kind<2.5){
     satin+=.077*band(pull,1.17,.042)-.082*band(pull,1.22,.044);
     satin+=.068*band(p.y+.6*p.x*p.x,-.196,.005)*(1.-smoothstep(.136,.164,abs(p.x)));
     satin+=.09*band(abs(p.x)-.04*abs(p.y),.144,.006);
   }
   col=mix(env,vec3(.96,.984,1.)*satin+env*.23,broad*.88);
   if(kind>2.5&&kind<3.5)col*=.74;
   if(kind>3.5){
     float r=length(p-vec2(0.,-.026));
     col=mix(col,env,.44)+.14*band(r,.042,.005)-.12*band(r,.034,.004);
   }
   col+=.13*pow(1.-facing,3.);
 }
 gl_FragColor=vec4(max(vec3(.035),col)+.018*grain,1.);
}`

export function canEnd(can,sweep,flavor,dew){
 const action={value:new T.Vector4()}
 const mat=new T.ShaderMaterial({uniforms:{action,sweep,flavor,dew:{value:dew}},
   vertexShader,fragmentShader,side:T.DoubleSide})
 const lid=new T.Mesh(makeLid(),mat)
 lid.rotation.x=-Math.PI/2
 lid.position.y=2.011
 can.add(lid)
 return p=>action.value.fromArray(openingPose(p))
}
