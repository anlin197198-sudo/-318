// SI units. Gameplay coefficients for two fictional cars, not road-safety data.
import {abs,max,min,clamp,sin,cos} from './route'
export const G=9.80665
export const mass=sport=>sport?1460:2180
export const resistance=(sport,loose)=>.0137+(sport?.001:0)+loose*.047
export function adhesion(wet,snow,loose=0,sport=false){
 const dry=(sport?.992:.912)-.302*clamp(wet)
 return clamp(dry*(1-clamp(snow))+.289*clamp(snow)-loose*(.246-.167*snow),.145,1.04)
}

// Two independent stopping trajectories. Positions at t=0 are the two bumpers,
// so the initial gap contains neither vehicle length. Negative gap is the
// overlap predicted if the cars could pass through one another, never a dent.
export function headway({speed,sport,load,gap,reaction,surface}){
 const wet=surface===1,snow=surface===2,v=speed/3.6
 const lead=stopping(speed,wet,snow,0,0,true,110)
 const rear=stopping(speed,wet,snow,0,0,!!sport,load)
 const delay=v*reaction,total=rear.s+delay,end=max(lead.t,rear.t+reaction)
 const pos=(q,t)=>{
  if(t<0)return {s:t*v,v}
  if(t>=q.t)return q.path[q.path.length-1]
  const i=Math.min(Math.floor(t*90),q.path.length-2),a=q.path[i],b=q.path[i+1],u=(t-a.t)/(b.t-a.t)
  return {s:a.s+u*(b.s-a.s),v:a.v+u*(b.v-a.v)}
 }
 const at=t=>{
  const a=pos(lead,t),b=pos(rear,t-reaction)
  return {t,lead:gap+a.s,rear:delay+b.s,clearance:gap+a.s-delay-b.s,frontSpeed:a.v,rearSpeed:b.v}
 }
 let smallest=gap,cross=null
 for(let i=0;i<=Math.ceil(end*90);i++){
  const q=at(min(i/90,end))
  smallest=min(smallest,q.clearance)
  if(cross===null&&q.clearance<=0){
   let lo=max(0,q.t-1/90),hi=q.t
   for(let j=0;j<14;j++){
    const mid=(lo+hi)/2
    if(at(mid).clearance<=0)hi=mid
    else lo=mid
   }
   cross=at(hi)
  }
 }
 return {lead,rear,gap,reaction,v,delay,total,end,at,smallest,cross}
}

// Collinear centre impact for the controlled rig, with no steering or tangential force.
export const rebound=kind=>kind==='earth'?.08:kind==='vehicle'?.18:.235
export function bumper(kmh,sport=false,load=0,m2=0,oncoming=0) {
 const before=kmh/3.6,other=oncoming/3.6,m=mass(sport)+load,r=m2?m/m2:0,e=rebound(r?'vehicle':'steel')
 const j=impact(other-before,e,r)
 const v=before-j,u=other+j*r
 const loss=(m*(before**2-v**2)+m2*(other**2-u**2))*.5
 return {v,u,e,m,m2,before,other,loss,j:j*m}
}
export const arrowSpeed=51.5
export function arc(speed,angle,height) {
 const vy=speed*sin(angle),vx=speed*cos(angle)
 const duration=(vy+Math.sqrt(vy*vy+2*G*height))/G
 return {duration,range:vx*duration,height,apex:height+max(0,vy)**2/(2*G),vy,vx}
}
export function aimPitch(v,range,h) {
 const sq=v*v,disc=sq*sq-G*(G*range**2+2*h*sq)
 if(disc<0||range<.01)return null
 return Math.atan((sq-Math.sqrt(disc))/(G*range))
}
// Longitudinal and lateral forces share the available tyre contact force.
export function force(v,request,mu,slope,sport,loose=0,load=0,lateral=0){
 const m=mass(sport)+load
 const g=G*max(.3,cos(slope)),traction=g*mu
 const reserve=Math.sqrt(max(0,traction*traction-min(abs(lateral),traction)**2))
 const rolling=resistance(sport,loose)*g
 const drag=v*abs(v)*(.61*(sport?.688:1.043)/m+loose*.00142)
 const grade=G*sin(slope)
 const drive=clamp(request,-reserve,reserve)
 const applied=drive-drag-grade
 // Rolling resistance must not start the vehicle moving by itself.
 if(v===0)return Math.sign(applied)*max(0,abs(applied)-rolling)
 return applied-Math.sign(v)*rolling
}
// Bicycle steering. A portion of the patch is kept for drive torque.
// A hard stop trades lateral grip for longitudinal grip. Angles are in radians.
export const axleSpan=sport=>sport?2.68:2.91
export const maxRack=(v,sport)=>(sport?.545:.587)/(1+.00285*v*v)
export const rackForRadius=(v,r,sport)=>clamp(Math.atan(axleSpan(sport)/r)/maxRack(v,sport),-1,1)
export const turnGrip=(mu,grade,brake,hand)=>mu*G*cos(grade)*(brake?.55:hand?.64:.94)
export function steering(v,sport,rack,mu,grade=0,brake=false,hand=false){
 const demand=v*Math.tan(rack*maxRack(v,sport))/axleSpan(sport)
 const cap=turnGrip(mu,grade,brake,hand)/max(1,abs(v))
 return {demand,cap,rate:clamp(demand,-cap,cap),wash:clamp((abs(demand)-cap)/max(.001,abs(demand)))}
}
export function bend(kmh,r,wet,snow,sport=false){
 const mu=adhesion(wet,snow,0,sport),limit=turnGrip(mu,0,false,false),v=kmh/3.6
 const required=v*v/r,actual=max(r,v*v/limit,axleSpan(sport)/Math.tan(maxRack(v,sport)))
 const length=min(r*Math.PI*.5,80),angle=length/actual
 const offset=Math.hypot(r-actual*(1-cos(angle)),actual*sin(angle))-r
 return {r,actual,v,mu,required,limit,critical:Math.sqrt(limit*r)*3.6,length,t:length/v,offset}
}
export function engine(v,sport,fast){
 return sport?min(fast?7.76:7.06,(fast?176:149)/max(1,abs(v))):min(fast?5.47:5.05,(fast?108:91)/max(1,abs(v)))
}
// Service brakes can use both axles. A parking brake acts on the rear axle.
// At rest a brake balances gravity up to the available tyre force.
export function brakeDemand(v,pitch,mu,hand=false){
 const cap=G*(hand?.455*mu*cos(pitch):1.15)
 return v===0?clamp(G*sin(pitch),-cap,cap):-Math.sign(v)*cap
}
export function velocityStep(v,a,h,braking){
 const next=v+a*h
 return braking&&v*next<=0&&v!==0?0:abs(next)<1e-8?0:next
}
export function ramp(slope,mode,wet,snow,sport=false,load=0){
 const pitch=Math.atan(slope*.01),mu=adhesion(wet,snow,0,sport),path=[{t:0,s:0,v:0}]
 const stop=mode===1||mode===2,h=1/90
 let s=0,v=0
 for(let i=1;i<=360;i++){
  const request=stop?brakeDemand(v,pitch,mu,mode===2):mode===3?engine(v,sport,false)*mass(sport)/(mass(sport)+load):0
  const a=force(v,request,mu,pitch,sport,0,load)
  const next=velocityStep(v,a,h,mode!==3)
  s+=(v+next)*h*.5;v=next;path.push({t:i*h,s,v})
 }
 return {s,t:4,v,mu,pitch,mode,path}
}
export function impact(normal,restitution,ratio=0,lever=0,other=0,inertia=2.38){
 return max(0,-(1+restitution)*normal/(1+ratio+lever*lever/inertia+ratio*other*other/3.3))
}
// Contact-space effective mass for two planar rigid bodies. j and t are
// impulses divided by the first body's mass, in m/s. A zero ratio is a wall.
export function resolveImpulse(normal,slip,e,friction,ratio,arm,side,arm2,side2,inertia,otherInertia){
 if(normal>=0)return {j:0,t:0,loss:0}
 const nn=1+ratio+arm*arm/inertia+ratio*arm2*arm2/otherInertia
 const tt=1+ratio+side*side/inertia+ratio*side2*side2/otherInertia
 const nt=arm*side/inertia+ratio*arm2*side2/otherInertia
 const rhs=-(1+e)*normal
 // Start with a frictionless collision, then cancel tangential slip subject
 // to the Coulomb cone while preserving the normal restitution constraint.
 const slipFree=slip+nt*rhs/nn
 const desired=-slipFree/(tt-nt*nt/nn)
 const direction=Math.sign(desired)
 const maximum=friction*rhs/max(.0001,nn+direction*friction*nt)
 const t=direction*min(abs(desired),maximum)
 const j=(rhs-nt*t)/nn
 const loss=-j*normal-t*slip-.5*(j*j*nn+2*j*t*nt+t*t*tt)
 return {j,t,loss}
}
export function gravity(y,v,t,g=G){return y+v*t-.5*g*t*t}
export const jumpSpeed=3.813
export function stopping(kmh,wet=0,snow=0,loose=0,slope=0,sport=false,load=0){
 const mu=adhesion(wet,snow,loose,sport)
 const path=[{s:0,t:0,v:kmh/3.6}],step=1/90
 let v=kmh/3.6,s=0,t=0,peak=0
 while(v>0&&t<50){
  const a=force(v,-G*1.15,mu,slope,sport,loose,load)
  const dt=a<0?min(step,-v/a):step
  peak=max(peak,-a);s+=dt*(v+.5*a*dt);t+=dt;v=max(0,v+a*dt)
  if(v<1e-6)v=0
  path.push({t,s,v})
 }
 return {s,t,peak,mu,path,stopped:v===0}
}
