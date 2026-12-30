import {G,gravity,aimPitch,arrowSpeed} from './dynamics'
import {road,altitude,waterAt,abs,clamp,sin,cos,min,max} from './route'
import {scan} from './obstacles'
import {fromCar} from './roam'

export function muzzle(f,yaw=f.yaw){
 return {x:f.x+sin(yaw)*.38-.1*cos(yaw),s:f.s+cos(yaw)*.38+.1*sin(yaw),y:f.y+1.485-.34*f.bend}
}
export function center(a){
 return {x:a.x,s:a.s,y:altitude(a.x,a.s)+(a.type===0?1.018:.912)*a.scale}
}
export function angleTo(p,q){
 return Math.atan2(q.x-p.x,q.s-p.s)
}
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.s-b.s)
export function arrowAim(f,yaw,aim){
 let from=muzzle(f,yaw),r=0,point=null,pitch=null
 if(aim){
  point=center(aim)
  for(let i=0;i<2;i++){
   yaw=angleTo(from,point);from=muzzle(f,yaw)
   r=dist(from,point)
   pitch=aimPitch(arrowSpeed,r,point.y-from.y)
  }
 }
 return {from,r,point,pitch,yaw}
}
export function trace(kind,from,yaw,pitch,speed){
 const v=speed*cos(pitch),vy=speed*sin(pitch)
 return {...from,origin:{...from},vx:v*sin(yaw),vs:v*cos(yaw),vy,vy0:vy,v,pitch,yaw,t:0,kind}
}
export function obstruction(point,world){
 const {x,s,y}=point
 const floor=altitude(x,s),water=waterAt(x,s)
 if(y<=water&&water>floor)return 'water'
 if(y<=floor+.019)return 'ground'
 if(scan(x,s,.021,y-.02,y+.02,()=>true))return 'cover'
 const {car,c,traffic,routes}=world
 if(c&&y>c.y+.06&&y<c.y+(car.sport?1.43:2.18)&&fromCar(x,s,c,c.yaw,1.024,2.436,.021))return 'cover'
 for(let a of traffic||[]){
  if(abs(a.s-s)>4.7||!a.m.visible)continue
  let fy=road(a.s).h
  if(y>fy&&y<fy+(a.i%5===0?3.28:1.71)&&fromCar(x,s,a,road(a.s).yaw+(a.angle||0),1.07,a.i%5===0?3.21:2.38,.022))return 'cover'
 }
 for(let r of routes||[])if(abs(s-r.mid+2.1)<.4&&abs(x-r.x-r.side*7.83)<.42&&y>=r.high-.1&&y<r.high+1.96)return 'cover'
 return null
}
// Subdivide in space as well as time. A 51.5 m/s arrow can travel over half
// a metre in one physics tick, much farther than a thin rail.
export function advance(q,h,world,actors){
 const length=Math.hypot(q.v,q.vy)*h,sub=max(1,Math.ceil(length/.078))
 const f=q.origin,start=q.t
 for(let i=1;i<=sub;i++){
  const t=start+h*i/sub
  q.x=f.x+q.vx*t;q.s=f.s+q.vs*t
  q.y=gravity(f.y,q.vy0,t);q.vy=q.vy0-G*t;q.t=t
  const hit=obstruction(q,world)
  if(hit)return {hit}
  if(actors&&q.kind==='bow')for(const a of actors){
   if(!a.group.visible||a.type>1||a.fallen||abs(a.x-q.x)>1.8||abs(a.s-q.s)>1.8)continue
   const dx=q.x-a.x,ds=q.s-a.s,dy=q.y-center(a).y
   const lateral=dx*cos(a.yaw)-ds*sin(a.yaw),fore=dx*sin(a.yaw)+ds*cos(a.yaw)
   const [w,l,z]=a.type===0?[.426,1.04,.57]:[.25,.71,.372]
   if((lateral/w)**2+(fore/l)**2+(dy/z)**2<=a.scale**2)return {hit:'animal',a}
  }
  if(q.t>5.74||q.t*q.v>(q.kind==='rod'?29:126))return {hit:'range'}
 }
 return null
}
export function findTarget(f,yaw,fauna,world){
 let target=null,best=Infinity
 for(const a of fauna){
  if(!a.group.visible||a.type>1||a.fallen)continue
  const r=dist(f,a)
  if(r<1.08||r>63)continue
  const angle=angleTo(f,a)-yaw,h=abs(Math.atan2(sin(angle),cos(angle)))
  if(h>.196+min(.17,.58/r))continue
  let score=h*45+r*.16
  if(score>=best)continue
  const aim=arrowAim(f,yaw,a)
  if(aim.pitch===null||abs(aim.pitch)>.64)continue
  best=score;target={a,r,...aim}
 }
 if(target){
  const q=trace('bow',target.from,target.yaw,target.pitch,arrowSpeed)
  target.time=target.r/q.v
  target.block=advance(q,max(.01,target.time-.005),world,null)?.hit||null
 }
 return target
}
