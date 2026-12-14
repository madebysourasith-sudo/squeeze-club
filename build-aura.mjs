import fs from 'node:fs/promises'
import {createHash} from 'node:crypto'
const revision=process.argv[2]||'ec0f5c1a60afab76027fe9731f102a8aa3e5f8c4'
if(!/^[0-9a-f]{40}$/.test(revision))throw Error('Expected the Git revision containing the public assets')
const root='https://raw.githubusercontent.com/madebysourasith-sudo/squeeze-club/'+revision+'/'
const media={}
for(const file of (await fs.readdir('assets')).sort())if(file.endsWith('.webp'))media[file.slice(0,-5)]=root+'assets/'+file
const read=file=>fs.readFile(file,'utf8')
const css=(await read('style.css')).replace('@bangers',root+'assets/bangers.woff2').replace('@outfit',root+'assets/outfit.woff2')
const code=await read('squeeze.min.js')
const scriptRev=process.argv[3]||'769825448da4acbdce6910e8debc832ca17c39cc'
let boot=code
if(scriptRev){
 if(!/^[0-9a-f]{40}$/.test(scriptRev))throw Error('Expected the Git revision containing the built JS')
 const sri='sha384-'+createHash('sha384').update(code).digest('base64')
 boot='const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/gh/madebysourasith-sudo/squeeze-club@'+scriptRev+'/squeeze.min.js";script.crossOrigin="anonymous";script.integrity="'+sri+'";script.onerror=failed;document.body.appendChild(script)'
}
const start=`<script>
window.media=${JSON.stringify(media)}
function failed(){
 document.getElementById('boot').innerHTML='<button onclick="location.reload()">Reload Squeeze Club ↻</button>'
}
async function geometryBytes(name){
 const result=await fetch('${root}assets/'+name+'.bin')
 if(!result.ok)throw Error(name)
 window.media[name]=new Uint8Array(await result.arrayBuffer())
}
Promise.all(['studio','flight'].map(geometryBytes)).then(()=>{
 ${boot}
 const cover=document.getElementById('boot')
 function reveal(){
   if(document.documentElement.classList.contains('film')||document.querySelector('.stage-still')||document.documentElement.classList.contains('still'))cover.remove()
   else if(cover.isConnected)requestAnimationFrame(reveal)
 }
 reveal()
 setTimeout(()=>cover.remove(),6000)
}).catch(failed)
</script>`
const head='<link rel="preconnect" href="https://raw.githubusercontent.com"><link rel="preload" as="image" crossorigin href="'+media.labels+'"><style>'+css+'\n@media(max-width:639.98px){html.film,html.film body{overflow-x:clip!important;overflow-y:visible!important}}#boot{position:fixed;inset:0;background:#ffdf32;z-index:9999;display:grid;place-items:center}#boot img{width:100%;height:100dvh;object-fit:contain}#boot button{background:#00380a;color:white;padding:16px;border-radius:30px}</style>'
let html=(await read('shell.html')).replace(/<link rel="icon".*?>/,'').replace('<!--css-->',()=>head).replace('<body>','<body>\n<div id="boot"><img alt="Squeeze Club — Yuzu Pop!" src="'+root+'previews/hero.png"></div>').replace('<!--app-->',()=>start)
await fs.writeFile('aura.html',html.trim())
console.log('Built Aura HTML',html.length)
