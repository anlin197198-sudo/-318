async()=>{
 const t=window.test,rows=[],air=[],issues=[]
 const id=()=>JSON.stringify([t.state.drive,t.state.weather,t.state.time,t.state.hour,t.state.travel,t.c.x,t.c.s,t.c.speed,t.c.bodyDamage,t.c.travel,t.foot.on,t.foot.x,t.foot.s,t.car.sport,t.kit.p.mass(),t.kit.p.d.count,t.kit.tool,t.view.mode])
 const ok=(v,s)=>{if(!v)issues.push(s)}
 const run=params=>{
  let before=id()
  t.beginBench(params)
  t.benchStep(26)
  let r=t.trialRun();t.pose(.01,0,0,0)
  ok(r.done,'completion')
  const contacts=t.c.bodyDamage
  let max=0,finite=true
  t.car.body.traverse(obj=>{
   if(!obj.isMesh)return
   const pos=obj.geometry.attributes.position
   if(pos)for(let k=0;k<pos.array.length;k+=3)if(!Number.isFinite(pos.array[k]+pos.array[k+1]+pos.array[k+2]))finite=false
  })
  ok(finite,'finite body')
  t.endBench()
  ok(id()===before,'restore car and player')
  return {...r,contacts}
 }
 t.action('start')
 for(let sport of [0,1])for(let speed of [30,80,120]){
  for(let [obstacle,offset] of [[0,0],[1,0],[1,1.5],[2,0]]){
   const params={mode:1,speed,sport,load:0,obstacle,offset},a=run(params),r=a.impact
   ok(r&&r.impulse>0&&r.before>=r.after&&a.crush>0,'response '+JSON.stringify(params))
   if(!r)continue
   if(obstacle===0)ok(Math.abs(r.after/r.before-.235)<.013,'wall restitution')
   if(offset)ok(Math.abs(r.spin)>.05,'spin after offset')
   rows.push([sport,speed,obstacle,offset,...[r.before*3.6,r.after*3.6,r.impulse/1000,r.spin,a.crush*100].map(v=>+v.toFixed(3))])
  }
 }
 for(const [object,height] of [[0,1],[1,1],[2,1],[3,1],[3,3],[3,8],[3,12]]){
  const a=run({mode:2,object,height,angle:5})
  const time=a.land||a.t
  if(object===0)ok(a.contact==='地面'&&a.d>59&&a.d<62,'arrow')
  if(object>0&&object<3)ok(Math.abs(a.peak-.741)<.002,'jump')
  if(object===3)ok(Math.abs(time-Math.sqrt(2*height/9.80665))<.012,'fall on track')
  air.push([object,height,...[time,a.d,a.vy,a.peak].map(v=>+v.toFixed(3))])
 }
 t.kit.journey('pine')
 const before=id()
 t.button('F8');run({mode:1,obstacle:0,speed:65});t.button('F8')
 ok(t.screen()==='hud'&&id()===before,'restore while aiming')
 return {rows,air,issues}
}
