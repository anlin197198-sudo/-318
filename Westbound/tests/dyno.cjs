const {buildSync}=require('esbuild'),path=require('node:path')
const code=buildSync({stdin:{contents:"export * from './handling.js';export * from './dynamics.js';export * from './input.js';export * from './feedback.js'",resolveDir:path.resolve(__dirname,'../src')},platform:'node',format:'cjs',write:false,bundle:true}).outputFiles[0].text
const m={exports:{}}
Function('module','exports','require',code)(m,m.exports,require)
const D=m.exports
const {handle,degrees,adhesion,resetControls,actualSpeed}=D
const inputs=k=>({key:+k.includes('D')-k.includes('A'),axis:0,gas:+k.includes('W'),stop:+k.includes('S'),fast:k.includes('F'),hand:k.includes('H'),keyBrake:k.includes('S'),load:0,loose:0,deep:0})
function run(f=()=>'',p={}){
 const {speed=65,sport=false,wet=0,snow=0,grade=0,roll=0,dt=1/90,duration=4,mode=0,trace=0,extra={},loose=0,load=0}=p
 const s={assist:mode!==2,sportESC:mode===1,...p}
 const c={speed:speed/3.6,steer:0,spin:0,lateral:0,drift:0,yaw:0,pitch:Math.atan(grade),mu:adhesion(wet,snow,loose,sport),roll,boost:0,x:0,s:0}
 resetControls(c)
 Object.assign(c,extra)
 let dist=0,peak=0,g=0,wheel=0,slip=0,peakYaw=0,stop=0,lat=0,slipT=0
 const series=[],shifts=[]
 for(let i=0;i<Math.round(duration/dt);i++){
  const t=i*dt
  let key=f(t,c,s)
  const controls=typeof key==='string'?inputs(key):{...inputs(''),...key}
  const rack=c.gear
  const q=handle(c,sport,s,dt,{...controls,loose,load})
  if(c.gear!==rack)shifts.push([+(t+dt).toFixed(2),c.gear,Math.round(c.rpm)])
  dist+=Math.hypot(q.x-c.x,q.s-c.s);c.x=q.x;c.s=q.s
  const v=actualSpeed(c)*3.6
  if(v>.01)stop=t+dt
  peak=Math.max(peak,-c.longG)
  g=Math.max(g,Math.hypot(c.longG,c.latG))
  lat=Math.max(lat,Math.abs(c.latG))
  peakYaw=Math.max(peakYaw,Math.abs(c.spin)*degrees)
  if(Math.abs(c.drift)*degrees>slip){slip=Math.abs(c.drift)*degrees;slipT=t+dt}
  wheel=Math.max(wheel,Math.abs(c.handAngle)*degrees)
  if(trace&&((i+1)%trace===0||!i))series.push([t+dt,v,c.longG,c.latG,c.handAngle*degrees,c.spin*degrees,c.drift*degrees,c.yaw*degrees,c.slipF*degrees,c.slipR*degrees,c.esc,c.rearUse,c.pressure,c.gear,c.rpm].map(x=>+x.toFixed(2)))
 }
 const end=actualSpeed(c)*3.6
 return {c,dist,stop,peak,lat,g,wheel,slip,peakYaw,slipT,series,shifts,end,yaw:c.yaw*degrees,tail:c.drift*degrees}
}
const trial=(t,counter=true)=> (t<.78?'D':counter&&t<1.21?'A':'')+(t>.29&&t<.71?'H':'')+(t>.71&&t<1.7?'W':'')
const out=q=>[q.end,q.dist,q.stop,q.peak,q.lat,q.slip,q.slipT,q.wheel,q.peakYaw,q.yaw,q.tail,q.c.x].map(x=>+x.toFixed(3)).join(' ')
if(require.main===module){
 for(let [name,f,o] of [['coast',()=>'',{speed:80,duration:5}],['S',()=>'S',{speed:80,duration:5}],['FS',()=>'FS',{speed:80,duration:5}],['tap',t=>t<.2?'S':'',{speed:80,duration:2}],['lock',t=>t<1.6?'D':'',{speed:0,duration:3}],['launch',()=>'W',{speed:0,duration:10}]]){
  const q=run(f,o)
  console.log(name,out(q),q.shifts.slice(-4))
 }
 for(const sport of [0,1])for(const mode of [0,1,2])for(const [name,cb] of [['turn',t=>t<.82?'D':''],['drift',t=>trial(t)],['no',t=>trial(t,false)]]){
   const q=run(cb,{sport,mode});console.log(''+sport+mode,name,out(q))
 }
}
module.exports={run,D,out,trial}
