import {sin,cos,min,max,clamp,lerp,abs,damp,easeAngle,smooth,road,altitude,waterAt,PI,pf,inTunnel} from './route'
import {G,adhesion} from './dynamics'
import {branch,placeOn} from './backroads'
import {scan,collision} from './obstacles'
import {fromCar,stand} from './roam'
import {gear,base,wheelR} from './gear'
import {vec,rot,leg,arm} from './rig'

export function putAway(h){
 gear(null,h)
 h.joints.pack.scale.setScalar(1)
 h.man.rotation.set(0,0,0)
}
const initial=type=>({type,age:0,v:0,lean:0,steer:0,pitch:0,roll:0,power:0,free:0,
 auto:false,phase:.98,spin:0,bump:0,hurt:0,landing:false,lift:0,pack:0,coast:0})
export function equip(type,f,c,state,traffic){
 if(!f.on)return '停车按 F 下车后，就能取用随身装备'
 const m=f.gear
 if(m){
  if(m.type!==type)return m.type==='bike'?'先按 J 下车收起山地车':'先按 U 降落收伞'
  m.auto=false;m.landing=!m.landing
  if(type==='bike')return m.landing?'减速下车中':'继续骑行'
  return m.landing?'自动降落中　·　A / D 调整方向，U 取消':'取消降落　·　空格爬升'
 }
 const fly=type==='wing'
 if(f.swim||f.depth>.25)return '先回到干燥地面'
 if(!f.grounded||f.jump>.18)return '落地站稳后再取装备'
 const a=state.walkView
 if(fly&&inTunnel(f.x,f.s))return '隧道内无法展伞，到室外试试'
 for(const d of (fly?[-1.13,0,1.5]:[-.62,0,.62])){
  const x=f.x+d*sin(a),s=f.s+d*cos(a),r=fly?.92:.36
  if(collision(x,s,r,f.y,fly?6.7:1.97)||fromCar(x,s,c,c.yaw,1.04,2.5,r)||
     traffic.some(q=>q.m.visible&&fromCar(x,s,q,pf(q.s).yaw+q.angle,1.1,2.94,r)))
   return fly?'展伞空间不足　·　I 地图可直达起飞坡':'车身旁空间不足，向外走两步'
 }
 if(fly)for(let d=-5;d<=5;d++){
  if(collision(f.x+d*cos(a),f.s-d*sin(a),.75,f.y+3.08,3.66))return '伞翼被挡住了，请换到开阔处'
 }
 state.handoff=null;state.crouch=state.run=false
 f.gear=initial(type);f.yaw=a;f.speed=f.vy=f.vx=f.vs=f.bend=f.amp=f.wantJump=f.jump=0
 return fly?'动力伞　·　空格爬升　S 下降　U 降落':'山地车　·　W 蹬踏　Shift 冲刺　空格跳跃'
}
export function saveRide(f){
 let m=f.gear
 return m?{type:m.type,y:f.y,v:m.v,vy:f.vy,phase:m.phase,landing:m.landing}:null
}
export function restoreRide(f,r){
 if(!r||!['bike','wing'].includes(r.type)||![r.y,r.v,r.vy].every(Number.isFinite))return
 const fly=r.type==='wing'
 f.gear=Object.assign(initial(r.type),{age:6.5,v:clamp(r.v,-3,36),phase:r.phase||0,landing:!!r.landing})
 f.y=max(f.y,min(r.y,f.y+(fly?1800:55)))
 f.jump=max(0,f.y-altitude(f.x,f.s));f.grounded=f.jump<.035;f.vy=r.vy;f.speed=abs(r.v)
}
export function rideAuto(f){
 const m=f.gear
 m.auto=!m.auto;m.landing=false
 if(!m.auto)return '手动控制'
 if(m.type==='wing')return '定高飞行　·　仍可转弯、调整高度'
 let p=branch(f.s)
 m.follow=p&&abs(p.x-f.x)<5.65*p.g?p.way:null
 let q=m.follow?p:road(f.s)
 m.track=m.follow||abs(q.x-f.x)<q.wd*q.g
 m.dir=cos(f.yaw-q.yaw)<0?-1:1
 return m.follow?'沿支路骑行　·　方向键可随时接管':m.track?'沿国道骑行　·　方向键可随时接管':'持续蹬踏　·　方向键可随时接管'
}
function course(f,m){
 const u=m.follow
 let p=u?branch(f.s):road(f.s),look=clamp(2.6+abs(m.v)*.5,3.4,9)
 if(!p||u&&p.way!==u||abs(p.x-f.x)>p.g*9)return null
 if(u&&min(p.dist,u.dist-p.dist)<.86&&(p.dist<u.dist*.5?-1:1)===m.dir)return null
 const q=u?placeOn(u,(p.dist+look*m.dir)/u.dist):road(f.s+m.dir*look/p.g)
 const x=q.x+(u?0:q.g*2.57*m.dir)-f.x,s=q.s-f.s
 const delta=Math.atan2(x,s)-f.yaw
 return {yaw:Math.atan2(sin(delta),cos(delta)),speed:min(11.25,Math.sqrt(5.54/(.001+abs(q.curve))))}
}
function crossing(f,m,traffic,target){
 const entry=branch(f.s),route=m.follow
 if(!route||!entry||entry.way!==route)return false
 const left=m.dir>0?route.dist-entry.dist:entry.dist
 if(left>44)return false
 const crossing=m.dir>0?route.end:route.start
 const p=road(crossing)
 // A cyclist must have a clear arrival window, including the time to clear
 // the last few metres after accelerating from rest at the yield line.
 const earliest=max(0,(left-13)/max(3,m.v))
 const window=earliest+3.41
 let yieldNow=false
 for(const car of traffic){
  if(!car.m.visible||car.park>0||car.wait||car.v<.1)continue
  const eta=(crossing-car.s)*car.dir*p.g/car.v
  if(eta>=earliest-.68&&eta<window){yieldNow=true;break}
 }
 const limit=yieldNow?Math.sqrt(max(0,3.36*(left-13.1))):Math.sqrt(max(0,4.26*left))
 target.speed=min(target.speed,limit)
 return yieldNow&&left<14.6
}
function stopRide(f,state){
 const {x,s,yaw}=f
 stand(f,x,s,yaw);state.walkView=yaw;state.run=false
}
export function moveGear(dt,f,c,state,keys,pad,traffic,wet,snow,notify){
 const m=f.gear,fly=m.type==='wing',use=(a,b)=>keys.has(a)||keys.has(b)
 let side=clamp(Number(use('KeyD','ArrowRight'))-Number(use('KeyA','ArrowLeft'))+pad.x,-1,1)
 let gas=use('KeyW','ArrowUp')?1:max(pad.throttle,-pad.y,0),stop=use('KeyS','ArrowDown')?1:max(pad.brake,pad.y,0)
 const fast=use('ShiftLeft','ShiftRight'),space=keys.has('Space')||f.wantJump>0
 m.age+=dt;m.free=max(0,m.free-dt);m.hurt=max(0,m.hurt-dt);m.bump*=Math.exp(-dt*8)
 f.wantJump=max(0,f.wantJump-dt)
 let v=m.v,r=abs(v),grounded=f.grounded
 if(fly){
  if(m.landing){gas=0;stop=1}
  m.steer=damp(m.steer,side,3.6,dt)
  const open=smooth(.53,1.65,m.age)
  m.power=damp(m.power,m.landing?.05:space?1:stop?.07:.49+gas*.396,3,dt)
  const air=clamp(f.jump/9)
  v=damp(v,(m.landing?1.1+air*4.3:stop?5.1:12.74+gas*(fast?18.3:9.2))*open,1.32,dt)
  f.yaw+=m.steer*lerp(.54,.927,open)*dt
  m.lean=damp(m.lean,-m.steer*.501,2.96,dt)
  const wind=.38*sin(state.time*1.29+f.s*.022)+.17*cos(f.x*.06)
  let climb=stop?-3.3-(fast?7.2:2.9)*air:space?fast?13:8.73:m.age<4.4?6.26:m.auto?0:-.751-abs(m.lean)*.814+wind
  if(m.landing)climb=-min(10.4,1.36+.52*f.jump)
  if(climb>0)climb*=1-smooth(225,324,f.jump)*.987
  f.vy=damp(f.vy,climb*open,2.56,dt)
  m.pitch=damp(m.pitch,clamp(-f.vy*.013-.029*gas,-.148,.112),3.31,dt)
  m.spin+=dt*(12+66*m.power)
 }else{
  if(m.auto&&(gas||stop||abs(side)>.04))m.auto=false
  m.yielding=false
  if(m.auto){
   const target=m.track&&course(f,m)
   if(m.track&&!target){m.auto=false;notify('到达路口　·　已交回骑行控制');v*=.45}
   else{
    if(target&&m.follow)m.yielding=crossing(f,m,traffic,target)
    gas=target?clamp((target.speed-v)*.68):1
    if(target){side=clamp(target.yaw*2.49,-1,1);stop=clamp((v-target.speed-.24)*.39)}
    if(m.yielding){gas=0;stop=v>.151?.78:0;if(v<.18)v=0}
   }
  }
  const p=road(f.s),path=branch(f.s),rough=abs(f.x-p.x)>p.g*p.wd&&!(path&&abs(f.x-path.x)<4*path.g)
  const grip=1-.114*wet-.19*snow-(rough?.09:0)
  if(m.landing){gas=side=0;stop=1}
  const engaged=smooth(.32,.85,m.age)
  const braking=stop&&v>0||gas&&v<0||m.landing
  if(grounded){
   let push=gas*(fast?6.26:3.98)/(1+r*.049)-stop*2.38
   if(!braking&&!state.trial)push*=(state.meal>0?1.115:1)*90/(90+max(0,(state.bagMass||0)-6))
   if(braking)push=-Math.sign(v)*(m.landing?10.17:8.88*max(stop,gas))
   const limit=adhesion(wet,snow,rough?.58:0)*G*cos(m.pitch)
   push=clamp(push,-limit,limit)
   const drag=.263+(rough?.72:0)+r*r*(rough?.016:.00971)+2*f.depth
   let prev=v
   v+=((push-(r>.1||gas||stop?G*sin(m.pitch):0))*engaged-Math.sign(v)*drag)*dt
   if(prev*v<0&&(!gas&&!stop||braking)||r<.135&&(!gas&&!stop||m.landing))v=0
   v=clamp(v,-3.54,27)
   if(f.wantJump>0&&engaged>.9&&!m.landing){
    f.vy=3.27+clamp(r/18)*.57+v*sin(m.pitch);grounded=false;f.wantJump=0
   }
  }
  m.steer=damp(m.steer,side,grounded?8:3.13,dt)
  const turn=clamp(r*.59,.27,1.85)*clamp(1-r*.023,.51,1)*m.steer*grip*(v<0?-1:1)
  f.yaw+=turn*dt*(grounded?1:.32)
  m.lean=damp(m.lean,-clamp(turn*r*.032,-.47,.47),6.7,dt)
  m.power=damp(m.power,grounded&&!braking?gas:0,8,dt)
  m.phase+=dt*m.power*min(fast?11.9:9.64,abs(v)*.943+1.43)*engaged
  m.spin+=dt*v/wheelR
  if(!grounded)f.vy-=dt*G
 }
 const a=sin(f.yaw),b=cos(f.yaw)
 let x=f.x+a*v*dt,s=f.s+b*v*dt,y=f.y+(f.vy+(fly||grounded?0:.5*dt*G))*dt,contact=0
 const push=(nx,ns,depth)=>{
  x+=nx*depth;s+=ns*depth
  contact=max(contact,-(nx*a+ns*b)*v)
 }
 for(const i of fly?[0]:[-base,0,base]){
  const X=x+i*a,S=s+i*b,radius=fly?.48:.316
  scan(X,S,radius,y+(fly?.26:.151),y+(fly?1.75:i===0?1.65:.82),(nx,ns,depth)=>{
   push(nx,ns,depth+.001)
  })
  if(y<c.y+2.17&&y+1.54>c.y){
   let q=fromCar(X,S,c,c.yaw,1.03,2.41,radius)
   if(q)push(q.nx,q.ns,q.depth)
  }
  for(const t of traffic){
   if(!t.m.visible||abs(t.s-S)>5.2||y>t.m.position.y+2.3||y+1.48<t.m.position.y)continue
   const q=fromCar(X,S,t,pf(t.s).yaw+t.angle,1.04,t.i%5===0?3.19:2.32,radius)
   if(q)push(q.nx,q.ns,q.depth)
  }
 }
 if(contact>.34){
  if(!m.hurt&&contact>2.71){
   state.hit=clamp(contact/15,.18,.72);m.bump=clamp(contact/8);m.hurt=.403
   if(fly&&!m.landing)f.vy=max(3.7,f.vy)
   v*=-.147
  }else v*=max(0,1-contact/max(.01,abs(v)))
  if(!fly)m.auto=false
 }
 let floor=altitude(x,s),water=waterAt(x,s),support=floor
 if(fly){
  support=max(floor,water-.14)
  if(y<=support+.014&&m.age>1.21&&(m.landing||f.vy<-.32))m.landing=true
  f.grounded=y<=support+.015
  if(f.grounded){y=support;f.vy=max(0,f.vy)}
 }else{
  const front=altitude(x+base*a,s+base*b),back=altitude(x-base*a,s-base*b)
  support=max((front+back)*.5,floor-.061)
  f.grounded=y<=support+.003||grounded&&y-support<.27
  if(f.grounded){
   if(!grounded)m.bump=clamp(-f.vy/8)
   y=support;f.vy=0
  }
  const slope=clamp(Math.atan2(front-back,2*base),-.94,.94)
  m.pitch=damp(m.pitch,f.grounded?slope:clamp(f.vy*.063,-.49,.48),grounded?19:5.6,dt)
  const bank=altitude(x+.34*b,s-.34*a)-altitude(x-.34*b,s+.34*a)
  m.roll=damp(m.roll,grounded?clamp(Math.atan(bank/.68)*.3,-.201,.201):0,12,dt)
 }
 f.depth=max(0,water-floor);f.jump=max(0,y-support)
 f.x=x;f.s=s;f.y=y;m.v=v;f.vx=v*a;f.vs=v*b;f.speed=abs(v)
 if(m.free<=0)state.walkView=easeAngle(state.walkView,f.yaw,state.first?18:fly?3.83:6.3,dt)
 if(fly)state.flown+=f.speed*dt
 else state.biked+=f.speed*dt
 if(f.grounded&&f.depth>.61){
  stopRide(f,state);notify('进入深水　·　装备已收起');return
 }
 if(m.landing&&f.grounded&&(fly||abs(v)<.14)){
  m.pack+=dt
  if(m.pack>(fly?.78:.65)){stopRide(f,state);notify(fly?'安全着陆　·　已收伞':'已收起山地车　·　步行探索')}
 }else m.pack=0
}

export function poseGear(f,h){
 const m=f.gear,fly=m.type==='wing',a=gear(m.type,h)
 const t=m.age,j=h.joints,blend=smooth(0,fly?1.04:.746,t)*(1-smooth(0,fly?.761:.644,m.pack))
 const air=fly?smooth(.004,1.87,f.jump):smooth(0,.61,f.jump)
 const pitch=m.pitch,bank=m.lean+m.roll
 a.root.position.set(f.x,f.y,-f.s);a.root.rotation.set(pitch,-f.yaw,bank,'YXZ')
 h.man.position.copy(a.root.position);h.man.quaternion.copy(a.root.quaternion)
 h.ripple.visible=h.shade.visible=false
 const body=j.hips,chest=j.chest,breath=sin(t*3.55)
 j.pack.position.set(0,.351,.165);j.pack.rotation.set(-.029,.021*sin(t),0);j.pack.scale.set(1,1,fly?.08:1)
 chest.position.set(0,.06+.003*breath,0)
 if(fly){
  const inflate=smooth(0,1.25,t)*(1-smooth(.01,.734,m.pack))
  a.sail.scale.set(.12+.88*inflate,.36+.64*inflate,.52+.48*inflate)
  a.sail.position.set(-.334*m.steer*air,lerp(1.4,5.72,inflate)+.041*sin(t*2),lerp(2.27,.01,inflate)+.05*cos(t*.93))
  a.sail.rotation.set(.069*sin(t*1.2)+.83*(1-inflate),.021*sin(t*1.7),.105*m.steer+.018*sin(t*.82))
  a.motor.rotation.z=m.spin;a.updateLines()
  a.shade.visible=f.jump<8
  if(a.shade.visible){
   a.shade.position.set(f.x,f.y-f.jump+.023,-f.s)
   a.shade.material.opacity=.64*(1-smooth(.15,8,f.jump))
  }
  body.position.set(0,.938-.023*air,.01);body.rotation.set(.071*air,.037*m.steer,.051*m.steer)
  chest.rotation.set(.081*air-.064,-.102*m.steer,-.067*m.steer)
  j.head.rotation.set(-.114*air+.037+.017*breath,-.293*m.steer+.079*sin(t*.75),-.45*bank)
  for(const d of [-1,1]){
   const n=d<0?'l':'r',swing=sin(t*.88+.39*d)
   const boot=vec(d*(.174-.071*air),.119+(.196+.052*swing)*air,-(.49+.045*d+.042*swing)*air)
   leg(h,n,boot,vec(.146*d,.39,-1),rot(-.521*air,-d*.083))
   const brake=max(0,m.steer*d)
   arm(h,n,vec(d*.304,1.425-.156*brake-.072*m.landing,-.049-.026*brake),vec(.63*d,-.828,.29),1)
  }
 }else{
  a.shade.visible=f.jump<.124
  a.front.rotation.x=a.rear.rotation.x=-m.spin
  a.fork.rotation.y=-m.steer*lerp(.54,.169,smooth(0,12,f.speed))
  a.drive.rotation.x=-m.phase
  for(const p of a.pedals)p.rotation.x=m.phase
  const p=sin(m.phase),rise=.059*m.power+.094*air-.067*m.bump
  body.position.set(-.362*(1-blend)+p*.019*m.power,lerp(.924,1.044+rise+.014*p*p*m.power,blend)+.168*sin(blend*PI),lerp(.076,.17-.037*m.power,blend))
  body.rotation.set(-.08*blend,-.044*p*m.power-.18*(1-blend),-.019*p*m.power)
  chest.rotation.set(-.29-.204*blend-.091*m.power-.097*m.bump,-.081*m.steer+.047*p*m.power,.063*m.steer+.127*(blend-1),'YXZ')
  j.head.rotation.set(.321+.148*blend+.1*m.power+.03*breath-.32*pitch,-.191*m.steer,-.21*bank)
  h.man.updateWorldMatrix(true,false);a.root.updateWorldMatrix(true,true)
  const target=node=>h.man.worldToLocal(node.getWorldPosition(vec()))
  for(const [i,d] of [[0,-1],[1,1]]){
   const n=i?'r':'l'
   let boot=target(a.pedals[i])
   boot.add(vec(0,.115,.066))
   const rest=1-smooth(.01,1.3,f.speed)
   if(!i)boot.lerp(vec(-.311,.107,.02),rest)
   const mount=vec(-.362+.116*d,.106,.05)
   const reach=mount.lerp(boot,blend)
   if(i){reach.y+=.927*sin(blend*PI);reach.z+=.369*sin(blend*PI)}
   leg(h,n,reach,vec(d*.211,.16,-1),rot(.111*p*d*blend-.067,-d*.047))
   const grip=target(a.grips[i])
   arm(h,n,grip,vec(d*.787,-.73,.3),1)
  }
 }
}
