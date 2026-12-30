import {sin,cos,abs,max,min,clamp,damp,altitude,waterAt} from './route'
import {G,gravity} from './dynamics'

const terrainFloor=(x,s)=>max(altitude(x,s),waterAt(x,s)-.56)
export function floatBody(c,dt,floor,velocity,automatic=false){
 // A wheel can droop before the last patch loses load. Constrain only against
 // penetration. Descending terrain is never a downward magnet.
 const wasFree=c.grounded===false
 const last=c.up||0
 const projected=gravity(c.y,last,dt)
 const free=projected>floor&&(wasFree||abs(c.speed)>4.5)&&!automatic&&!c.crash
 const gap=max(0,projected-floor)
 if(free){
  c.y=projected;c.up=last-G*dt
  c.grounded=!wasFree&&gap<.072
  c.air=gap
  if(!c.grounded){
   c.airTime=(c.airTime||0)+dt;c.airPeak=max(c.airPeak||0,gap)
  }
  return 0
 }
 const closing=wasFree?max(0,velocity-last+G*dt):0
 if(wasFree){
  c.lastLanding={fall:closing,high:c.airPeak,time:c.airTime}
  c.airTime=c.airPeak=0
 }
 c.y=floor;c.grounded=true;c.up=velocity;c.air=0
 return closing
}
export function chassis(c,dt,state,sport,rough){
 const ax=sin(c.yaw),az=cos(c.yaw),length=1.46,width=sport?.973:.983
 const base=state.course?.floor||terrainFloor
 const sy=base(c.x,c.s)
 const X=c.x+ax*length,Z=c.s+az*length,U=c.x-ax*length,V=c.s-az*length
 const hx=az*width,hz=-ax*width
 const fl=base(X-hx,Z-hz),fr=base(X+hx,Z+hz),rl=base(U-hx,V-hz),rr=base(U+hx,V+hz)
 const dz=(fl+fr-rl-rr)/4/length,dr=(fr+rr-fl-rl)/4/width
 const ground=rough>.22?max(sy-.117,(fl+fr+rl+rr)*.25):sy
 const pitch=clamp(Math.atan(dz),-.674,.674),roll=clamp(Math.atan(dr),-.56,.56)
 const rise=clamp(c.speed*sin(pitch)+c.lateral*sin(roll),-19,19)
 const touch=floatBody(c,dt,ground,rise,state.auto)
 if(touch>.3){
  const k=clamp((touch-.3)/11)
  c.dy-=min(2.51,touch*.28);c.dp+=clamp((pitch-c.pitch)*touch,-1.4,1.4)
  c.dr+=clamp((roll-c.roll)*touch,-1.4,1.4)
  c.speed*=1-.154*k*k
  if(k>.14){
   c.shockTime=0;c.shake=max(c.shake,k*.84);c.shockZ=-k*.32;c.shockX=0
   c.contact={kind:'earth',time:state.time,side:0,slip:0,strength:k*.65}
   state.hit=max(state.hit,k*.65)
  }
 }
 if(c.grounded){
  c.pitch=damp(c.pitch,pitch,16,dt)
  c.roll=damp(c.roll,roll,15,dt)
 }else{
  const velocityAngle=Math.atan2(c.up,max(1,abs(c.speed)))*Math.sign(c.speed)
  c.pitch=damp(c.pitch,clamp(velocityAngle,-.56,.54),1.24,dt)
  c.roll=damp(c.roll,0,.49,dt)
 }
 const l=length*sin(c.pitch),w=width*sin(c.roll)
 const dh=[fl-l+w,fr-l-w,rl+l+w,rr+l-w]
 for(let i=0;i<4;i++)c.wheelY[i]=damp(c.wheelY[i]||0,clamp(dh[i]-c.y,sport?-.098:-.182,sport?.087:.137),39,dt)
 c.depth=state.course?0:max(0,waterAt(c.x,c.s)-altitude(c.x,c.s))
}
