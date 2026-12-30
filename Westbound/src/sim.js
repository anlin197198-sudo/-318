import {sin,cos,abs,min,max,lerp,PI,TAU,clamp,damp,easeAngle,road,pf,stage,stops,END,hash,altitude,smooth,edge} from './route'
import {planTraffic,movingSpeed,approachSpeed,streamSlot} from './traffic'
import {tyreEffects,wheelsOnGround} from './treads'
import {chassis} from './chassis'
import {G,force,adhesion,steering,maxRack} from './dynamics'
import {handle,gripStep,syncSteering,turnInput,driveline,actualSpeed,rackLimit,resetControls} from './handling'
import {resolve,resetBody,suspension,impactFX} from './impact'
import {arm,vec} from './rig'
import {advanceJob,jobPose} from './jobs'
import {tickTrial} from './race'
import {branch,placeOn} from './backroads'
import {moveGear,poseGear,putAway} from './mobility'
import {stand,walk,recall} from './roam'
import {beginRide,stepRide,boardingPose,seatDriver,pedestrian} from './boarding'
import {waterAt,inTunnel,exposure} from './route'
import {Vehicle,trafficCar,walker} from './car'
import {skyVars} from './scene'
export const car=new Vehicle(),hiker=walker()
hiker.man.visible=false
export const keys=new Set(),held=k=>keys.has(k)
export const pad={x:0,y:0,throttle:0,brake:0,hand:false,raw:false,pointer:null}
export const c={s:0,x:0,y:0,yaw:0,speed:0,pitch:0,roll:0,steer:0,brake:0,bump:0,lamps:0,off:0,crash:0,drift:0,air:0,travel:0,boost:0,curvature:0}
export const foot={s:0,x:0,y:0,yaw:0,jump:0,vy:0,on:false,amp:0,step:0,speed:0}
export const active=()=>foot.on?foot:c
export const state={course:null,biked:0,flown:0,drive:false,auto:false,hour:15.2,weather:0,headlights:0,time:0,assist:true,sportESC:false,lock:900,sensitivity:1,brakeFeel:1,cruise:82,hit:0,stamps:0,spots:0,photoTotal:0,walkView:0,autoClock:true,walked:0,first:false,run:false}
export function lane(s,d=1){let p=road(s);return p.x+p.g*d*(2.52+(p.wd-5.45)*.255)}
const shades=[0x9d3525,0xcad0ca,0x567482,0x702f24,0xd1bc8f,0x303539,0x416759,0x355371]
export const traffic=Array.from({length:16},(_,i)=>({i,m:trafficCar(i,shades[(i*3+2)%8]),dir:i%3===2?1:-1,s:0,x:0,v:0}))
function setNPC(v,s){
 v.preImpactX=v.preImpactS=v.preImpactT=0
 v.flowV=null;v.plannedV=v.distanceStep=0;v.stopLamp=v.yielding=false
 v.s=s;v.x=lane(s,v.dir);v.v=v.dir===1?15+v.i*.43:13+(v.i%6)*1.5;v.park=v.offset=v.kx=v.ks=v.spin=v.angle=v.kickP=v.kickR=0;v.jolt=5;v.wait=false
}
function trafficPosition(v){
 let p=road(v.s),a=p.yaw
 v.x=lane(v.s,v.dir)+v.offset
 v.m.userData.stopLamp.emissiveIntensity=v.stopLamp||v.wait||v.park>0?3.8:.33
 const kick=Math.exp(-5*v.jolt)*sin(14*v.jolt)
 v.m.position.set(v.x,p.h+.023-.066*abs(kick*v.kickP),-v.s)
 v.m.rotation.set(Math.atan(p.dh/p.g)*v.dir+.132*kick*v.kickP,-a-v.angle+(v.dir===1?0:PI),-p.dh*sin(a)*v.dir+.151*kick*v.kickR,'YXZ')
 v.m.visible=v.s>=-710&&v.s<END+85&&abs(v.s-active().s)<670
}
export function install(s,x,a,menu=false){
 state.board=null;state.handoff=null;car.closeDoors();state.branchCruise=null;state.hornAt=-3;state.gesture=null;foot.gear=null;putAway(hiker)
 const p=road(s)
 Object.assign(c,{s,x:x??lane(s),yaw:a??p.yaw,y:p.h,pitch:Math.atan(p.dh/p.g),roll:-p.dh*sin(p.yaw),speed:0,brake:0,steer:0,bump:0,drift:0,crash:0,manual:0,lamps:0,air:0,boost:0})
 c.y=max(altitude(c.x,s),waterAt(c.x,s)-.56);c.off=(c.x-p.x)/p.g
 state.hit=0;resetBody(c)
 state.run=state.auto=false;foot.on=hiker.man.visible=hiker.ripple.visible=false;car.root.visible=true;state.walkView=c.yaw
 car.update(c,0,0)
 if(!menu)seatDriver(car,hiker,state,c)
 for(const v of traffic){
  setNPC(v,s+(v.i<3?-1:1)*(69+(v.i<3?v.i:v.i-3)*60+hash(v.i)*20))
  v.s+=v.i===3?17:0
  trafficPosition(v)
  if(menu)v.m.visible=false
 }
}
export function rescue(){install(clamp(c.s+1,0,END))}
export function mountFoot(x,s,yaw,look=yaw){
 putAway(hiker);stand(foot,x,s,yaw)
 resetControls(c);c.speed=0;c.lateral=c.spin=0;c.steer=0;c.drift=0;state.auto=false;state.walkView=look
 hiker.man.visible=car.root.visible=true;state.crouch=false
 footPose()
}
function footPose(){
 if(hiker.man.parent===car.body)pedestrian(hiker)
 if(foot.gear){poseGear(foot,hiker);return}
 putAway(hiker);hiker.man.position.set(foot.x,foot.y,-foot.s);hiker.man.rotation.y=-foot.yaw
 hiker.pose(foot.step,foot.amp,foot.jump>.04,foot)
 if(state.gesture){
  const t=state.time-state.gesture.time,k=smooth(0,.54,t)*(1-smooth(1.53,2.12,t))
  if(t>=2.12||foot.speed>1.6)state.gesture=null
  else{
   const p=hiker.man.worldToLocal(hiker.joints.rhand.getWorldPosition(vec()))
   p.lerp(vec(.461+.081*sin(10.5*t),1.746+.032*cos(9*t),-.191),k)
   arm(hiker,'r',p,vec(.553,-.841,.27),.12)
   hiker.joints.rhand.rotation.z=.34*sin(t*9.46)*k
  }
 }
}
export function swap(){return beginRide(car,c,hiker,foot,state,traffic)}
function finishBoard(r){
 car.closeDoors();state.board=null
 if(r.enter){
  c.parkHold=true
  foot.on=hiker.ripple.visible=false;state.walkView=c.yaw
  seatDriver(car,hiker,state,c)
 }else{
  pedestrian(hiker)
  mountFoot(r.dest.x,r.dest.s,c.yaw)
 }
 state.handoff={time:state.time,enter:r.enter}
}
export function callCar(){
 const saved={...foot},angle=state.walkView
 const result=recall(foot,state,traffic,install)
 Object.assign(foot,saved);state.walkView=angle
 hiker.man.visible=true
 footPose()
 return result
}
function drive(dt,wet,snow,notify,buttons){
 const held=k=>buttons.has(k)
 const course=state.course
 const rainReach=state.bench?1:exposure(c.x,c.s)
 wet*=rainReach;snow*=rainReach
 c.wet=wet;c.snow=snow
 let p=road(c.s),old=c.s
 const straight=course?.manual&&!course.radius&&!course.skid||course?.follow
 const key=straight?0:(held('KeyD')||held('ArrowRight')?1:0)-(held('KeyA')||held('ArrowLeft')?1:0)
 const axis=straight?0:(pad.pointer??pad.x),side=key||axis
 const raw=pad.pointer!=null?'mouse':pad.raw
 const keyBrake=held('KeyS')||held('ArrowDown')
 let gas=held('KeyW')||held('ArrowUp')?1:pad.throttle
 let stop=keyBrake?1:pad.brake
 let hb=held('Space')||pad.hand,fast=held('ShiftLeft')||held('ShiftRight')
 if(course?.follow){gas=hb=fast=0;stop=course.braking?1:0}
 if(state.auto&&(side||gas||stop||hb)){
  state.auto=false;notify('已接管驾驶',1130)
 }
 if(!state.auto)state.branchCruise=null
 if(gas||stop||hb||abs(c.speed)>.22||state.auto)c.parkHold=false
 c.slip=c.gripUse=0;c.hand=false
 let nextX,nextS,dynamic=false
 const cruiseOn=state.auto
 const off=(c.x-p.x)/p.g,rough=course?0:max(0,abs(off)-p.wd)
 const trail=rough>.01&&branch(c.s),gravel=trail&&abs(c.x-trail.x)<4.05*trail.g
 const soft=smooth(.43,5.65,rough)*(gravel?.183:1-pf(c.s).ct*.96)
 const oldSpeed=c.speed,oldYaw=c.yaw
 const load=state.cargoMass||0,mu=c.mu=adhesion(wet,snow,soft,car.sport)
 c.roadType=(snow>.51?'积雪':wet>.31?'湿滑':'干燥')+(gravel?'碎石':soft>.36?'草地':'柏油')
 const grip=clamp(Math.sqrt(mu/(car.sport?.992:.912)),.41,1)
 const limit=mu*G*cos(c.pitch)
 const cruise=(target,up,down)=>{
  const goal=damp(c.speed,target,c.speed<target?up:down,dt)
  const request=(goal-c.speed)/dt+G*sin(c.pitch)
  return max(0,c.speed+force(c.speed,request,mu,c.pitch,car.sport,soft,load)*dt)
 }

 c.brake=0
 if(state.auto&&state.branchCruise){
  const {way,dir}=state.branchCruise,ap=branch(c.s)
  const loc=ap?.way===way?ap:placeOn(way,dir===1?1:0)
  const remaining=dir===1?way.dist-loc.dist:loc.dist
  c.spin=c.lateral=c.drift=0
  let bend=0
  for(let i=0;i<6;i++)bend=max(bend,abs(placeOn(way,(loc.dist+i*6.5*dir)/way.dist).curve))
  const target=min(state.cruise/3.6,15.67,Math.sqrt(5.16/(bend+.001)),Math.sqrt(max(0,4.7*(remaining-11.8))))*grip
  c.speed=cruise(target,.53,2.24)
  c.brake=clamp((c.speed-target)*.43)
  const a=placeOn(way,(loc.dist+dir*c.speed*dt)/way.dist)
  nextX=a.x+(c.x-loc.x)*Math.exp(-min(1.32,c.speed*.149)*dt)
  nextS=a.s
  c.yaw=easeAngle(c.yaw,a.yaw+(dir<0?PI:0)+clamp((loc.x-c.x)*dir*.112,-.46,.46),11,dt)
  c.steer=damp(c.steer,clamp(a.curve*dir*26,-1,1),7,dt)
  if(remaining<12.17&&c.speed<.62||remaining<5.9){
   state.auto=false;state.branchCruise=null;c.speed=0;c.parkHold=true
   notify('已到支路出口　·　手动驶回国道')
  }
 }else if(state.auto){
  c.spin=c.lateral=0; c.drift=0
  let curve=0
  for(let i=0;i<6;i++)curve=max(curve,abs(pf(c.s+i*8).curve))
  let v=min(state.cruise/3.6,Math.sqrt(6.15/(curve+.00015)))*grip
  for(let n of traffic)if(n.dir===1&&n.s>c.s&&n.s<c.s+103){
    const leader=movingSpeed(n),b=clamp(limit*.68+G*sin(c.pitch),.94,3.9)
    v=min(v,approachSpeed((n.s-c.s)*p.g-8.97,leader,b,1.09))
   }
  if(c.s>END-75)v=min(v,Math.sqrt(max(0,2.8*(END+6-c.s))))
  c.speed=cruise(v,.34,1.3)
  c.brake=clamp((c.speed-v)*.25)
  nextS=c.s+max(0,c.speed)*dt/p.g
  nextX=lane(nextS)+(c.x-lane(c.s))*Math.exp(-min(2.13,c.speed*.16)*dt)
  let a=road(nextS)
  c.yaw=easeAngle(c.yaw,a.yaw+clamp((lane(c.s)-c.x)*.104,-.36,.36),10,dt)
  c.steer=damp(c.steer,clamp(a.curve*31,-1,1),7,dt)
  if(c.s>=END+4){state.auto=false;c.speed=0;c.parkHold=true}
 }else if(!c.grounded){
  // Airborne tyres neither accelerate nor turn the vehicle. Conserve horizontal
  // momentum in the world frame even if an earlier off-centre hit made it spin.
  const dx=sin(c.yaw)*c.speed+cos(c.yaw)*c.lateral
  const ds=cos(c.yaw)*c.speed-sin(c.yaw)*c.lateral
  nextX=c.x+dx*dt;nextS=c.s+ds*dt
  c.yaw+=c.spin*dt;c.drift=0
  c.speed=dx*sin(c.yaw)+ds*cos(c.yaw);c.lateral=dx*cos(c.yaw)-ds*sin(c.yaw)
  turnInput(c,car.sport,state,dt,key,axis,raw)
  c.drift=Math.atan2(-c.lateral,max(.01,abs(c.speed)))
  c.longG=c.latG=0;c.frontSpin+=c.frontRoll*dt;c.rearSpin+=c.rearRoll*dt;dynamic=true
 }else if(course?.radius&&!course.manual){
  // F8 automatic constant-radius comparison: prescribed speed and rack.
  // F8 manual runs, free practice and the route use the tyre solver below.
  const v=c.speed,turn=steering(v,car.sport,course.rack,mu,c.pitch)
  c.steer=course.rack*maxRack(v,car.sport)/rackLimit(car.sport)
  c.slip=c.tyreF=turn.wash;c.gripUse=clamp(abs(turn.rate*v)/max(.001,limit))
  const mid=c.yaw+turn.rate*dt*.5
  c.yaw+=turn.rate*dt;c.spin=turn.rate
  nextX=c.x+v*dt*sin(mid);nextS=c.s+v*dt*cos(mid)
 }else{
  if(c.cut>.018)gas=stop=0
  const deep=course?0:clamp((waterAt(c.x,c.s)-altitude(c.x,c.s))/.86)
  const fixture=state.bench&&(!course||!course.manual||!!course.follow)
  const next=handle(c,car.sport,state,dt,course?.demo??{
   key,axis,raw,gas,stop,hand:hb,fast,keyBrake,brakeOnly:course?.manual&&!course.skid,
   load,loose:soft,deep,fixture,neutral:fixture&&(!course||!!course.follow),maintain:course?.maintain
  })
  nextX=next.x;nextS=next.s;dynamic=true
 }
 c.turnRate=Math.atan2(sin(c.yaw-oldYaw),cos(c.yaw-oldYaw))/dt
 if(!dynamic){
  c.longG=(c.speed-oldSpeed)/(dt*G);c.latG=c.turnRate*c.speed/G
  if(cruiseOn){
   c.sequential=c.reverse=c.reverseWas=c.catchReverse=c.heldBrake=false
   c.tyreF=c.tyreR=c.slipF=c.slipR=c.powerSlip=c.handLock=c.esc=c.tc=c.absActive=c.turnHold=c.steerDir=0
   c.steer=clamp(Math.atan(c.turnRate*(car.sport?2.68:2.91)/max(1,c.speed))/rackLimit(car.sport),-1,1)
  }
  c.pressure=c.brakeTravel=c.brakePedal=c.brake
  c.throttle=damp(c.throttle,c.brake?0:clamp(.16+c.longG*2.25),6,dt)
  c.frontRoll=c.rearRoll=c.speed;c.frontSpin+=c.speed*dt;c.rearSpin+=c.speed*dt
  c.frontPath+=c.turnRate*dt;c.rearPath+=c.turnRate*dt
  syncSteering(c,car.sport,state);driveline(c,car.sport,dt,false,true)
 }
 gripStep(c,dt)
 if(course?.follow)resolve(c,nextX,nextS,dt,[course.follow],state,car.sport)
 else if(course){c.x=nextX;c.s=nextS}
 else resolve(c,nextX,nextS,dt,traffic,state,car.sport)
 c.travel+=actualSpeed(c)*dt
 c.crash=max(0,c.crash-dt)
 let q=road(c.s);c.off=(c.x-q.x)/q.g
 chassis(c,dt,state,car.sport,rough)
 wheelsOnGround(c,state,car.sport,wet,snow,soft,gravel)
 c.bump=clamp(rough)*Number(c.grounded)*(gravel?.36:pf(c.s).ct>.8?.24:1)*min(abs(c.speed)/10,1)
}
export function physics(dt,wet,snow,notify,buttons=keys){
 state.time+=dt
 if(state.meal>0)state.meal=max(0,state.meal-dt)
 state.cargoMass=(state.bagMass||0)+(state.trunkMass||0)+(state.job?.kind===0?84:state.job?.kind===1&&state.job.leg===1?73:0)
 if(state.autoClock)state.hour=(state.hour+dt*.00424)%24
 suspension(c,dt);state.hit=max(0,state.hit-dt*2.5)
 if(state.job?.lock){c.speed=c.brake=c.lateral=c.spin=c.steer=0}
 else if(state.board)stepRide(dt,car,c,hiker,state,finishBoard)
 else if(foot.on&&foot.gear){
  if(!state.trial||state.trial.countdown<=0)moveGear(dt,foot,c,state,keys,pad,traffic,wet,snow,notify)
  tickTrial(dt,foot,state,notify)
 }
 else if(foot.on)walk(dt,foot,c,state,keys,pad,traffic)
 else drive(dt,wet,snow,notify,buttons)
 if(state.course)return
 let p=active()
 for(let v of traffic){
  let ds=v.s-p.s
  if(ds>730||ds< -730){
    const reset=v.dir===1&&c.speed<14?-1:1
    setNPC(v,streamSlot(traffic,v,p.s,ds>730?-1:reset,hash(v.i,Math.floor(state.time))))
  }
 }
 planTraffic(traffic,c,foot,state,wet,snow,dt)
 for(const v of traffic){
  const yields=v.yielding
  if(yields)v.offset=damp(v.offset,v.dir*.831,3.4,dt)
  const delta=state.bench?v.v*dt/pf(v.s).g:v.distanceStep
  let gap=v.dir*(c.s-v.s)
  let avoid=gap>0&&gap<6.28&&abs(lane(c.s,v.dir)-c.x)<2.2&&(v.dir===1||cos(c.yaw-pf(c.s).yaw)*c.speed<3)
  if(state.board&&abs(v.s-c.s)<9&&abs(v.x-c.x)<4.9)avoid=true
  if(foot.on&&foot.jump<2.7&&abs(foot.s-v.s)<8&&abs(lane(foot.s,v.dir)-foot.x)<1.73)avoid=true
  for(let t of traffic)if(t!==v&&t.dir===v.dir&&(t.s-v.s)*v.dir>0&&(t.s-v.s)*v.dir<9)avoid=true
  v.jolt=min(5,v.jolt+dt)
  if(v.park>0){
   let xx=lane(v.s,v.dir)+v.offset+v.kx*dt+(v.preImpactX||0)
   v.s+=v.ks*dt+(v.preImpactS||0)
   let q=road(v.s)
   v.offset=clamp(xx-lane(v.s,v.dir),-q.wd*q.g+1-lane(v.s,v.dir)+q.x,q.wd*q.g-1-lane(v.s,v.dir)+q.x)
   v.angle=clamp(v.angle+v.spin*(dt-(v.preImpactT||0)),-.81,.81)
   v.preImpactX=v.preImpactS=v.preImpactT=0
   const forward=(v.ks*cos(q.yaw)+v.kx*sin(q.yaw))*v.dir
   const goal=!avoid&&forward>v.v*.65?v.v*v.dir:0
   v.kx=damp(v.kx,goal*sin(q.yaw),2.4,dt);v.ks=damp(v.ks,goal*cos(q.yaw),1.96,dt);v.spin*=Math.exp(-4*dt)
   v.park=max(0,v.park-dt)
   v.flowV=max(0,forward);v.wait=false
  }else{
   v.spin=v.ks=v.kx=0
   v.angle*=Math.exp(-2*dt)
   if(!yields&&(abs(v.s-c.s)>6||abs(v.x-c.x)>2.45))v.offset*=Math.exp(-1.39*dt)
   v.flowV=state.bench?null:v.plannedV;v.wait=!state.bench&&v.flowV<=.00001
   v.s+=v.dir*delta
  }
  trafficPosition(v)
 }
 if(state.job)advanceJob(dt,state,car,c,traffic,notify)
}
export function pose(dt,wet,mist,snow){
 c.lamps=state.headlights===1||state.headlights===0&&(state.hour>17.8||state.hour<6.75||wet+mist+snow>.56||inTunnel(c.x,c.s)||abs(c.off)<8&&pf(c.s+22).tn)?1:0
 hiker.costume.face.express(state.time);impactFX(dt);tyreEffects(state);car.update(c,dt,state.time)
 if(state.board)boardingPose(car,c,hiker,state)
 else if(foot.on)footPose()
 else seatDriver(car,hiker,state,c)
 if(state.job)jobPose(state,car,c)
 skyVars.carP.value.set(c.x,c.y,-c.s);skyVars.front.value.set(sin(c.yaw),0,-cos(c.yaw))
 skyVars.lamps.value=c.lamps
}
