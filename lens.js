import * as T from 'three'

const {smoothstep:ease,lerp:mix,clamp}=T.MathUtils
const capacity=4200
const tau=2*Math.PI

// Deposit overlapping spherical caps into one optical height field. The
// contact line grows lobes during the brief inertial spreading phase.
const depositVertex=`
 attribute vec4 footprint,contact;
 uniform vec2 view;
 varying vec2 local;
 varying vec4 properties;
 varying float size;
 void main(){
   local=position.xy*vec2(1.37,-1.37);
   properties=contact;
   size=min(1.,min(footprint.z,footprint.w)/40.);
   vec2 p=footprint.xy+local*footprint.zw;
   gl_Position=vec4(p/view*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
 }`
const depositFragment=`
 varying vec2 local;
 varying vec4 properties;
 varying float size;
 void main(){
   vec2 p=local;
   float phase=properties.x;
   float hit=properties.y;
   float a=atan(p.y,p.x+.00001);
   float finger=.5+.5*sin(6.*a+phase+1.84*sin(3.*a-phase)+.84*cos(5.*a+phase));
   float speed=.58+.42*sin(2.*a+phase);
   p.x+=hit*.084*(1.-p.y*p.y)*sin(phase);
   float boundary=1.+.039*sin(3.*a+phase)+.026*cos(5.*a-phase)
      +hit*(.199*finger*finger*finger*speed+.083*cos(3.*a+.7*phase)+.046*sin(2.*a-phase));
   p.x*=1.-.096*p.y;
   float r=length(p)/boundary;
   float q=max(0.,1.-r*r);
   float h=q*q*(.94-.53*q);
   h*=1.-hit*.54;
   h+=hit*.143*exp(-92.*(r-.75)*(r-.75))*(.81+.38*finger);
   h*=properties.z;
   // Accumulate radius and wetness moments with the same kernel as height.
   gl_FragColor=vec4(h,h*size,h*properties.w,h*(1.-.76*hit));
 }`

// Screen-space optics. The background is the actual, already composited
// transparent WebGL canvas. Clear parts let the CSS artwork through.
const opticalFragment=`
 uniform sampler2D field,sceneColor;
 uniform vec2 view,stepUV;
 uniform float flavor,portrait;
 varying vec2 st;
 float line(float x,float width){
   float d=x/width;
   return exp(-d*d);
 }
 float lobe(vec3 n,vec3 d,float power){
   return pow(max(0.,dot(n,normalize(d))),power);
 }
 void main(){
   vec4 moments=texture2D(field,st);
   float h=moments.r;
   if(h<.009)discard;
   vec2 px=vec2(stepUV.x,0.);
   vec2 py=vec2(0.,stepUV.y);
   vec2 slope=vec2(texture2D(field,st-px).r-texture2D(field,st+px).r,
                   texture2D(field,st-py).r-texture2D(field,st+py).r);
   float radius=clamp(40.*moments.g/h,2.,40.);
   float wet=clamp(moments.b/h,.0,1.);
   float tension=clamp(moments.a/h,.25,1.);
   float mask=smoothstep(.012,.046,h);
   float level=smoothstep(.02,.415,h);
   vec2 g=slope*radius/(2.*stepUV*view);
   vec3 N=normalize(vec3(g*(.59+.72*tension)/sqrt(h+.087),1.));
   vec3 ray=refract(vec3(0.,0.,-1.),N,.747);
   vec3 R=reflect(vec3(0.,0.,-1.),N);
   float fres=.021+.979*pow(1.-N.z,5.);
   vec2 offset=ray.xy*(.53+.47*level)*min(view.x,view.y)*.45/view;
   vec2 uv=clamp(st+offset,.002,.998);
   vec2 spread=stepUV*1.28;
   vec4 scene=texture2D(sceneColor,uv)*.48+
     (texture2D(sceneColor,uv+spread)+texture2D(sceneColor,uv-spread)+
      texture2D(sceneColor,uv+vec2(spread.x,-spread.y))+
      texture2D(sceneColor,uv+vec2(-spread.x,spread.y)))*.13;
   vec3 hue=flavor>1.5?vec3(.68,1.,.71):flavor>.5?vec3(1.,.615,.66):vec3(1.,.79,.092);
   vec3 room=mix(hue,vec3(1.,.99,.87),.44+.34*R.y);
   vec3 c=scene.rgb+(1.-scene.a)*room;
   float shadow=line(h-.077,.066)*(.49+.34*N.y);
   float ring=line(h-.132,.057);
   float panel=lobe(N,vec3(-.415,.657,.58),34.);
   float pin=lobe(N,vec3(-.17,.75,.61),151.);
   float fill=lobe(N,vec3(.43,-.78,.49),34.);
   float strip=line(R.x+.78+.15*R.y,.093)*smoothstep(.16,.7,R.y);
   float edge=line(h-.039,.028);
   float glint=panel*1.55+pin*2.5+strip*.74;
   glint+=.77*line(h-.19,.036)*smoothstep(.51,.84,N.y-.34*N.x);
   float caustic=fill*1.23+.37*line(h-.15,.087)*smoothstep(.26,.83,-N.y);
   float backlight=line(R.y+.57+.23*R.x,.095)*smoothstep(.22,.58,-R.z);
   float brow=line(R.y-.6+.06*R.x,.26)*smoothstep(.23,.75,-R.z);
   float crescent=line(h-.096,.044)*smoothstep(.19,.72,N.y);
   vec2 refracted=clamp(vec2(mix(.65,.5,portrait),mix(.5,.41,portrait))+ray.xy*vec2(.62,.51),.002,.998);
   vec4 reflection=texture2D(sceneColor,refracted);
   c=mix(c,reflection.rgb,.22*reflection.a*smoothstep(.07,.44,h));
   c*=max(.14,1.-shadow-.14*ring-.27*brow-.18*crescent);
   c*=1.-.33*line(R.y-.34-.26*R.x,.22)*smoothstep(-.4,.3,-R.z);
   c=mix(c,vec3(.98,1.,1.),fres);
   c+=glint+caustic*vec3(1.,.975,.78)+edge*vec3(.75,.79,.8)+.54*backlight;
   float alpha=clamp(.31+.72*scene.a+shadow+.68*glint+caustic+edge+.23*ring+.36*brow+.39*backlight,0.,1.);
   float top=mix(.086,.276,portrait);
   float bottom=mix(.009,.093,portrait);
   float clear=smoothstep(top,top+.037,1.-st.y)*smoothstep(.0,bottom,st.y);
   float controls=max(1.-smoothstep(.26,.32,st.x),smoothstep(.74,.81,st.x));
   clear*=1.-.88*controls*(1.-smoothstep(.063,.132,st.y));
   gl_FragColor=vec4(c,mask*wet*alpha*clear);
 }`

// [touchdown x, y, radius in short-side units, time, pinning delay].
// Bias the large hits towards the outline, leaving the wordmark readable.
const landscape=[
 [.454,.164,.029,.492,.28],[.866,.259,.034,.579,.31],
 [.558,.319,.026,.734,.207],[.368,.465,.016,.849,.413],
 [.649,.146,.016,.953,.29],[.919,.507,.027,1.026,.42],
 [.466,.489,.041,1.173,.357],[.756,.238,.022,1.348,.49],
 [.577,.564,.014,1.495,.21],[.849,.49,.036,1.578,.16],
 [.394,.346,.021,1.66,.44],[.707,.57,.017,1.72,.23],
 [.401,.266,.043,.666,.277],[.787,.354,.039,.82,.365],
 [.704,.202,.024,.915,.52],[.331,.617,.022,1.03,.16],
 [.933,.263,.037,1.155,.407],[.495,.644,.025,1.28,.21],
 [.582,.178,.019,.548,.67],[.735,.595,.021,1.42,.38]
]
const portrait=[
 [.294,.39,.029,.492,.28],[.805,.331,.034,.579,.31],
 [.451,.466,.039,.734,.207],[.068,.561,.018,.849,.413],
 [.488,.349,.021,.953,.29],[.952,.568,.032,1.026,.42],
 [.25,.516,.047,1.173,.357],[.687,.433,.032,1.348,.49],
 [.406,.573,.019,1.495,.21],[.798,.59,.036,1.578,.16],
 [.13,.368,.023,1.66,.44],[.61,.665,.027,1.72,.23],
 [.17,.409,.056,.67,.29],[.824,.498,.046,.78,.21],
 [.642,.373,.034,.936,.48],[.087,.648,.022,1.09,.26],
 [.901,.358,.054,1.186,.42],[.36,.687,.028,1.31,.25],
 [.335,.348,.018,.557,.69],[.702,.698,.02,1.4,.36]
]

export function glassDrops(renderer,flavor){
 // Preserve the shallow gradients in slow-moving drops. RGBA8 is the
 // fallback on devices without a renderable half-float color buffer.
 const type=renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
 const field=new T.WebGLRenderTarget(4,4,{type,depthBuffer:false,stencilBuffer:false})
 const size=new T.Vector2(),view={value:new T.Vector2()},stepUV={value:new T.Vector2()}
 const sceneColor={value:null},mobile={value:0}
 const camera=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.PlaneGeometry(2,2)
 const geo=new T.InstancedBufferGeometry()
 geo.index=quad.index
 geo.setAttribute('position',quad.attributes.position)
 const attribute=key=>{
   const arr=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
   geo.setAttribute(key,arr)
   return arr
 }
 const boxes=attribute('footprint'),properties=attribute('contact')
 const ink=new T.Mesh(geo,new T.ShaderMaterial({
   uniforms:{view},vertexShader:depositVertex,fragmentShader:depositFragment,
   transparent:true,depthTest:false,depthWrite:false,blending:T.CustomBlending,
   blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation
 }))
 const surface=new T.Mesh(quad,new T.ShaderMaterial({
   uniforms:{field:{value:field.texture},view,stepUV,sceneColor,flavor,portrait:mobile},
   transparent:true,depthTest:false,depthWrite:false,
   vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
   fragmentShader:opticalFragment
 }))
 surface.frustumCulled=ink.frustumCulled=false
 let lastBurst=-1,heads=[],count=0,seed=0
 let previous=[],previousAge=0,lastTime=0
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function plan(id,narrow,drift,power){
   lastBurst=id
   seed=(id*7793+5311)>>>0
   heads=(narrow?portrait:landscape).map(([x,y,r,at,pin])=>{
     const satellites=[]
     for(let j=0;j<24;j++){
       const a=random()*tau,d=1.05+random()**2*4.59
       satellites.push({x:d*Math.cos(a),y:d*Math.sin(a),r:.056+.245*random()**3,
         launch:random()*.044,release:random(),seed:random()*tau})
     }
     // The initial impulse moves the impact point, not the gravity
     // vector. Once pinned to the screen each drop runs down the glass.
     x+=drift*(narrow?.033:.027)*(.53+.47*random())
     y+=.046*(.5-power)
     at+=(.5-power)*.091
     return {x:x+(random()-.5)*.024,y:y+(random()-.5)*.027,
       r:r*(.94+.12*random()),at,pin,seed:random()*tau,accel:.81+.41*random(),satellites}
   })
 }
 function cap(x,y,rx,ry,phase,hit,power,opacity){
   if(rx<.48||ry<.48||opacity<.015||count>=capacity)return
   if(y-ry*1.37>view.value.y*1.015||y+ry*1.37<view.value.y*.08)return
   boxes.setXYZW(count,x,y,rx,ry)
   properties.setXYZW(count++,phase,hit,power,opacity)
 }
 // Integrate constant gravity against linear drag. A local wetting barrier
 // delays motion. As the head depins, the tail narrows and breaks into beads.
 function travel(t,k){
   const u=Math.max(0,t)
   return k*(u-(1-Math.exp(-3.4*u))/3.4)
 }
 function shape(d,time,L){
   const {w,h,narrow}=L
   const t=time-d.at
   if(t<-.165||t>4.61)return
   const x=d.x*w,y=d.y*h,r=d.r*Math.min(w,h)
   const end=1-ease(t,3.68,4.6)
   if(t<0){
     const a=1+t/.165
     const fly=a/(2.4-1.4*a)
     const s=r*(.08+.86*fly*fly)
     cap(mix((narrow?.5:.655)*w,x,fly),mix((narrow?.458:.319)*h,y,fly)-.09*h*Math.sin(a*Math.PI),
       s,s*(1.35-.33*fly),d.seed,0,.93,ease(a,0,.21))
     return
   }
   const impact=ease(t,0,.043)*(1-ease(t,.043,.15))
   const wobble=.22*Math.exp(-7*t)*Math.sin(54*t+.34)
   const k=d.accel*h*(narrow?.384:.396)*clamp(r/18,.79,1.31)
   const run=Math.max(0,t-d.pin)
   // Some drops briefly pin on a dry patch and build a fuller belly
   // before the weight of the liquid overcomes surface tension.
   const barrier=.16+.28*(.5+.5*Math.sin(d.seed))
   const dwell=.12*ease(run,barrier,barrier+.21)
   const distance=travel(run-dwell,k)
   const speed=(1-Math.exp(-3.4*run))*(1-.74*ease(run,barrier,barrier+.09)*(1-ease(run,barrier+.105,barrier+.26)))
   const drift=z=>r*(.264*Math.sin(z/(r*1.93)+d.seed)+.076*Math.sin(z/(r*.523)+d.seed*2))
   const center=x-drift(0)
   const merge=r*2.38
   const joined=ease(distance,merge-r*1.42,merge-r*.15)
   const wetRadius=r*(1-.38*ease(distance,0,.61*h)+.071*joined)
   if(joined<1){
     const bud=r*(.218+.051*Math.cos(d.seed))
     cap(center+drift(merge),y+merge,bud,bud*1.16,d.seed,0,.98,
       ease(t,.021,.099)*(1-joined)*end)
   }
   const sx=wetRadius*(1+.98*impact+wobble)*(1-.23*speed)
   const sy=wetRadius*(1+.69*impact-.53*wobble)*(1+.44*speed)
   cap(center+drift(distance),y+distance,sx,sy,d.seed+run,impact,1,end)
   if(distance>.3*r){
     const step=Math.max(.99,r*.122)
     const last=Math.min(distance-r*.45,h*1.01-y)
     // The material coordinate is distance along the track. It stays on
     // the glass while the head advances, independent of frame cadence.
     const first=step*Math.max(0,Math.floor((distance-17*r)/step))
     for(let i=first;i<=last;i+=step){
       const z=distance-i
       const breaking=ease(z,r*1.22,r*5.63)
       const pearl=.5+.5*Math.sin(i/(r*.316)+d.seed+Math.sin(i/r)*1.78)
       const neck=1-.99*breaking*(1-ease(pearl,.69,.997))
       const width=r*(.122+.136*pearl**2+.292*Math.exp(-z/(1.32*r)))*neck
       const life=end*(1-ease(z,r*7,r*17))
       cap(center+drift(i),y+i,width,width*1.29,d.seed,0,.24,life*(1-.28*breaking))
     }
   }
   for(const s of d.satellites){
     const age=t-s.launch
     if(age<0)continue
     const reach=1-Math.exp(-age*21)
     const lift=Math.max(0,age-.18-s.release*.52)
     const dropY=.111*k*lift*lift*s.r*3
     const px=x+r*s.x*reach,py=y+r*s.y*reach+dropY
     const scale=s.r*r*ease(age,0,.039)*(1-.38*ease(age,.7,2.45))
     const clear=narrow?1:ease(px/w,.279,.327)
     // A temporary liquid bridge pinches off behind the largest satellites.
     if(s.r>.147&&age<.135){
       const neck=ease(age,.0,.036)*(1-ease(age,.038,.135))
       for(let j=1;j<=5;j++){
         const q=.37+.11*j,rr=scale*neck*(1.01-.63*q)
         cap(mix(x,px,q),mix(y,py,q),rr,rr,s.seed,0,.36,clear*neck)
       }
     }
     cap(px,py,scale,scale*(1+.32*lift),s.seed,.23*(1-reach),1,
       clear*(1-ease(age,1.52+s.release,2.94+s.release))*end)
   }
 }
 // Compile and draw both shader variants against the same MSAA state
 // as the hero before the first gesture. Only an 8-pixel square is touched.
 function prime(){
   const viewport=renderer.getViewport(new T.Vector4())
   const scissor=renderer.getScissor(new T.Vector4())
   const test=renderer.getScissorTest()
   const old=renderer.getRenderTarget()
   view.value.set(8,8)
   stepUV.value.set(.25,.25)
   sceneColor.value=new T.FramebufferTexture(8,8)
   cap(4,4,4,4,0,0,1,1)
   geo.instanceCount=1
   try{
     renderer.setRenderTarget(field)
     renderer.render(ink,camera)
     renderer.setRenderTarget(old)
     renderer.setViewport(0,0,8,8)
     renderer.setScissor(0,0,8,8)
     renderer.setScissorTest(true)
     renderer.copyFramebufferToTexture(sceneColor.value)
     renderer.render(surface,camera)
   }finally{
     renderer.setRenderTarget(old)
     renderer.setViewport(viewport)
     renderer.setScissor(scissor)
     renderer.setScissorTest(test)
     release()
   }
 }
 function release(){
   if(!sceneColor.value)return
   sceneColor.value.dispose()
   sceneColor.value=null
   field.dispose()
 }
 function render(L,state){
   const t=state.glassTime
   if(t<0){
     if(heads.length){heads=[];previous=[]}
     release()
     return
   }
   const {w,h,narrow}=L
   if(lastBurst!==state.sequence||mobile.value!==+narrow){
     // A second shake can start while the first film is still draining.
     previous=mobile.value===+narrow?heads:[]
     previousAge=lastTime
     plan(state.sequence,narrow,state.drift,state.power)
   }
   lastTime=t
   mobile.value=+narrow
   view.value.set(w,h)
   count=0
   for(const d of heads)shape(d,t,L)
   for(const d of previous)shape(d,t+previousAge,L)
   if(!count){release();return}
   renderer.getDrawingBufferSize(size)
   if(!sceneColor.value||sceneColor.value.image.width!==size.x||sceneColor.value.image.height!==size.y){
     release()
     sceneColor.value=new T.FramebufferTexture(size.x,size.y)
     sceneColor.value.minFilter=sceneColor.value.magFilter=T.LinearFilter
     const ratio=Math.min(1.45,1640/Math.max(w,h),size.x/w)
     field.setSize(Math.round(w*ratio),Math.round(h*ratio))
     stepUV.value.set(1/field.width,1/field.height)
   }
   geo.instanceCount=count
   boxes.needsUpdate=properties.needsUpdate=true
   const old=renderer.getRenderTarget(),clear=renderer.autoClear
   try{
     renderer.copyFramebufferToTexture(sceneColor.value)
     renderer.setRenderTarget(field)
     renderer.autoClear=true
     renderer.render(ink,camera)
     renderer.setRenderTarget(old)
     renderer.autoClear=false
     renderer.render(surface,camera)
   }finally{
     renderer.autoClear=clear
     renderer.setRenderTarget(old)
   }
 }
 return Object.assign(render,{prime})
}
