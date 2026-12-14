import sharp from 'sharp'
import {access} from 'node:fs/promises'
for(const [letter,start] of [['A',1],['B',2]]){
const width=1280,height=576,tiles=[]
for(let i=0;start+2*i<=33;i++){
  let input='frames/'+String(start+2*i).padStart(2,'0')+'.png'
  await access(input)
  const meta=await sharp(input).metadata()
  if(meta.width!==width||meta.height!==height||!meta.hasAlpha)throw new Error('Unexpected render '+input)
  tiles.push({input,left:i%3*width,top:Math.floor(i/3)*height})
}
await sharp({create:{width:width*3,height:height*6,channels:4,background:'#00000000'}})
 .composite(tiles).webp({quality:95,alphaQuality:97,effort:4,smartSubsample:true}).toFile('lighting'+letter+'.webp')
}
