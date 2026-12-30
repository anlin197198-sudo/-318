import {mass} from './dynamics'

// Record one row per integration step, never per repaint. Absent measurements
// stay empty, and an impact impulse appears once, on its contact step.
const columns=['试验','操控','路面','车型','试验总质量_kg','试验半径_m','试验纵坡_pct','时间_s','步长_s','相对横向_m','相对前向_m','相对高度_m','水平或车身纵向速度_m_s','垂向速度_m_s','纵向加速度_g','横向加速度_g','附着系数','方向输入','制动指示','手刹','相对航向_deg','模式测距_m','弯道外偏_m','法向冲量_N_s','切向冲量_N_s','求解动能损失_J','触地相对速度_m_s','悬挂垂向偏移_m']
export function startLog(t,name,c,foot){
 const p=t.params,car=p.mode!==2||p.object===3
 const o=car?c:p.object===0?t.flight:foot
 const first={x:o.x,s:o.s,y:o.y,yaw:t.yaw},a=Math.sin(t.yaw),b=Math.cos(t.yaw)
 const meta=[name,p.lesson===1?'漂移示范':p.lesson===2?'漂移跟练':p.manual?'手动':'自动',['干地','湿地','雪地'][p.mode===1||p.mode===2?0:p.surface],
  car?p.sport?'双门车':'越野车':'',car?mass(p.sport)+p.load:'',p.mode===3?p.radius:'',p.mode===4?p.incline:'']
 const rows=[p.mode===6?columns.concat(['地速_kmh','横向速度_m_s','方向盘_deg','前轮中心_deg','车身侧滑角_deg','前轮侧偏角_deg','后轮侧偏角_deg','横摆角速度_deg_s','油门','脚刹压力','手刹锁止','转速_rpm','挡位','前轴载荷比','前轴附着利用率','后轴附着利用率','ABS','ESC','TCS','反打','最长侧滑_m','碰桩次数']):p.mode===5?columns.concat(['前车速度_m_s','两车净距_m','前车制动灯','本车首次制动延迟_s','初始净距_m','反应距离_m','接触相对速率_m_s','亮灯时刻_s']):columns]
 let lastHit=null,lastLand=null,time=0
 t.record=()=>{
  const dt=t.t-time
  time=t.t
  const dx=o.x-first.x,ds=o.s-first.s
  const hit=car&&c.lastImpact!==lastHit?c.lastImpact:null,land=car&&c.lastLanding!==lastLand?c.lastLanding:null
  lastHit=c.lastImpact;lastLand=c.lastLanding
  if(t.guide?.switched!=null)meta[1]='手动接管'
  const r=car?[c.longG,c.latG,c.mu||'',c.steer,c.brake,+c.hand,(c.yaw-first.yaw)*180/Math.PI]:Array(7).fill('')
  rows.push([...meta,t.t,dt,b*dx-a*ds,a*dx+b*ds,o.y-first.y,
   car?c.speed:p.object===0?o.v:o.speed,car?c.up:o.vy,...r,t.d,p.mode===3?t.offset:'',
   hit?.impulse??'',hit?.friction??'',hit?.loss??'',land?.fall??'',car?c.lift:'',
   ...p.mode===6?[Math.hypot(c.speed,c.lateral)*3.6,c.lateral,...[c.handAngle,c.roadAngle,c.drift,c.slipF,c.slipR,c.spin].map(v=>v*180/Math.PI),
    c.throttle,c.pressure,c.handLock,c.rpm,c.reverse?-1:c.gear,c.frontLoad,c.frontUse,c.rearUse,c.absActive,c.esc,c.tc,c.counter,t.best,t.hits]:p.mode===5?[t.leadSpeed,t.clearance,+t.lit,t.reaction??'',p.gap,t.reactionDist??'',hit?.approach??'',t.lit?t.cue:'']:[]])
 }
 t.record()
 t.exportData=()=>{
  const csv=rows.map(row=>row.map(x=>typeof x==='number'?String(+x.toFixed(7)):x).join(',')).join('\r\n')
  const a=document.createElement('a')
  a.download='向西318-'+name+'-'+meta[1]+'.csv'
  a.href=URL.createObjectURL(new Blob(['\uFEFF'+csv+'\r\n'],{type:'text/csv;charset=utf-8'}))
  a.click()
  const url=a.href;setTimeout(()=>URL.revokeObjectURL(url),3000)
 }
 return rows
}
