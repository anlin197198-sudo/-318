async()=>{
 const t=test,{state,c,keys,car,foot:f,traffic,road,physics,button,kit:k}=t
 const check=[],falls=[],slope=[],issues=[],ok=(v,x)=>{if(!v)issues.push(x)}
 const num=x=>+x.toFixed(4)
 const clear=()=>traffic.forEach((v,i)=>{v.s=c.s+270+i*11;v.m.visible=false})
 const advance=(dt,w=0,s=0)=>{physics(dt,w,s,()=>{});ok(Number.isFinite(c.y+c.s+c.x+c.pitch+c.roll),'finite')}
 t.enter(65)
 state.auto=false;state.assist=false
 for(let fps of [24,30,60,90,120,144]){
  const h=1/fps/Math.ceil(90/fps)
  t.install(40);c.speed=80/3.6;keys.add('KeyS');clear()
  let time=0,dist=0,peak=0
  while(c.speed>.0001&&time<10){
   let {x,y,s}=c;advance(h)
   time+=h;dist+=Math.hypot(c.x-x,c.s-s,c.y-y);peak=Math.max(peak,-c.longG)
  }
  for(let i=0;i<20;i++)advance(h)
  ok(c.speed===0,'brake stays stopped')
  keys.clear();check.push([fps,num(dist),num(time),num(peak)])
  const ref=check[0][1]
  ok(Math.abs(ref-dist)<.025,'frame independent stop')
 }
 for(let height of [.35,1,2.5,6]){
  t.install(40);clear()
  c.y+=height;c.grounded=false;c.up=0
  let h=1/180,time=0,v=0,bump=0
  while(!c.grounded&&time<4){
   advance(h);time+=h;v=Math.max(v,-c.up)
  }
  for(let n=0;n<190;n++){advance(h);bump=Math.max(bump,Math.abs(c.lift))}
  ok(Math.abs(time-Math.sqrt(2*height/9.80665))<=h+.00005,'free fall t')
  ok(Math.abs(c.lastLanding.fall-Math.sqrt(2*9.80665*height))<.062,'landing speed')
  ok(bump>.009&&Math.abs(c.lift)<.002,'spring damper returns to rest')
  falls.push([height,num(time),num(c.lastLanding.fall),num(bump)])
 }
 for(let s of [16063,16290,17044,17550,15328,27210,32725]){
  let p=road(s),x=p.x-76,a=-Math.PI/2+.152
  t.install(s,x,a);clear();c.speed=26
  let max=0,longest=0,j=0,peak=0
  keys.add('KeyW')
  for(let i=0;i<480;i++){
   if(!c.grounded)keys.add('KeyD');else keys.delete('KeyD')
   const prev=c.speed,angle=c.yaw,free=!c.grounded
   advance(1/90)
   if(free&&!c.grounded&&!c.crash&&Math.abs(c.spin)<1e-5&&j>2){
    ok(Math.abs(c.speed-prev)<.001&&Math.abs(c.yaw-angle)<.0001,'air controls')
   }
   j=c.grounded?0:j+1
   longest=Math.max(longest,j)
   max=Math.max(max,c.air)
   peak=Math.max(peak,c.lastLanding?.fall||0)
  }
  keys.clear()
  slope.push([s,num(max),num(longest/90),num(peak)])
 }
 ok(slope.some(q=>q[1]>.275&&q[3]>.65),'real hill')
 t.install(71);clear();const p=road(71);t.mountFoot(p.x,71,0);button('Space')
 let y0=f.y,high=0,ti=0
 do{advance(1/180);high=Math.max(high,f.y-y0);ti+=1/180}while(!f.grounded&&ti<2)
 ok(Math.abs(high-.741)<.006&&Math.abs(ti-.7777)<.007,'jump')
 return {check,falls,slope,jump:[num(high),num(ti)],issues:[...new Set(issues)]}
}
