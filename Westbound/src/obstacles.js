import {altitude,abs,clamp,floor,min,max} from './route'

// A bucket belongs to the rendered object, never to the player's distance from a road.
// Retiring a terrain chunk also retires its contacts and interactable locations.
const grid=new Map(),side=12
const key=(x,s)=>floor(x/side)+','+floor(s/side)
export const venues=new Set()
export function register(group){
 const own=group.userData.contacts=[],places=group.userData.venues=[]
 function add(o,rx,rs){
  const left=floor((o.x-rx-1.65)/side),right=floor((o.x+rx+1.65)/side)
  const a=floor((o.s-rs-1.65)/side),b=floor((o.s+rs+1.65)/side)
  own.push(o);o.buckets=[]
  for(let i=left;i<=right;i++)for(let j=a;j<=b;j++){
   let id=i+','+j,list=grid.get(id)
   if(!list)grid.set(id,list=new Set())
   list.add(o);o.buckets.push(id)
  }
  return o
 }
 function disk(x,z,r,kind='solid',lo=altitude(x,-z)-1,top=lo+10){
  return add({x,s:-z,r,kind,lo,top},r,r)
 }
 disk.box=(x,z,w,d,lo,top,kind='solid')=>add({x,s:-z,w:w/2,d:d/2,kind,lo,top},w/2,d/2)
 disk.rail=(a,b,r,kind='steel',low=-.87,high=.13)=>{
  const x=(a[0]+b[0])*.5,s=-(a[2]+b[2])*.5,dx=b[0]-a[0],ds=a[2]-b[2]
  return add({x,s,r,kind,ax:a[0],as:-a[2],dx,ds,inv:1/max(1e-10,dx*dx+ds*ds),
   base:a[1],slope:b[1]-a[1],low,high,lo:min(a[1],b[1])+low,top:max(a[1],b[1])+high},abs(dx)/2+r,abs(ds)/2+r)
 }
 disk.venue=place=>{places.push(place);venues.add(place)}
 return disk
}
export function unregister(g){
 for(let o of g.userData.contacts||[])for(let id of o.buckets){
  const list=grid.get(id);list?.delete(o)
  if(!list?.size)grid.delete(id)
 }
 for(let p of g.userData.venues||[])venues.delete(p)
}
// Signed distance and contact normal. Interior cases also work after loading a legacy save.
export function boxDistance(x,s,w,d,r){
 let ex=x-clamp(x,-w,w),es=s-clamp(s,-d,d),len=Math.hypot(ex,es)
 if(len>=r)return null
 if(len>1e-7)return {nx:ex/len,ns:es/len,depth:r-len}
 if(w-abs(x)<d-abs(s))return {nx:x<0?-1:1,ns:0,depth:w-abs(x)+r}
 return {nx:0,ns:s<0?-1:1,depth:d-abs(s)+r}
}
// Sweep a disc along one integration step against the rounded expansion of
// an axle-aligned footprint. First test the broad slabs, then a corner circle.
export function sweepBox(x,s,dx,ds,w,d,r){
 let lo=0,hi=1
 const slab=(v,u,b)=>{
  if(abs(u)<1e-12)return abs(v)<=b
  const a=(-b-v)/u,z=(b-v)/u
  lo=max(lo,min(a,z));hi=min(hi,max(a,z))
  return lo<=hi+1e-10
 }
 if(!slab(x,dx,w+r)||!slab(s,ds,d+r))return null
 const xx=x+lo*dx,ss=s+lo*ds
 if(abs(xx)>w&&abs(ss)>d){
  const a=xx-Math.sign(xx)*w,b=ss-Math.sign(ss)*d
  const k=a*a+b*b-r*r
  if(k>1e-11){
   const g=dx*dx+ds*ds,h=a*dx+b*ds
   const disc=h*h-g*k
   if(h>=0||disc<0||g<1e-15)return null
   lo+=k/(-h+Math.sqrt(disc))
   if(lo>hi+1e-8)return null
  }
 }
 const f=clamp(lo)
 const q=boxDistance(x+f*dx,s+f*ds,w,d,r+1e-7)
 return q?{nx:q.nx,ns:q.ns,depth:max(0,q.depth-1e-7),fraction:f}:null
}
export function scan(x,s,r,feet,head,visit){
 const cell=grid.get(key(x,s))
 if(!cell)return
 for(const o of cell){
  if(feet>=o.top||head<=o.lo)continue
  if(o.w!==undefined){
   if(abs(x-o.x)>=o.w+r||abs(s-o.s)>=o.d+r)continue
   const q=boxDistance(x-o.x,s-o.s,o.w,o.d,r)
   if(q&&visit(q.nx,q.ns,q.depth,o,o.top))return true
  }else{
   let dx=x-o.x,ds=s-o.s,top=o.top
   if(o.inv){
    const t=clamp(((x-o.ax)*o.dx+(s-o.as)*o.ds)*o.inv)
    const h=o.base+t*o.slope
    top=h+o.high
    if(feet>=top||head<=h+o.low)continue
    dx=x-o.ax-t*o.dx;ds=s-o.as-t*o.ds
   }
   let rr=o.r+r
   if(dx*dx+ds*ds>=rr*rr)continue
   const d=Math.hypot(dx,ds)
   if(visit(d>1e-7?dx/d:1,d>1e-7?ds/d:0,rr-d,o,top))return true
  }
 }
 return false
}
const yes=()=>true
export function collision(x,s,r,y=altitude(x,s),h=1.73){
 return !!scan(x,s,r,y+.06,y+h,yes)
}
export function nearestVenue(x,s,r=4.2){
 let result=null
 for(const v of venues){
  let d=Math.hypot(x-v.x,s-v.s)
  if(d<r&&abs(altitude(x,s)-v.y)<2.4){r=d;result=v}
 }
 return result
}
export function stopCamera(eye,anchor,car){
 const dx=eye.x-anchor.x,dy=eye.y-anchor.y,dz=eye.z-anchor.z
 let distance=Math.hypot(dx,dy,dz)
 const n=Math.ceil(distance/.19)
 for(let i=1;i<=n;i++){
  const t=i/n,x=anchor.x+dx*t,y=anchor.y+dy*t,s=-anchor.z-dz*t
  let solid=collision(x,s,.17,y-.22,.36)||y<altitude(x,s)+.18
  if(car&&!solid&&y>=car.y-.1&&y<car.y+(car.sport?1.47:2.31)){
   const a=Math.sin(car.yaw),b=Math.cos(car.yaw),xx=x-car.x,ss=s-car.s
   solid=abs(xx*b-ss*a)<1.17&&abs(xx*a+ss*b)<2.51
  }
  if(solid){
   eye.copy(anchor).addScaledVector({x:dx,y:dy,z:dz},max(.005,(i-1.4)/n))
   return Math.max(0,(i-1.4)/n)*distance
  }
 }
 return distance
}
