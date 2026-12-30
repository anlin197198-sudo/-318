async()=>{
 const t=test,{c,keys,state,physics,traffic,road}=t,issues=[],records={}
 const ok=(v,s)=>{if(!v)issues.push(s)}
 t.action('start');t.car.switchType(0);state.auto=state.assist=false
 const clear=s=>{
  keys.clear();t.install(s)
  for(let [i,v] of traffic.entries()){v.s=c.s+240+i*13;v.m.visible=false}
 }
 const tick=(n,r=0,s=0)=>{for(let i=0;i<n;i++)physics(1/90,r,s,()=>{});t.pose(0,r,0,s)}
 const smoke=t.scene.getObjectByName('Wheel spray'),tyres=t.scene.getObjectByName('Tyre tracks')
 const num=x=>+x.toFixed(5)
 for(const air of [true,false]){
  clear(84)
  const m=traffic[2]
  m.dir=1;m.v=0;m.s=c.s+10;m.x=t.lane(m.s,m.dir);m.m.visible=true
  c.speed=31
  const prior=tyres.geometry.drawRange.count
  if(air){c.y+=4.2;c.up=0;c.grounded=false}
  tick(51,0,1)
  if(air){
   ok(c.s>m.s+4.9&&!c.grounded,'pass over the obstacle in flight')
   ok(!c.lastImpact,'no contact above the roof')
   ok(tyres.geometry.drawRange.count===prior,'no midair tracks')
   records.overRoof={height:num(c.y-road(c.s).h),clearance:num(c.s-m.s)}
  }else{
   ok(c.lastImpact?.kind==='vehicle'&&c.lastImpact?.loss>0,'same horizontal path contacts on ground')
   ok(tyres.geometry.drawRange.count>prior,'snow tracks')
   ok(smoke.visible,'spray behind wheels')
   records.road={energyLoss:num(c.lastImpact?.loss||0),trackFaces:tyres.geometry.drawRange.count/3}
  }
 }
 clear(3900);c.speed=11;tick(2,0,1)
 const outside=c.mu
 clear(3987);tick(1,0,1)
 const portal=c.mu
 clear(4098);c.speed=11;tick(2,0,1)
 const inside=c.mu
 ok(outside<portal&&portal<inside&&Math.abs(inside-.912)<1e-6,'tunnel weather transition')
 records.tunnel=[outside,portal,inside].map(num)
 let s=1370
 while(s<3980&&(road(s).dh/road(s).g<=.076||Math.abs(road(s).curve)>.013))s+=2
 ok(s<3980,'find a steady hill')
 clear(s);tick(92)
 ok(c.parkHold&&c.speed===0,'parking hold on a grade')
 t.button('Digit5');tick(103)
 ok(!c.parkHold&&c.speed<-.3,'gravity rollback')
 records.slope=[s,num(100*Math.tan(c.pitch)),num(c.speed)]
 keys.add('KeyS');tick(72)
 ok(c.heldBrake&&c.speed===0,'foot brake catches natural rollback')
 keys.clear();t.button('Digit5');tick(90)
 ok(c.parkHold&&c.speed===0,'manual parking')
 keys.add('KeyW');tick(35)
 ok(!c.parkHold&&c.speed>1,'power releases parking hold')
 keys.clear()
 return {issues,records}
}
