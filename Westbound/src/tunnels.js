import {road,PI,cos,sin,rand} from './route'
import {plaque,boardTexture} from './geo'
import {write} from './buildings'
function section(p,i,r=7.25){
 let a=i*PI/18
 return [p.x+cos(a)*r*p.g,p.h+2.35+sin(a)*r,-p.s]
}
export function tunnel(b,l,p,q){
 for(let i=0;i<18;i++){
  b.quad(section(p,i),section(q,i),section(q,i+1),section(p,i+1),q.s%16?0x404547:0x373e40)
 }
 for(let j of [-1,1]){
  const t=(p,y,d=7.24)=>[p.x+j*d*p.g,p.h+y,-p.s]
  b.quad(t(p,-1),t(q,-1),t(q,2.41),t(p,2.41),0x52575a)
  b.quad(t(p,.03,5.84),t(q,.03,5.84),t(q,.03),t(p,.03),0x444b4f)
  b.rod(t(p,.8,7.09),t(q,.8,7.09),.21,0xe9a632,.23)
  b.rod(t(p,.35,6.75),t(q,.35,6.75),.55,0x878c85)
  b.rod(t(p,2.47,7.09),t(q,2.47,7.09),.16,0x22282a)
  l.rod(t(p,.53,5.81),t(q,.53,5.81),.049,0xf6c359)
  if(q.s%16===0){
   l.rod(t(p,7.83,3.61),t(q,7.83,3.61),.29,0xfff3cc)
   l.box(...t(q,1.91,6.95),.21,.153,.165,0x8ee7ff)
  }
 }
 const p1=(p,side,h)=>[p.x+side*12*p.g,p.h+h,-p.s]
 b.quad(p1(q,1,12),p1(p,1,12),p1(p,-1,12),p1(q,-1,12),0x756e53)
 for(let j of [-1,1]){
  b.quad(p1(p,j,-7),p1(q,j,-7),p1(q,j,12),p1(p,j,12),0x736f5e)
  b.quad(p1(p,j,11),p1(q,j,11),[q.x+j*45,q.h+40,-q.s],[p.x+j*45,p.h+40,-p.s],0x5d6545)
 }
}
export function entrance(group,b,l,s,name,d){
 const p=road(s)
 const bottom=p.h-3,z=-s
 for(let i=0;i<18;i++){
  b.quad(section(p,i),section(p,i+1),section(p,i+1,8.2),section(p,i,8.2),0xadada0)
  let a=section(p,i,8.2),c=section(p,i+1,8.2)
  b.quad(a,c,[c[0],p.h+13,z],[a[0],p.h+13,z],0x8f9089)
 }
 for(let side of [-1,1]){
  const x=p.x+side*7.68*p.g
  b.block.box(p.x+side*9.62*p.g,z,4.82*p.g,.26,p.h-2,p.h+12)
  b.block.rail([p.x+side*12*p.g,p.h,z],[p.x+side*48,p.h,z],.13,'solid',-5,13)
  b.box(x,p.h+.65,z,.96*p.g,3.5,.25,0xb2b4b1)
  for(let j=0;j<9;j++)b.box(x,p.h+.24+j*.39,z+d*.16,.59*p.g,.38,.29,j%2?0x292828:0xf5a429)
  b.box(p.x+side*10.17*p.g,p.h+6.42,z,4.03*p.g,13.2,.2,0x828682)
  b.quad([p.x+side*12*p.g,bottom,z],[p.x+side*12*p.g,p.h+13,z],[p.x+side*45,p.h+40,z],[p.x+side*49,p.h-7,z],0x7b7868)
 }
 b.box(p.x,p.h+13,z,25*p.g,.35,.4,0x9f9f90)
 const m=boardTexture('tun'+name,640,120,(c,w,h)=>{
  c.fillStyle='#234e43';c.fillRect(0,0,w,h);c.strokeStyle='white';c.lineWidth=4;c.strokeRect(3,3,w-6,h-6)
  write(c,name.split('').join('  '),w*.5,h*.53,'bold 73px')
 })
 plaque(group,m,p.x,p.h+11.5,z+d*.29,8.5,1.59,d>0?0:PI)
}
export function chevron(group,b,p){
 let j=p.curve>0?-1:1,x=p.x+j*(p.wd+.98)*p.g
 const arrow=boardTexture('turn'+j,128,160,(c,w,h)=>{
  c.fillStyle='#fef8e9';c.fillRect(0,0,w,h);c.fillStyle='#eeb333';c.fillRect(6,6,w-12,h-12)
  c.translate(w/2,h/2);c.scale(j,1);c.beginPath();c.moveTo(32,-62);c.lineTo(-35,0);c.lineTo(32,62);c.lineWidth=33;c.strokeStyle='#191e23';c.stroke()
 })
 plaque(group,arrow,x,p.h+1.683,-p.s,.98,1.21,p.yaw)
 b.block(x,-p.s-.08,.052,'steel',p.h-1,p.h+1.48);b.post(x,p.h-1,-p.s-.08,.097,2.48,0xb4bdc0)
}
