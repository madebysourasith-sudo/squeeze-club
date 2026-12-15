import fs from 'node:fs/promises'
import {build} from 'esbuild'
const read = file=>fs.readFile(file,'utf8')
const b64 = async file=>(await fs.readFile(file)).toString('base64')
const shell=await read('shell.html')
const css=await read('style.css')
const js=(await build({entryPoints:['main.js'],bundle:true,write:false,minify:true,legalComments:'none',target:'es2020'})).outputFiles[0].text
const license=(await Promise.all(['three','outfit','bangers'].map(n=>read('assets/'+n+'-LICENSE.txt')))).join('\n')
const media={}
const images=(await fs.readdir('assets')).filter(n=>n.endsWith('.webp')).sort()
for(const file of images)media[file.slice(0,-5)]='data:image/webp;base64,'+await b64('assets/'+file)
for(const name of ['studio','flight','wings'])media[name]=await b64('assets/'+name+'.bin')
const font=async n=>'data:font/woff2;base64,'+await b64('assets/'+n+'.woff2')
const localCSS=css.replace('@outfit',await font('outfit')).replace('@bangers',await font('bangers'))
const html=shell.replace('<!--css-->',()=>'<style>'+localCSS+'</style>')
  .replace('<!--app-->',()=>'<script>const media='+JSON.stringify(media)+';\n'+js+'</script>\n<!--\n'+license+'\n-->')
await fs.writeFile('index.html',html)
await fs.writeFile('squeeze.min.js','/*! Three.js license in assets/three-LICENSE.txt */\n'+js)
console.log('Built offline index.html and online script.')
