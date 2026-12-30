import {abs,sin,cos,clamp,altitude,waterAt,road,pf,damp,easeAngle,max,min} from './route'
import {G,jumpSpeed} from './dynamics'
import {advanceGait} from './gait'
import {scan,collision,boxDistance} from './obstacles'

const bodyRadius=.265
export function feetAt(x,s){
 const floor=altitude(x,s),water=waterAt(x,s)
 return {floor,water,y:max(floor,water-1.26),swim:water-floor>1.24}
}
export function stand(f,x,s,yaw){
 const g=feetAt(x,s)
 Object.assign(f,{on:true,gear:null,x,s,y:g.y,yaw,jump:0,vy:0,vx:0,vs:0,speed:0,step:0,amp:0,
  feet:{},load:0,gaze:0,jog:0,cadence:0,gait:0,lean:0,slope:0,depth:max(0,g.water-g.floor),swim:g.swim,swimming:g.swim?1:0,
  grounded:true,land:0,wantJump:0,coyote:.12,vault:0,vaulting:0,bend:0,pace:0})
}
export function fromCar(x,s,v,yaw,w,d,r=bodyRadius){
 const a=sin(yaw),b=cos(yaw),dx=x-v.x,ds=s-v.s
 if(abs(dx)>5||abs(ds)>5)return
 const q=boxDistance(dx*b-ds*a,dx*a+ds*b,w,d,r)
 if(q)return {nx:q.nx*b+q.ns*a,ns:q.ns*b-q.nx*a,depth:q.depth}
}
export function openDoor(c,traffic){
 const a=sin(c.yaw),b=cos(c.yaw),fav=c.off<0?1:-1
 for(const [right,forward] of [[fav*1.81,.21],[-fav*1.81,.21],[fav*1.7,-1.24],[-fav*1.7,-1.24],[0,-3.26],[0,3.15]]){
  const x=c.x+b*right+a*forward,s=c.s-a*right+b*forward
  if(collision(x,s,.37)||collision((x+c.x)*.5,(s+c.s)*.5,.17))continue
  if(traffic.some(v=>v.m.visible&&fromCar(x,s,v,pf(v.s).yaw+v.angle,1.14,3.4)))continue
  return {x,s}
 }
}
// Strafe relative to the camera. Resolve only the component normal to a wall.
export function walk(dt,f,c,state,keys,pad,traffic){
 const key=(a,b)=>keys.has(a)||keys.has(b)
 let side=(key('KeyD','ArrowRight')?1:0)-(key('KeyA','ArrowLeft')?1:0)+pad.x
 let front=(key('KeyW','ArrowUp')?1:0)-(key('KeyS','ArrowDown')?1:0)-pad.y
 const mag=Math.hypot(side,front),moving=mag>.08,fast=key('ShiftLeft','ShiftRight')||pad.throttle>.35||state.run
 const a=state.walkView,dir=a+Math.atan2(side,front)
 const h=altitude(f.x+sin(dir)*.65,f.s+cos(dir)*.65)-altitude(f.x,f.s)
 const climb=clamp(h/.65,-1.7,2.5)
 let v=(f.swim?fast?3.69:2.37:fast?7.85:keys.has('KeyV')?1.48:3.36)*min(1,mag)
 if(f.swim||fast||f.wantJump>0)state.crouch=false
 f.bend=damp(f.bend,state.crouch?1:0,12,dt)
 if(state.crouch)v*=.48
 if(!f.swim&&fast&&!state.trial)v*=(state.meal>0?1.104:1)*(1-.18*clamp(((state.bagMass||0)-6)/20))
 if(!f.swim)v*=1/(1+max(0,climb)*.62+clamp(f.depth)*.44)
 f.wantJump=max(0,f.wantJump-dt)
 f.coyote=f.grounded?.114:max(0,f.coyote-dt)
 if(f.wantJump>0&&f.coyote>0&&!f.swim){
  f.wantJump=f.coyote=0;f.grounded=false;f.vy=jumpSpeed;f.hop=f.y;f.vaulted=false
 }
 if(moving||state.first)f.yaw=easeAngle(f.yaw,state.first?a:dir,f.swim?6:13,dt)
 const pull=f.swim?5.4:f.grounded?(moving?10.8:15.5):3.05
 f.vx=damp(f.vx,moving?sin(dir)*v:0,pull,dt)
 f.vs=damp(f.vs,moving?cos(dir)*v:0,pull,dt)
 let X=f.x+f.vx*dt,S=f.s+f.vs*dt
 let Y=f.y+(f.vy-.5*G*dt)*dt
 f.vy-=G*dt
 let base=feetAt(X,S),support=base.y,vault=false
 f.vaulting=max(0,f.vaulting-dt)
 const push=(nx,ns,depth)=>{
  let r=f.vx*nx+f.vs*ns
  if(r<0){f.vx-=r*nx;f.vs-=r*ns}
  X+=nx*depth;S+=ns*depth
 }
 for(let n=0;n<2;n++){
  const x=X,s=S
  scan(x,s,bodyRadius,Y-.25,Y+1.76-.32*f.bend,(nx,ns,depth,o,top)=>{
   if(top<support+.04||Y>top+.21)return
   // Once per jump, a low rail in reach supports a short arm push.
   // Use a finite launch velocity. Tall walls and the far side remain solid.
   if(o.kind==='steel'&&!f.grounded&&f.vy>0&&top>Y+.016&&top-f.hop<1.23&&!f.vaulted&&moving&&
      sin(dir)*nx+cos(dir)*ns<-.34){
    f.vaulting=.59;f.vaulted=true
    f.vy=max(f.vy,Math.sqrt(2*G*(top+.083-Y)))
    f.vx+=sin(dir)*.67;f.vs+=cos(dir)*.67
   }
   if((f.y>=top-.17&&f.vy<=0)||f.grounded&&top<=f.y+.28){
    support=max(support,top)
   }else if(Y<top-.005)push(nx,ns,depth+.001)
   if(o.kind==='steel'&&top-f.y<1.27)vault=true
  })
  if(x===X&&s===S)break
 }
 if(Y<c.y+2.21){
  let q=fromCar(X,S,c,c.yaw,1.02,2.44)
  if(q)push(q.nx,q.ns,q.depth)
 }
 for(const v of traffic){
  if(!v.m.visible||abs(v.s-S)>5)continue
  const q=fromCar(X,S,v,pf(v.s).yaw+v.angle,v.i%5===0?1.07:.96,v.i%5===0?3.18:v.i%3===1?2.38:2.22)
  if(q)push(q.nx,q.ns,q.depth)
 }
 const land=feetAt(X,S)
 support=max(land.y,support>base.y+.005?support:-Infinity)
 f.depth=max(0,land.water-land.floor)
 let swimming=land.swim&&Y<land.y+.12
 const before=f.grounded
 f.grounded=Y<=support||f.vy<0&&before&&Y-support<.33
 if(f.grounded){
  if(!before)f.land=clamp(-f.vy/9)
  Y=support;f.vy=0
 }
 f.x=X;f.s=S;f.y=Y;f.jump=max(0,Y-support)
 f.swim=swimming;f.swimming=damp(f.swimming,swimming?1:0,10,dt)
 f.speed=Math.hypot(f.vx,f.vs)
 f.pace=damp(f.pace,clamp((f.speed-3.3)/3.8),7.8,dt)
 f.amp=damp(f.amp,clamp(f.speed/2.6),12,dt)
 advanceGait(f,dt,state)
 f.lean=damp(f.lean,clamp((f.vx*cos(f.yaw)-f.vs*sin(f.yaw))*.15,-.9,.9),7,dt)
 f.slope=damp(f.slope,clamp(climb,-.5,.77),4.5,dt)
 f.land*=Math.exp(-dt*10)
 f.vault=damp(f.vault,(vault||f.vaulting>0)&&!f.grounded?1:0,10,dt)
 f.gait+=dt
 state.walked+=f.speed*dt
}
export function recall(f,state,traffic,install){
 const a=state.walkView
 for(const r of [3.91,5.33,7.2,10.6,13.25])for(let k of [0,1,-1,2,-2,3,-3,4]){
  const angle=a+k*Math.PI/4
  const x=f.x+r*sin(angle),s=f.s+r*cos(angle),p=road(s),off=(x-p.x)/p.g
  const yaw=abs(off)<p.wd?p.yaw:a
  const ground=altitude(x,s)
  let free=true
  for(const i of [-1.34,0,1.34]){
   let xx=x+i*sin(yaw),ss=s+i*cos(yaw)
   if(collision(xx,ss,1.16,ground,2.29)||waterAt(xx,ss)>ground+.1||abs(altitude(xx,ss)-ground)>.63||
    abs(altitude(xx+cos(yaw),ss-sin(yaw))-altitude(xx-cos(yaw),ss+sin(yaw)))>.81||
    traffic.some(v=>v.m.visible&&Math.hypot(v.x-xx,v.s-ss)<5.8)){
    free=false;break
   }
  }
  if(free){install(s,x,yaw);return '车已停在附近　·　靠近按 F 上车'}
 }
 install(f.s)
 return '附近无法停车，车已送到公路上'
}
