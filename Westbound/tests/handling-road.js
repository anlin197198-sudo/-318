async()=>{
 const t=window.test,{c,state,keys,car,foot,view}=t
 const issues=[],rows=[],controls=[],traces=[],brakes=[],ok=(x,msg)=>{if(!x)issues.push(msg)}
 const value=x=>+x.toFixed(4),deg=180/Math.PI
 const origin=()=>JSON.stringify([state.time,state.hour,state.drive,state.assist,state.lock,state.weather,state.course,
  c.x,c.y,c.s,c.yaw,c.speed,c.lateral,c.spin,c.travel,c.handAngle,c.pressure,c.rpm,c.gear,view.mode,foot.on,car.sport,
  localStorage['west318.v2'],t.kit.p.mass()])
 const start=(sport,surface,speed,extra={})=>{
  const old=origin()
  t.beginBench({mode:6,sport,surface,speed,manual:true,load:0,stability:0,...extra})
  const r=t.trialRun();r.dt=0
  return [r,()=>{t.endBench();ok(origin()===old,'restore practice')},r.t]
 }
 const sample=(k,n=1)=>{
  keys.clear()
  for(const code of k)keys.add(code==='H'?'Space':code==='F'?'ShiftLeft':'Key'+code)
  for(let i=0;i<n;i++)t.benchStep(1/90)
 }
 for(const sport of [0,1]){
  const [r,end]=start(sport,0,0)
  for(const lock of [540,720,900,1080]){
   state.lock=lock
   for(const dir of [1,-1]){
    sample(dir>0?'D':'A',158)
    t.pose(0,0,0,0)
    const world=car.cab.steering.rotation.z,front=car.wheels.slice(0,2).map(q=>-q.base.rotation.y*deg)
    ok(Math.abs(c.handAngle+world)<1e-7&&Math.abs(world*deg+dir*lock/2)<1e-4,'mesh angle '+lock)
    ok(Math.abs(front[dir===1?1:0])>Math.abs(front[dir===1?0:1]),'visible Ackermann')
    controls.push([sport,lock,value(-world*deg),...front.map(value)])
    sample('',149);ok(c.handAngle===0&&c.roadAngle===0,'visible return')
   }
  }
  ok(r.d<.0001&&r.records.length===r.frames.length+1,'no drift while stationary')
  end()
  for(const surface of [0,1,2]){
   for(const key of ['S','FS']){
    const [r,finish]=start(sport,surface,80)
    sample(key,18);const tap=Math.hypot(c.speed,c.lateral)*3.6
    sample(key,765)
    ok(c.speed===0&&c.heldBrake&&!c.reverse,'service interlock')
    ok(r.stopDist&&r.stopDist.d>20&&r.stopDist.d<90&&r.stopDist.v>22,'distance from first press')
    sample('',12);sample('S',63);ok(c.speed<0&&c.reverse,'reverse from standstill')
    brakes.push([sport,surface,key,value(tap),value(r.stopDist?.d||0),value(r.stopDist?.t||0)])
    finish()
   }
   for(const counter of [true,false]){
    const [r,finish]=start(sport,surface,65)
    let peak=0,reverse=0,finalHeading=0
    for(let i=0;i<360;i++){
     const u=i/90
     sample((u<.78?'D':counter&&u<1.21?'A':'')+(u>.29&&u<.71?'H':'')+(u>.71&&u<1.7?'W':''))
     peak=Math.max(peak,Math.abs(c.drift)*deg);reverse=Math.min(reverse,c.handAngle*deg)
     if(i===359)finalHeading=c.yaw*deg
    }
    const v=Math.hypot(c.speed,c.lateral)*3.6
    const meters=r.best
    ok(r.records.length===362&&r.frames.length===361&&r.records.every(q=>q.length===50&&q.every(x=>typeof x!=='number'||Number.isFinite(x))),'practice CSV alignment')
    ok(Math.abs(r.records[2][7]-1/90)<1e-9&&Math.abs(r.records.at(-1)[7]-4)<1e-6,'sample timing')
    if(counter){
     ok(Math.abs(c.drift)<.04&&peak>9&&reverse< -35,'recover drift')
     if(surface===0)ok(meters>5,'sustained rear slip')
    }
    // 30 Hz display series sampled directly from every third 90 Hz log row.
    // t, x, s, yaw, ground speed, handwheel, sideslip, gas, brake, lock,
    // tachometer, gear and yaw rate. The CSV itself still contains every row.
    traces.push([sport,surface,+counter,r.records.slice(1).filter((q,i)=>i%3===0)
     .map(q=>[7,9,10,20,28,30,32,36,37,38,39,40,35].map(i=>value(q[i])))])
    if(sport===1&&surface===0&&counter){
     t.button('Enter');t.button('KeyR')
     ok(r.done&&r.review&&r.review.items.some(x=>x.name==='反打')&&r.review.items.some(x=>x.name==='拉手刹'),'practice markers')
     t.button('KeyR')
    }
    rows.push([sport,surface,+counter,...[peak,reverse,meters,v,finalHeading,c.drift*deg].map(value)])
    finish()
   }
  }
 }
 {
  const [r,end]=start(0,0,0)
  sample('W',145);t.button('BracketRight')
  ok(c.sequential&&c.gear===2,'manual up')
  t.button('BracketLeft');ok(c.gear===1,'manual down')
  t.button('Backslash');ok(!c.sequential,'auto')
  t.button('Digit6');ok(state.sportESC&&state.assist,'sport mode')
  t.button('Digit6');ok(!state.assist,'no stability assistance')
  c.x=r.x0+4.04;c.s=r.s0-3;c.speed=15
  sample('',30);ok(r.hits>0&&r.cones.some(p=>p.events.length),'hit cone')
  const x=c.x;c.x+=280;c.yaw=Math.PI*.5;c.speed=28
  sample('W',70);ok(c.x>x+292&&c.speed>28,'no artificial boundary')
  end()
 }
 const lessons=[]
 for(const sport of [0,1])for(const surface of [0,1,2]){
  const [_,end]=start(sport,surface,0,{stability:2})
  const prior=[state.lock,state.sensitivity,state.assist]
  t.button('KeyH')
  const show=t.trialRun()
  show.dt=0;sample('',360)
  const captured=show.frames.length-1
  ok(show.guide.automatic&&show.paused&&show.frames.length===361&&show.guide.final<1e-6,'tutorial follows reference at 90 Hz')
  ok(show.records[2][1]==='漂移示范'&&show.recordSlip>9,'demo log')
  const result=rows.find(a=>a[0]===sport&&a[1]===surface&&a[2])
  ok(Math.abs(result[3]-show.recordSlip)<.001&&Math.abs(result[7]-c.yaw*deg)<.001,'matches benchmark drift')
  t.button('KeyJ')
  const replay=t.trialRun()
  replay.dt=0
  let peak=0
  for(let i=0;i<360;i++){
   const u=i/90
   sample((u<.78?'D':u<1.21?'A':'')+(u>.29&&u<.71?'H':'')+(u>.71&&u<1.7?'W':''))
   peak=Math.max(peak,replay.guide.error)
  }
  ok(replay.guide.spent&&replay.paused&&peak<1e-6,'manual inputs track the same path for 360 ticks')
  lessons.push([sport,surface,captured,value(show.recordSlip),peak])
  if(surface===0){
   t.button('KeyH')
   const take=t.trialRun();take.dt=0
   sample('',24);sample('S',90)
   ok(!take.guide.automatic&&take.guide.switched>0&&take.records.at(-1)[1]==='手动接管'&&c.pressure>.98,'take over demo with brakes')
   t.button('KeyJ')
   const noSteer=t.trialRun();noSteer.dt=0;sample('',360)
   ok(noSteer.guide.final>12&&Math.abs(c.yaw)<.001,'reference never steers player')
  }
  t.button('KeyR')
  ok(!t.trialRun().guide&&[state.lock,state.sensitivity,state.assist].every((v,i)=>v===prior[i]),'practice tune restored after lesson')
  end()
 }
 return {issues,rows,controls,brakes,traces,lessons}
}
