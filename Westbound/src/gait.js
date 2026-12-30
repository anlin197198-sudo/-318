import {sin,cos,PI,TAU,max,min,clamp,lerp,smooth,damp,altitude,abs} from './route'
import {vec,rot,leg} from './rig'

// A stance is keyed by a full stride. Each boot keeps its own contact point
// in the world until the toe leaves the surface.
export function advanceGait(f,dt,state){
 const speed=f.speed
 const rate=min(14.95,3.65*speed/(1+speed*.111))
 f.cadence=rate
 const walk=smooth(1.76,3.36,speed)
 f.step+=dt*(f.swim?3.85+.56*speed:rate)
 f.load=damp(f.load||0,f.grounded?0:1,f.grounded?21:12,dt)
 f.jog=damp(f.jog||0,walk,8.1,dt)
 f.gaze=damp(f.gaze||0,clamp(Math.atan2(sin(state.walkView-f.yaw),cos(state.walkView-f.yaw)),-.71,.71),6,dt)
 f.twist=damp(f.twist||0,clamp(f.turn||0,-1,1),8,dt)
}
function support(f,d,preview){
 const v=f.speed||0,running=f.pace,amp=f.amp,t=f.step/TAU+(d>0?.5:0)
 const number=Math.floor(t),cycle=t-number
 const length=clamp(TAU*v/max(.01,f.cadence||10),1.27,3.75)
 const slow=1-smooth(1.66,3.14,v)
 const width=preview?.36:clamp((.77+.069*running-.146*f.bend)/length,.224,.56)
 const reach=preview?.348:length*width*.5
 const u=cycle/width,s=clamp((cycle-width)/(1-width))
 // Toe-off lags the hip. The knee lifts first, followed by a forward heel strike.
 const stride=u<1?1-2*u:-cos(PI*s)-.256*sin(TAU*s)
 const height=(.13+.111*(1-slow)+running*.116)*Math.pow(max(0,sin(PI*s)),1.37)*(1+.38*cos(PI*s))
 const toe=u<1?.155*(1-smooth(0,.22,u))-.314*smooth(.76,1,u):-.315*(1-s)+.155*s-(.35+.38*running)*sin(PI*s)
 const base=d*(.105+.048*f.bend)
 let x=base+.042*d*sin(PI*s)*amp+.011*sin(t*TAU),z=-reach*stride*amp+d*(.065+.016*sin(f.gait*.84))*(1-amp)
 const a=sin(f.yaw),b=cos(f.yaw)
 const wx=f.x+x*b-z*a,ws=f.s-x*a-z*b
 let level=0,roll=0
 if(!preview&&f.grounded&&f.depth<.1){
  f.feet=f.feet||{}
  if(u<=1&&amp>.4){
   let anchor=f.feet[d]
   if(!anchor||anchor.stride!==number)f.feet[d]=anchor={stride:number,x:wx,s:ws,yaw:f.yaw}
   const dx=anchor.x-f.x,ds=anchor.s-f.s
   const lock=smooth(.29,.79,amp)*(1-smooth(.84,1,u))*(1-smooth(.18,.62,abs(f.yaw-anchor.yaw)))
   x=lerp(x,clamp(dx*b-ds*a,base-.137,base+.137),lock)
   z=lerp(z,clamp(-dx*a-ds*b,-.424,.424),lock)
  }else delete f.feet[d]
  const X=f.x+b*x-a*z,S=f.s-a*x-b*z
  const near=altitude(X,S),front=altitude(X+.13*a,S+.13*b),back=altitude(X-.11*a,S-.11*b)
  level=clamp(near-f.y,-.17,.205)
  roll=clamp(Math.atan2(front-back,.24),-.43,.46)
 }
 return {x,z,y:.108+level+amp*(height+max(-toe,0)*.103+max(toe,0)*.058),
  angle:toe*amp+roll,plant:cycle<width,phase:cycle,swing:stride}
}
export function walkPose(h,f){
 const j=h.joints,t=f.gait,amp=f.amp,pace=f.pace,air=f.load||0,lean=f.lean||0
 const bend=f.bend,shift=1-amp,breath=sin(t*2.42+.39),jog=f.jog||0,preview=!!f.approach
 const phase=f.step+.46
 const sway=sin(phase)*amp,land=f.land||0
 const feet=[support(f,-1,preview),support(f,1,preview)]
 const resting=.59*sin(t*.87)+.31*cos(t*1.19)
 const bias=shift*resting
 let pelvis=.9185+.003*breath-.291*bend-.139*land+.037*shift*abs(resting)
 pelvis+=amp*(-.025-.033*jog+(.031+.048*pace)*cos(2*phase))
 for(let i=0;i<2;i++)if(feet[i].plant||amp<.2){
  const q=feet[i]
  pelvis=min(pelvis,q.y+Math.sqrt(max(.33,.837**2-q.z*q.z)))
 }
 j.hips.position.set(-.027*sway+.044*bias,lerp(pelvis,.888,air),.015*shift+.052*bend)
 j.hips.rotation.set(-.056*bend,.099*cos(phase)*amp-.057*bias,.053*sway-.059*bias,'YXZ')
 j.chest.rotation.set(-.051-.127*pace-.107*amp-.335*bend-.142*f.slope*amp-.252*land-.177*f.vault-.003*breath,
  -.218*amp*cos(phase)+.048*bias-.14*(f.gaze||0)-.12*lean,-.091*sway-.115*lean+.064*bias,'YXZ')
 j.chest.position.set(0,.06+.003*breath,0)
 j.head.rotation.set(.052+.014*sin(1.63*t)+.088*amp+.129*pace+.229*bend+.147*land,
  .105*cos(phase)*amp-.49*(f.gaze||0)+.151*sin(.682*t)*shift,-.026*sin(1.97*t)+.036*sway)
 j.pack.position.set(.0076*amp*sin(phase-.41),.351+.0025*breath+.018*amp*sin(2*phase-.43),.165)
 j.pack.rotation.set(-.026-.047*sin(2*phase)*amp-.086*land,.03*amp*cos(phase-.36),.041*sway)
 for(let i=0;i<2;i++){
  const d=i*2-1,q=feet[i],side=d<0?'l':'r'
  const swing=q.swing*amp,sideStep=.12*lean
  const to=vec(q.x,q.y,q.z)
  const landing=Math.max(0,Math.min(1,(-f.vy-1.9)/4))
  const jump=vec(.137*d,.336+.115*d+.214*f.vault-.142*landing,-.064-.324*d+.07*landing)
  to.lerp(jump,air)
  leg(h,side,to,vec(-.027*lean+d*(.119+.375*bend),.08,-1),rot(q.angle*(1-air)-air*(.195-.161*d),-.116*d+sideStep,0))
  const arm=j[side+'arm'],elbow=j[side+'fore']
  const relaxed=-.148+.034*sin(t*1.42+d)-.036*d
  const drive=-.08-.278*jog-.08*pace-(.456+.18*pace)*swing
  arm.rotation.set(lerp(lerp(relaxed,drive,amp),.606*d-.114+.496*f.vault,air),d*(.016+.13*amp-.15*bend)+.069*lean,
   d*(.108+.023*breath+.044*amp+.069*bend+air*(.57-.47*f.vault))-.086*lean,'YXZ')
  elbow.rotation.set(.33+.106*d*shift+.131*amp+.306*bend+.53*jog+.33*pace+.105*swing+.41*air,0,-d*(.102+.119*amp))
  if(j[side+'hand']){
   j[side+'hand'].rotation.set(.045+.11*swing,d*(-.308+.092*sin(phase)),d*.057)
   j[side+'fingers'].rotation.x=.369+.123*amp+.043*sin(t+d)+.29*pace
  }
 }
}
