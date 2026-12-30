async()=>{
 const t=window.test,issues=[],obs=[],stats=[]
 let count=0
 for(let r of t.routes){
  const {mid,side}=r
  t.enter(mid);t.updateWorld(mid,true,0,r.x)
  let n=0,peak=0
  for(let s=r.start;s<=r.end;s+=.67){
   const p=t.branch(s)
   if(!p)throw Error('Missing row '+s)
   for(let k of [-1.36,0,1.36]){
    const x=p.x+k*p.g,y=t.altitude(x,s)
    count++
    t.scan(x,s,1.13,y+.075,y+2.195,(nx,ns,d,o,top)=>{
     if(!obs.includes(o)){
      obs.push(o)
      issues.push([r.i,Math.round(s),o.kind,Math.round(o.x*10)/10,o.s,o.r||o.w])
     }
    })
    if(y<t.waterAt(x,s)-.3)throw Error('Water '+s)
    if(Math.abs((x-t.road(s).x)/t.road(s).g)>t.road(s).wd+1)peak=Math.max(peak,Math.abs(y-p.h))
   }
  }
  const sites=[...t.venues].filter(v=>v.i===r.i)
  if(sites.length<4)issues.push([r.i,'sites',sites.length])
  for(let u=0;u<20;u+=.24){
   const x=r.x+u*side,s=mid
   const ground=t.altitude(x,s)
   if(t.scan(x,s,.27,ground+.235,ground+1.77,()=>true)){issues.push([r.i,'entry',u]);break}
  }
  stats.push([r.i,Math.round(peak*100)])
 }
 return {count,issues,stats}
}
