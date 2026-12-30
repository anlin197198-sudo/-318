async()=>{
 const t=test,{c,traffic,keys,state,road,lane}=t
 const rows=[],issues=[]
 const fmt=x=>+x.toFixed(4),ok=(v,s)=>{if(!v)issues.push(s)}
 const at=n=>road(n.s).dist
 const active=[traffic[2],traffic[8],traffic[11]]
 function setup(start=200){
  t.install(start);keys.clear();state.auto=false;state.assist=false
  for(const v of traffic){
   v.s=start+370+19*v.i;v.offset=0;v.dir=-1;v.x=lane(v.s,-1);v.park=0;v.wait=false;v.flowV=null
  }
  for(const [i,v] of active.entries()){
   v.s=c.s-64-i*34;v.dir=1;v.x=lane(v.s);v.v=18;v.m.visible=true
  }
 }
 t.action('start')
 for(const surface of [0,1,2]){
  setup()
  const stopped=[0,0,0],lit=[null,null,null],min=[999,999,999],peak=[0,0,0]
  const tick=()=>t.physics(1/90,+(surface===1),+(surface===2),()=>{})
  for(let k=1;k<=23*90;k++){
   const prev=active.map(v=>v.flowV??v.v);tick()
   for(const [i,v] of active.entries()){
    const gap=at(i?active[i-1]:c)-at(v)-(i?4.42:4.505)
    min[i]=Math.min(min[i],gap)
    peak[i]=Math.max(peak[i],(prev[i]-v.flowV)*90)
    if(v.stopLamp&&lit[i]===null)lit[i]=gap
    if(!stopped[i]&&v.wait)stopped[i]=k/90
   }
  }
  ok(!c.lastImpact&&!c.bodyDamage,'queue reached the player on surface '+surface)
  ok(min.every(gap=>gap>.45),'insufficient separation '+min)
  ok(lit.every(x=>x>4),'braking too late '+lit)
  ok(stopped.every(Boolean),'queue did not settle '+stopped)
  ok(peak.every(q=>q<[9.5,6.6,3.36][surface]&&q>1.45),'step change in traffic '+peak)
  ok(active.every(x=>x.m.userData.stopLamp.emissiveIntensity>=3&&x.flowV===0),'brake lights')
  keys.add('KeyW')
  for(let k=0;k<90*6;k++)tick()
  keys.clear()
  ok(active.every(v=>v.flowV>1.3),'failed to restart '+active.map(v=>v.flowV))
  ok(!c.lastImpact,'collision on restart')
  for(let i=0;i<3;i++){
   rows.push([surface,i+1,fmt(lit[i]||0),fmt(peak[i]),fmt(min[i]),fmt(stopped[i]),fmt(active[i].flowV*3.6)])
  }
 }
 // The player can walk into or leave an active lane.
 setup(266);t.mountFoot(lane(250),250,road(250).yaw)
 c.x+=17
 const v=active[0]
 for(let k=0;k<90*13;k++)t.physics(1/90,0,0,()=>{})
 const spare=fmt(at(t.foot)-at(v)-2.21-.48)
 ok(spare>.2&&v.wait,'pedestrian clearance '+spare)
 t.foot.x+=13
 for(let k=0;k<90*4;k++)t.physics(1/90,0,0,()=>{})
 ok(v.flowV>2.1,'resume after pedestrian')
 t.install(32)
 return {issues,rows,spare}
}
