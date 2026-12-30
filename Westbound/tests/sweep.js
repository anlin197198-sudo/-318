async()=>{
 const t=test,rows=[],issues=[]
 t.action('start')
 for(const offset of [-1.5,1.5,1.25,0]){
  let ref
  for(const fps of [15,24,30,60,90,120,144]){
   t.beginBench({mode:1,obstacle:1,load:0,speed:80,offset})
   for(let j=0;j<fps*5&&!t.trialRun().done;j++)t.benchStep(1/fps)
   const q=t.trialRun(),a=q.impact
   if(!q.done||!a)issues.push('no contact '+offset+' '+fps)
   else{
    const r=[a.impulse*.001,a.after*3.6,a.spin,q.crush*100,q.t].map(x=>+x.toFixed(5))
    ref??=r
    if(r.some((x,i)=>Math.abs(x-ref[i])>1e-5))issues.push('rate variation '+offset+' '+fps)
    if(offset===1.5)rows.push([fps,...r])
   }
   t.endBench()
  }
 }
 return {issues,rows}
}
