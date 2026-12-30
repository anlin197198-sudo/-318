import * as T from 'three'
import {scene} from './scene'
import {cos,sin,abs,max,min,clamp,smooth,lerp,altitude,waterAt,pf} from './route'
import {collision} from './obstacles'
import {arm,leg,sample,space,vec,rot} from './rig'
import {resetControls,gripPose} from './handling'
import {handle} from './cabin'
import {doorSound,transferStep} from './sound'

const END=3.62,rate=1.1
const opening=[[0,0],[.34,0],[.434,.04],[.939,1],[1.065,.986],[1.29,1],[2.64,1],[2.78,.941],[3.093,.022],[3.122,0],[3.155,.009],[3.214,0],[END,0]]
// Timings for getting out: a deliberate reach to unlatch, weight on the planted
// foot before standing up, then a quick, firm swing from outside.
const exitTiming=[[0,0],[.246,.23],[.483,.413],[.801,.926],[1.076,1.125],
 [1.383,1.39],[1.688,1.691],[1.923,1.856],[2.247,2.302],[2.431,2.496],
 [2.793,2.764],[3.175,3.112],[3.416,3.41],[END,END]]
function makeTracks(p){
 const g=p.sport,z=p.handle+.224,h=p.hip,a=p.seatZ,s=p.seatX,sill=p.base
 // Hip righting, ducking through the aperture, rotation against the seat, then weight transfer.
 // Coordinates are lateral distance toward the active door, height, rearward distance,
 // heading, spine flexion, upper-body counter rotation and head pitch.
 const hip=[
 [0,1.565,.918,z,-.97,-.085,0,.082],
 [.19,1.575,.914,z,-1.01,-.147,-.036,-.014],
 [.387,1.59,g?.839:.903,z+.012,-.995,g?-.553:-.24,-.061,-.094],
 [.681,1.795,g?.838:.89,z+.166,-.751,g?-.51:-.22,-.102,-.044],
 [.935,1.924,.893,z+.064,-.48,-.238,-.178,-.061],
 [1.136,1.803,.914,z-.089,-.321,-.211,-.192,-.025],
 [1.335,1.558,.89,a+.143,-.22,-.26,-.092,-.041],
 [1.558,1.406,g?.825:.867,a+.064,-.091,g?-.607:-.344,-.239,.041],
 [1.815,1.222,g?.708:.893,a-.053,.339,g?-.916:-.587,-.542,.023],
 [2.009,.986,g?.592:.992,a-.099,.687,g?-.913:-.741,-.441,.054],
 [2.223,.743,h+.03,a-.056,.696,g?-.698:-.481,-.119,.099],
 [2.429,s+.094,h-.017,a-.015,.385,-.306,.079,.078],
 [2.637,s+.042,h,a-.01,.129,.033,.109,-.032],
 [2.778,s+.047,h-.008,a,.082,.062,.083,-.047],
 [3.004,s+.021,h,a,.038,.068,.093,-.053],
 [3.17,s,h-.01,a,0,.086,.033,-.068],
 [3.41,s,h+.003,a,0,.076,.006,-.067],
 [END,s,h,a,0,.094,0,-.079]]
 // Far leg enters first and lands beyond the sill; the near leg pivots in afterwards.
 const outer=[
 [0,1.687,.108,z-.061,-.925,0],
 [.39,1.687,.108,z-.061,-.925,0],
 [.61,1.909,.193,z+.141,-.715,-.086],
 [.79,2.019,.11,z+.128,-.554,0],
 [1.041,2.019,.11,z+.128,-.554,0],
 [1.28,1.771,.171,z+.029,-.236,-.109],
 [1.537,1.492,.11,a-.079,-.15,0],
 [1.801,1.492,.11,a-.079,-.15,0],
 [g?1.982:1.87,1.48,.109,a-.096,.012,0],
 [g?2.058:1.992,1.445,g?.129:.307,a-.151,.36,-.18],
 [2.16,1.354,g?.219:.508,a-.224,.778,-.237],
 [2.299,1.196,sill+.159,a-.332,.734,-.081],
 [2.459,.923,sill+.231,a-.404,.466,.08],
 [2.617,s+.198,p.floor+.179,p.pedal+.187,.177,.216],
 [2.801,s+.106,p.floor+.106,p.pedal+.078,.083,.222],
 [END,s+.106,p.floor+.106,p.pedal+.078,.083,.222]]
 const inner=[
 [0,1.481,.108,z+.103,-.886,0],
 [.573,1.481,.108,z+.103,-.886,0],
 [.819,1.627,.19,z+.216,-.684,-.151],
 [.999,1.739,.119,z+.147,-.483,-.016],
 [1.19,1.669,.109,z+.056,-.483,0],
 [1.325,1.442,.224,a-.086,-.489,-.151],
 [1.513,1.178,sill+.134,a-.354,-.512,-.037],
 [1.621,.979,sill+.183,a-.459,-.392,.044],
 [1.707,.808,sill+.129,a-.512,-.238,.066],
 [1.809,.711,p.floor+.111,a-.554,-.12,.022],
 [2.108,.711,p.floor+.111,a-.554,-.12,.022],
 [2.242,s-.012,p.floor+.163,p.pedal+.184,-.123,.165],
 [2.401,s-.111,p.floor+.109,p.pedal+.088,-.088,.206],
 [END,s-.111,p.floor+.109,p.pedal+.088,-.088,.206]]
 return {hip,outer,inner}
}
const tracks=[]
function ground(frame,x,z){
 if(!frame)return -.022
 const v=vec(x,0,z).applyMatrix4(frame.world)
 return (max(altitude(v.x,-v.z),waterAt(v.x,-v.z)-1.26)-v.y)/frame.vertical
}
function setParent(h,parent){
 if(h.man.parent!==parent)parent.add(h.man)
 h.man.position.set(0,0,0);h.man.rotation.set(0,0,0)
}
export function pedestrian(h){
 setParent(h,scene)
 const {hips,pack}=h.joints
 hips.position.z=0;pack.position.z=.165;pack.scale.set(1,1,1)
 for(const m of ['l','r']){
  if(h.joints[m+'fingers'])h.joints[m+'fingers'].rotation.x=.17
  if(h.joints[m+'hand'])h.joints[m+'hand'].rotation.set(.025,0,0)
 }
 h.shade.visible=true
}
// Each hand follows the rim before it lifts and feeds a new section through.
// Offset the two re-grips so at least one hand keeps contact at all angles.
const wheelPoint=(p,d,control)=>{
 const {turn,lift}=gripPose(d,control)
 const rad=(p.sport?.154:.176)+lift*.013
 const x=rad*(d*cos(turn)+.185*sin(turn)),y=rad*(.185*cos(turn)-d*sin(turn))
 return {at:vec(-p.seatX+x,p.wheel+y*.9376,p.reach+.012-y*.348+lift*.061),grip:1-lift*.8}
}
function seatedPose(car,h,t,d,frame,time,steer,driver=1,control=null){
 const j=h.joints,p=car.cab.spec,g=p.sport
 const s=g?1:0
 const keys=tracks[s]||(tracks[s]=makeTracks(p))
 const door=sample(opening,t)[0]*p.angle
 car.cab.doors[d].rotation.y=d*door
 setParent(h,car.body)
 h.man.visible=true;h.ripple.visible=false
 const [lat,y,z,direction,lean,twist,nod]=sample(keys.hip,t)
 const fully=smooth(3.15,3.6,t),outside=1-smooth(1.63,2.21,t)
 const crossing=d===1?driver:0
 const offset=-2*p.seatX*crossing
 const terrain=ground(frame,d*lat,z)*outside
 const breath=sin(time*2.74)*.0036
 const shift=sin(crossing*Math.PI)
 const pulling=smooth(2.26,2.63,t)*(1-smooth(2.79,3.139,t))
 const tug=smooth(.537,.822,t)*(1-smooth(.86,1.126,t))
 const exiting=frame&&!frame.enter
 const lookOut=exiting?smooth(1.296,2.236,t)*(1-smooth(3.097,3.589,t)):0
 const stepping=exiting?smooth(1.19,1.642,t)*(1-smooth(1.71,2.021,t)):0
 const settle=exiting?0:smooth(2.068,2.307,t)*(1-smooth(2.312,2.512,t))
 const follow=sin(Math.PI*smooth(.054,1.52,t))
 const tilt=d*(.094*sin(smooth(.47,2.49,t)*Math.PI)-.298*pulling-.046*stepping)
 j.hips.position.set(d*(lat+pulling*.103)+offset,y+terrain+.094*shift-.023*tug-.023*stepping-.018*settle,z-.087*pulling-.097*tug)
 j.hips.quaternion.copy(rot(0,-d*direction,0))
 j.chest.position.set(0,.06+breath,0)
 j.chest.quaternion.copy(rot(lean+breath-(g?.598:.548)*shift-.078*stepping-(g?.49:.373)*pulling-.26*tug,-d*(twist-.269*pulling),tilt))
 j.head.quaternion.copy(rot(nod+breath+.094*shift+.211*pulling-.097*stepping-.094*follow+.085*lookOut,-d*(.189*sin(t*2.08)*(1-fully)+.517*lookOut-.114*follow)-.19*steer+.024*sin(time*1.34),-tilt*.52-.055*d*lookOut))
 const bag=1-smooth(1.64,2.35,t)
 j.pack.position.set(0,.351+.006*sin(t*6)*bag,.083+.082*bag)
 j.pack.rotation.set(-.012-.068*sin(t*4.4)*bag,0,tilt*.55)
 j.pack.scale.set(1,.94+.06*bag,.19+.81*bag)
 h.shade.visible=outside>.22
 h.shade.position.set(d*lat,terrain+.021,z);h.shade.material.opacity=.71*outside
 h.shade.rotation.set(-Math.PI/2,0,0)
 for(const u of [-1,1]){
  const side=d*u,outer=u>0,name=side<0?'l':'r'
  const [x,y,z,a,pitch]=sample(outer?keys.outer:keys.inner,t)
  const contact=1-smooth(outer?(g?1.99:1.873):1.325,outer?2.216:1.547,t)
  const footSlide=d>0?smooth(outer?.19:0,outer?1:.81,crossing):0
  const legLift=sin(Math.PI*footSlide)
  const toe=vec(d*x-2*p.seatX*footSlide,y+ground(frame,d*x,z)*contact+.249*legLift,z+.152*legLift)
  const az=-d*a
  // The outboard boot briefly reaches hip height in the GT. Lift the
  // knee pole there to keep the leg from flipping across its own axis.
  const tuck=smooth(1.75,2.33,t)*(1-smooth(2.62,2.91,t))
  const knee=vec(-sin(az)+side*.139,.116+(g?.96:.56)*(outer?tuck:.77*smooth(1.24,1.55,t)), -cos(az))
  leg(h,name,toe,knee,rot(pitch,az,0))
  const shoulder=space(h.man,j[name+'arm']).point
  const armTarget=shoulder.clone().add(vec(side*.062,-.664,-.106))
  const {at:wheel,grip:holding}=wheelPoint(p,side,control)
  if(d===1){
   // Brace on the passenger cushion, then slide one foot at a time and
   // reach for the real steering wheel on the left.
   const brace=vec(p.seatX+offset+side*.277,p.hip+.133+.13*shift,p.seatZ-.218)
   wheel.lerp(brace,1-smooth(.41,1,crossing))
  }
  let grip=0
  if(!frame&&t===END){
   armTarget.copy(wheel);grip=holding
  }else if(outer){
   const grasp=smooth(.026,.326,t)*(1-smooth(g?.71:.8,g?.904:1.052,t))
   const inward=smooth(2.319,2.663,t)*(1-smooth(3.149,3.489,t))
   const reach=handle(p,d,door),shut=handle(p,d,door,true)
   const rail=sample([
    [0,1.73,1,.01],[.71,1.94,p.grip,.04],[1.085,1.884,p.grip+.097,p.end-.573],
    [1.331,1.824,p.grip-.076,p.end-.432],[1.736,1.583,p.grip-.134,p.end-.496],
    [2.011,1.41,p.inside-.055,p.seatZ-.27],[2.356,1.154,p.inside-.006,p.seatZ-.521],
    [2.719,1.02,p.inside,p.pull],[3.071,.86,p.inside+.04,p.pull],[END,.66,p.wheel,p.reach]],t)
   const intent=vec(d*rail[0],rail[1],rail[2])
   armTarget.lerp(intent,smooth(.23,.63,t)).lerp(reach,grasp).lerp(shut,inward).lerp(wheel,smooth(3.146,3.528,t))
   grip=max(grasp,inward,fully)
  }else{
   const bracing=sample([[0,1.26,.89,p.end+.16],[.591,1.427,.975,p.end+.211],[1.169,1.375,p.grip-.19,p.end-.165],
    [1.374,1.094,p.belt-.128,p.seatZ-.365],[1.657,.79,p.belt-.036,p.seatZ-.533],
    [2.025,.57,p.wheel+.035,p.reach+.067],[2.274,.37,p.wheel,p.reach],[END,.36,p.wheel,p.reach]],t)
   armTarget.lerp(vec(bracing[0]*d,bracing[1],bracing[2]),smooth(.123,1.32,t)).lerp(wheel,smooth(1.741,2.274,t))
   if(d<0){
    // The inboard hand bears weight on the rim while the outer boot lifts.
    const az=lerp(Math.PI-.34,.237,smooth(1.954,2.317,t))
    const radius=g?.158:.182
    const brace=vec(-p.seatX+cos(az)*radius,p.wheel+.9376*sin(az)*radius,p.reach-.348*sin(az)*radius+.008)
    armTarget.lerp(brace,smooth(1.355,1.68,t)*(1-smooth(2.312,2.473,t)))
   }
   grip=smooth(1.24,1.69,t)
  }
  if(!outer)armTarget.x-=d*stepping*.047
  const pole=vec(side*(.395+.14*outside),-.67,.719).applyQuaternion(j.hips.quaternion)
  arm(h,name,armTarget,pole,grip)
 }
}
export function seatDriver(car,h,state,c){
 seatedPose(car,h,END,-1,null,state.time,c.steer,1,c)
}

// Find a short, collision-checked path around rather than through the parked vehicle.
function local(c,x,s){
 const dx=x-c.x,ds=s-c.s
 return [cos(c.yaw)*dx-sin(c.yaw)*ds,-sin(c.yaw)*dx-cos(c.yaw)*ds]
}
export function onGround(c,x,z){
 return {x:c.x+x*cos(c.yaw)-z*sin(c.yaw),s:c.s-x*sin(c.yaw)-z*cos(c.yaw)}
}
function nearTraffic(t,x,s){
 return t.some(v=>{
  if(!v.m.visible||abs(s-v.s)>5)return false
  const a=pf(v.s).yaw+v.angle,dx=x-v.x,dz=s-v.s
  return abs(dx*cos(a)-dz*sin(a))<1.39&&abs(dx*sin(a)+dz*cos(a))<(v.i%5===0?3.6:2.86)
 })
}
function clear(c,traffic,x,z,r=.291){
 const u=onGround(c,x,z)
 return !collision(u.x,u.s,r)&&!nearTraffic(traffic,u.x,u.s)
}
function clearDoor(p,d,c,traffic){
 const len=p.end-p.hinge
 for(let j=0;j<=8;j++){
  const a=j/8*p.angle
  for(let i=1;i<=6;i++){
   const x=d*(p.skin+sin(a)*len*i/6),z=p.hinge+cos(a)*len*i/6
   if(!clear(c,traffic,x,z,.129))return false
  }
 }
 for(let [x,z] of [[1.565,p.handle+.224],[1.937,p.handle+.275],[1.502,p.seatZ],[1.767,p.end+.142]]){
  if(!clear(c,traffic,d*x,z))return false
  const u=onGround(c,d*x,z),g=max(altitude(u.x,u.s),waterAt(u.x,u.s)-1.26)
  if(g-c.y>1.18||g-c.y< -1.8)return false
 }
 return true
}
function approach(c,f,traffic,d,p){
 const start=local(c,f.x,f.s),goal=[d*1.565,p.handle+.224]
 const route=[start,goal]
 for(const x of [d*1.55,-d*1.55,d*2.05,-d*2.05])for(const z of [-2.95,3.12,0])route.push([x,z])
 const open=(a,b)=>{
  const n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.152)
  for(let i=1;i<=n;i++){
   const x=lerp(a[0],b[0],i/n),z=lerp(a[1],b[1],i/n)
   if(abs(x)<1.275&&abs(z)<2.692||!clear(c,traffic,x,z,.247))return false
  }
  return true
 }
 const dist=route.map(()=>Infinity),prev=[],visited=new Set()
 dist[0]=0
 for(let i=0;i<route.length;i++){
  let best=-1
  for(let j=0;j<route.length;j++)if(!visited.has(j)&&(best<0||dist[j]<dist[best]))best=j
  if(best===1||best<0||dist[best]===Infinity)break
  visited.add(best)
  const a=route[best]
  for(let k=1;k<route.length;k++){
   if(k===best||visited.has(k))continue
   const b=route[k],sum=dist[best]+Math.hypot(a[0]-b[0],a[1]-b[1])
   if(sum>=dist[k]||!open(a,b))continue
   dist[k]=sum;prev[k]=best
  }
 }
 if(!isFinite(dist[1]))return null
 const nodes=[]
 for(let i=1;i!==undefined;i=prev[i])nodes.unshift({u:dist[i],...onGround(c,...route[i])})
 return {nodes,length:dist[1]}
}
const nearestAngle=(from,to)=>from+Math.atan2(sin(to-from),cos(to-from))
export function rideGuest(car,h,t){
 seatedPose(car,h,END,1,null,t,0,0)
 const p=car.cab.spec
 for(const d of [-1,1]){
  const n=d<0?'l':'r'
  arm(h,n,vec(p.seatX+d*.141,p.hip+.114,p.seatZ-.372),vec(d*.42,-.76,.5),.23)
 }
 h.joints.head.rotation.y=.16+.228*sin(t*.63)
}
export function beginRide(car,c,h,f,state,traffic,passenger=false){
 if(state.board)return ''
 if(!f.on&&Math.hypot(c.speed,c.lateral)>1.2)return '先按空格停稳车辆，再按 F 下车'
 if(f.on&&Math.hypot(c.x-f.x,c.s-f.s)>(passenger?7.8:4.6))return '靠近车门按 F 上车，或按 E 召车'
 if(f.on&&!f.grounded)return '落地后再上车'
 let d,path
 const p=car.cab.spec
 for(const side of passenger?[1]:[-1,1]){
  if(!clearDoor(p,side,c,traffic))continue
  const way=f.on?approach(c,f,traffic,side,p):null
  if(f.on&&!way)continue
  d=side;path=way;break
 }
 if(!d)return f.on?'车门旁通道太窄，换个位置或按 R 复位':'两侧空间不足，移车后再开门'
 resetControls(c)
 c.speed=c.lateral=c.spin=c.drift=c.steer=c.brake=c.bump=0
 state.auto=state.run=state.crouch=false
 car.update(c,0,state.time);car.body.updateWorldMatrix(true,false)
 const walk=path?min(4.5,max(.521,.24+path.length/2.89)):.42
 const slide=d>0&&!passenger?.74:0
 const total=END/rate+walk+slide
 const m=car.body.matrixWorld.clone()
 const point=vec(d*1.565,0,p.handle+.224).applyMatrix4(m)
 const dest={x:point.x,s:-point.z,yaw:c.yaw}
 state.board={passenger,enter:f.on,elapsed:0,from:{...f},time:f.on?0:END,side:d,path,walk,slide,total,world:m,
  vertical:max(.72,m.elements[5]),dest,stage:'',latch:0,driver:f.on?0:1,preview:{...f,feet:{},approach:true,load:0,gaze:0,jog:0,vy:0},cam:null}
 car.closeDoors()
 return ''
}
function along(path,distance){
 let n=path.nodes,j=1
 while(j<n.length-1&&distance>n[j].u)j++
 const a=n[j-1],b=n[j],t=clamp((distance-a.u)/max(.00001,b.u-a.u))
 return {x:lerp(a.x,b.x,t),s:lerp(a.s,b.s,t)}
}
function approachPose(r,h,c,clock){
 pedestrian(h)
 const f=r.preview,face=c.yaw-.97*r.side
 const v=clamp(clock/r.walk),from=r.from
 if(r.enter){
  const path=r.path,len=path.length
  const ease=min(.32,.13/r.walk)
  const a=v<ease?v*v/(2*ease):v>1-ease?1-ease-(1-v)**2/(2*ease):v-ease/2
  const dst=len*a/(1-ease),p=along(path,dst),before=along(path,max(0,dst-.27)),after=along(path,min(len,dst+.27))
  f.x=p.x;f.s=p.s
  const heading=len<.275?face:Math.atan2(after.x-before.x,after.s-before.s)
  const mid=lerp(from.yaw,nearestAngle(from.yaw,heading),smooth(0,min(.41,.28/r.walk),v))
  f.yaw=len<.275?lerp(from.yaw,nearestAngle(from.yaw,face),smooth(0,1,v)):lerp(mid,nearestAngle(mid,face),smooth(1-min(.73,.37/r.walk),1,v))
  f.amp=lerp(from.amp,clamp(len/.48),smooth(0,.22,v))*(1-smooth(.68,1,v))
  f.step=from.step+dst*3.54;f.bend=from.bend*(1-smooth(0,.4,v))
 }else{
  f.x=r.dest.x;f.s=r.dest.s
  f.yaw=lerp(face,c.yaw,smooth(0,1,v));f.step=v*3.14
  f.amp=.175*sin(Math.PI*v);f.bend=0;f.step=-Math.PI*(1-v)
 }
 f.y=max(altitude(f.x,f.s),waterAt(f.x,f.s)-1.26)
 f.gait=r.enter?(from.gait||0)+clock:clock-r.walk
 f.pace=r.enter?from.pace*(1-smooth(0,.47,v)):0
 f.swimming=f.lean=f.slope=f.vault=f.land=f.depth=f.jump=0
 h.man.position.set(f.x,f.y,-f.s);h.man.rotation.set(0,-f.yaw,0)
 h.pose(f.step,f.amp,false,f)
}
export function boardingPose(car,c,h,state){
 const r=state.board
 const walkTime=r.enter?r.elapsed:r.elapsed-r.total+r.walk
 if(r.enter?walkTime<r.walk:walkTime>0){
  car.closeDoors()
  // Blend the last step into the stance at the handle. The walk rig lives
  // in scene space while the door pose is relative to the sprung body.
  const remaining=r.enter?r.walk-walkTime:walkTime
  const alpha=1-smooth(0,min(.206,r.walk*.87),remaining)
  if(alpha>0&&!r.contact){
   seatedPose(car,h,0,r.side,r,state.time,0,0)
   r.contact=Object.entries(h.joints).map(([k,v])=>[k,v.position.clone(),v.quaternion.clone()])
  }
  approachPose(r,h,c,walkTime)
  if(alpha>0){
   car.body.updateWorldMatrix(true,false);h.man.updateWorldMatrix(true,false)
   const m=h.man.matrixWorld.clone().invert().multiply(car.body.matrixWorld)
   const parent=new T.Quaternion().setFromRotationMatrix(m)
   for(const [k,p,q] of r.contact){
    const root=k==='hips'
    h.joints[k].position.lerp(root?p.clone().applyMatrix4(m):p,alpha)
    h.joints[k].quaternion.slerp(root?q.clone().premultiply(parent):q,alpha)
   }
  }
 }else seatedPose(car,h,r.time,r.side,r,state.time,0,r.driver)
}
// Only the simulation clock advances the transfer. Pausing, hiding or taking a
// screenshot never advances animation, sound triggers or the save checkpoint.
export function stepRide(dt,car,c,h,state,finish){
 const r=state.board
 r.elapsed=min(r.total,r.elapsed+dt)
 const u=r.enter?r.elapsed-r.walk:r.total-r.elapsed-r.walk
 const prev=r.time
 const phase=clamp(u*rate,0,END)
 r.time=r.enter?phase:sample(exitTiming,phase)[0]
 r.driver=r.passenger?0:r.slide?smooth(END/rate,END/rate+r.slide,u):1
 const t=r.time
 const sideShift=r.side===1&&u>END/rate
 r.stage=sideShift?(r.enter?'移到驾驶位':'挪向右侧车门'):u<0?r.enter?'走向车门':'站稳':t<.35?r.enter?'拉动把手':'松开把手':t<1.06?r.enter?'拉开车门':'推上车门':t<2.63?r.enter?'坐进驾驶室':'迈出驾驶室':t<3.14?r.enter?'拉上车门':'推开车门':r.enter?'握住方向盘':'解开门锁'
 if(r.enter?prev<.356&&t>=.356:prev>3.096&&t<=3.096)doorSound(false,r.side,car.sport)
 if(r.enter?prev<3.11&&t>=3.11:prev>.365&&t<=.365){
  doorSound(true,r.side,car.sport);c.dr+=r.side*.29;c.dy-=.097
 }
 if((prev<2.34&&t>=2.34)||(prev>1.88&&t<=1.88)){
  c.dr+=r.side*(r.enter?.41:-.32);c.dy+=r.enter?-.35:.21
 }
 // Foot contacts are keyed to the boot tracks, even during slow frames.
 for(const mark of r.enter?[.791,1.092,1.534,1.815,2.774]:[car.sport?1.981:1.871,1.153,.836,.411]){
  if((r.enter?prev<mark&&t>=mark:prev>mark&&t<=mark))transferStep(r.dest,r.enter&&mark>1.78)
 }
 if(r.elapsed>=r.total)finish(r)
}
