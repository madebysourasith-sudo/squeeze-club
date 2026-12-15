import * as T from 'three'

// Eject fine spray from actual surface samples. The crest throws small
// capillary clusters while the bubbles in the body drift upwards more slowly.
export function spray(common,opacity,rand,shape){
 const geometry=new T.BufferGeometry(),seed=[],xyz=[]
 const sources=[]
 const surface=shape.getAttribute('position')
 for(let j=0;j<4800;j++){
   const k=Math.floor(rand()*surface.count)
   sources.push(k)
   const x=surface.getX(k),y=surface.getY(k),z=surface.getZ(k)
   xyz.push(x,y,z)
   seed.push(rand(),rand(),rand(),rand())
 }
 // A few bright speculars sit at the most exposed edges.
 for(const p of [[-3.95,-.77,1.26],[-2.92,.28,-1.82],[.5,-1.62,2.71],[2.05,-.93,1.8],[4.12,-.293,.39],[-1.61,1.76,.28],[-2.44,-1.45,2.69],[3.89,.01,-.03],[2.82,-1.77,2.11],[-2.6,-1.89,2.19]]){
   xyz.push(...p);seed.push(rand(),rand(),rand(),1)
 }
 geometry.setAttribute('randomSeed',new T.Float32BufferAttribute(seed,4))
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 const material=new T.ShaderMaterial({
   uniforms:{...common,opacity,scale:{value:1}},transparent:true,depthWrite:false,
   blending:T.AdditiveBlending,
   vertexShader:`
   attribute vec4 randomSeed;
   uniform float age,clock,release,fall,thin,scale,heroShot,headroom;
   varying float light,star,fade;
   void main(){
     float q=randomSeed.x;
     
     float rnd=randomSeed.y;
     float power=randomSeed.z;
     star=step(.99999,randomSeed.w);
     float phase=age+.044*sin(clock*1.1+q*17.);
     vec3 p=position;
     if(star<.5){
       
       float jet=step(.74,q);
       float h=mix(.29,1.17,jet)*pow(power,2.);
       p.xz*=.72+.34*rnd+h*.09;
       p.z+=.39+q*.53;
       p.y+=(h+.18*rnd-.096)*phase*1.62-.28*phase*phase+.065*sin(19.*q+clock*1.4);
       p.x+=(q-.5)*.23;
       p.y+=.36*sin(phase*3.14)*jet;
     }
     vec3 source=p;
     p.y=p.y*.918+.055-3.55*fall;
     p.y=p.y*(.36+.64*release)+.47*(1.-release);
     p.xz*=(.36+.64*release);
     p.x*=mix(1.052,.556,thin);
     fade=smoothstep(-2.22,-1.89,p.y)*(1.-smoothstep(.08,1.03,p.y)*smoothstep(2.1,3.,abs(p.x)));
     fade*=1.-smoothstep(-.21,.25,p.y)*smoothstep(1.72,2.41,abs(p.x));
     float cluster=.5+.25*sin(position.x*6.+position.y*9.)+.25*cos(position.z*13.-position.y*4.);
     fade=mix(fade*(.34+.9*smoothstep(.28,.71,cluster))*(1.+.3*smoothstep(.3,1.6,-p.z)),1.-.54*smoothstep(1.61,1.83,-position.y),star);
     if(heroShot>.5){
       float rise=smoothstep(0.,.79,release);
       float spread=(.052+.83*release+.32*fall)*(.195+.62*smoothstep(-2.63,-.40,position.y)+.118*release);
       p.xz=source.xz*spread;
       p.x*=mix(.835,.513,thin);
       float lobe=sin(1.44*position.x-.57*position.z)+.46*sin(3.*position.x+position.y);
       float flight=max(0.,sqrt(fall)-.103*lobe);
       p.x+=.39*flight*position.x;
       p.y=2.054+headroom*((source.y+1.32)*(.099+.731*rise)+1.035*rise)-4.38*flight*flight;
       p.y+=rise*headroom*(.174*sin(2.26*p.x+1.43*p.z+8.4*age)+.269*sin(1.49*p.x-.81*p.z-4.9*age)-.115*p.x-.038*p.x*p.x);
       p.x+=.116*rise*(p.y-2.);
       fade=(star>.5?.43:.2+.64*power)*smoothstep(.04,.62,release);
     }
     gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
     fade*=1.-heroShot*smoothstep(mix(.77,.36,thin),mix(.86,.44,thin),gl_Position.y/gl_Position.w);
     light=pow(.5+.5*cos(phase*19.+rnd*379.+clock*3.8),3.);
     gl_PointSize=scale*mix(.008+.054*pow(randomSeed.w,5.),.19+.34*light,star);
   }`,
   fragmentShader:`
   varying float light,star,fade;
   uniform float opacity,flavor;
   void main(){
     vec2 q=gl_PointCoord*2.-1.;
     float r=length(q);
     if(r>1.)discard;
     vec3 hue=flavor>1.5?vec3(.81,1.,.12):flavor>.5?vec3(1.,.44,.21):vec3(1.,.62,.067);
     float edge=smoothstep(.48,.84,r);
     float pin=exp(-18.*dot(q+vec2(.38,.4),q+vec2(.38,.4)));
     float a=(.44+.88*light)*(.21+.63*edge+1.72*pin);
     hue=mix(hue,vec3(1.),.29+pin*.62);
     if(star>.5){
       vec2 c=abs(mat2(.88,-.475,.475,.88)*q);
       a=(1.35*exp(-5.*r)+exp(-33.*min(c.x,c.y))*(1.-r))*(.92+1.52*light);
     }
     gl_FragColor=vec4(mix(hue,vec3(1.),.49*light+.27*star),a*opacity*fade);
   }`
 })
 const points=new T.Points(geometry,material)
 points.renderOrder=5;points.frustumCulled=false
 const attr=geometry.getAttribute('position')
 attr.setUsage(T.DynamicDrawUsage)
 points.follow=()=>{
   const dst=attr.array,src=surface.array
   for(let i=0;i<sources.length;i++){
     const j=sources[i]*3
     dst[3*i]=src[j];dst[3*i+1]=src[j+1];dst[3*i+2]=src[j+2]
   }
   attr.needsUpdate=true
 }
 return points
}
