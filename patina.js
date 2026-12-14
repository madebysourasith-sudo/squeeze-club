import * as T from 'three'

// Raised beads sitting just proud of the aluminium, including at grazing angles.
export function beads(random){
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,10,7),new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  vertexShader:`varying vec3 N;
  void main(){
    N=normalMatrix*mat3(instanceMatrix)*normal;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec3 N;
  void main(){
    vec3 n=normalize(N);
    float rim=pow(1.-max(0.,n.z),2.);
    float hot=pow(max(0.,dot(n,normalize(vec3(-.45,.6,.62)))),25.);
    float cool=pow(max(0.,dot(n,normalize(vec3(.41,-.76,.54)))),8.);
    float glow=rim+.94*cool+hot*1.7;
    gl_FragColor=vec4(mix(vec3(.18,.106,.007),vec3(1.,1.,.97),min(glow*1.6,1.)),clamp(.26+glow,.0,.98));
  }`
 }),190)
 const bead=new T.Object3D()
 for(let i=0;i<drops.count;i++){
    const angle=random()*Math.PI*2
    const r=(.013+.051*random()**2)*(.54+.53*Math.sin(angle)**2)
    bead.rotation.y=angle
    bead.scale.set(r,r*(1.14+.74*random()),r*.72)
    bead.position.set(.999*Math.sin(angle),random()*3.47-1.76,.999*Math.cos(angle))
    if(Math.cos(angle)>.91&&Math.abs(bead.position.y+.46)<.27)bead.scale.multiplyScalar(.12)
    bead.updateMatrix();drops.setMatrixAt(i,bead.matrix)
 }
 return drops
}
