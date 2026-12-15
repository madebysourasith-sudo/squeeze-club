import * as T from 'three'

// A shallow spherical cap with a flattened contact ring. The two rings share
// vertices across all instances, including those attached to the lid.
function cap(){
 const vertices=[0,0,1],indices=[],n=10
 for(const [r,z] of [[.73,.63],[1,0]]){
   for(let i=0;i<n;i++){
     const a=2*Math.PI*i/n
     vertices.push(r*Math.cos(a),r*Math.sin(a),z)
   }
 }
 for(let i=0;i<n;i++){
   const a=i+1,b=1+(i+1)%n
   indices.push(0,a,b,a,a+n,b+n,a,b+n,b)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setIndex(indices)
 return g
}
const vertexShader=`
varying vec2 q;
varying vec3 X,Y,Z;
varying float clarity;
void main(){
  mat3 m=mat3(instanceMatrix);
  q=position.xy;
  X=normalize(normalMatrix*m[0]);
  Y=normalize(normalMatrix*m[1]);
  Z=normalize(normalMatrix*m[2]);
  clarity=smoothstep(.002,.011,length(m[0]));
  gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
}`
const fragmentShader=`
varying vec2 q;
varying vec3 X,Y,Z;
varying float clarity;
float sq(float a){return a*a;}
void main(){
  float d=length(q);
  vec3 N=normalize(X*q.x+Y*q.y*.91+Z*sqrt(max(.012,1.-d*d)));
  // Keep the darker contact line and the bright, downward crescent
  // separate. Light directions stay in camera space as the can tilts.
  vec3 key=normalize(vec3(-.38,.51,.82));
  float keyDot=max(dot(N,key),0.);
  float specular=pow(keyDot,mix(10.,54.,clarity));
  float caustic=pow(max(dot(N,normalize(vec3(.32,-.74,.56))),0.),mix(5.,13.,clarity));
  float rim=pow(1.-max(0.,N.z),2.);
  float line=exp(-sq((d-.86)/.095));
  float band=exp(-sq((N.x+.64+N.y*.11)/.091))*smoothstep(-.25,.54,N.y);
  float shine=1.58*specular+.98*caustic+.24*band+.26*line+.41*rim;
  float shade=.071+.53*smoothstep(.28,.91,d)+.18*max(0.,N.y);
  float alpha=clamp(shine+shade,0.,1.);
  vec3 color=mix(vec3(.036,.045,.016),vec3(1.,1.,.98),clamp(shine*(1.0+.55*shade)/alpha,0.,1.));
  gl_FragColor=vec4(color,alpha*mix(.46,.98,clarity));
}`

// Reproduce the selected layout on the same cylindrical grid for all
// flavours. Only the lid samples need to be retained for the second pass.
export function microdew(random){
 const samples=9250,w=2048,h=1344,lid=[]
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,transparent:true,depthWrite:false})
 const drops=new T.InstancedMesh(cap(),material,samples+380)
 const point=new T.Object3D()
 let count=0
 const smooth=T.MathUtils.smoothstep
 // Conform to the actual shoulder and foot profile of the Blender mesh.
 const profile=[[-1.902,.914],[-1.877,.964],[-1.842,.992],[-1.806,1],[1.715,1],
 [1.754,.997],[1.788,.984],[1.827,.952],[1.88,.9],[1.932,.864],[1.967,.85]]
 for(let i=0;i<samples;i++){
    const u=(Math.floor(random()*w)+.5)/w,v=(Math.floor(random()*h)+.5)/h
    const size=1.1+random()**6*(i<1220?16:6)
    const rx=size*(.9+random()*.2)/w,ry=size*(1+random()*.48)/h
    if(i<380)lid.push([u,v,rx])
    const a=(u-.5)*2*Math.PI,y=(v-.5)*4.13
    if(y< -1.87||y>1.929)continue
    const sin=Math.sin(a),cos=Math.cos(a)
    const art=smooth(Math.hypot(sin*1.08,(y+.46)*1.44),.23,.58)
    const width=(.32+.68*art)*(.049*Math.tanh(rx*2*Math.PI/.049))
    if(width<.003)continue
    const height=width*ry*4.13/(rx*2*Math.PI)
    const j=profile.findIndex(p=>p[0]>=y)
    const [y0,r0]=profile[j-1],[y1,r1]=profile[j]
    const slope=(r1-r0)/(y1-y0),r=r0+(y-y0)*slope
    point.position.set(r*sin,y,r*cos)
    point.rotation.set(Math.atan(slope),a,0,'YXZ')
    point.scale.set(width,height,width*.66)
    point.updateMatrix()
    drops.setMatrixAt(count++,point.matrix)
 }
 // Pinned beads on the fixed annulus only. Leave the flap, rivet and
 // pivot clear so the opening mechanism never moves through a droplet.
 point.rotation.set(-Math.PI/2,0,0)
 for(const [u,v,rx] of lid){
   const x=(u-.5)*1.25,z=(v-.5)*1.25
   if(Math.hypot(x,z)>.61||Math.abs(x)<.236||Math.hypot(x/.36,(z+.32)/.31)<1)continue
   const r=.0035+.013*Math.tanh(rx*w*.16)
   point.position.set(x,2.0111,z)
   point.scale.set(r,r*1.04,r*.61)
   point.updateMatrix()
   drops.setMatrixAt(count++,point.matrix)
 }
 drops.count=count
 return drops
}
