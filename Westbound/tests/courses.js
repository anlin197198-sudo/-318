async()=>{
 const t=window.test,{c,state}=t,issues=[],turns=[],hills=[],stepCheck=[]
 const ok=(v,label)=>{if(!v)issues.push(label)}
 const fmt=x=>+x.toFixed(4)
 const id=()=>JSON.stringify([state.drive,state.time,state.hour,state.weather,c.x,c.y,c.s,c.speed,c.parkHold,state.course,t.kit.p.mass(),t.foot.on,localStorage['west318.fields.v1']])
 const run=(p,fps)=>{
  const before=id()
  t.beginBench(p)
  const a=t.trialRun()
  if(fps){for(let n=0;n<fps*23&&!a.done;n++)t.benchStep(1/fps)}
  else t.benchStep(23)
  ok(a.done&&Number.isFinite(c.speed+c.x+c.y+c.s+c.up+a.d+a.peak),'finish '+JSON.stringify(p))
  ok(c.grounded&&!c.lastImpact&&!c.bodyDamage,'contact with test course only')
  const data={d:a.d,offset:a.peakOut,lat:a.peak,mu:c.mu,crossed:!!a.crossed,v:c.speed*3.6,t:a.t,target:a.curve}
  t.endBench()
  ok(before===id()&&!state.course,'restore '+JSON.stringify(p))
  return data
 }
 for(const sport of [0,1])for(const [speed,radius] of [[40,65],[80,65],[120,35]]){
  let prev=0
  for(const surface of [0,1,2]){
   const a=run({mode:3,sport,speed,radius,surface})
   ok(Math.abs(a.d-a.target.length)<.001&&Math.abs(a.v-speed)<.04,'constant speed')
   ok(a.lat<=a.mu*.94+.0001,'adhesion limit')
   ok(a.offset+.002>=prev,'more offset at lower grip')
   ok(Math.abs(a.offset-a.target.offset)<3.25,'estimate within 3.25 m')
   if(speed===80)ok(a.crossed===(surface!==0),'outer wheel tracking')
   if(speed===40)ok(!a.crossed,'low speed turn')
   turns.push([sport,speed,radius,surface,fmt(a.lat),fmt(a.target.offset),fmt(a.offset),a.crossed])
   prev=a.offset
  }
 }
 for(const [sport,incline,surface,load] of [[0,19,2,0],[0,19,0,0],[1,-12,1,0],[1,0,0,0],[1,21,0,225],[0,32,2,0]]){
  const lines=[]
  for(const action of [0,1,2,3]){
   const a=run({mode:4,sport,incline,action,surface,load})
   ok(Math.abs(a.t-4)<.0001,'four seconds')
   if(!action&&incline)ok(a.d*incline<0,'released brake')
   if(action===1)ok(incline===32?a.d<0:Math.abs(a.d)<.00001,'foot brake hold or slide')
   if(action===2&&incline===19)ok(surface===2?a.d<-.5:a.d===0,'rear grip')
   if(action===3&&incline<30)ok(a.v>0,'pull away')
   hills.push([sport,incline,surface,load,action,fmt(a.d),fmt(a.v),fmt(a.lat)])
   lines.push(a.d)
  }
  ok(Math.abs(lines[1])<=Math.abs(lines[2])+.00001&&Math.abs(lines[2])<=Math.abs(lines[0])+.00001,'braking order')
 }
 for(const fps of [24,60,144]){
  const bend=run({mode:3,sport:0,speed:80,radius:65,surface:1},fps)
  const hill=run({mode:4,sport:0,incline:19,action:2,surface:2},fps)
  stepCheck.push([fps,fmt(bend.offset),fmt(hill.d)])
 }
 const tolerance=Math.max(...stepCheck.map(a=>a[1]))-Math.min(...stepCheck.map(a=>a[1]))
 ok(tolerance<.006,'turn is timestep stable')
 const preload=[]
 for(const delay of [0,.22]){
  t.beginBench({mode:4,sport:0,incline:19,surface:2,manual:true})
  const a=t.trialRun();a.dt=0
  if(delay)t.benchStep(delay)
  t.keys.add('KeyS');t.benchStep(4.1);t.keys.clear()
  ok(a.done&&Math.abs(c.speed)<.001&&(delay?a.d<-.04:Math.abs(a.d)<1e-6),'preheld and late manual service brake')
  preload.push([delay,fmt(a.d)])
  t.endBench()
 }
 return {issues,turns,hills,stepCheck,preload}
}
