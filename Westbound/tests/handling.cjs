// Deterministic SI checks for the road solver. Run with node tests/handling.cjs.
const assert=require('node:assert/strict')
const {run,D,trial}=require('./dyno.cjs')
const {degrees:Gdeg,changeGear,tachLimit,ackermann,rackLimit,axleSpan}=D
const fmt=x=>+x.toFixed(4)
function verify(){
 let checks=0
 const ok=(x,why)=>{assert.ok(x,why);checks++}
 const near=(x,y,tol,why)=>ok(Number.isFinite(x+y)&&Math.abs(x-y)<=tol,why+' '+x+' / '+y)
 const controls=[],brakes=[],turns=[],coast=[],loadCases=[],recovery=[],analog=[],cornerStops=[],transmission=[],launch=[]
 for(const sport of [false,true]){
  const car=+sport
  for(const lock of [540,720,900,1080]){
   for(const side of [-1,1]){
    const k=side>0?'D':'A'
    const p={sport,lock,speed:0,duration:1.65}
    const c=run(()=>k,p).c
    near(c.handAngle*Gdeg,side*lock/2,.000001,'full wheel travel')
    near(c.roadAngle,side*rackLimit(sport),.000001,'rack travel')
    const ins=ackermann(c.roadAngle,sport,side),out=ackermann(c.roadAngle,sport,-side)
    ok(Math.abs(ins)>Math.abs(out)&&Math.abs(ins)<.77,'Ackermann direction')
    near(Math.abs(axleSpan(sport)/Math.tan(out)-axleSpan(sport)/Math.tan(ins)),sport?1.946:1.966,1e-7,'common turn centre')
    const free=run(t=>t<1.62?k:'',{...p,duration:3.4})
    near(free.c.handAngle,0,.000001,'self centre')
    near(free.dist,0,.000001,'turning at rest must not move the body')
    const driver={},dt=1/90
    D.resetControls(driver)
    let hands=0,previous=0,smooth=true
    for(let i=0;i<=198;i++){
     driver.handAngle=side*lock*.5/Gdeg*Math.max(0,Math.min(1,i/58,(159-i)/50))
     D.gripStep(driver,dt)
     const l=D.gripPose(-1,driver),r=D.gripPose(1,driver)
     if(driver.exchange!==previous&&driver.exchange)hands++
     if(l.lift*r.lift>1e-9||Math.abs(l.turn)>.842||Math.abs(r.turn)>.842||!Number.isFinite(l.turn+r.turn))smooth=false
     previous=driver.exchange
    }
    ok(smooth&&hands>=2&&hands<=6,'stable hand-over-hand feed')
    ok(!driver.gripL&&!driver.gripR&&!driver.exchange,'hands relax after centring')
    controls.push([car,lock,side,fmt(c.handAngle*Gdeg),fmt(ins*Gdeg),fmt(out*Gdeg)])
   }
  }
  const slow=run(()=>'D',{speed:8,duration:.15,sport})
  const fast=run(()=>'D',{speed:105,duration:.15,sport})
  ok(fast.wheel<slow.wheel*.4&&fast.wheel>3,'precision at speed')
  const hw=run(()=>({axis:-.83,raw:true}),{speed:0,sport,duration:.08})
  near(hw.c.steer,-.83,1e-6,'physical wheel bypasses keyboard slew')
  const start=run(()=>'W',{speed:0,sport,duration:36})
  ok(start.end>160&&start.c.gear===6&&start.shifts.length===5,'six ratios without hunting')
  ok(start.c.rpm<=tachLimit(sport)+90,'rev ceiling')
  transmission.push([car,start.shifts])
  for(const key of ['W','FW']){
   const times=[]
   const sprint=run((t,c)=>{
    if(c.speed*3.6>=[30,60,80,100,120][times.length])times.push(fmt(t))
    return key
   },{speed:0,sport,duration:13})
   ok(times.length===5&&times[3]>4&&times[3]<8,'0–100 km/h from rest')
   ok(sprint.shifts.length>=3&&!sprint.c.reverse,'forward shift sequence')
   if(key==='FW')ok(times[4]<launch.at(-1)[6],'kickdown under load')
   if(sport)ok(times[3]<launch[launch.length-2][5],'GT pulls ahead before 100 km/h')
   launch.push([car,key,...times])
  }
  const manual=run(()=>'FW',{speed:0,sport,duration:9,extra:{sequential:true}})
  ok(manual.c.gear===1&&manual.end<=(sport?65.01:50.01),'manual limiter')
  const high=run(()=>'',{speed:125,sport,duration:.1,extra:{gearReady:true,sequential:true,gear:3}}).c
  changeGear(high,sport,-1)
  ok(high.gear===3,'reject unsafe shift')
  const rpm=[]
  for(const gear of [3,4,5,6]){
   const q=run(()=>'',{speed:80,sport,duration:5,extra:{gearReady:true,gear,sequential:true}})
   rpm.push(q.end);coast.push([car,gear,fmt(q.end),fmt(q.c.rpm)])
  }
  ok(rpm.every((v,i)=>i===0||v>rpm[i-1]),'engine braking by ratio')
  const speed=80
  const natural=run(()=>'',{sport,speed,duration:5})
  ok(natural.end<70&&natural.end>55,'coast-down')
  const coastUp=run(()=>'',{sport,speed,duration:3,grade:.09})
  const coastDown=run(()=>'',{sport,speed,duration:3,grade:-.09})
  ok(coastUp.end<natural.end&&coastDown.end>78,'grade response')
  const stops=[]
  for(const surface of [0,1,2]){
   const p={sport,speed,duration:13,wet:surface===1,snow:surface===2}
   const full=run(()=>'FS',p),steady=run(()=>'S',p)
   const light=run(t=>t<.2?'S':'',{...p,duration:.2})
   const straight=run(()=>'H',p)
   ok(full.dist<steady.dist&&full.end===0&&steady.end===0,'full brake vs progressive')
   ok(straight.dist>steady.dist&&straight.peakYaw<1e-8&&straight.slip<1e-8,'straight handbrake has no synthetic yaw')
   ok(light.end>77&&light.c.pressure<.31&&light.c.pressure>.18,'tap pressure')
   ok(steady.c.heldBrake&&!steady.c.reverse,'single S press cannot select reverse')
   const reverse=run(t=>t<10||t>10.4?'S':'',p)
   ok(reverse.c.reverse&&reverse.c.speed<0,'release, press S to reverse')
   stops.push(steady.dist)
   brakes.push([car,surface,...[light.end,light.peak,steady.dist,steady.stop,full.dist,full.stop,straight.dist].map(fmt)])
   for(const k of [40,65,90,120])for(const action of ['S','FS']){
    const q=run(t=>(t<.8?'D':'')+action,{...p,duration:18,speed:k})
    ok(q.end<.001&&q.slip<18&&Math.abs(q.yaw)<43,'steering during braking '+[car,surface,k,action])
    cornerStops.push([car,surface,k,action,fmt(q.dist),fmt(q.slip),fmt(q.yaw)])
   }
   for(const mode of [0,1,2]){
    const base={...p,speed:65,duration:4,mode}
    const a=run(t=>trial(t),base),b=run(t=>trial(t,false),base)
    const mirror=run(t=>trial(t).replace(/[AD]/g,k=>k==='A'?'D':'A'),base)
    near(a.yaw,-mirror.yaw,1e-6,'mirrored yaw')
    near(a.c.x,-mirror.c.x,1e-6,'mirrored lateral')
    near(a.c.s,mirror.c.s,1e-6,'mirrored distance')
    ok(Number.isFinite(b.yaw)&&a.g<1.17,'finite grip')
    if(mode===0){
     ok(a.slip>8&&a.slip<43&&Math.abs(a.tail)<1.2,'catch a slide')
     ok(a.end>b.end&&a.yaw<b.yaw,'countersteering has a measurable effect')
    }
    turns.push([car,surface,mode,...[a.slip,a.yaw,a.end,a.tail,b.slip,b.yaw,b.end].map(fmt)])
   }
  }
  ok(stops[0]<stops[1]&&stops[1]<stops[2],'dry / wet / snow')
  const rolling=run(t=>t<1.7?'S':'W',{sport,speed:0,duration:5})
  ok(rolling.c.speed>2&&!rolling.c.reverse,'reverse to forward interlock')
  const emergency=run(()=>'FS',{speed:0,duration:2,sport})
  near(emergency.dist,0,0,'emergency cannot reverse')
  let value=99
  for(const pedal of [0,.12,.25,.5,.75,1]){
   const q=run(()=>({stop:pedal}),{sport,speed,duration:1})
   ok(q.end<value,'analog pressure is monotonic')
   near(q.c.pressure,pedal,.0001,'analog brake value')
   value=q.end;analog.push([car,pedal,fmt(q.end),fmt(q.peak)])
  }
  let brakeTime=Infinity
  for(const brakeFeel of [0,1,2]){
   const q=run(()=>'S',{speed,sport,duration:4,brakeFeel})
   ok(q.dist<brakeTime,'brake response selection')
   brakeTime=q.dist
  }
  const powered=run(()=>'W',{sport,speed:0,duration:.6})
  const braking=run(()=>'FS',{sport,speed,duration:.5})
  ok(braking.c.frontLoad>powered.c.frontLoad+.125,'pitch load transfer')
  // A rear load can help a traction-limited RWD launch. Compare at speed.
  const light=run(()=>'W',{sport,speed:95,duration:5})
  const laden=run(()=>'W',{sport,speed:95,duration:5,load:225})
  ok(light.end>laden.end,'payload changes acceleration')
  loadCases.push([car,...[powered.c.frontLoad,braking.c.frontLoad,light.end,laden.end].map(fmt)])
  for(const fps of [30,45,60,90,120,144]){
   // Same physical event boundaries irrespective of display cadence.
   const h=1/fps/Math.ceil(90/fps)
   const q=run(()=>'S',{sport,speed,duration:5,dt:h})
   near(q.dist,stops[0],.027,'brake convergence')
   recovery.push([car,fps,fmt(q.dist)])
  }
 }
 // Randomised offsets with no propulsion on level ground. The tyre solver
 // must dissipate energy even after a hit supplies lateral and yaw velocity.
 let samples=0,worst=0
 for(const sport of [0,1])for(let j=0;j<192;j++){
  let e=Infinity
  run((t,c)=>{
   const k=c.speed**2+c.lateral**2+(sport?2.16:2.38)*c.spin**2
   worst=Math.max(worst,k-e);e=k;samples++
   return (t<.66?'A':t<1.24?'D':'')+(j%5===0?'H':j%7===0?'S':'')
  },{speed:(j%40+1)*1.52,sport,snow:j%4===0,mode:j%3,extra:{spin:(j%13-6)*.21,lateral:(j%17-8)*.33},duration:3})
  ok(worst<1e-6,'kinetic energy without throttle')
 }
 // Feed the very same timestamped taps at a variety of display cadences.
 // The 50 ms brake and counter-turn occur entirely between 10 Hz renders.
 const taps=[]
 let reference
 for(const fps of [10,15,24,30,50,60,75,90,120,144,165,240]){
  D.clearDriving()
  const keys=new Set(),trace=[],events=[[15,'KeyD',1],[15,'KeyS',1],[65,'KeyD',0],[65,'KeyS',0],
    [104,'KeyA',1],[106,'KeyA',0],[153,'Space',1],[301,'Space',0],[312,'KeyW',1],[512,'KeyW',0]]
  const step=1000/90
  for(let frame=1;frame<=fps;frame++){
   const now=1000*frame/fps
   while(events.length&&events[0][0]<=now){
    const [at,k,down]=events.shift()
    D.drivingEdge(k,!!down,at,keys);keys[down?'add':'delete'](k)
   }
   while((trace.length+1)*step<=now+1e-8){
    const b=D.drivingKeys(keys,(trace.length+.5)*step,step)
    trace.push((b.has('KeyD')?'D':b.has('KeyA')?'A':'')+(b.has('KeyS')?'S':'')+(b.has('Space')?'H':'')+(b.has('KeyW')?'W':''))
   }
  }
  if(!reference)reference=trace
  ok(trace.join('/')===reference.join('/')&&trace.length===90,'input alignment at '+fps+' fps')
  ok(trace.filter(s=>s==='DS').length===5&&trace.includes('A'),'short press recovery at '+fps+' fps')
  const z=run(t=>trace[Math.round(t*90)]||'',{duration:.1,speed:65})
  taps.push([fps,fmt(z.wheel),fmt(z.peak),fmt(z.end)])
 }
 const fixed={speed:18,lateral:0,shake:0,shockTime:12,absActive:0,longG:0,tyreR:0,handLock:0,bump:0,tyreF:0,tc:0}
 const [still,slide,brake,hit]=[{}, {tyreR:1}, {absActive:1,longG:-.91},{shake:1,shockTime:0}].map(q=>D.vibration({...fixed,...q},108))
 ok(still.every(v=>v===0)&&slide[0]>slide[1]&&brake[1]>brake[0]&&hit[0]>slide[0],'distinct haptic channels')
 const sent=[],gp={mapping:'standard',vibrationActuator:{playEffect:(id,p)=>sent.push([id,p.duration,p.strongMagnitude,p.weakMagnitude]),reset:()=>sent.push('reset')}}
 D.rumble(gp,0,{...fixed,tyreR:1},1000,true)
 D.rumble(gp,1,{...fixed,tyreR:1},1200,false)
 ok(!sent.length,'rumble disabled or out of car')
 D.rumble(gp,1,{...fixed,tyreR:1},1300,true)
 D.rumble(gp,1,{...fixed,tyreR:1},1310,true)
 D.rumble(gp,1,fixed,1400,true)
 ok(sent.length===2&&sent[0][0]==='dual-rumble'&&sent[0][1]<100&&sent.at(-1)==='reset','bounded motor pulse and release')
 return {checks,controls,brakes,turns,coast,loadCases,recovery,analog,cornerStops,transmission,launch,taps,energy:{samples,worst}}
}
module.exports=verify
if(require.main===module){
 const q=verify()
 console.log('PASS handling',q.checks,'checks,',q.energy.samples,'energy samples',q.energy.worst)
 console.log(q.brakes,q.turns.filter(a=>!a[2]))
}
