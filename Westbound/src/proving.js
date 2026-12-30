import {drivingKeys} from './input'
import {lesson,instructor,coachTick,closeGuide} from './coach'
import {setupPad,strikeCones,removePad,displayPad,finishPad,samplePad,padMotion} from './skidpad'
import {actualSpeed,tuning,degrees} from './handling'
import {clearTracks} from './treads'
import * as T from 'three'
import {startLog} from './testlog'
import {captureStep,createReview} from './review'
import {setFollowing,syncFollowing,clearFollowing,followStep,followingReadout} from './follow'
import {setCourse} from './course'
import {Geo} from './geo'
import {scene,camera,V} from './scene'
import {register,unregister} from './obstacles'
import {car,c,traffic,hiker,foot,keys,pad,active,state,physics,pose,lane,install,mountFoot} from './sim'
import {weather,weatherTick,view,setMode,resetView,makeView,draw} from './view'
import {sin,cos,abs,clamp,max,min,road,altitude,lerp} from './route'
import {stopping,arrowSpeed} from './dynamics'
import {trace,advance,muzzle} from './projectile'
import {fauna} from './fauna'
import {parking} from './motorpool'
import {updateWorld} from './world'
import {sound} from './sound'

const get=id=>document.getElementById(id),str=(id,t)=>get(id).textContent=t,fmt=(x,n=1)=>x.toFixed(n)
function saveRig(){
 return {c:{...c},foot:{...foot},state:{...state},view:{...view},sport:+!!car.sport,weather:{...weather},
  others:traffic.map(v=>({...v,position:v.m.position.clone(),rotation:v.m.rotation.clone(),visible:v.m.visible}))}
}
function restore(m){
 keys.clear();car.switchType(m.sport)
 Object.assign(c,m.c);Object.assign(foot,m.foot);Object.assign(state,m.state)
 state.bench=false
 Object.assign(view,m.view);Object.assign(weather,m.weather)
 for(let i=0;i<m.others.length;i++){
  const {visible,position,rotation,...data}=m.others[i],v=traffic[i]
  Object.assign(v,data);v.m.visible=visible;v.m.position.copy(position);v.m.rotation.copy(rotation)
 }
}
function mark(t,d,offset=0){
 const a=t.yaw
 const x=t.x0+sin(a)*d+cos(a)*offset,s=t.s0+cos(a)*d-sin(a)*offset
 return V(x,altitude(x,s),-s)
}
function buildRig(t){
 const rig=new T.Group(),g=new Geo(),block=register(rig)
 const {mode,obstacle,speed,offset}=t.params
 t.rig=rig
 if(mode===6){clearTracks();setupPad(t,c,state);scene.add(rig);return}
 if(mode>=3){
  setCourse(t,c,state);if(mode===5)setFollowing(t);scene.add(rig);return
 }
 const s0=t.s0,x0=t.x0
 if(mode!==2){
  const distance=t.aim=speed/3.6*.86+2.7
  if(mode===1){
   if(obstacle===0){
    const b=mark(t,distance)
    const L=mark(t,distance,-3),R=mark(t,distance,3)
    block.rail([L.x,L.y+.66,L.z],[R.x,R.y+.66,R.z],.25,'steel',-.71,1.37)
    const section=(z,y,w,h,l,tint,u=0)=>g.box(b.x-cos(t.yaw)*u-sin(t.yaw)*z,b.y+y,b.z-sin(t.yaw)*u+cos(t.yaw)*z,w,h,l,tint,-t.yaw)
    section(0,.96,6,1.92,.47,0x595c56)
    for(let i=0;i<12;i++)for(let j=0;j<4;j++)section(.254,j*.46+.24,.488,.446,.06,(i+j)%2?0xede9db:0x262b2a,(i-5.5)*.5)
    section(.302,1.05,6,.125,.26,0xd88026)
   }else{
    t.target=traffic[obstacle===1?2:0]
    t.target.v=obstacle===1?0:30/3.6
    t.target.dir=obstacle===1?1:-1
    t.speed2=t.target.v
    t.targetDist=distance+(obstacle===1?2.18:3.16)+.86*t.target.v
    t.offset=offset||0;placeTarget(t)
   }
  }
  const edge=mode===0?210:distance+14
  for(let d=-4;d<edge;d+=5)for(let sign of [-1,1]){
   const pos=mark(t,d,2.38*sign),X=pos.x,Z=pos.z,Y=pos.y+.018
   g.box(X,Y,Z,.31,.053,.31,0x30322f,-t.yaw)
   for(let i=0;i<5;i++){
    let b=.253-i*.043
    g.box(X,Y+.062+i*.102,Z,b,.104,b,i===2||i===4?0xe2e8d8:0xe9521e,-t.yaw)
   }
   g.rod([X,Y+.04,Z],[X-sign*.57*cos(t.yaw),Y+.04,Z-sign*.57*sin(t.yaw)],.035,0xefddac)
  }
 }
 if(mode===2&&t.params.object===0){
  const a=new Geo()
  a.rod([0,0,.78],[0,0,0],.014,0x262625)
  for(const [p,q] of [[.053,.098],[.122,.135],[.53,.568],[.712,.738]])a.rod([0,0,p],[0,0,q],.018,0xffba4e)
  a.rod([0,0,.049],[0,0,0],.024,0x6a7379)
  for(let i=0;i<3;i++){
   const a0=i*2.094,b0=a0+2.094
   a.tri([0,0,-.035],[.027*sin(a0),.027*cos(a0),.036],[.027*sin(b0),.027*cos(b0),.036],0x324142)
  }
  for(let j=0;j<3;j++){
   const s=sin(j*2.094),u=cos(j*2.094)
   a.tri([0,0,.59],[0,0,.77],[u*.048,s*.048,.74],j===0?0xff7430:0xfde5bb)
   a.tri([u*.048,s*.048,.74],[u*.043,s*.043,.642],[0,0,.59],j===0?0xef4717:0xe78527)
  }
  t.arrow=a.mesh()
  t.tail=new T.Line(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(3*720),3)),new T.LineBasicMaterial({color:0xffac38,transparent:true,opacity:.89,depthTest:true}))
  t.tail.frustumCulled=false;t.points=0;t.tail.geometry.setDrawRange(0,0);rig.add(t.arrow,t.tail)
 }
 if(g.pos.length)rig.add(g.mesh())
 scene.add(rig)
}
function placeTarget(t){
 const a=t.target,r=mark(t,t.targetDist-t.speed2*t.t,t.offset)
 a.x=r.x;a.s=-r.z;a.offset=a.x-lane(a.s,a.dir);a.angle=t.yaw-road(a.s).yaw
 a.wait=false;a.park=0;a.kx=a.ks=a.spin=0;a.m.position.set(a.x,r.y+.023,-a.s);a.m.rotation.set(0,-t.yaw+Math.PI*(a.dir<0?1:0),0)
 a.m.visible=true
}
function align(t){
 for(const v of traffic)v.m.visible=v===t.target
 if(t.follow)syncFollowing(t)
 else if(t.target&&!t.collided)placeTarget(t)
}
const headerKeys=['benchSpeed','benchDist','benchTime','benchG']
const labels=[
 ['车速　km/h','制动距离　m','制动时间　s','峰值减速度　g'],
 ['碰前速率　km/h','碰后速率　km/h','法向冲量　kN·s','转速　rad/s'],
 ['水平距离　m','最大高度　m','飞行时间　s','垂向速度　m/s'],
 ['离地高度　m','落地速度　m/s','下落时间　s','悬挂压缩　cm'],
 ['车速　km/h','实际外偏　m','峰值横向　g','附着系数　μ'],
 ['车速　km/h','有向位移　m','时间　s','峰值纵向　g'],
 ['后车速度　km/h','前车速度　km/h','最小净距　m','反应时间　s'],
 ['实际里程　m','最长侧滑　m','峰值侧滑角　°','峰值减速度　g']
]
const prep=(t,speed)=>{
 const {mode,sport,object,angle,height}=t.params
 const group=mode>=3?mode+1:mode!==2?mode:object===3?3:2
 for(let [i,k] of headerKeys.entries())get(k).nextElementSibling.textContent=labels[group][i]
 if(mode===2){
  if(object===3){
   c.y+=height;c.grounded=false;c.up=0
  }else{
   const x=lane(60),s=60
   mountFoot(x,s,road(s).yaw)
   t.x0=foot.x;t.s0=foot.s;t.base=foot.y;t.yaw=foot.yaw;state.walkView=t.yaw
   if(object===0){
    const origin=muzzle(foot,t.yaw)
    t.flight=trace('bow',origin,t.yaw,angle*Math.PI/180,arrowSpeed)
   }else{
    foot.wantJump=.2
    if(object===2){foot.vx=sin(t.yaw)*7.85;foot.vs=cos(t.yaw)*7.85}
   }
  }
 }else c.speed=speed/3.6
 buildRig(t)
}
function processBrake(t,h){
 const {speed,load}=t.params
 keys.add('KeyS')
 const {x,y,s}=c
 physics(h,weather.wet,weather.snow,()=>{})
 t.d+=Math.hypot(c.x-x,c.s-s,c.y-y);t.t+=h
 t.peak=max(t.peak,-c.longG)
 if(c.lastImpact)t.incident=true
 if(c.speed<=.0001||t.t>22){
  t.done=true
  const grade=(c.y-t.y0)/max(.001,Math.hypot(c.x-t.x0,c.s-t.s0))
  t.avg=grade*100
  t.model=stopping(speed,weather.wet,weather.snow,0,Math.atan(grade),car.sport,load).s
  t.result='实测　'+speed+' km/h → '+fmt(t.d)+' m　·　'+fmt(t.t,2)+' s　·　平均坡度 '+fmt(t.avg,2)+'%'+(t.incident?'　·　含碰撞':'')
 }
}
function processCollision(t,h){
 t.t+=h
 physics(h,0,0,()=>{})
 if(!t.collided&&c.lastImpact){
  t.impact={...c.lastImpact};t.crush=c.bodyDamage?.front||0;t.collided=t.t
 }
 if(t.collided){
  t.peak=max(t.peak,abs(c.tiltP),abs(c.tiltR))
  if(t.t-t.collided>.93){
   const {before,after,impulse}=t.impact
   t.done=true
   t.result='碰撞实测　'+fmt(before*3.6)+' → '+fmt(after*3.6)+' km/h　·　'+fmt(impulse*.001,2)+' kN·s　·　车头形变 '+fmt(t.crush*100)+' cm'
  }
 }
 if(t.t>3&&!t.collided){t.done=true;t.result='未发生碰撞'}
}
function processMotion(t,h){
 const {object}=t.params
 t.t+=h
 if(object===0){
  const q=t.flight
  const hit=advance(q,h,{c,car,traffic},null)
  const p=t.tail.geometry.attributes.position
  if(t.points<p.count){p.setXYZ(t.points++,q.x,q.y,-q.s);p.needsUpdate=true;t.tail.geometry.setDrawRange(0,t.points)}
  t.peak=max(t.peak,q.y-t.base);t.d=q.v*q.t;t.vy=q.vy;t.t=q.t
  if(hit){t.done=true;t.contact=({cover:'障碍物',ground:'地面',water:'水面',range:'射程边界'})[hit.hit]}
 }else{
  if(object===2){keys.add('KeyW');keys.add('ShiftLeft')}
  physics(h,0,0,()=>{})
  if(object===3){
   if(!t.land&&c.lastLanding){t.land=t.t;t.vy=c.lastLanding.fall}
   if(t.land){
    t.peak=max(t.peak,-c.lift)
    if(t.t-t.land>.7)t.done=true
   }
   t.d=max(0,c.y-t.y0)
  }else{
   t.peak=max(t.peak,foot.y-t.base);t.d=Math.hypot(foot.x-t.x0,foot.s-t.s0)
   if(foot.grounded)t.done=true
   else t.vy=foot.vy
  }
 }
 if(t.t>9)t.done=true
 if(t.done)t.result=object===3?'跌落实测　'+t.params.height+' m　·　'+fmt(t.land||t.t,2)+' s　·　触地 '+fmt(t.vy)+' m/s':'实测　水平 '+fmt(t.d,2)+' m　·　最高 '+fmt(t.peak,2)+' m　·　'+fmt(t.t,2)+' s'
}
function processCourse(t,h){
 const {mode,action,manual}=t.params
 if(mode===4&&!manual&&action)keys.add(['','KeyS','Space','KeyW'][action])
 // The incline rig releases a stationary car on the first tick. A brake
 // already held at release is an initial condition, including a paused start.
 if(mode===4&&manual&&t.t===0){
  const pre=keys.has('KeyS')||keys.has('ArrowDown')?1:pad.brake
  c.pressure=c.brakeTravel=c.brakePedal=pre
  c.handLock=+(keys.has('Space')||pad.hand)
  c.heldBrake=pre>0
 }
 const x=c.x,s=c.s,y=c.y
 physics(h,weather.wet,weather.snow,()=>{})
 t.t+=h;t.mark()
 if(mode===3){
  const {r,length}=t.curve
  t.d+=Math.hypot(c.x-x,c.s-s,c.y-y)
  t.offset=Math.hypot(r-c.x+t.x0,c.s-t.s0)-r
  t.peakOut=max(t.peakOut,t.offset)
  if(manual){
   t.peakIn=max(t.peakIn||0,-t.offset)
   t.still=abs(c.speed)<.22?(t.still||0)+h:0
   if(t.offset< -2.3)t.cornerCut=true
  }
  for(const u of [-1.46,1.46]){
   const w=car.sport?.973:.983
   const dx=c.x-t.x0+u*sin(c.yaw)-w*cos(c.yaw),ds=c.s-t.s0+u*cos(c.yaw)+w*sin(c.yaw)
   if(Math.hypot(r-dx,ds)>r+3.28)t.crossed=true
  }
  t.peak=max(t.peak,abs(c.latG))
  const outside=manual&&(abs(t.offset)>22||c.x<t.x0-56)
  if(t.d>=length-1e-5||t.t>=19.98||outside||t.still>.76){
   t.done=true
   const summary=outside?'驶离试验区':t.still>.76?'中途停车':t.t>=19.98?'时间到':t.crossed?'外轮越线':t.cornerCut?'内轮越线':'未越线'
   t.result=(manual?'手动　':'')+'半径 '+r+' m　·　'+fmt(t.peak,2)+' g　·　'+(manual?'最大偏移 '+fmt(max(t.peakIn,t.peakOut),2):'最大外偏 '+fmt(t.peakOut,2))+' m　·　'+summary
  }
 }else{
  t.d=(c.s-t.s0)/cos(c.pitch)
  t.peak=max(t.peak,abs(c.longG))
  if(t.t>=4-1e-6){
   t.done=true
   t.result=(manual?'手动　':'')+'纵坡 '+t.params.incline+'%　·　4 秒'+(abs(t.d)<.001?'静止':t.d>0?'前移 '+fmt(t.d,2)+' m':'后溜 '+fmt(-t.d,2)+' m')+'　·　末速 '+fmt(c.speed*3.6)+' km/h'
  }
 }
}
function processPad(t,h,buttons=keys){
 const x=c.x,s=c.s,speed=actualSpeed(c)
 if(t.guide)instructor(t,state,buttons,pad)
 physics(h,weather.wet,weather.snow,()=>{},buttons)
 samplePad(t,c,h,x,s,speed)
}
function report(t){
 const {mode,object}=t.params
 let phase=t.done?'测试完成':t.dt<0?'准备中':mode===0?'全力制动':mode===1?t.collided?'碰撞回放':'接近目标':object===3?t.land?'悬挂回弹':'自由落体':object===0?'羽箭飞行':'腾空'
 let note='',data=[]
 if(mode===6){
  if(!t.done){displayPad(t,c,state);return}
  data=[fmt(t.d),fmt(t.best),fmt(t.recordSlip),fmt(t.peakBrake,2)]
  note=t.result+'　·　R 回看'
 }else if(mode===5){
  ;({phase,note,data}=followingReadout(t))
 }else if(mode===3){
  if(!t.done&&t.dt>=0)phase=t.crossed?'外轮越线':c.slip>.01?'前轮推头':'弯道测试'
  data=[fmt(c.speed*3.6),fmt(t.offset,2),fmt(t.peak,2),fmt(t.dt>0?c.mu:t.curve.mu,3)]
  note=t.done?t.result:'半径 '+t.curve.r+' m　·　沿弧线行驶 '+fmt(t.d,1)+' / '+fmt(t.curve.length,1)+' m　·　黄色为目标线，黑色为后轮轨迹'
 }else if(mode===4){
  if(!t.done&&t.dt>=0)phase=abs(c.speed)<.001?'静止':c.speed<0?'车辆后溜':'车辆前进'
  data=[fmt(c.speed*3.6),fmt(t.d,2),fmt(t.t,2),fmt(t.peak,2)]
  note=t.done?t.result:'纵坡 '+t.params.incline+'%　·　'+['松开制动','踩住脚刹','拉起手刹','全油门起步'][t.params.action]+'　·　负数为车尾方向'
 }else if(mode===0){
  data=[fmt(max(c.speed,0)*3.6),fmt(t.d,2),fmt(t.t,2),fmt(t.peak,2)]
  note=t.done?'平均纵坡 '+fmt(t.avg,2)+'%　·　等坡模型 '+fmt(t.model,2)+' m　·　'+(t.incident?'发生了额外碰撞':'已停车'):t.dt<0?'实车即将自动制动':'实际路面坡度 '+fmt(Math.tan(c.pitch)*100,2)+'%　·　关闭车道辅助'
 }else if(mode===1){
  let q=t.impact
  data=q?[fmt(q.before*3.6),fmt(q.after*3.6),fmt(q.impulse/1000,2),fmt(abs(q.spin),2)]:[fmt(abs(c.speed)*3.6),'—','—','—']
  note=(t.done?t.result:t.collided?'接触后慢放　·　最大俯仰 / 侧倾 '+fmt(t.peak*57.296)+'°':'关闭动力　·　自由滑行至碰撞点')
 }else if(object===3){
  data=[fmt(t.dt<0?t.params.height:t.d,2),fmt(t.vy||0,2),fmt(t.land||t.t,2),fmt(t.peak*100,2)]
  note='初始高度 '+t.params.height+' m　·　弹簧与阻尼回弹　·　竖直速度 '+fmt(c.up,2)+' m/s'
 }else{
  data=[fmt(t.d,2),fmt(t.peak,2),fmt(t.t,2),fmt(t.vy||0,2)]
  note=object===0?'初速度 51.5 m/s　·　仰角 '+t.params.angle+'°'+(t.contact?'　·　'+t.contact:''):'重力 9.80665 m/s²　·　落脚点按道路实测'
 }
 if(!t.done&&t.params.manual&&mode!==5){
  if(t.dt<0)phase='准备　'+Math.ceil(-t.dt)
  if(t.dt<0||mode===4)note='W 加速　·　S 脚刹　·　空格手刹'+(mode===3?'　·　A / D 转向，保持黄线在车底':'　·　坡度 '+t.params.incline+'%　·　从静止开始，4 秒计时')
  else note='W / S 加减速　·　A / D 转向　·　'+fmt(t.d,1)+' / '+fmt(t.curve.length,1)+' m　·　'+(t.crossed?'外轮越线':t.cornerCut?'内轮越线':'跟随黄色目标线')
 }
 if(t.paused&&!t.done)phase='暂停　·　'+fmt(t.t,3)+' s'
 str('benchPhase',phase)
 headerKeys.forEach((key,i)=>str(key,data[i]));str('benchNote',note)
}
function stageCamera(t){
 const {mode,object,height}=t.params
 if(mode===0||mode===6)return
 const person=mode===2&&object!==3
 let center=person?V(foot.x,foot.y+1.05,-foot.s):V(c.x,c.y+1.07,-c.s)
 let radius=9.1,angle=t.yaw+1.23,elevation=2.45,fov=48
 if(mode===5){
  const k=clamp((t.t-(t.collided||t.t))/.43)
  const q=t.done?1:k*k*(3-2*k)
  const gap=Math.min(45,Math.max(0,t.clearance))
  center.z-=2.1+q*gap*.49;center.y=t.y0+.63
  radius=10.84+q*gap*.98;elevation=5.12+q*(1.6+gap*.32)
  angle=Math.PI+.117+q*1.34;fov=46.5
 }else if(mode===3){
  const a=clamp(t.d/t.curve.r,0,Math.PI*.5)
  const goal=V(t.x0+t.curve.r*(1-cos(a)),t.y0,-t.s0-t.curve.r*sin(a))
  center.lerp(goal,.45);angle=c.yaw+Math.PI+(t.params.manual?0:.31);fov=49
  radius=13.8+t.offset*.34;elevation=12.8+abs(t.offset)*.71
 }else if(mode===4){
  angle=Math.PI*.454;radius=11.7;elevation=4.38;fov=39
 }else if(mode===1){
  const goal=mark(t,t.aim-1.9);goal.y+=1.04
  center.lerp(goal,t.collided?.55:.4)
  radius=clamp(center.distanceTo(car.root.position)*2.23+3.9,10.35,24)
  elevation=radius*.337;angle=t.yaw+Math.PI+Math.asin(9.83/radius)
 }else if(object===0){
  const q=t.flight
  t.arrow.position.set(q.x,q.y,-q.s)
  t.arrow.rotation.set(Math.atan2(q.vy,q.v),-q.yaw,0,'YXZ')
  center.copy(t.arrow.position);center.y+=.034
  radius=t.done?3.8:1.74;angle=t.yaw-1.2
  elevation=t.done?1.56:.63;fov=44
 }else if(object===3){
  center.y=t.y0+1.28+height*.44
  radius=max(9,height*1.59);angle=t.yaw+.99;elevation=1.87+height*.17
 }else{center.y=t.base+1.36;radius=4.45;elevation=.84;fov=48}
 camera.position.copy(center).add(V(sin(angle)*radius,elevation,-cos(angle)*radius))
 camera.lookAt(center);camera.fov=fov;camera.updateProjectionMatrix()
}
export function proving({kit,prefs,notify,show,lab,drivingKey}){
 let t=null
 const review=createReview(()=>t)
 const pause=get('benchFreeze'),advanceOne=get('benchNext'),save=get('benchCsv')
 function controls(){
  pause.hidden=t.done;advanceOne.hidden=t.done||!t.paused;save.disabled=t.t<=0
  pause.textContent=t.paused?'继续　P':'暂停　P'
 }
 function freeze(){
  if(!t||t.done)return
  t.paused=!t.paused;pause.blur();controls()
 }
 function single(){
  if(!t||!t.paused||t.done)return
  advanceOne.blur()
  t.dt=max(0,t.dt);step(1/90)
  pose(1/90,weather.wet,weather.fog,weather.snow);controls()
 }
 pause.onclick=freeze;advanceOne.onclick=single;save.onclick=()=>{save.blur();t?.exportData()}
 function begin(params){
  if(state.board||state.job||state.trial){notify('请先完成上下车、委托或计时赛，再进入实测');return}
  if(t)return
  const memory=saveRig(),config={mode:0,sport:0,speed:80,load:0,surface:0,offset:0,object:0,manual:false,height:5,angle:5,radius:65,incline:12,action:0,gap:25,reaction:1,...params}
  const {mode,sport,speed,load,surface,object,obstacle}=config
  if(mode===6)config.manual=true
  kit.props.root.visible=false
  car.switchType(sport);state.drive=true;state.bench=true;state.assist=false;state.bagMass=load;state.trunkMass=0;state.meal=0;state.atStove=null;state.fieldTool=0;state.first=false
  state.weather=mode===1||mode===2?1:[1,3,4][surface];state.hour=14.08;state.autoClock=false
  if(mode===6){
   const level=config.lesson?0:config.stability??tuning(memory.state)
   if(config.lesson){state.lock=900;state.sensitivity=1}
   state.assist=level!==2;state.sportESC=level===1;state.hour=16.3
  }
  install(mode===6?16442:36);updateWorld(c.s,true,prefs.quality,c.x)
  t={memory,frames:[],params:config,dt:config.manual?-2.8:-1.14,accum:0,paused:false,d:0,t:0,avg:0,peak:0,done:false,incident:false,x0:c.x,s0:c.s,y0:c.y,yaw:c.yaw}
  setMode(mode===6?config.camera||0:0);resetView();show('proving');weatherTick(0,true)
  prep(t,speed);resetView();align(t);pose(0,weather.wet,weather.fog,weather.snow)
  const name=mode>=3?['干地','湿地','雪地'][surface]+(mode===3?'定圆':mode===4?'坡道':mode===6?'练车场':'前车急刹'):mode===2?['羽箭试射','原地起跳','助跑起跳','悬挂跌落'][object]:mode===1?['固定壁碰撞','追尾静止车辆','对向货车碰撞'][obstacle]:['晴天制动','雨天制动','雪天制动'][surface]
  if(mode===6&&config.lesson)lesson(t,c,state,weather,strikeCones)
  t.records=startLog(t,name,c,foot)
  captureStep(t)
  controls()
  get('benchReturn').textContent=mode===6?'退出　Esc':'回到试验场　Esc';get('benchAgain').hidden=true
  if(mode===6){str('benchTitle','318　/　练车场　　 '+(sport?'流星 GT · 后驱':'远征 4×4 · 四驱'));return}
  str('benchTitle',(config.manual?'手动试驾':mode>=3?'独立场地':'成都')+'　/　'+name+(mode===2?'':'　·　'+(sport?'双门车':'越野车')+(mode===4?'':'　'+speed+' km/h')))
 }
 function step(dt,now,rate=1){
  if(!t||t.done)return
  t.dt+=dt
  if(t.dt<=0)return
  const {mode,manual}=t.params
  if(!manual)keys.clear()
  t.accum+=min(t.dt,dt)
  while(t.accum+1e-10>=1/90&&!t.done){
   let h=1/90
   if(mode===3)h=min(h,(t.curve.length-t.d)/max(.1,c.speed))
   if(mode===4)h=min(h,4-t.t)
   align(t)
   if(mode===6)processPad(t,h,drivingKeys(keys,now-(t.accum-h*.5)*1000/rate,h*1000/rate))
   else [processBrake,processCollision,processMotion,processCourse,processCourse,followStep][mode](t,h)
   if(t.target)align(t)
   t.record()
   captureStep(t)
   if(t.guide&&coachTick(t,c,state)){t.accum=0;break}
   // Bound memory on endless practice laps. CSV and review use the same
   // trailing 80–90 s window, preserving the original timestamps.
   if(mode===6&&t.frames.length>8101){t.frames.splice(0,900);t.records.splice(1,900);t.trimmed=true}
   t.accum-=1/90
   if(t.follow&&manual&&t.ticks===t.cueTick){t.accum=0;break}
  }
  align(t)
  if(!manual||t.done)keys.clear()
  controls()
  if(t.done)results()
 }
 function results(){
  get('benchReview').hidden=t.frames.length<3
  get('labCsv').hidden=false;get('labCsv').onclick=t.exportData
  str('lastBench',t.result);get('benchAgain').hidden=false
 }
 function completePad(){
  if(!t?.cones||t.done||!finishPad(t))return
  keys.clear();setMode(0);resetView();controls();results()
 }
 function practiceKey(k,drive){
  if(!t?.cones||t.done)return false
  if(k==='KeyH'||k==='KeyJ'){
   if(!t.guide)t.params.stability=tuning(state)
   t.params.lesson=k==='KeyH'?1:2;t.params.speed=65;t.params.camera=view.mode
   end(true);return true
  }
  if(drive(k,notify)){if(t.guide)t.overrideLesson=true;return true}
  if(k==='KeyC'){setMode((view.mode+1)%4);resetView();return true}
  if(k==='Enter'){completePad();return true}
  if(k==='KeyR'||k==='Backspace'||k==='KeyT'||k==='Digit1'||k==='Digit2'){
   if(k==='KeyT')t.params.surface=(t.params.surface+1)%3
   if(k==='KeyR'||k==='Backspace')t.params.speed=k==='KeyR'?65:0
   if(k==='Digit1'||k==='Digit2')t.params.sport=+(k==='Digit2')
   if(!t.guide)t.params.stability=tuning(state)
   t.params.camera=view.mode;t.params.lesson=0
   end(true);return true
  }
  return false
 }
 get('padStop').onclick=()=>completePad()
 for(const e of document.querySelectorAll('[data-practice]'))e.onclick=()=>{e.blur();practiceKey(e.dataset.practice,drivingKey)}
 function frame(dt,now){
  if(!t)return
  const {mode,object}=t.params
  if(t.review){
   const shot=review.move(t,dt)
   if(mode===6){state.course.replay=true;padMotion(t,c,shot.time)}
   pose(0,weather.wet,weather.fog,weather.snow);updateWorld(c.s,false,prefs.quality,c.x);parking(c,false)
   for(const a of fauna)a.group.visible=false
   makeView(0,state.time,false);review.filmCamera(t,shot);draw();return
  }
  if(mode===6)state.course.replay=false
  const speed=t.paused||t.done?0:t.guide&&!t.guide.spent&&t.dt>=0?.5:t.params.manual||t.dt<0||mode===0?1:mode===3?clamp(t.curve.t/4,.48,1.8):mode>=4?1:mode===1?t.t<.61?1:t.collided&&t.t>t.collided+.37?.74:.211:object===0?.27:object===3?.52:.33
  if(speed)step(dt*speed,now,speed)
  if(mode===6)padMotion(t,c,t.t)
  pose(dt*speed,weather.wet,weather.fog,weather.snow)
  updateWorld(c.s,false,prefs.quality,c.x)
  parking(c,false)
  for(const a of fauna)a.group.visible=false
  align(t);makeView(dt,state.time,false)
  stageCamera(t);draw();report(t)
  sound(c,foot,state,weather.wet,t.dt>0&&!t.done&&!t.paused,keys.has('KeyW'),c.hand,prefs.volume)
 }
 function end(again=false){
  if(!t)return
  const {memory:m,params,rig,tail}=t
  review.close(t,true)
  clearFollowing(t)
  if(t.cones){closeGuide(t);removePad(t);clearTracks()}
  t.surfaceMaterial?.map.dispose();t.surfaceMaterial?.dispose();t.trail?.material.dispose()
  unregister(rig);rig.removeFromParent();rig.traverse(node=>node.geometry?.dispose());tail?.material.dispose()
  t=null;restore(m)
  const a=active()
  updateWorld(a.s,true,prefs.quality,a.x);weatherTick(0,true);pose(0,weather.wet,weather.fog,weather.snow)
  if(params.mode===6&&again){begin(params);return}
  const exit=params.returnScreen||'lab'
  show(exit);if(exit==='lab')lab.open(false);makeView(0,state.time,view.menu);draw()
  if(again)begin(params)
 }
 get('benchReturn').onclick=()=>end()
 get('benchAgain').onclick=()=>end(true)
 return {begin,step,end,frame,freeze,single,practiceKey,reviewKey:review.action,current:()=>t}
}
