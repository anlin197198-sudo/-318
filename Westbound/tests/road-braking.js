async()=>{
 const t=window.test, {c,foot,car,state,beginBench,endBench,benchStep,trialRun}=t
 const rows=[],issues=[],check=(o,k)=>{if(!o)issues.push(k)}
 const origin=()=>JSON.stringify([c.x,c.s,c.speed,foot.on,foot.x,foot.s,state.time,state.wallet,state.hour,state.drive,state.drive&&state.stamps,c.travel,state.weather,car.sport,localStorage['west318.v2']])
 for(const [sport,speed,load] of [[0,60,0],[0,80,0],[0,120,0],[1,80,0],[1,80,180]]){
  const stop=[]
  for(const surface of [0,1,2]){
   const old=origin()
   beginBench({sport,speed,load,surface})
   for(let i=0;i<240&&!trialRun().done;i++)benchStep(1/10)
   const r=trialRun()
   const name=[sport,speed,load,surface].join('/')
   check(r.done&&r.t<20&&Math.abs(c.speed)<.01&&!r.incident,'stop '+name)
   check(Math.abs(r.d-r.model)<Math.max(.22,r.d*.006),'agreement '+name)
   stop.push(r.d)
   rows.push([sport,speed,load,surface,...[r.d,r.t,r.peak,r.model,r.avg].map(n=>+n.toFixed(3))])
   endBench()
   check(old===origin(),'restore '+name)
  }
  check(stop[0]<stop[1]&&stop[1]<stop[2],'adhesion ordering')
 }
 return {rows,issues}
}
