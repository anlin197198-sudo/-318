import * as T from 'three'
import {PI,TAU,sin,cos,abs,pf,road,lerp,hash,max,min,END,rand,stage,altitude,stops,smooth,clamp,damp,easeAngle} from './route'
import {lamp,write,house,tower} from './buildings'
import {Geo,plaque,boardTexture} from './geo'
import {col,scene} from './scene'
import {localWalker} from './traveller'
const shops=[
 ['山城茶社','TEA HOUSE','#153e35','#f0d8b0'],['蜀味小馆','SICHUAN KITCHEN','#a63621','#ffeab7'],['西南车行','ROAD SERVICE','#184971','#f4f0d6'],['好日便利','MINI MARKET','#177464','#ffeeda'],['蓉城书店','BOOK STORE','#803724','#fff5cc'],['山野咖啡','COFFEE CLUB','#3d3033','#fcefb8'],['花枝客栈','GUEST HOUSE','#5a453b','#f9e1b2'],['锦绣工坊','CRAFT STUDIO','#173758','#e8c489'],
 ['雪山旅社','SNOW INN','#8f3922','#fff3b5'],['日光藏餐','SUN KITCHEN','#743734','#ffdd84'],['天路驿站','TRAVEL STOP','#394455','#ead4a7'],['牦牛茶屋','TEA HOUSE','#ac3527','#fff8d1']
]
function shop(group,b,l,r,p,side,k,open=false){
 if(open)k=p.s>30000?11:0
 let [shop,en,bg,txt]=shops[k],x=p.x+side*(p.wd+10.3)*p.g,z=-p.s,y=p.h
 const width=14.32
 if(!open){
  b.box(x,y+1.79,z,6.6,4.56,width,0x4b4640)
  b.block.box(x,z,6.6,width,y-.49,y+4.07)
 }else teaRoom(group,b,l,x,y,z,side)
 let X=x-side*3.32
 let board=boardTexture('shop'+shop,768,110,(c,w,h)=>{
  c.fillStyle=bg;c.fillRect(0,0,w,h)
  c.strokeStyle=txt;c.lineWidth=2;c.strokeRect(7,7,w-14,h-14)
  write(c,shop.split('').join(' '),w*.32,57,'900 66px',txt)
  write(c,en,w*.778,59,'600 24px',txt)
 })
 plaque(group,board,X-side*.071,y+3.89,z,width,1.61,side*PI/2)
 b.box(X,y+4.72,z,.46,.17,width+.03,0x373b40)
 for(let j=-3;j<=3;j++){
  if(open&&Math.abs(j)<1.5)continue
  b.box(X,y+1.54,z+j*1.88,.047,2.91,1.79,0x1e302c)
  const cl=k<8?0x77877a:0xb08455
  l.box(X-side*.036,y+1.51,z+j*1.88,.061,2.59,1.63,j!==1?cl:0x7b6253)
  b.box(X-side*.081,y+1.79,z+j*1.88,.044,.076,1.72,0x323937)
  b.box(X-side*.075,y+.34,z+j*1.88,.142,.57,1.66,0x403a38)
 }
 b.box(X-side*.56,y+3.06,z,1.7,.18,width+.04,0x202726)
 l.box(X-side*.94,y+2.95,z,.096,.065,width*.96,0xffcc89)
 if(k%2===0)for(let j of [-1,1]){
  let zz=z+j*5.24,xx=X-side*1.12
  b.post(xx,y+2.31,zz,.043,.64,0x542c1b)
  l.box(xx,y+2.48,zz,.37,.56,.4,0xdc452b)
  b.post(xx,y+1.92,zz,.069,.31,0xe7a233)
 }
}
function banner(group,b,p,side,city){
 let x=p.x+side*(p.wd+.75)*p.g+side*.62
 const m=boardTexture('banner'+city,128,400,(g,w,h)=>{
  const grad=g.createLinearGradient(0,0,w,h);grad.addColorStop(0,city?'#711d12':'#a62213');grad.addColorStop(1,city?'#b5481b':'#ee7640');g.fillStyle=grad;g.fillRect(0,0,w,h)
  write(g,'G318',w/2,66,'900 33px','#ffdb91')
  write(g,city?'拉':'成',w/2,161,'900 73px');write(g,city?'萨':'都',w/2,246,'900 73px')
  g.fillStyle='#f7d381';g.beginPath();g.moveTo(0,391);g.lineTo(55,318);g.lineTo(80,354);g.lineTo(108,332);g.lineTo(128,361);g.lineTo(128,400);g.lineTo(0,400);g.fill()
 })
 plaque(group,m,x,p.h+5.6,-p.s+.144,.94,2.76,p.yaw)
 b.box(x,p.h+6.99,-p.s+.05,1.36,.079,.068,0x888982,p.yaw)
}
function crossing(b,l,p){
 let x=p.x,z=-p.s,y=p.h
 for(let i=-9;i<=9;i++){
  const u=i*.87
  for(let j=-2;j<2;j++){
   const a=road(p.s+j),q=road(p.s+j+1)
   b.quad([a.x+u-.22,a.h+.034,-a.s],[a.x+u+.22,a.h+.034,-a.s],[q.x+u+.22,q.h+.034,-q.s],[q.x+u-.22,q.h+.034,-q.s],0xede9d8)
  }
 }
 for(let dir of [-1,1]){
  z=-p.s+7.7
  const sx=road(-z).x+dir*(p.wd+.64)
  b.block(sx,z,.14,'steel',y-.4,y+7.44);b.post(sx,y-.4,z,.25,7.84,0x58666a)
  b.box(sx-dir*3.625,y+7.21,z,7.32,.194,.212,0x5c6668)
  b.box(sx-dir*5.15,y+6.52,z,2.29,1.15,.442,0x233238)
  for(let i=-1;i<=1;i++){
   const X=sx-dir*5.15+i*.695
   b.box(X,y+6.53,z+.269,.477,.51,.281,0x141918)
   const lamps=i===1?l:b
   lamps.box(X,y+6.53,z+.417,.35,.396,.022,i===1?0x22f790:i===0?0x603711:0x64181d)
  }
 }
}
function teaRoom(group,b,l,x,y,z,d){
 // This is a walk-in space. Openings, furniture and contact surfaces share dimensions.
 const wall=(u,v,w,h,depth,c,dy=0)=>{
  b.box(x+d*u,y+dy+h/2,z+v,w,h,depth,c)
  b.block.box(x+d*u,z+v,w,depth,y+dy,y+dy+h,'wood')
 }
 b.box(x,y-.16,z,6.74,.32,14.2,0x927456)
 b.box(x,y+3.61,z,6.75,1.27,14.39,0x342622)
 wall(3.18,0,.2,3.1,14.24,0xa98761,-.1)
 for(let i of [-1,1]){
  wall(0,i*7.06,6.6,3.23,.22,0x806552,-.1)
  wall(-3.23,i*4.52,.21,3.17,5.26,0x322722,-.1)
  wall(-3.36,i*1.86,.18,3.08,.19,0x603823)
  for(let a of [-1,1]){
   const v=i*(4.29+a*.86)
   wall(-.67,v,1.69,.51,.44,0x533829)
   b.box(x-d*.67,y+.54,z+v,1.74,.105,.46,0xc48543)
  }
  wall(-.67,i*4.29,1.35,.79,.87,0x784832)
  b.box(x-d*.67,y+.78,z+i*4.29,1.53,.092,.97,0xb67c40)
  for(let j of [-1,1])b.post(x-d*.67+j*.38,y+.824,z+i*4.29,.145,.15,0xfcf4d5)
  b.post(x,y+2.48,z+i*3.3,.036,.52,0x372a1a)
  l.box(x,y+2.39,z+i*3.3,.53,.35,.53,0xffb95b)
 }
 for(let j=-5;j<=5;j++)b.box(x,y+.003,z+j*1.19,6.55,.013,.018,0x624632)
 wall(1.43,0,.94,1.03,5.9,0x644433)
 b.box(x+1.43*d,y+1.04,z,1.09,.105,6.08,0xe3b16a)
 for(let j=-4;j<=4;j++){
  b.box(x+2.86*d,y+1.32,z+j*.71,.22,.36,.47,j%2===0?0xb25627:0x4a604c)
  b.box(x+2.86*d,y+1.51,z+j*.71,.23,.047,.48,0x876435)
  b.box(x+2.72*d,y+1.31,z+j*.71,.018,.19,.25,0xf1d9ae)
 }
 b.box(x+2.91*d,y+1.13,z,.43,.075,6.64,0x472719)
 b.box(x+.52*d,y+.011,z,1.08,.01,5.05,0x9a4936)
 for(let j=-1;j<=1;j++)b.post(x+1.34*d,y+1.105,z+j*.57,.16,.16,0xfaf0da)
 const tea=boardTexture('tea',768,164,(c,w,h)=>{
  c.fillStyle='#15342c';c.fillRect(0,0,w,h)
  write(c,'进 店 歇 脚   ·   热 茶',384,82,'700 69px','#ffe7ac')
 })
 plaque(group,tea,x+3.04*d,y+2.16,z,4.39,.94,d*PI/2)
 b.block.venue({x:x-d*.39,s:-z,y,kind:'tea',name:'山城茶社',radius:2.88})
}
export function cityBlock(group,b,l,forest,s,r,block){
 const p=pf(s),isWest=s>30000
 if(p.ct<=.15)return
 for(let d of [-1,1]){
  if(((s%128)+128)%128===32)continue
  const x=p.x+d*(p.wd+26+r()*3)*p.g
  if(!isWest){
   const high=13+r()*92
   tower(b,l,x,p.h,-s,r,high,17+r()*7,17+r()*11)
   if(s%64===0){
    b.box(x,p.h+high*.46,-s+1,9,high+3.3,14,0x627483)
    for(let j of [-1,1])l.box(x-d*4.71,p.h+high*.52,-s+j*8,.079,high*.9,.09,0xc1d1ad)
   }
   for(let j=1;j<3;j++)tower(b,l,x+d*j*42,p.h,-s+(r()-.5)*5,r,24+r()*103,21+r()*9,19+r()*8)
  }else if(s<END+48){
   for(let i=-1;i<=1;i++){
    let xx=x+i*4,zz=-s+i*9
    b.block.box(xx,zz,14,12,p.h-1,p.h+11);b.box(xx,p.h+5,zz,14,12,12,0xe3d5bd)
    b.box(xx,p.h+10,zz,14.25,.91,12.08,0x682823)
    b.box(xx,p.h+11.2,zz,14.67,.51,12.71,0x493020)
    for(let j=0;j<2;j++)for(let h=-1;h<2;h++){
     b.box(xx-7*d,p.h+6+j*2.66,zz+h*3.5,.19,1.8,1.55,0x49251a)
     b.box(xx+h*3.5,p.h+6+j*2.66,zz+6.01,1.55,1.76,.19,0x51372d)
    }
   }
  }
  if(p.ct>.81&&(!isWest||s<END+30)){
   for(let k of [-1,1]){
    let ss=s+k*7.24,q=pf(ss)
    shop(group,b,l,r,q,d,isWest?8+Math.floor(r()*4):Math.floor(r()*8),p.ct>.98&&s%128===0&&k===1&&d===1)
   }
  }
 }
 if(s%128===32&&p.ct>.95&&s<END-150)crossing(b,l,p)
}
export function bannerPost(group,b,p,d){
 if(p.s%48===0&&p.ct>.87)banner(group,b,p,d,p.s>30000)
}
export function towerLandmark(group,b,l,p){
 const z=-p.s,x=p.x-66,y=p.h-4
 for(let d of [-1,1]){
  let w=x+44*d
  b.block.box(w,z,24,38,y-5,y+141);b.box(w,y+68,z,24,146,38,0x427389)
  for(let i=0;i<31;i++){
   let yy=y+5+i*4.42
   b.box(w,yy,z,24.44,.48,38.33,0x86a1a7)
   if(i%8===0)l.box(w,yy+.51,z,24.66,.43,38.32,0x86d5de)
  }
  b.box(w,y+143,z,19,6.4,32,0x8c9998)
  b.box(w,y+147,z,14,.94,28,0xa2a391)
  for(let i of [-1,1])l.box(w+11.22*i,y+74,z+19.41,.52,133,.85,0xa2d9dd)
 }
 b.box(x,y+92,z,85,9,18,0x72828d)
 for(let i=0;i<11;i++)b.box(x+i*6-30,y+92,z+9.18,5.61,6.9,.54,0x38525d)
}
export function windFarm(b,l,p,side){
 let x=p.x+side*93,y=altitude(x,p.s)-12,z=-p.s
 b.block(x,z,.7,'steel',y,y+50);b.post(x,y,z,1.38,50,0xe4e5e0)
 b.box(x,y+49.8,z,2.3,2.2,3.23,0xcfdadf)
 l.box(x,y+51.13,z,.33,.32,.36,0xf36a3a)
 const center=[x,y+50,z+3]
 for(let j=0;j<3;j++){
  let a=j*TAU/3+p.s*.061
  const tip=[x+sin(a)*23,y+50+cos(a)*23,z+3]
  b.tri(center,[x+sin(a+.3)*5.9,y+50+cos(a+.3)*5.9,z+3.25],tip,0xdee4e3)
  b.rod([x,y+50,z+1],center,.85,0xe7e8e1)
  b.rod([x+sin(a)*21,y+50+cos(a)*21,z+3],tip,.29,0xf25938)
 }
}
const crowd=Array.from({length:18},(_,i)=>({i,g:new T.Group()}))
const birds=new T.Group()
for(let i=0;i<12;i++){
 let a=new Geo()
 for(let s of [-1,1])a.tri([0,0,-.1],[s*1.17,.2,.42],[s*.23,0,.36],0x302d2b)
 let m=a.mesh();m.position.set((i-6)*3.7,hash(i)*5,abs(i-5)*2.3);birds.add(m)
}
scene.add(birds)
export const closeBy=(player,r=3.33)=>{
 let npc=null
 for(let a of crowd){
  if(!a.detail?.group.visible)continue
  const p=a.detail.group.position
  const d=Math.hypot(player.x-p.x,player.s+p.z)
  if(d<r&&abs(player.y-p.y)<1.96){r=d;npc=a}
 }
 return npc
}
const lines=[
 '前面路口有共享跑车，靠近车门按 F 就能开。',
 '我刚从驿站回来。往小地图上的金色小屋走，路边能接到信。',
 '要找活儿干吗？上车按 Y，车队有几单急件。',
 '听说然乌的晚霞最美，顺着碎石路到画室看看。',
 '车停得远也没事，找个空地方按 E 叫它过来。',
 '我挺喜欢骑车下山。山野地图里每个站都有计时赛。'
]
export function greet(f,state){
 const a=closeBy(f)
 if(!a)return
 a.greet=state.time+3.32;state.gesture={time:state.time}
 const p=a.detail.group.position
 f.yaw=Math.atan2(p.x-f.x,-p.z-f.s)
 return '路人　“'+lines[a.i%lines.length]+'”'
}
export function ambient(s,t,menu,X=road(s).x,actor,state,dt=0){
 let f=pf(s),city=f.ct>.18,nearest=stops.reduce((best,q)=>abs(q.s-s)<abs(best.s-s)?q:best,stops[0])
 let center=city?Math.floor(s/200)*200:nearest.s
 for(let a of crowd){
  let {g,i}=a
  if(a.detail)a.detail.group.visible=false
  if(menu||!city&&(abs(s-center)>157||i>7)){g.visible=false;continue}
  let dir=i%2?-1:1,side=i%3?1:-1
  if(!Number.isFinite(a.phase)||abs((a.at??s)-s)>341){a.phase=t;a.offset=0;a.lag=0;a.facing=null;a.greet=-1;a.rush=0}
  a.at=s
  const step=state?.drive?dt:0
  a.phase+=step*(1-a.lag)*(1+1.31*a.rush)
  let v=a.phase*(.76+hash(i)*.5)*dir
  let z=city?Math.floor((s-v+168)/336)*336-168+v+hash(i,61)*336:nearest.s+sin(hash(i)*TAU+a.phase*.024)*51
  if(city){if(z-s>168)z-=336;if(z-s< -168)z+=336}
  else dir=cos(hash(i)*TAU+a.phase*.024)>0?1:-1
  let p=road(z),j=pf(z)
  g.visible=abs(z-s)<125&&(city?j.ct>.82:j.gb<.2&&j.lk<.14)
  if(!g.visible)continue
  let x=p.x+side*(p.wd+(city?(i%2?1.76:3.92):1.74))*p.g
  const raw=Math.hypot(x-X,z-s),fast=!actor?.on||actor?.gear
  const greeting=a.greet>t
  const horn=state&&t-(state.hornAt??-15)<1.32&&raw<19
  let alarm=fast&&raw<12&&abs(actor?.speed||0)>4.2
  let aim=Math.atan2(X-x,s-z)
  let closing=alarm&&cos((actor?.yaw||0)-aim)<-.72
  const alert=horn||closing,meet=!fast&&raw<2.36
  a.rush=damp(a.rush,alert?1:0,alert?9:3.7,step)
  a.lag=damp(a.lag,greeting||meet?1:0,7,step)
  const avoid=raw<2.92?1-smooth(.5,2.92,raw):0
  const jump=clamp(a.rush*(side*.913)+Math.sign(x-X)*1.11*avoid,-1.245,1.245)
  a.offset=damp(a.offset,jump,alert?12:7.5,step)
  x+=a.offset
  if(actor&&Math.hypot(x-X,z-s)<.795&&abs(p.h-actor.y)<1.4){
   const dx=x-X,dz=z-s,m=max(.001,Math.hypot(dx,dz))
   x+=dx*(.802/m-1);z+=dz*(.802/m-1)
  }
  let facing=-p.yaw+(dir>0?0:PI)
  a.facing=easeAngle(a.facing??facing,greeting||meet?-aim:facing,7.4,step)
  g.position.set(x,altitude(x,z)+.014,-z);g.rotation.y=a.facing
  if(g.visible){
   const npc=a.detail||(a.detail=localWalker(i))
   if(!npc.group.parent)scene.add(npc.group)
   npc.group.visible=true;npc.group.position.copy(g.position);npc.group.rotation.copy(g.rotation);npc.pose(a.phase*4.97+i,1-a.lag)
   npc.features(raw<14,t)
   const j=npc.joints,diff=-aim-a.facing
   const track=clamp(Math.atan2(sin(diff),cos(diff)),-.63,.63)
   j.head.rotation.y+=track*(horn?.88:(1-smooth(1,5.25,raw))*.79)
   j.chest.rotation.x-=a.rush*.23;j.head.rotation.z=a.rush*.09
   if(greeting){
    const u=a.greet-t,lift=smooth(0,.52,u)*smooth(3.3,2.55,u)
    j.rarm.rotation.set(.62*lift,0,.88*lift+.094)
    j.rfore.rotation.set(.38+1.71*lift,0,.96*lift)
    j.rhand.rotation.z=.46*lift*sin(t*8.74)
   }
   g.visible=false;continue
  }
 }
 let period=(s+98*Math.floor(s/760))%760,angle=period/760*TAU+t*.005
 birds.visible=!city
 birds.position.set(pf(s).x+118*sin(angle),f.h+40+14*sin(t*.06),-s-155-57*cos(angle))
 for(let [i,m] of birds.children.entries()){m.rotation.z=.22*sin(t*2.1+i);m.position.y=hash(i)*7+2*sin(t*.75+i*.66)}
}
