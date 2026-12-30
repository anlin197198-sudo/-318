// Lane traffic. Prefer an achievable approach speed long before a queue.
// Plan every car against the same instant before changing any positions.
import {road,pf,abs,cos,sin,min,max,clamp,exposure} from './route'
import {G,adhesion,force,velocityStep} from './dynamics'
const halfLength=n=>n.i%5===0?3.16:n.i%3===1?2.37:2.21
const speed=n=>n.wait?0:n.flowV??n.v
export function movingSpeed(n){
 if(n.park<=0)return speed(n)
 const a=pf(n.s).yaw
 return max(0,n.dir*(n.kx*sin(a)+n.ks*cos(a)))
}
// With positive sight distance d, reserve the stopping-distance difference
// plus one time headway. The actual force budget is separately grip-limited.
export function approachSpeed(d,leadSpeed,brake,headway){
 const r=brake*headway
 return max(0,Math.sqrt(r*r+leadSpeed**2+2*brake*max(0,d))-r)
}
const level=(s,dir)=>{const p=road(s);return p.x+p.g*dir*(2.52+(p.wd-5.45)*.255)}
function watchLane(n,fleet,c,foot,state,wet,snow,dt){
 const roadAt=pf(n.s),dir=n.dir,heavy=n.i%5===0,van=n.i%3===1
 const incline=Math.atan(roadAt.dh/roadAt.g)*dir
 const factor=exposure(n.x,n.s)
 const mu=adhesion(wet*factor,snow*factor)*(heavy?.90:van?.94:1)
 const grip=clamp(Math.sqrt(mu/.912),.44,1)
 const v=n.flowV??n.v,body=halfLength(n)
 const distanceRate=Math.hypot(roadAt.g,roadAt.dh)
 const b=clamp((mu*cos(incline)+sin(incline))*G*.68,.88,heavy?2.72:3.8)
 const headway=heavy?1.31:1.0
 const bend=max(abs(roadAt.curve),abs(pf(n.s+dir*min(24,v)).curve))
 let target=min(n.v*(.6+.4*grip),Math.sqrt(4.65*grip/(.00018+bend)))
 if(n.yielding&&dir>0)target*=.68
 // Adjacent, same-direction traffic may merge when coming out of a pullout.
 let space=Infinity
 for(const other of fleet){
  const ahead=(other.s-n.s)*dir
  if(other===n||dir!==other.dir||ahead<=0||ahead>=108||abs(n.offset-other.offset)>2.1)continue
  const clear=ahead*distanceRate-body-halfLength(other)
  target=min(target,approachSpeed(clear-1.66,movingSpeed(other),b,headway))
  space=min(space,clear-.12)
 }
 const ahead=(c.s-n.s)*dir
 if(ahead>0&&ahead<115&&abs(c.y-pf(c.s).h)<2.54){
  const a=c.yaw-pf(c.s).yaw,aim=cos(a)*dir
  const width=1.05+abs(sin(a))*1.44
  const delta=abs(level(c.s,dir)+n.offset-c.x)/pf(c.s).g
  const opening=!!(state.board||state.job?.lock)
  if(delta<(opening?3.54:width+1.02)){
   const clear=ahead*distanceRate-body-(1.01+1.36*abs(aim))
   const lead=foot.on||opening?0:max(0,c.speed*aim)
   target=min(target,approachSpeed(clear-(opening?3.3:1.74),lead,b,headway))
   if(opening||foot.on)space=min(space,clear-.09)
  }
 }
 const trail=(foot.s-n.s)*dir
 if(foot.on&&trail>0&&trail<101&&abs(foot.y-pf(foot.s).h)<2.62&&abs(level(foot.s,dir)+n.offset-foot.x)/pf(foot.s).g<1.86){
  const clear=trail*distanceRate-body-.48
  target=min(target,approachSpeed(clear-2.14,0,b,1.15))
  // A player can step directly into a vehicle's swept path. Keep the
  // pedestrian protected when there was no distance left to brake.
  space=min(space,clear-.29)
 }
 if(target<.11)target=0
 const curb=heavy?3300:van?120:0
 const free=force(v,0,mu,incline,false,0,curb)
 const request=clamp((target-v)*(v>target?2.67:.97)-free,-G*1.12,heavy?1.94:van?2.37:2.93)
 const acc=force(v,request,mu,incline,false,0,curb)
 // Retain a small final brake request until the last fraction of a step.
 // Snapping from a crawl to zero can otherwise exceed the tyre budget.
 const braking=target===0&&v>0?force(v,Math.min(request,-.92-G*max(0,-sin(incline))),mu,incline,false,0,curb):acc
 let motion=target===0&&v===0?0:max(0,velocityStep(v,braking,dt,v>target))
 let delta=(v+motion)*.5*dt
 if(delta>space){delta=max(0,space);motion=0}
 n.plannedV=motion;n.stopLamp=motion<v-.37*dt||motion<.15&&target<.15
 n.distanceStep=delta/distanceRate
}
export function planTraffic(fleet,c,foot,state,wet,snow,dt){
 if(state.bench)return
 for(const n of fleet){
  const ahead=n.s-c.s
  n.yielding=!foot.on&&state.time-state.hornAt<1.4&&ahead>0&&ahead<48&&n.park<=0
  if(n.park<=0)watchLane(n,fleet,c,foot,state,wet,snow,dt)
  else n.stopLamp=true
 }
}
// Select an off-camera slot with room to its neighbours when streaming the road.
export function streamSlot(fleet,n,s,sign,jitter){
 let best=-1,slot=s+sign*(530+jitter*155)
 for(let k=0;k<9;k++){
  const trial=s+sign*(497+216*((jitter+k*.38196601125)%1))
  let gap=Infinity
  for(const v of fleet)if(v!==n&&v.dir===n.dir)gap=min(gap,abs(trial-v.s))
  if(gap>best){slot=trial;best=gap}
  if(gap>=34)break
 }
 return slot
}
