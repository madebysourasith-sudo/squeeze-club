import {frothField,gasVertex} from './carbonation.js'
// Surface motion in can radii. The same deformation is used for both the
// entrance and exit interfaces of the closed Blender mesh.
export const liquidVertex=`
 ${gasVertex}
 uniform float release,age,fall,clock,thin,heroShot,headroom;
 #ifndef BEAD
 attribute vec3 rest,exposure0,exposure1;
 varying vec3 projectA,projectB;
 // Match the shifted Blender camera (horizontal sensor fit) before
 // the stage rotation, entrance animation and portrait layout are applied.
 vec3 exposure(vec3 v){
   float w=1.-v.z*(.176/5.8);
   vec2 xy=vec2(1.052*v.x,.918*v.y+.055+1.08*w);
   return vec3(.5*w+xy/vec2(11.8,5.31),w);
 }
 varying vec3 parcel;
 varying float membrane;
 #endif
 varying vec3 pos,norm,eye;
 varying float depth;
 void main(){
  #ifdef BEAD
    pos=(instanceMatrix*vec4(position,1.)).xyz;
    mat3 m=mat3(instanceMatrix);
    norm=normalize(normalMatrix*m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
  #else
    // Vertex positions already include FLIP transport. Keep only the
    // framing at the entrance, the exit translation and the mobile fit.
    vec3 fit=vec3(mix(1.052,.556,thin),.918,1.)*(.36+.64*release);
    pos=position*fit;
    parcel=rest;
    membrane=1.;
    projectA=exposure(exposure0);
    projectB=exposure(exposure1);
    pos.y+=.47*(1.-release)+.055*release-3.55*fall;
    if(heroShot>.5){
      // Reframe the cached crown relative to the open lid. The proxy,
      // exit surface and glass all share this same rising sheet.
      float lift=smoothstep(.0,.79,release);
      float spread=.052+.83*release+.32*fall;
      float u=clamp((position.y+2.63)/2.23,0.,1.);
      float flare=.195+.62*u*u*(3.-2.*u)+.118*release;
      float slope=.62*6.*u*(1.-u)/2.23;
      fit=vec3(mix(.835,.513,thin)*spread*flare,(.099+.731*lift)*headroom,spread*flare);
      pos=position*fit;
      // Trailing folds unload at different times. Use material coordinates
      // so that detached parcels fall consistently in the depth and colour passes.
      float lobe=sin(1.44*rest.x-.57*rest.z)+.46*sin(3.*rest.x+rest.y);
      float t=max(0.,sqrt(fall)-.103*lobe);
      pos.y+=2.054+1.035*lift*headroom+1.32*fit.y-4.38*t*t;
      pos.x+=.39*t*rest.x;
      pos.z-=.27*(1.-release);
      vec3 n=normal/fit;
      n.y-=dot(n.xz,pos.xz)*slope/(fit.y*flare);

      // A traveling ridge crosses the sheet as the pressure falls. Its
      // gradient rotates both the exit normal and the reflected highlight.
      float wave=2.26*pos.x+1.43*pos.z+8.4*age;
      float curl=1.49*pos.x-.81*pos.z-4.9*age;
      float H=lift*headroom;
      pos.y+=H*(.174*sin(wave)+.269*sin(curl)-.115*pos.x-.038*pos.x*pos.x);
      n.x-=n.y*H*(.393*cos(wave)+.401*cos(curl)-.115-.076*pos.x);
      n.z-=n.y*H*(.249*cos(wave)-.218*cos(curl));
      // Roll the thinnest margin forward rather than clipping its peaks.
      float tip=max(0.,(pos.y-2.)/headroom-1.46);
      float fold=1.+.42*tip;
      pos.y-=headroom*tip*(1.-1./fold);
      n.y*=fold*fold;
      pos.x+=.116*lift*(pos.y-2.);
      n.y-=.116*lift*n.x;
      // Apertures open first on the stretched margins, then sweep in
      // towards the source. Keep the test identical on all three passes.
      vec3 k=rest*vec3(6.7,5.1,6.2);
      float cell=sin(k.x+cos(k.y))+sin(k.y+.82*k.z)+cos(1.37*k.z-k.x);
      cell+=.42*sin(k.y*2.4+k.x*1.9)+.27*cos(2.8*k.z-4.*k.y);
      membrane=.853+.143*cell-.069*abs(rest.x)-1.55*smoothstep(.741,1.24,age-.051*lobe);
      norm=normalize(normalMatrix*n);
    }else norm=normalize(normalMatrix*(normal/fit));
  #endif
  vec4 p=modelViewMatrix*vec4(pos,1.);
  eye=-p.xyz;
  pos=(p.xyz-modelViewMatrix[3].xyz)/length(modelViewMatrix[0].xyz);
  depth=pos.z;
  gl_Position=projectionMatrix*p;
  #ifdef BUBBLE_PASS
    float gasOn=smoothstep(.19,.82,release)*(1.-smoothstep(.89,1.22,age));
    entrain(rest-vec3(0.,.14*age,-.038*age),norm,membrane,age,gasOn);
  #endif
 }`

// Store view-space exit normals and 16-bit relative distance in RGBA8.
// No floating point color-buffer extension is needed on mobile.
export const exitFragment=`
 varying vec3 norm;
 varying float depth,membrane;
 void main(){
   if(membrane<0.)discard;
   vec3 n=normalize(norm);
   float z=clamp(depth*.08+.5,.001,.999);
   vec2 packedZ=fract(z*vec2(1.,255.));
   packedZ.x-=packedZ.y/255.;
   // Octahedral encoding keeps grazing exit normals on the correct hemisphere.
   // Centre the exit hemisphere on the atlas to avoid bilinear seams.
   n.z=-n.z;
   n/=abs(n.x)+abs(n.y)+abs(n.z);
   vec2 oct=n.z>=0.?n.xy:(1.-abs(n.yx))*mix(vec2(-1.),vec2(1.),step(vec2(0.),n.xy));
   gl_FragColor=vec4(oct*.5+.5,packedZ);
 }`
// The falling edge of the hero wave passes behind the navigation.
export const controlsMask=`
 float controlsMask(vec2 uv){
   float narrow=step(resolution.x,resolution.y);
   float bottom=smoothstep(.108,.177,uv.y);
   float copy=smoothstep(.238,.35,uv.x);
   float top=1.-smoothstep(mix(.877,.68,narrow),mix(.933,.724,narrow),uv.y);
   return top*bottom*mix(copy,1.,narrow);
 }`
export const glassFragment=`
 uniform float flavor,opacity,clock,age,heroShot;
 ${frothField}
 #ifdef AERATED
 varying vec3 gasCoord;
 #endif
 #ifndef BEAD
 varying vec3 parcel;
 varying float membrane;
 #endif
 uniform sampler2D behind,backWall,pool;
 #ifndef BEAD
 uniform sampler2D cyclesA,cyclesB;
 uniform float readyPlate;
 uniform vec3 plateTime;
 varying vec3 projectA,projectB;
 vec4 plate(sampler2D atlas,vec3 proj,float index){
   vec2 p=proj.xy/proj.z;
   vec2 edge=min(p,1.-p);
   vec2 tile=vec2(mod(index,3.),5.-floor(index/3.));
   vec2 st=(tile+clamp(p,.0015,.9985))/vec2(3.,6.);
   return texture2D(atlas,st)*smoothstep(.0015,.009,min(edge.x,edge.y));
 }
 // The atlas is premultiplied. Normalising after interpolation prevents
 // dark outlines on disocclusion or when one projection crosses a tip.
 vec4 radiance(){
   vec4 a=plate(cyclesA,projectA,plateTime.x);
   vec4 b=plate(cyclesB,projectB,plateTime.y);
   vec4 c=mix(a,b,plateTime.z);
   vec3 rgb=c.rgb/max(c.a,.001);
   // Grade the warm bounce separately from the violet cove. Keep white
   // studio panels neutral, even when changing the drink flavour.
   float gold=smoothstep(.045,.38,rgb.r-rgb.b);
   rgb=clamp((rgb-.5)*1.13+.48,.0,1.);
   rgb+=gold*vec3(.08,.056,-.16);
   gold=max(0.,rgb.r-rgb.b);
   if(flavor>1.5)rgb+=gold*vec3(-.56,.27,.01);
   else if(flavor>.5)rgb+=gold*vec3(.10,-.36,.08);
   return vec4(clamp(rgb,0.,1.),smoothstep(.06,.79,c.a)*readyPlate);
 }
 #endif
 uniform vec2 resolution;
 ${controlsMask}
 varying vec3 pos,norm,eye;
 varying float depth;
 // Filter narrow emitters over the pixel footprint as crests turn edge-on.
 float band(float x,float w){
   float footprint=min(.19,fwidth(x));
   float radius=inversesqrt(w*w+.125*footprint*footprint);
   float d=x*radius;
   return w*radius*exp(-d*d);
 }
 float spot(vec3 d,vec3 l,float k){return pow(max(0.,dot(d,normalize(l))),k);}
 float hash(vec3 p){
   p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);
 }
 float field(vec3 p){
   vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
   vec3 d=vec3(0.,1.,0.);
   vec4 v=vec4(hash(i),hash(i+d.yxx),hash(i+d.xyx),hash(i+d.yyx));
   i.z+=1.;
   vec4 w=vec4(hash(i),hash(i+d.yxx),hash(i+d.xyx),hash(i+d.yyx));
   vec4 k=mix(v,w,f.z);
   return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);
 }
 uniform vec2 lens;
 uniform mat3 toCan;
 uniform vec4 fruitBounds[3];
 uniform sampler2D labelMap;
 const float ior=1.338;
 // Unpolarized reflectance between air and the liquid.
 float fresnel(float x){
   float c=clamp(x,0.,1.);
   float k=sqrt(ior*ior-1.+c*c);
   vec2 a=vec2(c,ior*ior*c);
   vec2 r=(a-k)/(a+k);
   return .5*dot(r,r);
 }
 // Read the nearest outward-facing interface, packed in RGBA8.
 vec4 interfaceAt(sampler2D sheet,vec2 uv,float side){
   vec4 v=textureLod(sheet,uv,0.);
   vec2 q=v.rg*2.-1.;
   vec3 n=vec3(q,1.-abs(q.x)-abs(q.y));
   n.xy-=clamp(-n.z,0.,1.)*mix(vec2(-1.),vec2(1.),step(vec2(0.),q));
   n.z*=side;
   float d=(dot(v.ba,vec2(1.,1./255.))-.5)*12.5;
   return vec4(normalize(n),v.b>0.?d:-16.);
 }
 vec4 wall(vec2 uv){
   vec4 hit=interfaceAt(backWall,uv,-1.);
   return vec4(hit.xyz,hit.w>-15.?depth-hit.w:-1.);
 }
 // Intersect a ray with the spinning printed sleeve, including the portions
 // outside the current camera view. The map is shared with the hero can.
 vec4 sleeve(vec3 origin,vec3 direction){
   vec3 o=toCan*origin,d=toCan*direction;
   float a=max(.0001,dot(d.xz,d.xz)),b=dot(o.xz,d.xz);
   float det=b*b-a*(dot(o.xz,o.xz)-1.);
   float t=(-b-sqrt(max(det,0.)))/a;
   vec3 h=o+d*t;
   float vis=smoothstep(0.,.12,det)*smoothstep(.01,.15,t)*(1.-smoothstep(1.78,2.03,abs(h.y)));
   float angle=atan(h.x,h.z);
   vec2 tc=vec2(fract(.5+angle/3.14159265)-.5,(h.y-.113)/3.8);
   vec2 uv=clamp(tc*vec2(1.38,1.)+.5,.01,.99);
   uv.x=(flavor+uv.x)/3.;
   vec3 ink=textureLod(labelMap,uv,3.2).rgb;
   return vec4(ink*ink,vis);
 }
 // Intersect the animated bounds and project the nearest fruit hit back
 // into the actual color buffer. Reduce the weight near the silhouette.
 vec4 orchard(vec3 o,vec3 d,vec2 screen,vec2 pix,vec2 slope){
   float closest=12.;
   float coverage=0.;
   for(int j=0;j<3;j++){
     vec4 fruit=fruitBounds[j];
     vec3 oc=fruit.xyz-o;
     float along=dot(oc,d);
     float h=fruit.w*fruit.w-dot(oc,oc)+along*along;
     float t=along-sqrt(max(0.,h));
     if(h>.0 && t>.015 && t<closest){
       closest=t;
       coverage=smoothstep(.0,.42*fruit.w*fruit.w+.0001,h);
     }
   }
   vec2 uv=screen+pix*(d.xy-slope*d.z)*closest/max(.35,1.-closest*d.z/(lens.y-depth));
   vec4 f=texture2D(behind,clamp(uv,.001,.999));
   return vec4(f.rgb*f.rgb,f.a*coverage);
 }
 // Two large diffusion panels, negative fill and pairs of narrow light strips.
 // Parallax keeps the highlights tied to the set as the splash spreads.
 vec3 studio(vec3 o,vec3 d){
   vec3 w=normalize(d+o*.053);
   float overhead=smoothstep(.52,.64,w.y)*smoothstep(-.67,-.33,w.z);
   float key=spot(w,vec3(-.36,.67,.76),24.);
   float left=band(w.x+.78+.105*w.y,.052)*smoothstep(-.56,.15,w.y);
   float right=band(w.x-.86+.043*w.y,.024)*smoothstep(-.62,-.24,w.z);
   float rim=band(w.y-.44+.18*w.x,.045)*smoothstep(.06,.53,-w.z);
   float kick=band(w.y+.48-.19*w.x,.024)*smoothstep(-.46,.28,w.z);
   float top=band(w.y-.8+.11*w.z,.015);
   float black=1.-.94*smoothstep(.13,.35,-w.y)*smoothstep(.2,.48,-w.z);
   vec3 light=vec3(.132,.047,.25)*black;
   light+=vec3(.86,.93,1.)*(2.4*overhead+17.*key+22.*left+32.*top);
   light+=vec3(1.,.92,.74)*(32.*right+35.*rim+24.*kick);
   return light;
 }
 vec3 backdrop(vec2 uv){
   vec2 p=uv-vec2(.5,.53);
   if(heroShot>.5){
     vec3 sun=flavor>1.5?vec3(.43,.99,.57):flavor>.5?vec3(1.,.414,.572):vec3(1.,.614,.006);
     return mix(sun,vec3(1.,.96,.78),.51*exp(-dot(p,p)*15.));
   }
   float r=length(p)*1.38;
   float rays=smoothstep(.78,.92,cos(30.*atan(p.y,p.x)+age*8.));
   vec3 col=mix(vec3(.13,.037,.49),vec3(.019,.005,.188),smoothstep(.0,.94,r));
   return col+rays*vec3(.055,.031,.08)*(1.-smoothstep(.18,.69,r));
 }
 vec3 film(vec3 x){
   // Compress only the shoulder, preserving the bright white cores.
   x=max(x,vec3(0.));
   return sqrt(min(x,vec3(.68))+.32*(1.-exp(-max(x-.68,0.)*3.125)));
 }
 void main(){
   vec3 V=heroShot>.5?vec3(0.,0.,1.):normalize(eye);
   vec3 N=normalize(norm);
   if(dot(N,V)<0.)N=-N;
   vec2 uv=gl_FragCoord.xy/resolution;
   vec2 pix=vec2(resolution.y/resolution.x,1.)*lens.x/(heroShot>.5?1.:max(1.,lens.y-depth));
   vec3 dye=flavor>1.5?vec3(.53,1.,.034):flavor>.5?vec3(1.,.18,.055):vec3(1.,.515,.027);
   #ifndef BEAD
     if(membrane<0.)discard;
     vec3 q=parcel*7.8+vec3(clock*.15,.36*age,-clock*.18);
     vec3 g=vec3(field(q),field(q.yzx+11.),field(q.zxy-7.))-.5;
     N=normalize(N+mix(.046,.013,heroShot)*g);
   #endif
   vec3 origin=pos;
   vec3 mirror=reflect(-V,N);
   vec3 ray=refract(-V,N,1./ior);
   vec2 slope=V.xy/max(.1,V.z);
   float front=fresnel(dot(V,N));
   vec3 spec=studio(origin,mirror);
   #ifdef BEAD
     // Opposite intersection of a unit sphere, with the same glass index.
     vec3 exitN=normalize(N-2.*dot(N,ray)*ray);
     vec3 outRay=refract(ray,-exitN,ior);
     vec2 dst=clamp(uv+pix*.19*(outRay.xy+V.xy),.002,.998);
     vec4 bg=texture2D(behind,dst);
     vec3 env=mix(backdrop(dst),bg.rgb*bg.rgb,bg.a);
     float glint=spot(N,vec3(-.43,.56,.67),64.);
     float caustic=spot(N,vec3(.4,-.61,.64),18.);
     vec3 c=mix(env*mix(vec3(1.),dye,.49),spec,front)+2.1*glint+caustic*(.57+2.1*dye);
     c+=dye*(.026+.74*front+.45*band(dot(N,V)-.26,.09));
     c+=vec3(1.,.93,.71)*.92*band(mirror.y+.76,.074);
     c+=.024*studio(origin,outRay)*(.32+dye);
     // Where there is no 3D geometry behind a bead, transmit the type
     // and backdrop through its centre with a clear alpha window.
     float rim=1.-smoothstep(.15,.83,dot(V,N));
     float edge=smoothstep(.0,.65,front*4.+glint+caustic+.68*rim);
     float alpha=mix(.067+.93*edge,.89+.11*edge,bg.a);
     if(heroShot>.5){
       float meniscus=band(dot(N,V)-.43,.13);
       c*=1.-.78*meniscus;
       c+=glint*3.1+caustic+.89*band(dot(N,V)-.16,.074);
       alpha=max(alpha,.54+.39*meniscus);
       #ifdef AERATED
         float gas=smoothstep(.31,.84,pockets(gasCoord,age)+.2*(1.-gasCoord.y));
         vec4 cells=wetCells(gasCoord.xy*.85+gasCoord.z*.34,age);
         float froth=gas*(.33+.63*cells.a);
         vec3 frosted=scum(cells,sqrt(dye),gas,.61+.32*N.y);
         c=mix(c,frosted*frosted,.87*froth);
         alpha=mix(alpha,.965,froth);
       #endif
     }
     gl_FragColor=vec4(film(c),opacity*alpha*mix(1.,controlsMask(uv),heroShot));
   #else
     // Project a ray inside the liquid, solve against the exit depth, and
     // reject disoccluded samples that jump onto a different fold.
     float skirt=smoothstep(.42,1.98,pos.z);
     vec4 a=wall(uv);
     float travel=clamp(a.w,.012,.94)/max(.25,-ray.z);
     vec2 stepUV=pix*(ray.xy-slope*ray.z);
     vec4 b=wall(uv+stepUV*travel);
     float valid=step(.002,a.w)*step(.002,b.w)*(1.-smoothstep(.06,.36,abs(b.w-a.w)));
     travel=mix(travel,clamp(b.w,.012,.94)/max(.25,-ray.z),valid*.85);
     vec4 c=wall(uv+stepUV*travel);
     float trust=step(.002,c.w)*(1.-smoothstep(.06,.33,abs(c.w-b.w)))*valid;
     vec3 exitN=normalize(mix(a.xyz,c.xyz,.76*trust));
     exitN=normalize(mix(-N,exitN,step(.001,a.w)*smoothstep(.0,.38,dot(ray,exitN))));
     // The rear depth at the corrected UV sets the origin of the return path.
     travel=mix(travel,clamp(c.w,.012,.94)/max(.25,-ray.z),.68*trust);
     vec3 outRay=refract(ray,-exitN,ior);
     vec3 bounce=reflect(ray,exitN);

     vec3 exitPos=origin+ray*travel;
     float rear=fresnel(max(0.,dot(outRay,exitN)));
     float critical=sqrt(1.-1./(ior*ior));
     float softTIR=1.-smoothstep(critical-.083,critical+.083,dot(ray,exitN));
     vec2 delta=stepUV*travel+pix*(outRay.xy-slope*outRay.z)*(.52+.36*travel);
     delta=delta/(1.+length(delta)*6.);
     vec2 dst=clamp(uv+delta,.002,.998);
     vec4 bg=texture2D(behind,dst);
     vec2 fringe=delta*.012;
     bg.r=texture2D(behind,dst-fringe).r;
     bg.b=texture2D(behind,dst+fringe).b;
     vec3 env=mix(backdrop(dst),bg.rgb*bg.rgb,bg.a);
     vec4 label=sleeve(exitPos,outRay);
     env=mix(env,label.rgb,label.a*.83);
     vec4 refl=sleeve(origin,mirror);
     spec=mix(spec,refl.rgb*1.47,refl.a);
     vec4 fruit=orchard(origin,mirror,uv,pix,slope);
     spec=mix(spec,fruit.rgb*2.85,fruit.a*.84);
     vec4 pulp=orchard(origin,normalize(ray*travel*.22+outRay),uv,pix,slope);
     env=mix(env,pulp.rgb,pulp.a*.83);
     vec3 extinction=vec3(.19)+vec3(1.25,2.85,4.2)*(1.-dye);
     // The offline image contains studio lights, black flags, absorption,
     // the violet cove and distant bounces. Replace part of the cove with
     // the real-time refracted foreground, retaining the Cycles highlights.
     vec4 baked=radiance();
     vec3 absorb=exp(-travel*extinction);
     vec3 dto=mix(outRay,bounce,softTIR);
     float poolLight=texture2D(pool,.5+vec2(.073*exitPos.x+.25*dto.x,.22*dto.y+.09*ray.y)).r;
     float body=1.-exp(-4.6*travel);
     vec3 tint=mix(dye,vec3(1.),.17);
     float ridge=smoothstep(.16,.8,1.-dot(N,V));
     float reflection=max(refl.a,fruit.a);
     float live=max(bg.a,max(label.a,pulp.a))*(1.-softTIR)*(1.-front);
     // The scroll studio has a violet cyclorama. For a shake, preserve
     // the Cycles highlights and exchange that fill for the flavour colour.
     if(heroShot>.5){
       float light=dot(baked.rgb,vec3(.36,.49,.15));
       vec3 honey=mix(dye,vec3(1.),.13+.82*smoothstep(.58,.94,light));
       baked.rgb=mix(honey*clamp(.21+light*1.21,.07,1.25),baked.rgb,.13);
     }
     vec3 plateColor=pow(baked.rgb,vec3(2.25));
     float dark=1.-smoothstep(.17,.81,max(plateColor.r,plateColor.g));
     plateColor*=1.-dark*.19;
     float bright=smoothstep(.24,.96,max(plateColor.r,plateColor.g));
     float window=(1.-.85*bright)*(1.-.54*ridge);
     vec3 transmission=mix(env*absorb,dye*(.21+.49*poolLight),softTIR);
     vec3 fallback=mix(transmission+.12*dye, spec,front);
     vec3 color=mix(fallback,plateColor,baked.a*mix(.972,.71,heroShot));
     color=mix(color,env*absorb,.83*live*window);
     color+=spec*front*(.16+.72*reflection)*(1.-heroShot*.55);
     float gleam=band(mirror.y-.15*mirror.x+.24,.023)+band(mirror.x+.71,.037);
     color+=vec3(.93,.963,1.)*gleam*(.13+.63*ridge)*(1.-heroShot*.73);
     color+=dye*(.028*body+.36*poolLight*poolLight+.16*ridge);
     color+=tint*(.44*band(dto.y+.55+.16*dto.x,.046)+.34*band(dto.x+.44-.17*dto.y,.034))*(.11+.38*body);
     color+=.023*studio(exitPos,dto)*tint*(.2+.58*body)*(1.-.75*heroShot);
     // Pockets of entrained fizz travel with the folds.
     vec3 fizz=parcel*vec3(23.,26.,22.)+vec3(0.,-clock*.45,0.);
     vec3 cell=floor(fizz);
     float bead=hash(cell);
     vec2 local=fract(fizz.xy)-.5+.29*(vec2(hash(cell+32.),hash(cell-27.))-.5);
     float radius=length(local)/(.49+.63*hash(cell+17.));
     float lifetime=smoothstep(.06,.37,.5-abs(fract(fizz.z)-.5));
     float foam=lifetime*smoothstep(.57,.95,bead)*smoothstep(.3,.73,field(parcel*3.8));
     foam*=1.-smoothstep(.26,.43,radius);
     color+=tint*foam*(.08+.62*band(radius-.25,.078)+1.78*band(length(local+vec2(.12,-.155)),.117));
     color+=vec3(.88,.95,1.)*.35*band(mirror.z+.03,.096)*(.33+.54*ridge);
     color*=1.-.19*dark*skirt;
     float lather=0.;
     if(heroShot>.5){
       // Preserve clear windows between folds and keep the central sleeve visible.
       float clear=smoothstep(.18,.72,N.z)*(1.-softTIR*.68);
       vec3 transmitted=mix(env*mix(absorb,vec3(1.),.57),dye*vec3(.74,.81,.71),softTIR*.72);
       float glass=clamp((.28+.79*max(bg.a,label.a))*clear,0.,.91);
       float glancing=1.-abs(dot(N,V));
       vec3 caramel=absorb*mix(vec3(.87,.88,.94),dye,.24);
       color=mix(color*.51,transmitted*caramel,glass*.78);
       color=mix(color,env*mix(vec3(.98),caramel,.46),.31*clear);
       color+=.32*front*spec*glancing;
       color*=1.-.47*band(mirror.x+.16*mirror.z-.31,.141);
       float fringe=1.-smoothstep(.0,.088,membrane);
       color+=fringe*(vec3(.81,.69,.57)+.86*front);
       color+=tint*foam*(.46+1.6*band(radius-.24,.071));
       color*=1.-.36*band(mirror.y+.21*mirror.x-.47,.124);
       float lip=1.-smoothstep(.14,.53,N.z);
       color=mix(color,vec3(1.,.97,.78),.195*lip);
       color+=.27*band(N.z-.15,.07)+.036*dye*(1.-lip);
       float wave=smoothstep(1.62,3.1,depth)*(1.-live*.7);
       color=mix(color,env*.53+.34*dye,.29*wave);
       color+=.23*wave*band(N.y+.23,.132);
       color+=.032*dye*body+.085*tint*band(mirror.y-.25,.041);
       color*=1.-.42*band(mirror.x+.16*mirror.y-.45,.076);
       color+=vec3(1.,.94,.84)*(.09*gleam+.29*band(mirror.y-.73,.048));
       // Entrained air is concentrated in folds and collects around
       // the receding edges of a tear. The thin centre transmits the set.
       vec3 carrier=parcel+vec3(0.,-.14*age,.038*age);
       vec2 st=carrier.xy*vec2(.59,.49)+carrier.z*vec2(.17,-.21);
       vec4 frosted=wetCells(st,age);
       float roller=pockets(carrier,age);
       float burden=roller+.26*ridge+.16*body+.21*fringe-.21*clear;
       float breakup=smoothstep(.87,1.24,age);
       float head=smoothstep(.52,.96,burden-.24*breakup);
       lather=clamp(head*(.65+.39*frosted.a)+.09*foam,0.,1.);
       vec3 milky=scum(frosted,sqrt(dye),head,.58+.39*N.y-.13*N.x);
       color=mix(color,milky*milky,.86*lather);
       color+=.08*frosted.g*head+.108*front*spec*head;
       color*=1.-.174*band(head-.26,.19);
     }
     gl_FragColor=vec4(film(color),opacity*mix(1.,controlsMask(uv),heroShot)*mix((.73+.27*smoothstep(.09,.79,max(color.r,color.g)))*(1.-heroShot*.56*smoothstep(.49,.95,N.z)),.987,lather));
   #endif
 } `
