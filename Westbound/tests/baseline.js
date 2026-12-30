()=>{
 const t=test,{c,state,keys,car}=t
 const ret={}
 const check=(name,speed,sport,secs,program,wet=0,snow=0)=>{
  t.beginBench({mode:3,manual:true,sport,speed:speed||40,radius:65})
  const y=c.y,c0=c.s
  state.course={floor:()=>y,radius:65,manual:true,skid:true}
  state.assist=false
  Object.assign(c,{speed:speed/3.6,yaw:0,roll:0,pitch:0,steer:0,parkHold:speed===0})
  let dist=0,brakeT=0,peak=0,slip=0,wheel=0,headingDiff=0
  const series=[]
  for(let i=0;i<secs*90;i++){
   const old={x:c.x,s:c.s,v:c.speed,yaw:c.yaw},time=i/90
   keys.clear()
   for(let k of program(time))keys.add(k==='H'?'Space':k==='F'?'ShiftLeft':'Key'+k)
   t.physics(1/90,wet,snow,()=>{})
   const speed=Math.hypot(c.speed,c.lateral)*3.6
   const dx=c.x-old.x,ds=c.s-old.s
   const beta=speed<3?0:Math.atan2(Math.sin(c.yaw)*ds-Math.cos(c.yaw)*dx,Math.cos(c.yaw)*ds+Math.sin(c.yaw)*dx)*180/Math.PI
   const angle=(c.handAngle??c.steer*1.29)*180/Math.PI
   wheel=Math.max(wheel,Math.abs(angle))
   slip=Math.max(slip,Math.abs(beta))
   peak=Math.max(peak,-c.longG)
   dist+=Math.hypot(dx,ds)
   if(speed>.02)brakeT=(i+1)/90
   headingDiff=Math.max(headingDiff,Math.abs(c.turnRate*57.296))
   if((i+1)%18===0)series.push([time+1/90,speed,c.longG,angle,c.turnRate*57.296,beta,c.yaw*57.296,c.brake,c.gear||0].map(x=>+x.toFixed(3)))
  }
  ret[name]={dist,brakeT,peak,slip,wheel,headingDiff,end:series.at(-1),series}
  keys.clear()
  t.endBench()
 }
 check('coast',80,0,5,()=> '')
 check('S',80,0,5,()=> 'S')
 check('ShiftS',80,0,5,()=>'FS')
 check('tapS',80,0,2,t=>t<.2?'S':'')
 check('lock',0,0,3,t=>t<1.6?'D':'')
 for(let sport of [0,1]){
  check('turn'+sport,65,sport,3,t=>t<.82?'D':'')
  check('drift'+sport,65,sport,4,t=>(t<.78?'D':t<1.21?'A':'')+(t>.29&&t<.71?'H':'')+(t>.71&&t<1.7?'W':''))
  check('nocounter'+sport,65,sport,4,t=>(t<.78?'D':'')+(t>.29&&t<.71?'H':'')+(t>.71&&t<1.7?'W':''))
 }
 return ret
}
