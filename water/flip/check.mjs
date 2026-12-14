import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {crown} from '../../crest.js'
import {fluidFrame} from '../../retime.js'
globalThis.media={flight:fs.readFileSync(new URL('../../assets/flight.bin',import.meta.url)).toString('base64')}
const {geometry,seek}=crown()
let prior=1
for(let i=0;i<=10000;i++){
 const frame=fluidFrame(i/10000)
 assert(frame>=prior && frame<=33)
 prior=frame
}
assert.equal(fluidFrame(.59),13)
assert.equal(prior,33)
const {position,normal,exposure0,exposure1}=geometry.attributes
assert.equal(position.count,normal.count)
function sample(frame){
 seek(frame)
 const digest=createHash('sha256')
 for(const a of [position,normal,exposure0,exposure1]){
   assert(a.array.every(Number.isFinite))
   digest.update(a.array)
 }
 return digest.digest('hex')
}
const times=Array.from({length:65},(_,i)=>1+i/2)
const forward=times.map(sample)
assert.equal(new Set(forward).size,times.length)
for(const i of times.keys()){
 const j=times.length-i-1
 assert.equal(sample(times[j]),forward[j])
}
const positions=[]
for(let t=1;t<=33;t++){
 seek(t)
 const ref=t%2?exposure0:exposure1
 assert.deepEqual(ref.array,position.array)
 positions.push(position.array.slice())
}
for(const frame of [13,1,33,27.33,1.25,7.75,31.48,30.5,13.5]){
 seek(frame)
 const half=(frame-1)/2
 assert.deepEqual(exposure0.array,positions[2*Math.round(half)])
 assert.deepEqual(exposure1.array,positions[2*Math.min(15,Math.floor(half))+1])
}
assert.equal(sample(13.5),forward[25])
console.log('Verified 33 Cycles projections',position.count,'vertices',geometry.index.count/3,'triangles',times.length,'forward and reverse samples')
