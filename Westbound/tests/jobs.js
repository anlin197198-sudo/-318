async()=>{
 const t=window.test,{state,c,button,install,routes,physics,pose}=t,logs=[],issues=[]
 const step=(s,cb)=>{
   for(let i=0;i<Math.round(s*90);i++){
    if(!state.job)break
    if(cb)cb(i)
    physics(1/90,0,0,(msg)=>logs.push(msg))
    if(i%15===0)pose(1/6,0,0,0)
   }
 }
 t.action('start')
 const before=state.field.finished
 for(const r of routes){
  for(let kind of [0,1,2]){
   t.beginJob(r,kind)
   const done=state.field.finished
   if(kind<2){
    install(r.mid,r.x,0);step(7.84)
    if(kind===1&&state.job?.leg!==1)issues.push([r.i,kind,'pick-up',state.job?.leg,logs.slice(-1)])
    if(kind===1&&state.job?.leg===1){
     const end=t.branch(r.end-32)
     install(end.s,end.x,end.yaw)
     step(10.73)
    }
   }else{
    state.assist=true
    step(60,()=>{
     const j=state.job
     // Drive both axes. The stability program cannot follow a line for us.
     const ahead=8+Math.max(0,c.speed)*.57
     const dx=t.lane(c.s+ahead)-c.x
     const angle=Math.atan2(dx,ahead)-c.yaw
     const aim=Math.atan(2*2.91*Math.sin(angle)/Math.hypot(dx,ahead))
     t.pad.pointer=Math.min(1,Math.max(-1,aim/.565))
     const gap=j.lead.s-c.s
     const goal=Math.max(0,(j.lead.wait?0:j.lead.v)+(gap-22)*.39)
     t.keys[goal>c.speed+.12?'add':'delete']('KeyW')
     t.keys[goal<c.speed-1.3?'add':'delete']('KeyS')
    })
    t.keys.clear();t.pad.pointer=null
   }
   if(state.field.finished!==done+1||state.job)issues.push([r.i,kind,state.job?.leg,logs.slice(-2).join(),state.job?.follow])
  }
 }
 return {complete:state.field.finished-before,issues:issues.slice(0,12)}
}
