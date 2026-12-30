import * as T from 'three'
import {traveller,localWalker} from './traveller'
import {sin,cos,PI,TAU,abs,min,max,clamp,lerp,smooth,easeAngle,altitude,hash} from './route'
import {vec,arm,leg,rot} from './rig'
import {routes} from './backroads'
import {location} from './wayside'
import {scene,V,haloTex,shadow} from './scene'

const heads=[3,1,2,3,1,2,1,4,1,2,2,3,1,4,3]
const coats=[1,11,9,7,5,2,4,6,8,10,2,3,5,12,1]
const builds=[.942,.962,.985,.952,1.026,1.012,1,.948,1.023,.993,.975,.928,1.035,.958,.96]
let villager,owner,fire,walkers
function lit(color,alpha){
 return new T.Sprite(new T.SpriteMaterial({color,map:haloTex,transparent:true,opacity:alpha,blending:T.AdditiveBlending,depthWrite:false}))
}
function hearth(){
 const g=new T.Group()
 const flame=new T.ConeGeometry(.175,1,9,5)
 flame.translate(0,.5,0)
 const flames=[]
 const colors=[0xff4920,0xff9721,0xffdc61,0xfff7ab]
 for(let i=0;i<12;i++){
  const m=new T.Mesh(flame,new T.MeshBasicMaterial({color:colors[i%4],transparent:true,opacity:i%4<2?.63:.86,depthWrite:false}))
  flames.push(m);g.add(m)
 }
 const glint=lit(0xff682d,.76);glint.position.y=.57;g.add(glint)
 const smoke=[]
 for(let j=0;j<7;j++){
  const m=new T.Sprite(new T.SpriteMaterial({color:0xc7bead,map:haloTex,transparent:true,depthWrite:false,opacity:.213}))
  smoke.push(m);g.add(m)
 }
 const geom=new T.BufferGeometry(),dots=new T.BufferAttribute(new Float32Array(33*3),3)
 geom.setAttribute('position',dots)
 const sparks=new T.Points(geom,new T.PointsMaterial({color:0xffb047,transparent:true,depthWrite:false,size:.021}))
 sparks.frustumCulled=false;g.add(sparks)
 const mat=new T.MeshBasicMaterial({color:0xff6927,map:haloTex,transparent:true,opacity:.48,depthWrite:false,blending:T.AdditiveBlending})
 const warmth=new T.Mesh(new T.PlaneGeometry(5.35,5.35),mat);warmth.rotation.x=-PI/2;warmth.position.y=.024;g.add(warmth)
 scene.add(g)
 return {g,update(t){
  for(let i=0;i<flames.length;i++){
   const m=flames[i],a=i*2.67,sz=.69+.24*sin(t*8+i*1.6)+.09*sin(16*t+a)
   m.position.set(.25*sin(a),.19,.22*cos(a))
   m.rotation.set(.22*sin(6*t+i*.57),a,.22*sin(6*t+a))
   m.scale.set(.76,sz*(1-.114*(i%4)),.88)
  }
  glint.scale.setScalar(3.44+.29*sin(t*8.73))
  mat.opacity=.51+.093*sin(t*7.49)+.055*sin(t*2.72)
  for(let i=0;i<dots.count;i++){
   const u=(t*(.55+hash(i)*.37)+hash(i,8))%1
   dots.setXYZ(i,.34*sin(i*29+.83*t)+.41*u*u,.29+u*(.91+hash(i,2)*1.74),.24*cos(i*31+1.368*t+u))
  }
  dots.needsUpdate=true
  smoke.forEach((m,i)=>{
   const u=(t*.18+i/7)%1
   m.scale.setScalar(.694+u*3.7);m.position.set(u*(1.67+.35*sin(t*2+u*9)),.65+u*4.91,.15*sin(i+t))
   m.material.opacity=.19*sin(PI*u)**.77
  })
 }}
}
function makeResident(){
 const actor=traveller()
 actor.expression=actor.costume.face.express
 return actor
}
function resident(r,p,t,chat,dt){
 const v=villager,j=v.joints,at=location(r),side=r.side
 const dist=Math.hypot(p.x-at.x,p.s-at.s),D=-PI*.5*side
 if(owner!==r){
  owner=r
  v.costume.change({look:heads[r.i],coat:[2,0,2,1,0,1,2,0,1,2,1,2,0,1,0][r.i],outfit:r.i%4===2?0:coats[r.i],index:r.i+1,job:r.kind,scarf:[2,3,5,6,9,10,12].includes(r.i)})
  v.man.scale.set(.98+(r.i%3)*.033,builds[r.i],.987)
  j.head.scale.set(.96+.017*(r.i%5),.998+.011*((r.i+2)%4),1)
  j.pack.scale.setScalar(.002);v.tracking=D
 }
 const near=1-smooth(5,17,dist),target=Math.atan2(p.x-at.x,p.s-at.s)
 const a=easeAngle(D,target,near*30,.14)
 const dir=chat?target:easeAngle(v.tracking,a,3.7,dt)
 v.tracking=dir
 const breath=sin(t*2.18),rock=sin(t*1.065+.58)
 const shift=sin(.685*t)
 const attention=clamp(Math.atan2(sin(target-dir),cos(target-dir)),-.709,.709)*near
 const wave=chat?0:near*(1-smooth(1.52,2.82,(t+.63)%8.68))*smooth(0,.597,(t+.63)%8.68)
 const gesture=chat?smooth(.019,.85,sin(2.12*t)*.6+.49):0
 v.man.position.set(at.x,at.y+.006,-at.s);v.man.rotation.y=-dir
 v.shade.visible=true
 j.hips.position.set(.036*shift,.927+.005*breath,.008*rock)
 j.hips.rotation.set(0,.078*shift,.051*shift)
 j.chest.position.set(0,.06+.0026*breath,0)
 j.chest.rotation.set(-.053-.052*gesture-.016*rock,-.116*shift-.159*wave,-.048*shift+.052*wave)
 j.head.rotation.set(.039+.023*sin(t*1.97)+.058*gesture+.029*chat*sin(4.46*t),-attention+.047*sin(t*.91)-.052*rock,.038*rock)
 for(const d of [-1,1]){
  const n=d<0?'l':'r'
  leg(v,n,vec(d*.148,.109,.085*d),vec(.177*d,.143,-1),rot(0,-.17*d))
  const raised=d>0?wave:0,talk=d<0?gesture:gesture*.36
  const hand=vec(d*(.272+.027*rock),.87+.018*breath,-.143+.017*d)
  hand.lerp(vec(.461+.089*sin(9.4*t),1.728+.022*sin(8.3*t),-.179),raised)
  hand.lerp(vec(d*(.168+.077*sin(t*4.22)),1.24+.061*cos(t*5.61),-.407),talk)
  arm(v,n,hand,vec(d*.31,-.77,.37),.21)
  j[n+'hand'].rotation.set(-.021+.76*talk,.235*d,.38*raised*sin(9.4*t))
  j[n+'fingers'].rotation.x=.24-.193*raised
 }
 if(dist<17||v.talking)v.expression(t,chat)
}
function hikers(r,t,p){
 const side=r.side
 for(const [k,v] of walkers.entries()){
  const phase=.071*t+2.17*k+1.619
  const d=sin(phase),u=k===0?4.79:-5.94,v0=k===0?d*26:cos(phase)*15-4
  const dir=k===0?cos(phase):-sin(phase)
  const x=r.x+u*side,s=r.mid+v0
  v.group.visible=Math.hypot(x-p.x,s-p.s)>1.32
  v.group.position.set(x,altitude(x,s)+.013,-s)
  v.group.rotation.y=-PI*smooth(.161,-.161,dir)
  v.pose((k===0?d*26:cos(phase)*15)*5.14)
  v.features(Math.hypot(x-p.x,s-p.s)<12.8,t);v.joints.head.rotation.y+=side*.166
 }
}
export function village(p,state,dt,menu){
 let r=menu?null:routes.find(a=>abs(a.mid-p.s)<248&&abs(a.x-p.x)<261)
 if(!r&&!villager)return
 if(!villager){
  fire=hearth();villager=makeResident()
  walkers=[localWalker(2),localWalker(4)]
  for(const v of walkers){scene.add(v.group);v.features(false,0)}
 }
 fire.g.visible=villager.man.visible=!!r
 if(!r){for(const v of walkers)v.group.visible=false;return}
 const talk=state.talk?.kind==='host',t=state.time+(state.talk?.elapsed||0)+r.i*3.14
 resident(r,p,t,talk,dt)
 fire.g.position.set(r.x+r.side*11,r.high-.076,-r.mid+11)
 fire.update(t);hikers(r,t,p)
}
