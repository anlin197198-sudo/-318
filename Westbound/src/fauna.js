import * as T from 'three'
import {scene,shadow,V,col} from './scene'
import {animal,poseAnimal} from './creatures'
import {hash,rand,altitude,waterAt,road,pf,sin,cos,TAU,abs,min,max,clamp,damp,easeAngle,noise,floor,lerp} from './route'
import {scan,collision} from './obstacles'

export const species=[
 {name:'高原牦牛',place:'理塘 · 牧场',size:1.04,alert:9,speed:3.9},
 {name:'林间斑鹿',place:'波密 · 林缘',size:1.12,alert:17,speed:7.8},
 {name:'赤狐',place:'八宿 · 山坡',size:.46,alert:13,speed:5.6},
 {name:'斑头雁',place:'然乌 · 水面',size:.31,alert:12,speed:3.3}
]
function creature(type,i){
 const asset=animal(type)
 const {group,parts}=asset
 const size=species[type].size
 const shade=shadow(size*2.18,size*3.13,.033)
 if(type!==3)group.add(shade)
 else{
  const water=new T.Mesh(new T.RingGeometry(.945,1,30),new T.MeshBasicMaterial({color:0xe0f8ff,transparent:true,opacity:.27,side:T.DoubleSide,depthWrite:false}))
  water.rotation.x=-Math.PI/2;group.add(water);parts.water=water
 }
 scene.add(group);group.visible=false
 return {...asset,i,shade}
}
export const fauna=[]
let last='',slots=[]
function population(x,s){
 const a=floor(s/50),off=x-road(s).x,k=abs(off)>105?floor(x/70):null
 const code=a+'/'+k
 if(code===last)return
 last=code
 const choices=[]
 for(let j=a-2;j<=a+2;j++){
  const rand=hash(j,47),u=j*50+9+rand*30,p=pf(u),q=road(u)
  if(p.ct>.22||p.br>.1||p.tn)continue
  const water=p.lk>.77,grass=p.field>.33||p.fall>.18
  const kind=water?3:grass?0:p.snow>.6||p.gb>.13||p.trees<.31||hash(j,58)<.23?2:1
  if(kind===3&&abs(off)>q.g*150)continue
  const dir=water?1:p.gb>.18?-p.side:hash(j,26)>.45?-1:1
  let size=kind===2?1:kind===1?2:kind===3?4:3
  if(j%2===0&&kind!==3)size=max(1,size-1)
  for(let i=0;i<size;i++){
   const n=j*17+i,id=kind+'/'+j+'/'+i+'/'+k
   let S=u+(i-.6)*5.65+hash(n,55)*2
   const r=road(S)
   let X=r.x+dir*(16+hash(n,141)*17+(water?5:0))*r.g
   if(k!==null&&!water)X=(k+.32+hash(n,34)*.47)*70+dir*17
   if(abs((X-r.x)/r.g)<r.wd+6||abs(X-x)>111)continue
   const y=altitude(X,S),w=waterAt(X,S)
   if(kind===3?w-y<.4:y<w||collision(X,S,.77)||abs(altitude(X-.61,S)-altitude(X+.61,S))>.95)continue
   choices.push({type:kind,id,hx:X,hs:S,ph:TAU*hash(n,5),scale:.79+.27*hash(n,67),dist:Math.hypot(X-x,S-s)})
  }
 }
 for(let z of fauna)z.needed=false
 slots=choices.sort((a,b)=>a.dist-b.dist).slice(0,10)
 for(const item of slots){
  const saved=fauna.find(z=>z.id===item.id)
  if(saved){saved.needed=true;item.found=true}
 }
 for(const p of slots)if(!p.found){
  let a=fauna.find(z=>z.type===p.type&&!z.needed)
  if(!a){a=creature(p.type,fauna.length);fauna.push(a)}
  Object.assign(a,p,{x:p.hx,s:p.hs,yaw:p.ph,pace:0,stride:p.ph,alert:0,needed:true,fallen:null})
  a.group.scale.setScalar(p.scale)
 }
}
function safeStep(a,x,s){
 const h=altitude(x,s),p=road(s),w=waterAt(x,s)
 if(a.type===3)return w-h>.27
 return abs(x-p.x)/p.g>p.wd+2&&h>w&&!collision(x,s,.56,h,1.31)&&abs(h-altitude(a.x,a.s))<.73
}
export function wildlife(me,state,onFoot,dt,menu){
 dt=clamp(dt,0,.125)
 const t=state.time
 if(!menu)population(me.x,me.s)
 for(let a of fauna){
  const {group,parts,type,ph}=a,bird=type===3
  group.visible=a.needed&&!menu&&Math.hypot(a.x-me.x,a.s-me.s)<106
  if(!group.visible)continue
  const food=state.field?.supplies
  const unavailable=food&&food.taken[a.id]>food.clock
  if(unavailable){
   if(!a.fallen||t-a.fallen.when>.98){group.visible=false;continue}
   const z=clamp((t-a.fallen.when)/.9),roll=z*z*(3-2*z)
   group.rotation.set(0,-a.yaw,roll*1.39,'YXZ')
   group.position.set(a.x,altitude(a.x,a.s)-.14*roll+roll**3*.294,-a.s)
   group.scale.setScalar(a.scale*(1-.95*clamp((z-.78)*4.56)))
   a.shade.visible=false
   poseAnimal(a,t,0,0,.63)
   continue
  }
  if(a.fallen||!a.shade.visible){a.fallen=null;a.shade.visible=true;group.scale.setScalar(a.scale)}

  let dx=a.x-me.x,ds=a.s-me.s,dist=Math.hypot(dx,ds),data=species[type]
  let alert=data.alert*(onFoot?state.crouch?.33:me.speed>4.1?1.35:1:.95+min(1.3,abs(me.speed)*.046))
  if(dist<alert)a.alert=1.32
  else a.alert=max(0,a.alert-dt)
  let home=Math.hypot(a.hx-a.x,a.hs-a.s)
  const graze=sin(t*.61+ph)
  let speed=a.alert>0?data.speed:home>8?data.speed*.32:bird?.48:graze>.12?.4:0
  let goal=a.alert>0?Math.atan2(dx,ds):home>8?Math.atan2(a.hx-a.x,a.hs-a.s):ph+sin(t*.17+ph)*1.78
  a.yaw=easeAngle(a.yaw,goal,a.alert?6:1.3,dt)
  a.pace=clamp(damp(a.pace,speed,3.8,dt),0,data.speed)
  const step=dt*a.pace
  let x=a.x+step*sin(a.yaw),s=a.s+step*cos(a.yaw)
  if(safeStep(a,x,s)){a.x=x;a.s=s}
  else {a.yaw+=dt*3;a.pace*=.5}
  let y=bird?waterAt(a.x,a.s):altitude(a.x,a.s)
  if(!Number.isFinite(y)){group.visible=false;continue}
  a.stride+=dt*(.021+min(type===2?21:17,a.pace*[4.46,3.88,10.37,2.57][type]))
  let rate=clamp(a.pace*.78),phase=a.stride
  let up=bird?.023*sin(t*2.94+ph):0
  group.position.set(a.x,y+up,-a.s)
  if(!bird){
   let dx=sin(a.yaw)*.48,ds=cos(a.yaw)*.48
   group.rotation.set(clamp(altitude(a.x+dx,a.s+ds)-altitude(a.x-dx,a.s-ds),-.52,.52),-a.yaw,0,'YXZ')
  }else{
   group.rotation.y=-a.yaw;parts.water.position.set(0,.039-up,.12)
   parts.water.scale.set(.48+.074*sin(t*4),.72+.1*sin(t*4+ph),1)
  }
  const feed=clamp(-graze*1.68)*(a.alert>0?0:1)
  poseAnimal(a,t,a.pace,phase,feed,a.alert>0,ph)
  a.action=a.alert>0?(bird?'游开':'避让'):feed>.5?'觅食':bird?'游水':rate>.1?'漫步':'张望'
 }
}
// A wildlife photo counts only if the animal is framed and unobstructed.
export function inFrame(camera){
 let pick=null,score=10
 for(const a of fauna){
  if(!a.group.visible||a.fallen)continue
  const point=a.group.position.clone();point.y+=a.scale*species[a.type].size
  let pos=point.clone().project(camera),dst=point.distanceTo(camera.position)
  if(pos.z<0||pos.z>1||abs(pos.x)>.86||abs(pos.y)>.78||dst>min(70,species[a.type].size*54*50/camera.fov+9))continue
  const weight=Math.hypot(pos.x,pos.y)+dst*.004
  if(weight>=score)continue
  let can=true
  for(let d=.46;d<dst-.4;d+=.42){
   const v=camera.position.clone().lerp(point,d/dst)
   if(v.y<altitude(v.x,-v.z)||collision(v.x,-v.z,.11,v.y-.1,.21)){can=false;break}
  }
  if(can){score=weight;pick=a}
 }
 return pick
}
