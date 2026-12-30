async()=>{
 let t=window.test,out=[]
 t.action('start')
 for(let r of t.routes){
  t.enter(r.mid)
  for(let dir of [1,-1]){
   let q=dir===1?t.trailhead(r):t.branch(r.end-24)
   t.install(q.s,q.x,q.yaw+(dir===1?0:Math.PI))
   t.button('KeyX')
   let dist=0,peak=0
   for(let n=0;n<90*125&&t.state.auto;n++){
    t.physics(1/90,0,0,()=>{})
    const p=t.branch(t.c.s)
    if(!p)break
    peak=Math.max(peak,Math.abs(t.c.x-p.x)/p.g)
    dist=dir===1?p.dist:r.dist-p.dist
   }
   if(dist<r.dist-19||peak>1||t.state.auto||t.c.contact)out.push([r.i,dir,Math.round(r.dist-dist),peak.toFixed(2),t.c.contact?.kind])
  }
 }
 return {ran:30,fail:out}
}
