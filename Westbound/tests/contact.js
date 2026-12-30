async()=>{let {c,traffic,road,enter,physics,state}=test
const rows=[]
for(let [type,v,a] of [['rail',26,.17],['rail',26,1.44],['rail',6,1.44],['rear',31,0],['front',27,0],['side',31,0]]){
 const rail=type==='rail',s=rail?29900:6,p=road(s)
 enter(s);state.assist=false;c.speed=v;c.yaw=p.yaw+a;c.x=p.x+(rail?3.94:2.8)*p.g
 for(let t of traffic)t.s=s+260+t.i*12
 let ob=traffic[2];if(!rail){ob.dir=type==='front'?-1:1;ob.s=s+9;ob.x=test.lane(ob.s,ob.dir);ob.m.visible=true;ob.v=15;c.x=test.lane(s,ob.dir)+(type==='side'?1.5:0)}
 let first,peak=0,spin=0,wobble=0,dis=0,notify=()=>{}
 for(let i=0;i<125;i++){
  physics(1/90,0,0,notify)
  if(!first&&state.hit>0)first=[i,Math.round(c.speed*10)/10]
  peak=Math.max(peak,state.hit);spin=Math.max(spin,Math.abs(c.spin||0))
  wobble=Math.max(wobble,Math.abs(c.tiltP||0)+Math.abs(c.tiltR||0));dis=Math.max(dis,Math.abs(ob.kx||0)+Math.abs(ob.ks||0))
  if(!Number.isFinite(c.x+c.speed+c.s))throw Error(type)
 }
 rows.push([type,a,v,first,...[peak,spin,wobble,dis].map(n=>Math.round(n*100)/100)])}
 const [brush,fast,slow,rear,front,side]=rows
 if(rows.some(r=>!r[3]||r[6]<=0))throw Error('collision missed or suspension idle')
 if(!(brush[3][1]>20&&fast[3][1]<slow[3][1]&&slow[3][1]<0&&fast[4]>slow[4]&&fast[6]>slow[6]))throw Error('rail response')
 if(!(front[3][1]<rear[3][1]&&rear[3][1]>0&&rear[7]>15&&side[5]>rear[5]))throw Error('traffic response')
 return rows}
