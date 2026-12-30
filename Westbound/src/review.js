// Rewind the actual solved motion, including manual inputs. Rendering reads
// stored samples only. No resimulation or synthetic intermediate steering.
import {c,foot,car,state} from './sim'
import {camera,V} from './scene'
import {clamp,cos,sin} from './route'
import {resetParticles} from './impact'
import {stopCamera} from './obstacles'
const el=id=>document.getElementById(id)
const fmt=(v,n=2)=>(Math.abs(v)<.5*10**-n?0:v).toFixed(n)
const rate=[.1,.25,.5,1]
const cameras=['侧向','俯视','后方']
export function captureStep(t){
 const m=t.target?.m,q=t.flight
 const f={time:t.t,clock:state.time,c:{...c,wheelY:c.wheelY.slice()},d:t.d,foot:foot.on?{...foot}:null,
  path:t.trail?.geometry.drawRange.count,light:t.lit,range:t.clearance,lead:t.leadSpeed,offset:t.offset,
  crossed:t.crossed||t.cornerCut,tilt:t.peak,points:t.points,
  target:m?{p:m.position.clone(),a:m.rotation.clone(),lamp:m.userData.stopLamp.emissiveIntensity}:null,
  shot:q?{x:q.x,y:q.y,s:q.s,v:q.v,vy:q.vy,yaw:q.yaw}:null}
 t.frames.push(f)
}

export {apply as applySample}
function apply(t,f){
 Object.assign(c,f.c)
 if(f.foot)Object.assign(foot,f.foot)
 state.time=f.clock
 if(f.target){
  const m=t.target.m
  m.position.copy(f.target.p);m.rotation.copy(f.target.a)
  m.userData.stopLamp.emissiveIntensity=f.target.lamp
  if(t.flare){
   t.flare.position.copy(f.target.p);t.flare.rotation.copy(f.target.a)
   t.flare.visible=!!f.light
  }
 }
 if(f.shot){
  const {x,y,s,vy,v,yaw}=f.shot
  t.arrow.position.set(x,y,-s);t.arrow.rotation.set(Math.atan2(vy,v),-yaw,0,'YXZ')
  t.tail.geometry.setDrawRange(0,f.points)
 }
 if(t.trail)t.trail.geometry.setDrawRange(0,f.path)
 // Vehicle.update restores the recorded front and rear wheel travel.
}
function cues(t){
 const a=t.frames,n=a.length-1,items=[]
 const add=(name,i)=>{if(i>=0&&!items.some(k=>k.i===i))items.push({name,i})}
 const hit=a.findIndex(f=>f.c.lastImpact)
 if(t.follow){
  add('前车亮灯',a.findIndex(f=>f.light));add('后车制动',a.findIndex(f=>f.c.brake))
  if(hit<0)add('最终位置',n)
 }else if(t.params.mode===6){
  add('踩刹车',a.findIndex(f=>f.c.brakePedal>.001))
  add('拉手刹',a.findIndex(f=>f.c.hand))
  add('最大侧滑',a.reduce((j,f,i)=>Math.abs(f.c.drift)>Math.abs(a[j].c.drift)?i:j,0))
  add('反打',a.findIndex(f=>f.c.counter>.05))
  add('结束',n)
  items.sort((x,y)=>x.i-y.i)
 }else if(t.params.mode===0){
  add('开始制动',1);add('速度减半',a.findIndex(f=>f.c.speed<a[0].c.speed*.5));add('停车',n)
 }else if(t.params.mode===2){
  if(t.params.object===3){
   add('落地',a.findIndex(f=>f.c.lastLanding))
   add('压缩最大',a.reduce((j,f,i)=>f.c.lift<a[j].c.lift?i:j,0))
  }else{
   const Y=f=>f.shot?.y??f.foot.y
   add('最高点',a.reduce((j,f,i)=>Y(f)>Y(a[j])?i:j,0));add('落点',n)
  }
 }else if(t.params.mode===3){
  add('弯道中段',Math.round(n*.5));add('首次越线',a.findIndex(f=>f.crossed));add('结束',n)
 }else if(t.params.mode===4){
  add('1 秒',90);add('2 秒',180);add('4 秒',360)
 }
 if(hit>=0){
  if(!t.follow)add('接触前',Math.max(0,hit-14))
  add('首次接触',hit)
  if(!t.follow)add('接触后',Math.min(n,hit+27))
 }
 let key=hit>=0?hit:items.find(p=>['落地','最高点','首次越线','后车制动','最大侧滑'].includes(p.name))?.i??Math.round(n/2)
 return {items,hit,key}
}
function facts(t,f){
 const a=f.c,v=fmt(a.speed*3.6,1)+' km/h'
 const hit=t.review.hit,crash=hit>=0?t.frames[hit]:null
 if(crash&&Math.abs(f.time-crash.time)<.205){
  const d=f.time-crash.time,q=crash.c.lastImpact
  return [d===0?'首次接触':(d<0?'接触前 ':'接触后 ')+fmt(Math.abs(d),3)+' s','纵速 '+v,
   d<0?'趋近 '+fmt(q.approach*3.6,1)+' km/h':'法向冲量 '+fmt(q.impulse/1000)+' kN·s',
   '车头压缩 '+fmt((a.bodyDamage?.front||0)*100,1)+' cm']
 }
 if(t.follow)return [f.light?'前车制动中':'前车匀速','后车 '+v,'前车 '+fmt(f.lead*3.6,1)+' km/h','间距 '+fmt(f.range)+' m']
 if(t.params.mode===6)return [a.hand?'手刹':a.counter>.05?'反打':a.pressure>.01?'制动':'练车场',fmt(Math.hypot(a.speed,a.lateral)*3.6,1)+' km/h','方向盘 '+fmt(a.handAngle*180/Math.PI,0)+'°','侧滑 '+fmt(a.drift*180/Math.PI,1)+'°']
 if(t.params.mode===0)return [a.speed<.001?'停车':a.brake?'全力制动':'制动前',v,'已行驶 '+fmt(f.d)+' m','纵向 '+fmt(a.longG)+' g']
 if(t.params.mode===1)return [crash&&f.time>crash.time?'碰撞后':'滑行中','纵速 '+v,'角速度 '+fmt(a.spin)+' rad/s','车头压缩 '+fmt((a.bodyDamage?.front||0)*100,1)+' cm']
 if(t.params.mode===3)return [f.crossed?'已经越线':'弯道试验',v,'外偏 '+fmt(f.offset)+' m','横向 '+fmt(a.latG)+' g']
 if(t.params.mode===4)return [a.hand?'手刹':a.brake?'脚刹':'坡道',v,'位移 '+fmt(f.d)+' m','纵向 '+fmt(a.longG)+' g']
 if(f.foot){
  const obj=f.shot||f.foot
  return [f.shot?'羽箭':'起跳','水平 '+fmt(f.d)+' m','高度 '+fmt(obj.y-t.base)+' m','垂速 '+fmt(obj.vy)+' m/s']
 }
 return [a.grounded?'落地':'下落','高度 '+fmt(a.y-t.y0)+' m',a.lastLanding?'触地 '+fmt(a.lastLanding.fall)+' m/s':'垂速 '+fmt(a.up)+' m/s','悬挂 '+fmt(a.lift*100,1)+' cm']
}
function filmCamera(t,f){
 const r=t.review,a=f.c,obj=f.shot||f.foot||a,isCar=obj===a
 let center=V(obj.x,obj.y+(f.shot?-.129:isCar?.61:.805),-obj.s),yaw=f.shot?.yaw??t.yaw
 let dist=isCar?9.8:f.shot?2.18:4.5,pitch=isCar?.361:.22
 if(f.shot){
  const a=Math.atan2(f.shot.vy,f.shot.v)
  center.x-=sin(yaw)*cos(a)*.365;center.z+=cos(yaw)*cos(a)*.365;center.y-=sin(a)*.365
  pitch=.48
 }else if(t.params.mode===0){dist=8.43;pitch=.48}
 if(isCar&&f.target){
  const next=f.target.p.clone();next.y+=.65
  const sep=center.distanceTo(next)
  center.lerp(next,.49)
  dist=7.9+.93*sep
  if(!t.follow&&sep>11){
   // Keep the pivot in the centre of the street for a long approach.
   dist=Math.min(dist,27)
  }
  pitch=.39
 }else if(isCar&&t.params.mode===1){
  center.x+=sin(t.yaw)*1.36;center.z-=cos(t.yaw)*1.36
 }else if(t.params.mode===3){yaw=a.yaw;dist=14.5;pitch=.75}
 else if(t.params.mode===4){pitch=.28}
 else if(t.params.mode===6){yaw=r.view===1?0:a.yaw-.49*a.drift;dist=r.view===1?23:9.67;pitch=.315}
 else if(t.params.mode===2&&!f.foot){
  center.y=t.y0+.79+Math.min(f.d*.6,3)
  dist=Math.max(9.75,6+f.d*1.4)
 }
 const angle=yaw+[t.params.mode===0?-1.936:f.shot?1.653:1.925,Math.PI,Math.PI+.185][r.view]+r.azimuth
 if(r.view===1){
  pitch=1.518
  if(f.target){dist*=1.47;center.x-=sin(yaw)*dist*.053;center.z+=cos(yaw)*dist*.053}
 }
 if(r.view===2)pitch=.34
 const elev=clamp(pitch+r.elevation,.06,1.555)
 dist*=r.zoom
 camera.position.copy(center).add(V(sin(angle)*dist*cos(elev),sin(elev)*dist,-cos(angle)*dist*cos(elev)))
 if(t.params.mode===4)camera.position.y=Math.max(camera.position.y,t.y0+(-camera.position.z-t.s0)*Math.tan(a.pitch)+.42)
 if(f.shot)camera.position.y=Math.max(camera.position.y,t.base+.36)
 if(!state.course&&!f.shot&&t.params.mode!==1)stopCamera(camera.position,center)
 camera.lookAt(center);camera.fov=43;camera.updateProjectionMatrix();camera.updateMatrixWorld()
 const dir=el('filmVector')
 if(r.hit<0||r.i<r.hit||f.time>t.frames[r.hit].time+.14){dir.style.display='none';return}
 const contact=t.frames[r.hit],h=contact.c.lastImpact
 const pos=V(h.x,contact.c.y+.76,-h.s)
 const tip=pos.clone().add(V(h.nx*2.28,0,-h.ns*2.28))
 const project=p=>{p.project(camera);return [innerWidth*(p.x+1)/2,innerHeight*(1-p.y)/2]}
 const [x,y]=project(pos),[u,v]=project(tip)
 dir.style.display='block'
 const line=el('filmArrow'),dot=el('filmDot')
 line.setAttribute('d','M '+x+' '+y+' L '+u+' '+v)
 dot.setAttribute('cx',x);dot.setAttribute('cy',y)
}
export function createReview(current){
 const root=el('proving'),panel=el('filmPanel'),range=el('filmTime'),review=el('benchReview')
 let drag=null
 const rv=()=>current()?.review
 function pick(i){
  const t=current(),r=t?.review
  if(!r)return
  r.play=false;r.i=clamp(i,0,t.frames.length-1)
  r.time=t.frames[r.i].time
 }
 function speed(){
  const r=rv()
  if(r)r.rate=(r.rate+1)%rate.length
 }
 function play(){
  const r=rv()
  if(!r)return
  if(r.i===current().frames.length-1)pick(0)
  r.play=!r.play
 }
 function angle(){
  const r=rv()
  if(!r)return
  r.view=(r.view+1)%3;r.azimuth=r.elevation=0;r.zoom=1
 }
 function close(t,discard=false){
  if(t?.review){
   apply(t,t.frames.at(-1))
   t.review=null
  }
  drag=null;panel.hidden=true;el('filmVector').style.display='none';root.classList.remove('looking')
  el('benchRead').hidden=false
  review.textContent='逐帧回看　R'
  if(discard){review.hidden=true;t.frames=[]}
 }
 function toggle(){
  const t=current()
  review.blur()
  if(!t?.done||t.frames.length<3)return
  if(t.review){close(t);return}
  const markers=cues(t)
  const r=t.review={...markers,rate:1,view:0,azimuth:0,elevation:0,zoom:1}
  panel.hidden=false;root.classList.add('looking');el('benchRead').hidden=true
  review.textContent='返回结果　R';range.max=t.frames.length-1
  el('filmGuide').textContent='拖动画面环视　·　滚轮缩放　·　← / → 逐帧　·　空格播放'+(r.hit>=0?'　·　黄色箭头表示接触法线':'')
  el('filmMarks').replaceChildren(...r.items.map(({name,i})=>{
   const btn=document.createElement('button');btn.textContent=name;btn.dataset.i=i
   btn.onclick=()=>{btn.blur();pick(i)}
   return btn
  }))
  resetParticles();pick(r.key)
 }
 function action(code){
  if(code==='KeyR'){toggle();return true}
  const r=rv()
  if(!r)return false
  if(code==='KeyC')angle()
  if(code==='Space'||code==='KeyP')play()
  if(code==='Period'||code==='ArrowRight')pick(r.i+1)
  if(code==='Comma'||code==='ArrowLeft')pick(r.i-1)
  if(code==='ArrowUp')speed()
  if(code==='Home')pick(0)
  if(code==='End')pick(current().frames.length-1)
  return code!=='Escape'&&code!=='F8'&&code!=='Enter'
 }
 review.onclick=toggle
 for(const [id,fn] of [['filmPlay',play],['filmSpeed',speed],['filmBack',()=>pick(rv().i-1)],['filmNext',()=>pick(rv().i+1)],['filmView',angle]]){
  el(id).onclick=e=>{e.currentTarget.blur();fn()}
 }
 range.oninput=()=>pick(Number(range.value));range.onchange=()=>range.blur()
 root.addEventListener('pointerdown',e=>{
  if(!rv()||e.target!==root||e.button!==0)return
  root.setPointerCapture(e.pointerId);drag={i:e.pointerId,x:e.clientX,y:e.clientY}
 })
 root.addEventListener('pointermove',e=>{
  const r=rv()
  if(!drag||e.pointerId!==drag.i||!r)return
  r.azimuth-=(e.clientX-drag.x)*.007
  r.elevation=clamp(r.elevation+(e.clientY-drag.y)*.005,-1.43,1.42)
  drag.x=e.clientX;drag.y=e.clientY
 })
 for(const type of ['pointerup','pointercancel','lostpointercapture'])root.addEventListener(type,()=>{drag=null})
 root.addEventListener('wheel',e=>{
  const r=rv()
  if(!r)return
  e.preventDefault()
  r.zoom=clamp(r.zoom*Math.exp(e.deltaY*.0012),.32,2.1)
 },{passive:false})
 function move(t,dt){
  const r=t.review,a=t.frames
  if(r.play){
   r.time+=dt*rate[r.rate]
   while(r.i<a.length-1&&a[r.i+1].time<=r.time)r.i++
   if(r.i===a.length-1)r.play=false
  }
  const f=a[r.i]
  apply(t,f)
  range.value=r.i
  const labels=facts(t,f)
  for(let j=0;j<4;j++)el('filmValue'+j).textContent=labels[j]
  el('filmClock').textContent=fmt(f.time,3)+' / '+fmt(t.t,3)+' s'
  el('filmPlay').textContent=r.play?'暂停':'播放'
  el('filmSpeed').textContent=rate[r.rate]+'×'
  el('filmView').textContent=cameras[r.view]+'　C'
  el('filmBack').disabled=!r.i;el('filmNext').disabled=r.i===a.length-1
  for(const b of el('filmMarks').children)b.classList.toggle('at',Number(b.dataset.i)===r.i)
  return f
 }
 return {action,close,move,filmCamera}
}
