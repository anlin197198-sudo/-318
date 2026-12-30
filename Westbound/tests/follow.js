async()=>{
 const t=window.test,{c,state}=t,issues=[],rows=[],fpsRows=[]
 const ok=(yes,why)=>{if(!yes)issues.push(why)}
 const fmt=x=>+x.toFixed(5)
 const id=()=>JSON.stringify([state.drive,state.time,state.hour,state.weather,c.x,c.y,c.s,c.speed,c.bodyDamage,state.course,t.kit.p.mass(),t.foot.on])
 // Integrate ds/dv = -v/(a + k*v^2) for each independent level stop.
 // Uses the specified mass and level-road parameters, no runtime solver calls.
 function exact(speed,sport,surface,load){
  const mu=[sport?.992:.912,sport?.690:.610,.289][surface]
  const a=(mu+(sport?.0147:.0137))*9.80665
  const k=.61*(sport?.688:1.043)/((sport?1460:2180)+load)
  return Math.log1p(k*(speed/3.6)**2/a)/(2*k)
 }
 const run=(sport,surface,speed,gap,reaction,load=0,fps=0)=>{
  const before=id(),p={mode:5,sport,surface,speed,gap,reaction,load}
  t.beginBench(p)
  const a=t.trialRun()
  if(fps)for(let i=0;i<fps*27&&!a.done;i++)t.benchStep(1/fps)
  else t.benchStep(28)
  const m=a.records.slice(1),head=m.find(r=>r[30]),brake=m.find(r=>r[18]),hit=m.find(r=>r[23])
  ok(a.done&&m.length>=100&&m.every(r=>r.length===36&&r.every(x=>typeof x!=='number'||Number.isFinite(x))),'invalid rows '+JSON.stringify(p))
  ok(Math.abs(head[7]-a.cue)<.0001&&Math.abs(head[29]-gap)<.0001,'initial bumper clearance')
  ok(m.every(r=>r[28]>=0&&r[29]>=0),'no reversing lead or overlap')
  const expected=gap+exact(speed,true,surface,110)-exact(speed,sport,surface,load)-speed*reaction/3.6
  const r=[sport,surface,speed,gap,reaction,load,fmt(expected),fmt(a.minGap),fmt(a.impact?.approach*3.6||0),fmt((a.impact?.impulse||0)/1000),fmt(a.t),fmt(a.reactionDist||0)]
  if(a.reaction!==null){
   ok(Math.abs(a.reaction-reaction)<.0001&&brake&&Math.abs(brake[7]-brake[8]-a.cue-reaction)<1e-7,'timing')
   ok(Math.abs(a.reactionDist-speed*reaction/3.6)<1e-5,'cruise distance')
  }
  ok(!!hit===!!a.collided&&!!a.collided===(expected<0),'contact vs independent stop '+r.join('/'))
  if(!hit){
   ok(Math.abs(a.clearance-expected)<.04&&Math.abs(c.speed)+a.leadSpeed<.00001,'halt vs exact '+r.join('/'))
  }else{
   ok(a.impact.impulse>0&&a.impact.approach>0&&r[7]===0&&a.impact.loss>0,'bad impulse')
  }
  t.endBench()
  ok(id()===before&&state.course===null,'restore')
  return r
 }
 for(const sport of [0,1])for(const surface of [0,1,2]){
  for(const reaction of [.5,1,1.6])rows.push(run(sport,surface,80,25,reaction))
  for(const [speed,gap,reaction] of [[20,5,2.5],[120,70,0],[120,5,2.5]])rows.push(run(sport,surface,speed,gap,reaction,230))
 }
 for(const fps of [15,24,60,90,144]){
  const r=run(0,1,80,25,1,0,fps)
  ok(!fpsRows.length||fpsRows[0][1]===r[8]&&fpsRows[0][2]===r[9]&&fpsRows[0][3]===r[10],'time-step dependence')
  fpsRows.push([fps,r[8],r[9],r[10]])
 }
 const manual=[]
 for(const delay of [-1,27,105,null]){
  const before=id()
  t.beginBench({mode:5,manual:true,gap:25,speed:80,surface:0})
  const a=t.trialRun()
  a.dt=0
  if(delay===-1)t.keys.add('KeyS')
  while(!a.done&&a.ticks<2300){
   if(delay!==null&&a.ticks===a.cueTick+delay)t.keys.add('KeyS')
   t.benchStep(1/90)
  }
  ok(a.done&&(delay===-1?a.early:delay===null?a.reaction===null&&a.collided:Math.abs(a.reaction-delay/90)<1e-7&&!!a.collided===(delay===105)),'manual driver '+delay)
  manual.push([delay,a.result])
  t.endBench();ok(id()===before,'manual restore')
 }
 return {issues,rows,fpsRows,manual}
}
