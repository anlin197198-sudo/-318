async ({step=1/30,cruise=82,s=0,full=true})=>{
 let {state,c,install,updateWorld,enter,physics,stops,END,weatherTick,pose,traffic,active,road,lane}=window.test
 enter(s,false)
 state.cruise=cruise
 state.auto=true
 const notes=[],coverage=[],hits=[],times=[],issues=[]
 let mark=Math.floor(s/192),i=0,elapsed=0,last=c.s,got=0,mmax=0,lastStage=0
 const note=t=>notes.push(t)
 while(c.s<END&&elapsed<6000){
  let h=step
  const weather=stops[Math.max(i-1,0)]?.weather; physics(h,weather==="雨"?1:0,weather==="雪"?1:0,note);elapsed+=h
  if(!state.auto||!isFinite(c.s)||!isFinite(c.x)||!isFinite(c.y)){
   issues.push({s:c.s,x:c.x,y:c.y,speed:c.speed,auto:state.auto,nearest:traffic.filter(v=>Math.abs(v.s-c.s)<12).map(({s,x,v,i})=>[s,x,v,i])})
   break
  }
  let d=Math.floor(c.s/192)
  if(d!==mark){
   if(full)updateWorld(c.s,true,0)
   mark=d
  }
  if(c.s>=stops[i]?.s){
   coverage.push([stops[i].name,Math.round(elapsed)]);i++
  }
  if(elapsed>lastStage+10){
    if((c.s-last)<20&&c.s<END-100){issues.push([c.s,c.speed,traffic.filter(v=>Math.abs(v.s-c.s)<50).map(({s,x,v,i})=>[s,x,v,i])]);break}
    lastStage=elapsed;last=c.s
  }
  mmax=Math.max(mmax,Math.abs(c.x-lane(c.s)))
 }
 state.auto=false;state.drive=false
 return {elapsed,coverage,notes,issues,last:c.s,travel:c.travel,mmax}
}
