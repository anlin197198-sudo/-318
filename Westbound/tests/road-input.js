async()=>{
 const {keys,c,state,car,install,updateWorld,road,lane,physics,pose,stops}=test
 const issues=[],rows=[],runs=[],check=(ok,n)=>{if(!ok)issues.push(n)}
 const turn=(t,counter)=> (t<.78?'D':counter&&t<1.21?'A':'')+(t>.29&&t<.71?'H':'')+(t>.71&&t<1.7?'W':'')
 const prev=!!car.sport,back=[state.assist,state.sportESC,state.drive,state.lock,state.sensitivity,state.brakeFeel]
 state.drive=true;state.assist=true;state.sportESC=false;state.lock=900;state.sensitivity=state.brakeFeel=1
 const value=n=>+n.toFixed(3)
 const testRun=(s,speed,duration,input)=>{
  const yaw=road(s).yaw
  install(s,lane(s),yaw);updateWorld(s,true,1,c.x)
  c.speed=speed/3.6;c.parkHold=false
  let d=0,peak=0,lock=0,angle=0,tt=0,roof=0
  const pitch=c.pitch
  for(let i=0;i<duration*90;i++){
   keys.clear()
   for(let a of input(i/90))keys.add(a==='H'?'Space':a==='F'?'ShiftLeft':'Key'+a)
   const x=c.x,p=c.s
   physics(1/90,0,0,()=>{})
   d+=Math.hypot(c.x-x,c.s-p)
   angle=Math.max(angle,Math.abs(c.drift)*180/Math.PI);peak=Math.max(peak,-c.longG)
   lock=Math.min(lock,c.handAngle*180/Math.PI);roof=Math.max(roof,c.air)
   if(Math.hypot(c.speed,c.lateral)>.05)tt=(i+1)/90
  }
  keys.clear();pose(0,0,0,0)
  return [Math.tan(pitch)*100,d,tt,peak,angle,lock,(c.yaw-yaw)*180/Math.PI,Math.hypot(c.speed,c.lateral)*3.6,roof].map(value).concat([c.lastImpact?.kind||''])
 }
 for(const q of stops){
  car.switchType(0)
  const gentle=testRun(q.s,60,4.5,()=>'S')
  const panic=testRun(q.s,60,4.5,()=>'FS')
  check(!gentle[9]&&!panic[9]&&gentle[7]<.05&&panic[7]<.05&&gentle[1]>panic[1]+2&&gentle[1]<36,'manual braking at '+q.name)
  rows.push([q.name,gentle[0],gentle[1],panic[1],gentle[7],panic[7],gentle[9],panic[9]])
 }
 for(const sport of [0,1]){
  car.switchType(sport)
  for(const counter of [true,false]){
   const x=testRun(32,65,1.4,t=>turn(t,counter))
   check(!x[9]&&x[4]>17&&(!counter||x[5]<-250),'on-road drift '+sport+'/'+counter)
   runs.push([sport,+counter,...x])
  }
  check(runs.at(-2)[8]+4<runs.at(-1)[8],'countersteer changes heading on the road')
 }
 // Cruise requests cannot double as free repairs or arrest a skid. Only
 // the dedicated reset button is allowed to move the driver to a lane.
 test.show('hud')
 const cases=[]
 for(const scenario of ['skid','spin','air','opposing','reverse','wrongLane','straight']){
  install(32)
  c.parkHold=false;c.speed=14
  if(scenario==='skid')c.lateral=-6
  if(scenario==='spin')c.spin=1.5
  if(scenario==='air')c.grounded=false
  if(scenario==='opposing')c.yaw+=Math.PI
  if(scenario==='reverse')c.speed=-4
  if(scenario==='wrongLane'){c.x=lane(32,-1);c.off=(c.x-road(32).x)/road(32).g}
  c.bodyDamage={front:.21}
  const values=()=>JSON.stringify([c.speed,c.lateral,c.spin,c.x,c.s,c.yaw,c.grounded,c.bodyDamage,test.traffic[0].s])
  const before=values()
  test.button('KeyX')
  check(state.auto===(scenario==='straight')&&values()===before,'cruise changed car or engaged unsafely: '+scenario)
  cases.push([scenario,state.auto,values()===before])
  if(state.auto){
   physics(1/90,0,0,()=>{},new Set(['KeyS']))
   check(!state.auto&&c.brakePedal>0&&c.speed>13,'brake takes over immediately')
  }
 }
 test.show('front')
 car.switchType(prev)
 ;[state.assist,state.sportESC,state.drive,state.lock,state.sensitivity,state.brakeFeel]=back
 install(0);updateWorld(0,true,1,c.x)
 return {issues,rows,runs,cases}
}
