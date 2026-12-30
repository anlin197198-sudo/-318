async()=>{
 const t=window.test,{c,foot:f,road,keys,button,state,enter,updateWorld,physics,active,terrainAt,waterAt,altitude}=t
 const result={},issues=[]
 const check=(ok,label)=>{if(!ok)issues.push(label)}
 const tick=(duration,stream=true)=>{
  for(let i=0;i<duration*90;i++){
   physics(1/90,0,0,()=>{})
   if(stream&&i%180===0)updateWorld(active().s,true,0,active().x)
   if(!Number.isFinite(active().x+active().y+active().s))throw Error('Invalid pose')
  }
 }
 const switchSeats=()=>{
  button('KeyF')
  let frames=0
  while(state.board&&frames++<12*90)physics(1/90,0,0,()=>{})
  check(!state.board,'seat transition finished')
 }
 const walk=(angle,seconds,run=false)=>{
  state.walkView=angle;keys.add('KeyW');if(run)keys.add('ShiftLeft')
  tick(seconds);keys.clear();tick(.27)
 }
 state.assist=false
 for(const [s,x,yaw,duration,limit,label] of [[32,0,Math.PI/2,9,66,'cross street'],[16402,52,Math.PI/2,9,120,'prairie'],[12,0,Math.PI,5,47,'beyond start'],[t.END,0,0,7,100,'beyond last marker']]){
  enter(s);const p=road(s);c.x=p.x+x;c.yaw=yaw;keys.add('KeyW');tick(duration);keys.clear()
  const dist=Math.hypot(c.x-p.x,c.s-s)
  result[label]=Math.round(dist)
  check(dist>limit,label)
  if(s===t.END)check(c.s>t.END+100&&!c.lastImpact,'unobstructed beyond last marker')
 }
 enter(16000);switchSeats();walk(0,40,true)
 check(Math.hypot(f.x-c.x,f.s-c.s)>200,'no tether')
 result.onFoot=Math.round(Math.hypot(f.x-c.x,f.s-c.s))
 button('KeyE');check(f.on&&Math.hypot(f.x-c.x,f.s-c.s)<16,'recall')
 switchSeats();check(!f.on,'boarding')
 enter(5);switchSeats();walk(0,(7.74-f.s)/3.36+.023);walk(Math.PI/2,5.55);let h=state.hour;button('KeyE')
 check(state.hour-h>.48,'teahouse')
 enter(29900);switchSeats();const yaw=road(c.s).yaw,a=yaw+Math.PI/2
 walk(yaw,1.45);walk(a,2.12);const edge=f.x
 check(!f.swim&&f.speed<.4,'solid guardrail')
 button('Space');walk(a,5.8,true)
 check(f.swim&&f.x-edge>9,'swimming')
 walk(a+Math.PI,6,true);button('Space');walk(a+Math.PI,1.2,true)
 check(!f.swim&&f.x<edge-.6,'back to land')
 enter(16240);switchSeats();walk(road(c.s).yaw-Math.PI/2,19,true);button('KeyK')
 check(!!t.campAt(),'camp')
 button('KeyK');check(!t.campAt(),'strike tent')
 for(let dir of [-1,1]){
  const s=16200
  enter(s);t.mountFoot(dir*624,s,dir*Math.PI/2)
  walk(dir*Math.PI/2,36,true)
  check(Math.abs(f.x)>760,'tile edge on foot')
  for(let x of [639.999,640.001,891.13,2062])check(Number.isFinite(altitude(x*dir,s)),'outside height')
  check(Math.abs(terrainAt(dir*639.999,s+1.71)-terrainAt(dir*640.001,s+1.71))<.05,'edge seam')
 }
 for(let q of t.stops){
  enter(q.s);switchSeats()
  const x=f.x,s=f.s
  check(f.on,'exit at '+q.name);walk(f.yaw,.74);check(Math.hypot(f.x-x,f.s-s)>.7,'step at '+q.name)
  switchSeats();check(!f.on,'board at '+q.name)
 }
 result.exits=15;result.issues=issues
 return result
}
