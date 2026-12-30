const esbuild=require('esbuild'),fs=require('fs'),path=require('path')
const base=__dirname
process.chdir(base)
const debug=process.argv.includes('--debug')
const param=process.argv.find(a=>a.startsWith('--out='))
const out=param?param.slice(6):'westbound.html'
const text=f=>fs.readFileSync(f,'utf8')
const result=esbuild.buildSync({absWorkingDir:base,entryPoints:['src/game.js'],bundle:true,loader:{'.webp':'dataurl'},minify:!debug,format:'iife',target:'es2020',charset:'utf8',legalComments:'inline',write:false,define:{__TEST__:String(debug)}}).outputFiles[0].text
const html=text('src/index.html').replace('<!--UI-->',()=>text('src/controls.html')).replace('/*CSS*/',()=>text('src/style.css')).replace('/*GAME*/',()=>result.replace(/<\/script/gi,'<\\/script')).replace('/*LICENSE*/',()=>text(fs.existsSync('THREE-LICENSE.txt')?'THREE-LICENSE.txt':'node_modules/three/LICENSE'))
fs.writeFileSync(out,html);console.log('Built',out,Buffer.byteLength(html))
