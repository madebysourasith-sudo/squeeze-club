import * as T from 'three'

// A periodic packing of gas cells. Each texel stores a contact shadow,
// a reflected strip, gas coverage and local wetness. It is built once,
// so the liquid, lid and shoulder share the same distribution of bubbles.
let cells
export function films(){
 if(cells)return cells
 const size=256,mask=size-1
 const pixels=new Uint8Array(size*size*4)
 const occupied=new Uint8Array(size*size)
 let seed=1436
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const index=(x,y)=>(x&mask)+size*(y&mask)
 for(const [r,tries] of [[15,13],[10,36],[7,82],[5,190],[3,610],[2,1700],[1,3900]]){
   attempt:for(let k=0;k<tries;k++){
     const cx=Math.floor(rand()*size),cy=Math.floor(rand()*size)
     const R=r*(.84+.21*rand())
     for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)
       if(x*x+y*y<R*R&&occupied[index(cx+x,cy+y)])continue attempt
     const wet=.35+.65*rand()
     for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++){
       const u=x/R,v=y/R,d=Math.hypot(u,v)
       if(d>1.)continue
       const i=index(cx+x,cy+y)
       occupied[i]=1
       const shade=Math.exp(-52*(d-.735)**2)*(.68+.32*v)
       const spec=Math.exp(-21*((u+.32)**2+(v-.38)**2))
       const caustic=Math.exp(-53*(d-.91)**2)*(.54-.46*v)
       pixels[i*4]=255*shade
       pixels[i*4+1]=255*Math.min(1,spec+caustic)
       pixels[i*4+2]=255*(1-d*d)
       pixels[i*4+3]=255*wet
     }
   }
 }
 const map=new T.DataTexture(pixels,size,size)
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return cells={value:map}
}

// Follow the fluid's reference coordinates. The bores carry thicker
// foam than the thin intervening membranes. Stretch the cells along
// the flow but let their edges slip and drain at different rates.
export const frothField=`
 uniform sampler2D bubbleMap;
 float pockets(vec3 s,float t){
   float bend=sin(s.y*4.1-2.7*t+s.z)+.58*cos(s.x*3.7+s.y+1.83*t);
   return .48+.205*sin(s.x*5.28+2.1*s.z+bend)+.198*cos(s.y*6.1-1.9*s.x+1.7*bend-3.2*t)
     +.142*sin(13.3*s.x-9.6*s.y+4.6*s.z-3.7*t)+.09*sin(24.8*s.y+8.1*s.x+2.*bend);
 }
 vec4 wetCells(vec2 q,float t){
   q+=.024*vec2(sin(11.*q.y+3.3*t),cos(9.*q.x-2.7*t));
   vec4 big=texture2D(bubbleMap,q);
   vec4 small=texture2D(bubbleMap,mat2(1.94,1.62,-1.62,1.94)*q+vec2(.07,-.16)*t);
   return big+(1.-big.a)*small*.77;
 }
 vec3 scum(vec4 b,vec3 hue,float fill,float key){
   vec3 milk=mix(hue,vec3(1.,.993,.943),.51+.42*fill);
   vec3 light=milk*(.744+.207*key+.096*b.a-.57*b.r-.115*b.b);
   return light+.84*b.g+.042*(1.-b.a);
 }
`

// Share the exact animated surface, including its disappearing margins,
// with a non-indexed point pass. No extra FLIP buffers or CPU readback.
export const gasVertex=`
 #ifdef BUBBLE_PASS
 uniform vec2 lens,resolution;
 varying vec3 aeration;
 ${frothField}
 void entrain(vec3 s,vec3 n,float wall,float t,float fade){
   vec3 key=fract(vec3(float(gl_VertexID)) * vec3(.1031,.11369,.13787));
   key+=dot(key,key.yzx+19.19);
   key=fract((key.xxy+key.yzz)*key.zyx);
   float thick=pockets(s,t);
   float churn=1.-smoothstep(.12,.48,wall);
   float surge=sin(8.*s.x-4.*s.y+4.87*t)*cos(3.*s.z-6.37*t);
   float bank=thick+.165*(1.-abs(n.z))+.19*churn+.19*surge;
   float froth=smoothstep(.51,.968,bank);
   float cycle=fract(key.x+t*(.77+.56*key.y));
   float life=smoothstep(0.,.15,cycle)*(1.-smoothstep(.91,1.,cycle));
   float gas=froth*life*fade*smoothstep(-.17,.12,wall);
   float r=((.012+.041*pow(key.z,3.0))*(.93+.17*surge))*(.31+.92*gas);
   float loose=max(0.,cycle-.66)*smoothstep(.43,.89,key.y);
   loose*=.67+.36*key.x+.38*churn;
   float flight=max(0.,.18-wall)*(.29+.64*key.x);
   float lift=loose+flight;
   float scale=lens.x*resolution.y;
   vec2 spread=vec2(.72*sign(s.x)+key.x-.5,1.2+key.z-5.4*lift);
   gl_Position.xy+=2.*scale/resolution*(lift*spread+.38*n.xy*r);
   gl_Position.z+=projectionMatrix[2][2]*scale*(r*.73+lift*.18);
   gl_PointSize=clamp(2.*r*scale,1.,32.);
   aeration=vec3(gas,key.y,cycle);
   if(gas<.075||key.y>.74+.17*churn)gl_Position=vec4(2.,2.,2.,1.);
 }
 #endif
`
export function frothLayer(source,uniforms){
 const geometry=new T.BufferGeometry()
 for(const name of ['position','normal','rest']){
   const attr=source.geometry.getAttribute(name)
   if(attr)geometry.setAttribute(name,attr)
 }
 // Thin dense mesh samples once, with a fixed, spatially stable selection.
 const count=geometry.attributes.position.count
 const indices=[]
 let seed=31
 for(let i=0;i<count;i++){
   seed=Math.imul(seed,1664525)+1013904223>>>0
   if(seed<0x5f000000)indices.push(i)
 }
 geometry.setIndex(indices)
 const layer=new T.Points(geometry,new T.ShaderMaterial({
   defines:{BUBBLE_PASS:1},transparent:true,depthWrite:false,
   uniforms,vertexShader:source.material.vertexShader,
   fragmentShader:`
    varying vec3 aeration;
    uniform float flavor;
    uniform vec2 resolution;
    void main(){
      vec2 p=gl_PointCoord*2.-1.;
      float r=length(p);
      if(r>1.)discard;
      vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
      float shine=pow(max(dot(n,vec3(-.36,-.49,.79)),0.),22.);
      float foot=pow(max(dot(n,vec3(.28,.71,.644)),0.),13.);
      float ring=exp(-58.*(r-.741)*(r-.741));
      float edge=exp(-102.*(r-.918)*(r-.918));
      vec3 dye=flavor>1.5?vec3(.734,.91,.44):flavor>.5?vec3(1.,.568,.39):vec3(1.,.707,.245);
      vec3 c=mix(dye,vec3(1.,.997,.974),.57+.41*aeration.y);
      c*=.93-.361*ring+.067*n.y;
      c+=.31*edge+.91*shine+.42*foot;
      float opening=smoothstep(.885,1.,aeration.z);
      float alpha=.94*aeration.x*(1.-smoothstep(.86,1.,r))*smoothstep(opening-.12,opening+.05,r);
      float y=gl_FragCoord.y/resolution.y;
      float high=mix(.88,.68,step(resolution.x,resolution.y));
      alpha*=smoothstep(.107,.162,y)*(1.-smoothstep(high,high+.046,y));
      gl_FragColor=vec4(c,alpha*min(1.,.67+.49*ring+.45*foot+.62*shine));
    }`
 }))
 layer.frustumCulled=false
 layer.renderOrder=3.48
 return layer
}
