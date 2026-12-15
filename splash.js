import {films,frothLayer} from './carbonation.js'
import {wings} from './wings.js'
import {fluidFrame} from './retime.js'
import {spout,filaments,effervescence} from './spout.js'
import * as T from 'three'
import {spray} from './spray.js'
import {crown} from './crest.js'
import {liquidVertex,glassFragment,exitFragment} from './optics.js'
const {smoothstep:ease}=T.MathUtils
const tau=Math.PI*2

// Start the large decodes alongside the fonts and label. The small fallback
// studio remains usable if an external atlas is still in transit.
function decodeStudio(){
 const readyPlate={value:0}
 let remaining=2
 const loadPlate=url=>{
   const plate=new T.Texture()
   const bind=image=>{
     plate.image=image
     plate.needsUpdate=true
     if(--remaining===0)readyPlate.value=1
   }
   // Decode the embedded WebPs off the animation path. ImageBitmaps
   // must be flipped and premultiplied before their WebGL upload.
   const fallback=()=>new T.ImageLoader().load(url,bind)
   if(window.createImageBitmap){
     // Submit embedded images directly to the bitmap decoder. A fetch
     // of a multi-megabyte data URL can stall behind the first paint.
     const source=url.startsWith('data:')&&Uint8Array.fromBase64
       ? new Blob([Uint8Array.fromBase64(url.slice(url.indexOf(',')+1))],{type:'image/webp'})
       : fetch(url).then(r=>r.blob())
     Promise.resolve(source).then(blob=>createImageBitmap(blob,{
       imageOrientation:'flipY',premultiplyAlpha:'premultiply'
     })).then(bind,fallback)
   }else fallback()
   plate.minFilter=plate.magFilter=T.LinearFilter
   plate.generateMipmaps=false
   plate.premultiplyAlpha=true
   return {value:plate}
 }
 const cyclesA=loadPlate(media.cyclesA),cyclesB=loadPlate(media.cyclesB)
 const loader=new T.TextureLoader()
 const nectar=loader.load(media.nectar)
 const pool=loader.load(media['light-pool'])
 return {cyclesA,cyclesB,readyPlate,nectar,pool}
}
const studio=decodeStudio()

export function splash(world,flavor,labelMap){
 const group=new T.Group()
 world.add(group)
 const resolution={value:new T.Vector2()},behind={value:null},backWall={value:null}
 const plateTime={value:new T.Vector3()}
 const {cyclesA,cyclesB,readyPlate,pool,nectar}=studio
 // Directions use camera axes. The chapter camera translates without rotating.
 const toCan=new T.Matrix3(),rotation=new T.Quaternion(),basis=new T.Matrix4()
 const fruitBounds=Array.from({length:3},()=>new T.Vector4())
 const center=new T.Vector3(),mouth=new T.Vector3(),root=new T.Vector3()
 const common={bubbleMap:films(),headroom:{value:1},heroShot:{value:0},fruitBounds:{value:fruitBounds},toCan:{value:toCan},labelMap:{value:labelMap},lens:{value:new T.Vector2(1,32)},
   pool:{value:pool},
   behind,backWall,cyclesA,cyclesB,plateTime,readyPlate,resolution,flavor,age:{value:0},release:{value:0},fall:{value:0},clock:{value:0},thin:{value:0}}
 const opacity={value:0},dew={value:0}
 const {geometry:shape,seek}=crown()
 // Cycles supplies multiple reflections. Only the nearest exit remains
 // necessary for live refraction of the product and animated fruit.
 const back=new T.Scene()
 const inner=new T.Mesh(shape,new T.ShaderMaterial({vertexShader:liquidVertex,
   fragmentShader:exitFragment,side:T.BackSide,uniforms:common}))
 inner.frustumCulled=inner.matrixAutoUpdate=false
 back.add(inner)
 let buffer
 // The depth-only pass prevents the back of a curling crest from being
 // composited a second time. Keep the fruit and the sleeve as occluders.
 const mask=new T.Mesh(shape,new T.ShaderMaterial({
   vertexShader:liquidVertex,fragmentShader:'varying float membrane; void main(){if(membrane<0.)discard;gl_FragColor=vec4(0.);}',
   uniforms:common,transparent:true,colorWrite:false,depthWrite:true,polygonOffset:true,polygonOffsetFactor:1.3,polygonOffsetUnits:6
 }))
 const water=(defines,alpha)=>new T.ShaderMaterial({
   vertexShader:liquidVertex,fragmentShader:glassFragment,
   uniforms:{...common,opacity:alpha},defines,transparent:true,depthWrite:false
 })
 const mesh=new T.Mesh(shape,water({},opacity))
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,12,9),water({BEAD:1},dew),1946)
 mesh.frustumCulled=mask.frustumCulled=drops.frustumCulled=false
 mask.renderOrder=1.9;mesh.renderOrder=2;drops.renderOrder=3
 const streams=spout(common),ropes=filaments(common),foam=effervescence(common)
 const fans=wings(common,nectar)
 const edgeGas=frothLayer(fans,fans.material.uniforms)
 const surfaceGas=frothLayer(mesh,common)
 group.add(mesh,mask,drops,streams,fans,ropes,foam,edgeGas,surfaceGas)
 function renderExit(renderer,cam,w,h){
   const previous=renderer.getRenderTarget()
   buffer??=new T.WebGLRenderTarget(w,h)
   buffer.setSize(w,h)
   backWall.value=buffer.texture
   group.updateMatrixWorld()
   inner.matrix.copy(group.matrixWorld)
   inner.matrixWorldNeedsUpdate=true
   try{
     renderer.setRenderTarget(buffer)
     renderer.render(back,cam)
   }finally{renderer.setRenderTarget(previous)}
 }
 let prevFrame,prevWidth,prevHeight
 const prevModel=new T.Matrix4(),prevCamera=new T.Matrix4(),prevProjection=new T.Matrix4()
 function prepare(renderer,cam){
   const size=renderer.getDrawingBufferSize(resolution.value)
   if(!behind.value||behind.value.image.width!==size.x||behind.value.image.height!==size.y){
     behind.value?.dispose()
     behind.value=new T.FramebufferTexture(size.x,size.y)
     behind.value.minFilter=behind.value.magFilter=T.LinearFilter
   }
   if(!mesh.visible)return
   // Fruit, label and studio highlights may move on a stationary wave.
   // Only the geometry, camera or release transform invalidates the depth maps.
   const matrix=group.matrixWorld
   group.updateMatrixWorld()
   const stable=backWall.value&&prevFrame===common.clock.value&&prevWidth===size.x&&prevHeight===size.y
     &&prevModel.equals(matrix)&&prevCamera.equals(cam.matrixWorld)&&prevProjection.equals(cam.projectionMatrix)
   if(stable)return
   renderExit(renderer,cam,size.x,size.y)
   prevFrame=common.clock.value
   prevWidth=size.x;prevHeight=size.y
   prevModel.copy(matrix);prevCamera.copy(cam.matrixWorld);prevProjection.copy(cam.projectionMatrix)
 }
 // Capture the label and fruit before the first liquid surface.
 fans.onBeforeRender=renderer=>{
   if(behind.value)renderer.copyFramebufferToTexture(behind.value)
 }
 mesh.onBeforeRender=renderer=>{
   if(fans.visible)return
   if(behind.value)renderer.copyFramebufferToTexture(behind.value)
 }
 drops.onBeforeRender=renderer=>{if(!fans.visible&&!mesh.visible)renderer.copyFramebufferToTexture(behind.value)}
 let seed=779
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const particles=Array.from({length:1220},(_,i)=>({
   jet:i<130,angle:rand()*tau,speed:1.8+rand()*4,height:.23+rand()**1.61*4.24,
   delay:rand()*.091,size:i<351?.011+.088*rand()**3:.005+.022*rand()**3,stretch:rand()
 }))
 const mist=spray(common,opacity,rand,shape)
 group.add(mist)
 // Precompute all optical normals while constructing the scene, before
 // gesture input can arrive. Never rebuild them inside the first shake.
 if(seek(13))mist.follow()
 const particle=new T.Object3D(),flat=new T.Quaternion()
 // Material packets leave the same opening in a short, decaying pulse.
 // Integrate gravity and linear air resistance analytically. Small mist
 // carries further upwards at first but loses horizontal speed sooner.
 const packets=particles.map((d,i)=>{
   const azimuth=d.angle
   const haze=i<290
   const neck=i%13
   const left=neck%2?-1:1
   const yaw=neck*2.39996
   const time=haze?.052*d.stretch:.032+.49*d.stretch**1.6
   const strength=1.-.43*time
   const radius=haze?.005+.011*rand():.008+.053*rand()**3
   const v=(2.56+.57*neck%1.93)*strength
   const vy=haze?5.21+2.67*rand():3.91+1.69*Math.sin(yaw)+1.46*rand()
   const drag=haze?1.86+.62*rand():.092+.00297/radius
   return {time,drag,radius,
     vx:haze?Math.cos(azimuth)*d.speed:left*(v+1.24*(rand()-.5))*.84,
     vy:vy*strength,vz:Math.sin(yaw)*2.02+1.08*Math.sin(azimuth),
     x:.093*Math.cos(azimuth),z:-.295+.082*Math.sin(azimuth),
     spin:rand()*tau,haze}
 })
 function sprayFlight(p,lift,narrow,ceiling,drift){
   const now=(p-.235)*3.76
   const G=9.52
   const fit=narrow?.558:1
   let n=0
   for(const d of packets){
     const t=now-d.time
     if(t<=0)continue
     const v=d.vy*Math.sqrt(lift)
     const travel=-Math.expm1(-d.drag*t)/d.drag
     const velocity=v-(G+v*d.drag)*travel
     const height=v*travel-G*(t-travel)/d.drag
     const x=d.x+fit*(d.vx+.49*drift)*travel
     const y=1.994+height
     const z=d.z+d.vz*travel
     // Returning liquid in the footprint of the lid joins the wet collar.
     const dist=Math.hypot(x,z)
     const ground=dist<.92?1.96:-2.63
     if(y<ground||y>ceiling||Math.abs(x)>5.2)continue
     const fade=ease(ceiling-y,.0,.23)*ease(y,ground,ground+.26)*ease(t,.0,.09)
     const r=d.radius*fade*(d.haze?1-ease(t,.27,.85):1)
     if(r<.0015)continue
     const fast=Math.hypot(d.vx*(1-d.drag*travel),velocity)
     const wobble=.14*Math.sin(34*t+d.spin)*Math.exp(-2.14*t)
     const aspect=1+wobble+(d.haze?.36:.16)*fast*Math.exp(-3.7*t)
     const width=r/Math.sqrt(aspect)
     particle.position.set(x,y,z)
     particle.scale.set(width,r*aspect,width)
     particle.rotation.z=-Math.atan2((d.vx+.49*drift)*fit*(1-d.drag*travel),velocity)
     particle.updateMatrix()
     drops.setMatrixAt(n++,particle.matrix)
   }
   return n
 }
 const hide=()=>{
   if(!group.visible&&!behind.value&&!backWall.value)return
   group.visible=false
   if(behind.value){behind.value.dispose();behind.value=null}
   buffer?.dispose()
   backWall.value=buffer=null
 }
 // Submit both atlases before the first full-size draw. If the user jumps
 // straight to the chapter the live glass stays visible while they decode.
 let primed=false,compiling=false,ready=false
 const pending=[cyclesA.value,cyclesB.value,pool,nectar]
 function warm(renderer,cam){
   if(renderer.getContext().isContextLost())return
   // If the two lighting atlases decode together, stagger large uploads.
   for(let i=pending.length-1;i>=0;i--){
     const map=pending[i]
     if(!map.image)continue
     renderer.initTexture(map)
     pending.splice(i,1)
     if(primed)break
   }
   if(primed||group.visible)return
   if(!compiling){
     compiling=true
     Promise.all([renderer.compileAsync(group,cam,world),renderer.compileAsync(back,cam)])
       .then(()=>{ready=true})
   }
   if(!ready)return
   primed=true
   // Use the actual canvas format and MSAA state. This tiny scissored draw
   // runs before the main scene clears and draws the same animation frame.
   const viewport=renderer.getViewport(new T.Vector4())
   const scissor=renderer.getScissor(new T.Vector4())
   const test=renderer.getScissorTest()
   try{
     common.heroShot.value=1
     common.lens.value.set(.1,1e5)
     opacity.value=dew.value=common.release.value=1
     common.age.value=.78
     common.clock.value=13*.097
     plateTime.value.set(6,6,0)
     mist.material.uniforms.scale.value=12
     drops.count=1
     drops.setMatrixAt(0,new T.Matrix4())
     ropes.visible=foam.visible=fans.visible=streams.visible=mask.visible=mesh.visible=group.visible=true
     const lens=new T.PerspectiveCamera(55,1,.1,30)
     lens.position.z=10
     renderExit(renderer,lens,128,128)
     resolution.value.set(128,128)
     behind.value=new T.FramebufferTexture(128,128)
     renderer.setViewport(0,0,128,128)
     renderer.setScissor(0,0,128,128)
     renderer.setScissorTest(true)
     renderer.render(group,lens)
     // Queue the warm-up before disposal without waiting for a synchronous
     // GPU readback on the first visible frame.
     renderer.getContext().flush()
   }finally{
     common.heroShot.value=0
     renderer.setScissorTest(test)
     renderer.setScissor(scissor)
     renderer.setViewport(viewport)
     hide()
   }
 }
 function draw(p,t,pivot,L,renderer,cam,fruit,pressure=null){
   const hero=!!pressure
   if(p<=.232||p>=.95)return hide()
   group.visible=true
   common.heroShot.value=hero?1:0
   // Scale the throw to the free space between the mouth and the UI.
   const room=(-pivot.position.y-L.h*(L.narrow?.302:.093))/pivot.scale.x
   const lift=common.headroom.value=hero?T.MathUtils.clamp((room-1.98)/2.48*(.841+.23*pressure.power),.39,1.1):1
   fans.tick(hero,p)
   ropes.tick(hero,p)
   group.position.copy(pivot.position)
   group.quaternion.copy(pivot.quaternion)
   group.quaternion.slerp(flat,hero?ease(p,.296,.437):ease(p,.335,.51))
   group.scale.copy(pivot.scale)
   if(hero){
     // Apply the launch impulse about the opening. The particles lose
     // their bank before gravity takes over, keeping the fall vertical.
     const spread=ease(p,.244,.444)
     group.rotateZ(-pressure.drift*(L.narrow?.083:.123)*spread*(1-ease(p,.52,.684)))
     group.rotateY(pressure.swirl*spread*(L.narrow?.56:1))
     // The mouth moves with the lid. Keep the jet attached when it
     // turns towards world up, then let the spray go as the seal vents.
     mouth.set(0,2.011,-.271).applyQuaternion(pivot.children[0].quaternion).applyQuaternion(pivot.quaternion)
     root.set(0,2.011,-.271).applyQuaternion(group.quaternion)
     group.position.addScaledVector(mouth.sub(root),pivot.scale.x*(1-ease(p,.59,.798)))
   }
   rotation.copy(pivot.quaternion).multiply(pivot.children[0].quaternion).invert()
   toCan.setFromMatrix4(basis.makeRotationFromQuaternion(rotation))
   // An orthographic hero has a constant pixel scale at every depth.
   if(hero)common.lens.value.set(pivot.scale.x/L.h,1e5)
   else common.lens.value.set(cam.projectionMatrix.elements[5]*.5,(cam.position.z-pivot.position.z)/pivot.scale.x)
   if(p>.319&&p<.86){
     fruit.updateMatrixWorld()
     for(let i=0;i<3;i++){
       const node=fruit.children[i],m=node.matrixWorld
       center.setFromMatrixPosition(m).sub(pivot.position).divideScalar(pivot.scale.x)
       const r=fruit.visible?m.getMaxScaleOnAxis()/pivot.scale.x:0
       fruitBounds[i].set(center.x,center.y,center.z,r)
     }
   }
   streams.tick(p,pivot.children[0].rotation.y,hero)
   // A broader fountain for the wider hero shot, anchored to the lid.
   streams.scale.setScalar(hero?1.52:1)
   streams.position.y=1.98*(1-streams.scale.y)
   if(hero){
     const dz=.271*(streams.scale.z-1)
     streams.position.x=dz*Math.sin(streams.rotation.y)
     streams.position.z=dz*Math.cos(streams.rotation.y)
   }else streams.position.x=streams.position.z=0
   const open=hero?ease(p,.304,.557):ease(p,.318,.515)
   const fall=hero?Math.max(0,(p-.518)/.274)**2:ease(p,.7,.955)
   const age=hero?.57*open+.32*ease(p,.44,.708)+.5*fall:.74*open+.083*ease(p,.49,.72)+.47*fall
   common.age.value=age
   common.release.value=open
   common.fall.value=fall
   const frame=fluidFrame(hero?Math.min(.86,p+.079*ease(p,.46,.745)):p)
   const half=(frame-1)*.5
   plateTime.value.set(Math.round(half),Math.min(15,Math.floor(half)),1.-Math.abs(2*(half%1)-1))
   common.clock.value=frame*.097
   common.thin.value=L.narrow?1:0
   mask.visible=mesh.visible=p>.319&&p<(hero?.79:.86)
   surfaceGas.visible=hero&&mesh.visible
   edgeGas.visible=hero&&fans.visible
   if(mesh.visible&&seek(frame))mist.follow()
   prepare(renderer,cam)
   mist.material.uniforms.scale.value=pivot.scale.x*resolution.value.y/L.h
   foam.tick(hero,p,mist.material.uniforms.scale.value)
   opacity.value=ease(p,hero?.34:.318,hero?.422:.396)*(1-ease(p,hero?.623:.727,hero?.786:.856))
   dew.value=1-ease(p,.86,.95)
   let n=hero?sprayFlight(p,lift,L.narrow,room+.065,pressure.drift):0
   if(!hero)for(const d of particles){
     const {jet,angle,speed,height,size,delay,stretch}=d
     // A brief pressure mist at the leading edge, followed by larger drops.
     const fine=jet&&delay<.026
     const u=jet?(p-.234-delay*.73)*(fine?9.4:5.6):age-delay*1.3
     if(u<=0||u>=(jet?1:1.29))continue
     const a=angle+.54*u+.023*Math.sin(6.*u+angle)
     const r=speed*u*(jet?.73:1)
     const nozzle=jet?.201+.095*ease(delay,.016,.055):0
     const spread=jet?.035+stretch*.078:0
     const x=Math.cos(a)*(r+spread)*(L.narrow?.7:1)-nozzle*Math.sin(streams.rotation.y)
     const z=Math.sin(a)*(r+spread*.49)-nozzle*Math.cos(streams.rotation.y)
     const y=jet?1.995+(height+1.66)*u-3.3*u*u:
       1.63+(height-2.69)*u-2.34*u*u-.27*z
     const f=jet?1-ease(u,.33,.92):1-ease(u,1.01,1.29)
     const s=size*ease(y,-2.24,-1.91)*(jet?1:1-.66*ease(Math.abs(x),1.65,2.5)*ease(y,.08,.55))*(jet?1:.17+.83*ease(Math.abs(x),.63,1.34))*ease(u,0,.14)*f*(jet?(fine?.146:.39):1)
     if(s<.001)continue
     particle.position.set(x,y,z)
     particle.scale.set(s,s*(1+stretch*(jet?.92:.16)),s)
     particle.rotation.z=-Math.atan2(x,y-(jet?2.1:0))
     particle.updateMatrix()
     drops.setMatrixAt(n++,particle.matrix)
   }
   drops.count=n
   drops.instanceMatrix.needsUpdate=true
 }
 hide()
 return {draw,hide,warm}
}
