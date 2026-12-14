import {fluidFrame} from './retime.js'
import {spout} from './spout.js'
import * as T from 'three'
import {spray} from './spray.js'
import {crown} from './crest.js'
import {liquidVertex,glassFragment,exitFragment} from './optics.js'
const {smoothstep:ease}=T.MathUtils
const tau=Math.PI*2

export function splash(world,flavor,labelMap){
 const group=new T.Group()
 world.add(group)
 const resolution={value:new T.Vector2()},behind={value:null},backWall={value:null}
 const plateTime={value:new T.Vector3()},readyPlate={value:0}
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
     fetch(url).then(r=>r.blob()).then(blob=>createImageBitmap(blob,{
       imageOrientation:'flipY',premultiplyAlpha:'premultiply'
     })).then(bind,fallback)
   }else fallback()
   plate.minFilter=plate.magFilter=T.LinearFilter
   plate.generateMipmaps=false
   plate.premultiplyAlpha=true
   return {value:plate}
 }
 const cyclesA=loadPlate(media.cyclesA),cyclesB=loadPlate(media.cyclesB)
 // Directions use camera axes. The chapter camera translates without rotating.
 const toCan=new T.Matrix3(),rotation=new T.Quaternion(),basis=new T.Matrix4()
 const fruitBounds=Array.from({length:3},()=>new T.Vector4())
 const center=new T.Vector3()
 const common={fruitBounds:{value:fruitBounds},toCan:{value:toCan},labelMap:{value:labelMap},lens:{value:new T.Vector2(1,32)},
   pool:{value:new T.TextureLoader().load(media['light-pool'])},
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
   vertexShader:liquidVertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
   uniforms:common,transparent:true,colorWrite:false,depthWrite:true,polygonOffset:true,polygonOffsetFactor:1.3,polygonOffsetUnits:6
 }))
 const water=(defines,alpha)=>new T.ShaderMaterial({
   vertexShader:liquidVertex,fragmentShader:glassFragment,
   uniforms:{...common,opacity:alpha},defines,transparent:true,depthWrite:false
 })
 const mesh=new T.Mesh(shape,water({},opacity))
 const drops=new T.InstancedMesh(new T.SphereGeometry(1,12,9),water({BEAD:1},dew),1220)
 mesh.frustumCulled=mask.frustumCulled=drops.frustumCulled=false
 mask.renderOrder=1.9;mesh.renderOrder=2;drops.renderOrder=3
 const streams=spout(common)
 group.add(mesh,mask,drops,streams)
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
 mesh.onBeforeRender=renderer=>{
   if(behind.value)renderer.copyFramebufferToTexture(behind.value)
 }
 drops.onBeforeRender=renderer=>{if(!mesh.visible)renderer.copyFramebufferToTexture(behind.value)}
 let seed=779
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const particles=Array.from({length:drops.count},(_,i)=>({
   jet:i<130,angle:rand()*tau,speed:1.8+rand()*4,height:.23+rand()**1.61*4.24,
   delay:rand()*.091,size:i<351?.011+.088*rand()**3:.005+.022*rand()**3,stretch:rand()
 }))
 const mist=spray(common,opacity,rand,shape)
 group.add(mist)
 const particle=new T.Object3D(),flat=new T.Quaternion()
 const hide=()=>{
   if(!group.visible&&!behind.value&&!backWall.value)return
   group.visible=false
   if(behind.value){behind.value.dispose();behind.value=null}
   buffer?.dispose()
   backWall.value=buffer=null
 }
 // Submit both atlases before the first full-size draw. If the user jumps
 // straight to the chapter the live glass stays visible while they decode.
 let queued=false,ready=false,uploaded=0
 function warm(renderer,cam){
   if(!queued){
     queued=true
     const compile=async()=>{
       if(group.visible||renderer.getContext().isContextLost())return
       await Promise.all([renderer.compileAsync(group,cam,world),renderer.compileAsync(back,cam)])
       ready=true
     }
     if(window.requestIdleCallback)window.requestIdleCallback(compile,{timeout:900})
     else setTimeout(compile,180)
   }
   if(!group.visible&&uploaded<2){
     const map=(uploaded===0?cyclesA:cyclesB).value
     if(map.image){
       renderer.initTexture(map)
       uploaded++
     }
     return
   }
   if(!ready||!readyPlate.value)return
   ready=false
   if(group.visible||renderer.getContext().isContextLost())return
   // Use the actual canvas format and MSAA state. This tiny scissored draw
   // runs before the main scene clears and draws the same animation frame.
   const viewport=renderer.getViewport(new T.Vector4())
   const scissor=renderer.getScissor(new T.Vector4())
   const test=renderer.getScissorTest()
   try{
     if(seek(13))mist.follow()
     opacity.value=dew.value=common.release.value=1
     common.age.value=.78
     common.clock.value=13*.097
     plateTime.value.set(6,6,0)
     mist.material.uniforms.scale.value=12
     drops.count=1
     drops.setMatrixAt(0,new T.Matrix4())
     streams.visible=mask.visible=mesh.visible=group.visible=true
     const lens=new T.PerspectiveCamera(55,1,.1,30)
     lens.position.z=10
     renderExit(renderer,lens,128,128)
     resolution.value.set(128,128)
     behind.value=new T.FramebufferTexture(128,128)
     renderer.setViewport(0,0,128,128)
     renderer.setScissor(0,0,128,128)
     renderer.setScissorTest(true)
     renderer.render(group,lens)
     const gl=renderer.getContext()
     // Resolve the first multisampled draw before releasing the scratch textures.
     gl.readPixels(64,64,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4))
   }finally{
     renderer.setScissorTest(test)
     renderer.setScissor(scissor)
     renderer.setViewport(viewport)
     hide()
   }
 }
 function draw(p,t,pivot,L,renderer,cam,fruit){
   if(p<=.232||p>=.95)return hide()
   group.visible=true
   group.position.copy(pivot.position)
   group.quaternion.copy(pivot.quaternion)
   group.quaternion.slerp(flat,ease(p,.335,.51))
   group.scale.copy(pivot.scale)
   rotation.copy(pivot.quaternion).multiply(pivot.children[0].quaternion).invert()
   toCan.setFromMatrix4(basis.makeRotationFromQuaternion(rotation))
   common.lens.value.set(cam.projectionMatrix.elements[5]*.5,(cam.position.z-pivot.position.z)/pivot.scale.x)
   if(p>.319&&p<.86){
     fruit.updateMatrixWorld()
     for(let i=0;i<3;i++){
       const node=fruit.children[i],m=node.matrixWorld
       center.setFromMatrixPosition(m).sub(pivot.position).divideScalar(pivot.scale.x)
       const r=fruit.visible?m.getMaxScaleOnAxis()/pivot.scale.x:0
       fruitBounds[i].set(center.x,center.y,center.z,r)
     }
   }
   streams.tick(p,pivot.children[0].rotation.y)
   const open=ease(p,.318,.515),fall=ease(p,.7,.955)
   const age=.74*open+.083*ease(p,.49,.72)+.47*fall
   common.age.value=age
   common.release.value=open
   common.fall.value=fall
   const frame=fluidFrame(p)
   const half=(frame-1)*.5
   plateTime.value.set(Math.round(half),Math.min(15,Math.floor(half)),1.-Math.abs(2*(half%1)-1))
   common.clock.value=frame*.097
   common.thin.value=L.narrow?1:0
   mask.visible=mesh.visible=p>.319&&p<.86
   if(mesh.visible&&seek(frame))mist.follow()
   prepare(renderer,cam)
   mist.material.uniforms.scale.value=pivot.scale.x*resolution.value.y/L.h
   opacity.value=ease(p,.318,.396)*(1-ease(p,.727,.856))
   dew.value=1-ease(p,.86,.95)
   let n=0
   for(const d of particles){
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
