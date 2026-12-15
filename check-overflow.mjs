import assert from 'node:assert/strict'
import * as T from 'three'
import {overflow} from './overflow.js'

// Follow the film, the detached clumps and the floor for a full take.
// The scene uses pixels in world space and a negative screen Y direction.
for(const [angle,power,rate] of [[-.323,1,60],[.63,.35,30],[-.67,.14,90]]){
 const world=new T.Scene(),can=new T.Group()
 world.add(can)
 can.position.set(768,-365,1200)
 can.scale.setScalar(134)
 can.rotation.set(.2,0,angle)
 const update=overflow(world,can,{value:0})
 const state={sequence:1,foamTime:0,power}
 const L={hero:{w:1280,h:800,y:0}}
 let landed=false,air=false,pops=0,peak=0
 const [,cells,layer]=world.children
 for(let i=0;i<rate*10;i++){
   state.foamTime=i/rate
   update(state,true,L,0)
   for(const obj of [cells,layer]){
     if(!obj.visible)continue
     const geo=obj.geometry
     const {where,shape}=geo.attributes
     assert(geo.instanceCount<where.count)
     for(let j=0;j<geo.instanceCount;j++){
       assert(Number.isFinite(where.getX(j)+where.getY(j)+where.getZ(j)+where.getW(j)))
       assert(where.getW(j)>0)
       if(obj===cells&&shape.getW(j)>.09)pops++
       if(obj===layer&&shape.getW(j)===1){
         assert(where.getY(j)<-680)
         landed=true
       }
       if(obj===layer&&shape.getY(j)===Math.fround(.92)&&shape.getX(j)>1.4)air=true
     }
   }
   if(cells.visible)peak=Math.max(peak,cells.geometry.instanceCount)
 }
 assert(landed&&air&&pops>0&&peak>500)
 assert(!cells.visible&&!layer.visible)
 state.sequence++
 state.foamTime=.97
 update(state,true,L,0)
 assert(cells.visible)
 update(state,false,L,0)
 assert(!cells.visible&&!layer.visible)
 console.log('OK',rate,'Hz, bank',angle,'peak cells',peak)
}
