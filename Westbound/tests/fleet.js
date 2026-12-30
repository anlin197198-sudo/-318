async()=>{
 const t=test,P=t.parked,S=t.state,f=t.foot,c=t.c
 const rows=[],bad=[],grid=[]
 const tick=()=>{for(let i=0;i<1050&&S.board;i++)t.physics(1/90,0,0,()=>{});t.pose(1/60,0,0,0)}
 const check=(test,msg)=>{if(!test)bad.push(msg)}
 t.action("start")
 const bays=new Map()
 for(const s of [0,160,288,416,37280,37408,37536,37664,37792,...t.routes.map(r=>r.mid)]){
  t.enter(s)
  const r=t.routes.find(r=>r.mid===s)
  if(r)t.parking({x:r.x,s},true,true)
  for(let [i,p] of P)bays.set(i,p)
 }
 for(let i=0;i<24;i++)if(!bays.has(i))bad.push('missing '+i)
 for(const n of [0,1,5,9,15,20,23]){
  const p=bays.get(n)
  if(!p)continue
  t.enter(p.s-18);t.parking(p,true,true)
  const old={s:c.s,x:c.x,yaw:c.yaw,model:t.car.sport}
  t.mountFoot(p.x-1.83*Math.cos(p.yaw),p.s+1.83*Math.sin(p.yaw),p.yaw)
  t.button('KeyF');check(!!S.board,'entry '+n);tick()
  check(!f.on&&!S.board&&Math.abs(c.x-p.x)<.1&&t.car.sport===!!p.model,'new driver '+n)
  check(Math.abs(P.get(n)?.x-old.x)<.01,'old car '+n)
  rows.push([n,p.model,c.s.toFixed(1)])
  t.button('KeyF');tick();check(f.on,'exit '+n)
  t.mountFoot(old.x-1.93*Math.cos(old.yaw),old.s+1.93*Math.sin(old.yaw),old.yaw)
  t.button('KeyF');tick()
  check(!f.on&&!S.board&&Math.abs(c.x-old.x)<.1&&t.car.sport===old.model,'return '+n)
 }
 return {count:bays.size,rows,bad}
}
