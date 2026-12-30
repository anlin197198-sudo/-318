async()=>{
 const t=window.test,{c,foot,car,hiker:h,button,mountFoot,enter,state,pose,physics,makeView,camera,view}=t
 const issues=[],stats={cycles:0,transitions:0,samples:0,gripMM:0,bootGapMM:0,roofMM:999,hidden:0,issues}
 const check=(test,what)=>{if(!test)issues.push(what)}
 const frame=(n=3)=>{for(let i=0;i<n;i++)physics(1/90,0,0,()=>{});pose(n/90,0,0,0);makeView(n/90,state.time)}
 const ride=(sign,checkRoute=false)=>{
  const wasOn=foot.on,kind=wasOn?'enter':'exit'
  button('KeyF')
  const r=state.board
  check(r&&r.side===sign,kind+' door side at '+c.s)
  if(!r)return
  button('KeyF');check(r===state.board,'repeat F')
  const p=car.cab.spec,door=car.cab.doors[sign],hand=h.joints[sign<0?'lhand':'rhand']
  let maxAngle=0,peak=0,n=0,knee=null
  const start=c.s,wasAuto=state.auto
  while(state.board&&n++<400){
   frame()
   if(!state.board)break
   const angle=Math.abs(door.rotation.y)
   maxAngle=Math.max(maxAngle,angle)
   check(Math.abs(car.cab.doors[-sign].rotation.y)<.001,'other door moved')
   check(!state.auto&&c.s===start,'vehicle moved')
   h.man.updateWorldMatrix(true,true)
   for(const j of Object.values(h.joints))if(!j.matrixWorld.elements.every(Number.isFinite))throw Error('non-finite '+j.name)
   const q=r.time,inside=q>2
   if((q>.34&&q<.677)||(q>2.647&&q<3.098)){
    const local=door.position.clone().set(sign*(inside?-.119:.09),inside?p.inside:p.grip,(inside?p.pull:p.handle)-p.hinge)
    const aim=door.localToWorld(local)
    const palm=hand.localToWorld(hand.position.clone().set(0,-.061,0))
    peak=Math.max(peak,palm.distanceTo(aim));stats.samples++
   }
   if(q>1.824&&q<2.1){
    const boot=h.joints[sign<0?'rboot':'lboot']
    const sole=car.body.worldToLocal(boot.localToWorld(boot.position.clone().set(0,-.104,-.016)))
    const diff=Math.abs(sole.y-p.floor-.0035)
    stats.bootGapMM=Math.max(stats.bootGapMM,Math.round(diff*1000))
    check(diff<.021,'boot unsupported at '+start)
   }
   if(q>1.4){
    const head=h.joints.head
    const top=car.body.worldToLocal(head.localToWorld(head.position.clone().set(0,.259,.008)))
    if(Math.abs(top.x)<(p.sport?.71:.92)){
     stats.roofMM=Math.min(stats.roofMM,Math.round((p.top-top.y)*1000))
     check(top.y<p.top,'head above roof at '+start)
    }
    const shin=h.joints[sign<0?'rshin':'lshin']
    const pos=car.body.worldToLocal(shin.getWorldPosition(shin.position.clone()))
    if(knee)check(knee.distanceTo(pos)<.298,'fast knee reversal at '+start)
    knee=pos
   }
   if(checkRoute&&r.elapsed<r.walk){
    const dx=r.preview.x-c.x,ds=r.preview.s-c.s
    const u=dx*Math.cos(c.yaw)-ds*Math.sin(c.yaw),v=dx*Math.sin(c.yaw)+ds*Math.cos(c.yaw)
    check(Math.abs(u)>=1.269||Math.abs(v)>=2.68,'walk through body')
   }
  }
  check(n<400&&wasOn!==foot.on&&!state.board,kind+' completion')
  check(!wasAuto&&maxAngle>=p.angle*.98&&Math.abs(door.rotation.y)<.001,'hinge travel')
  check(peak<.075,'palm gap '+peak+' at '+start+' '+kind)
  check(h.man.parent===(foot.on?t.scene:car.body),'pose parent')
  stats.gripMM=Math.max(stats.gripMM,Math.round(peak*1000));stats.transitions++
 }
 state.first=false;view.mode=0
 for(let k of [0,1]){
  car.switchType(k)
  for(let s of [0,16170,29900]){
   enter(s);c.speed=8;button('KeyF')
   check(!state.board&&!foot.on,'moving exit');c.speed=0
   ride(-1);ride(-1);stats.cycles++
  }
  enter(29900)
  const p=t.road(29900)
  t.install(29900,p.x+(p.wd-1.18)*p.g,p.yaw+Math.PI)
  ride(1);ride(1);stats.cycles++
  enter(16170)
  mountFoot(c.x+2*Math.cos(c.yaw),c.s-2*Math.sin(c.yaw),c.yaw)
  ride(-1,true)
  enter(16170);ride(-1);frame(54)
  for(const lag of [0,36]){
   if(lag)frame(lag)
   for(let a=0;a<360;a++){
    state.walkView=c.yaw+a*Math.PI/180
    makeView(1/30,state.time);camera.updateMatrixWorld(true)
    const head=h.joints.head.getWorldPosition(h.man.position.clone()).project(camera)
    if(!h.man.visible||Math.abs(head.x)>1||Math.abs(head.y)>1)stats.hidden++
   }
  }
  button('KeyF');frame(117)
  check(!!state.board,'reset in progress')
  button('KeyR');frame()
  check(!state.board&&!foot.on&&[-1,1].every(d=>Math.abs(car.cab.doors[d].rotation.y)<.001),'reset doors')
  enter(12);const q=t.road(12)
  t.install(12,q.x+(q.wd+4.42)*q.g,q.yaw);button('KeyF')
  check(!state.board&&!foot.on,'both sides blocked')
 }
 check(!stats.hidden,'third person camera lost subject')
 enter(0);return stats
}
