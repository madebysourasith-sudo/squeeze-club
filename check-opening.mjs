import assert from 'node:assert/strict'
import {openingPose} from './lid.js'

const poses=Array.from({length:1001},(_,i)=>openingPose(i/1000))
assert.deepEqual(poses[0],[0,0,0,0])
assert.deepEqual(poses.at(-1),poses[0])
const starts=poses[0].map((_,i)=>poses.findIndex(p=>p[i]>0))
assert.ok(starts[0]>0 && starts.every((n,i)=>!i || n>starts[i-1]),
 'The tab lifts, the panel bends, the seal vents, then the soda rises')
for(let i=1000;i>=0;i--){
 const p=poses[i]
 assert.ok(p.every(v=>Number.isFinite(v)&&v>=0&&v<Math.PI/2))
 assert.deepEqual(openingPose(i/1000),p)
 if(i)assert.ok(p.every((v,j)=>Math.abs(v-poses[i-1][j])<.08),'Discontinuity at '+i)
}
assert.ok(poses[250][0]>.75 && poses[380][0]<.05,'Loop should spring back')
assert.ok(poses.slice(259,861).every(p=>p[1]>1.30),'Panel must stay folded')
console.log('Opening OK at 1001 scroll positions',starts)
