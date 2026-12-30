// Convert the full-size material sheets in ./art to game textures.
// Geometry, vertex data and blend shapes are exported from Blender by build.py.
const sharp=require('sharp'),fs=require('node:fs'),path=require('node:path')
;(async()=>{
 for(const name of fs.readdirSync(path.join(__dirname,'art'))){
  if(!name.endsWith('.png'))continue
  const file=path.join(__dirname,'art',name),dst=path.join(__dirname,'../src',name.replace('.png','.webp'))
  if(fs.existsSync(dst)&&fs.statSync(file).mtimeMs<fs.statSync(dst).mtimeMs)continue
  const result=await sharp(file).webp({quality:97,effort:6,smartSubsample:true}).toFile(dst)
  console.log(name,result.width,result.height,result.size)
 }
})().catch(e=>{console.error(e);process.exitCode=1})
