import {boardTexture,plaque,clr} from './geo'
import {stage,stops,road,altitude,restSide,PI,TAU,sin,cos,min,max,abs,rand,lerp,pf} from './route'
export function write(ctx,str,x,y,font,color='#fff',align='center'){
 ctx.textAlign=align;ctx.textBaseline='middle';ctx.font=font+' "Microsoft YaHei", "PingFang SC",sans-serif';ctx.fillStyle=color;ctx.fillText(str,x,y)
}
function path(c,w,h,b,t,r){
 c.fillStyle=t;c.beginPath();c.roundRect(b,b,w-2*b,h-2*b,r);c.fill()
}
export function sign(group,b,s,label,en,small=false,across=false){
 const f=pf(s),side=(small||f.lk>.1||f.gb>.1)?restSide(s):1
 let p=road(s),wd=small?3.8:7.75,ht=small?1.84:3.64,x=p.x+(across?0:side*(p.wd+1.25+wd/2)*p.g),h=p.h+(across?7.95:small?2.55:4.05),z=-s
 const board=boardTexture('road'+label+small,768,360,(c,w,h)=>{
  path(c,w,h,0,'#ebebe3',19);path(c,w,h,7,small?'#754223':'#056948',14)
  c.fillStyle=small?'#f8ecdc':'#f1f4ee';c.fillRect(23,24,722,2)
  c.fillStyle=small?'#f7e7c6':'#be2835';c.fillRect(46,58,167,69)
  write(c,small?'观 景':'G318',129,96,'bold 50px',small?'#825439':'white')
  write(c,label,471,152,label.length>4?'bold 83px':'bold 100px')
  write(c,en,471,257,'bold 36px','#e6f0dd')
  c.strokeStyle='white';c.lineWidth=21;c.lineJoin='round'
  c.save();c.translate(129,224);if(small)c.rotate(restSide(s)*.78);c.beginPath();c.moveTo(0,71);c.lineTo(0,-53);c.moveTo(-50,-7);c.lineTo(0,-58);c.lineTo(50,-7);c.stroke();c.restore()
 })
 plaque(group,board,x,h,z,wd,ht,p.yaw)
 const span=across?p.wd+.9:wd*.31
 for(let i of [-1,1]){
  const X=x+i*span/p.g,Z=z+i*span*p.dx/p.g-.16
  b.post(X,p.h-7,Z,across?.28:.128,h-p.h+7.69,0x919590)
  b.block(X,Z,across?.14:.064,'steel',p.h-7,h+.69)
 }
 if(across)b.box(x,h-.76,z-.21,span*2+.44,.38,.18,0x858984,p.yaw)
}
export function flag(b,x,y,z,r,high=5.5){
 const poles=[0xeee6d3,0xc73722,0x249765,0xe7a832,0x235789]
 b.block(x,z,.047,'wood',y,y+high);b.post(x,y,z,.094,high,0x84664b)
 for(let j=0;j<3;j++){
  let a=r()*TAU,dx=cos(a)*7.1,dz=sin(a)*7.1
  let last=[x,y+high,z]
  for(let i=1;i<=19;i++){
   let t=i/19,next=[x+t*dx,y+lerp(high,1.5,t)-sin(PI*t)*.65,z+t*dz]
   let t0=poles[i%5]
   b.quad(last,next,[next[0]+.095,next[1]-.39,next[2]-.09],[last[0]+.087,last[1]-.41,last[2]-.08],t0)
   last=next
  }
 }
}
export function bridge(b,l,spot){
 let q=road(spot),z=-spot
 for(const side of [-1,1]){
  for(const m of [-1,1]){
   let p=road(spot+m*64),x=p.x+side*6.55*p.g
   b.block.box(x,-p.s,1.46,1.46,p.h-30,p.h+19,'steel');b.post(x,p.h-30,-p.s,1.46,49,0xbe442e)
   b.box(x,p.h+17,-p.s,1.7,1.1,1.7,0xeacab0)
   b.post(x,p.h+18.5,-p.s,.55,3.2,0xcc533b)
   l.box(x,p.h+21.72,-p.s,.65,.35,.65,0xff4828)
   b.box(p.x,p.h+14+m*.8,-p.s,13.1*p.g,.62,.75,0xa23c2e)
  }
  let last
  for(let j=-104;j<=104;j+=4){
   let p=road(spot+j),x=p.x+side*6.55*p.g
   let h=p.h+(abs(j)>64?18.5*(104-abs(j))/40:3.22+15.28*(j/64)**2)
   let node=[x,h,-p.s]
   if(last)b.rod(last,node,.28,0xc13829)
   b.post(x,p.h-.2,-p.s,.085,h-p.h+.23,0xb04835)
   last=node
  }
 }
}
export function house(b,l,x,y,z,r,west,store=false){
 const ht=store?3.8:3.1+Math.floor(r()*3)*2.6,w=store?10:6+r()*7,d=store?8:r()*6+7
 let wall=west?0xf0e2c8:[0xae957c,0xc3af90,0x8e7962,0xddd4bd][Math.floor(r()*4)]
 b.block.box(x,z,w,d,y-2,y+ht+.54);b.box(x,y+ht/2-1,z,w,ht+2,d,wall)
 let roof=west?0x6e3023:0x51504b
 b.box(x,y+ht,z,w+.65,.52,d+.68,roof)
 b.box(x,y+ht+.38,z,w+.78,.34,d+.8,0x443936)
 if(!west){
  for(let j of [-1,1]){
   let X=x+j*(w/2+.6)
   b.quad([X,y+ht+.5,z-d*.59],[x,y+ht+2.6,z-d*.59],[x,y+ht+2.6,z+d*.59],[X,y+ht+.5,z+d*.59],0x484c4d)
   for(let k of [-1,1])b.tri([X,y+ht+.49,z-k*d*.56],[x,y+ht+2.6,z-k*d*.56],[x,y+ht+.49,z-k*d*.56],0x665345)
  }
 }else{
  for(let dir of [-1,1])for(let t of [-1,1])b.post(x+dir*w*.46,y+ht+.32,z+t*d*.46,.57,.97,0xece3d2)
  b.post(x+w*.3,y+ht+.35,z,1.15,2.23,0xeee0c4)
 }
 const win=(m,X,Y,Z,ww,hh,dd)=>m.box(X,Y,Z,ww,hh,dd,0x384451)
 for(let j=1.55;j<ht-.24;j+=2.6){
  for(let a of [-1,1])for(let k of [-1,0,1]){
   let mat=r()>.72?l:b
   let c=mat===l?0xf3b665:0x31414a
   b.box(x+a*w*.502,y+j,z+k*d*.29,.13,1.64,1.48,roof);mat.box(x+a*(w*.5+.1),y+j,z+k*d*.29,.09,1.22,1.04,c)
   b.box(x+k*w*.3,y+j,z+a*d*.502,1.5,1.55,.11,roof)
   mat.box(x+k*w*.3,y+j,z+a*(d*.5+.11),1.08,1.19,.075,c)
  }
 }
 if(store){b.box(x,y+3.5,z,12,.59,9.4,0xb43828);b.box(x,y+3.23,z,12,.09,9.4,0xfbf6da)}
 return Math.max(w,d)/2
}
export function tower(b,l,x,y,z,r,h,w,d){
 const n=Math.floor(r()*4),wall=[0x687c85,0x56697a,0x8c908f,0x617781][n]
 b.block.box(x,z,w,d,y-6,y+h+.32);b.box(x,y+h/2-3,z,w,h+6,d,wall)
 b.box(x,y+h,z,w+.6,.36,d+.6,0xb7b6ac)
 b.box(x+1,y+h+1.2,z,w*.55,2.48,d*.66,0x777976)
 if(r()>.55){b.post(x,y+h,z,.26,8,0x656667);l.box(x,y+h+8,z,.34,.31,.34,0xff3520)}
 for(let dir of [-1,1]){
  for(let i=3;i<h-1;i+=3.55){
   let lit=r()>.76,mat=lit?l:b,cl=lit?0xe7b17c:0x324957
   mat.quad([x-w*.46,y+i,z+dir*d*.501],[x+w*.46,y+i,z+dir*d*.501],[x+w*.46,y+i+1.81,z+dir*d*.501],[x-w*.46,y+i+1.81,z+dir*d*.501],cl)
   const edge=x+dir*w*.501
   mat.quad([edge,y+i,z-d*.46],[edge,y+i,z+d*.46],[edge,y+i+1.82,z+d*.46],[edge,y+i+1.82,z-d*.46],cl)
  }
  for(let t=-.45;t<.49;t+=.165){
   b.box(x+t*w,y+h/2,z+dir*d*.503,.3,h,.21,wall)
   b.box(x+dir*w*.503,y+h/2,z+t*d,.21,h,.3,wall)
  }
 }
}
export function palace(b,l,x,y,z){
 const r=rand(2001)
 // A terraced hilltop landmark for the fictionalized final plaza.
 const plaster=0xf3e7cf,red=0x9b3829,base=0x6b3120,gold=0xf7be45
 function wing(X,Y,Z,w,h,d,c,rows,cols){
  b.block.box(X,Z,w,d,Y,Y+h+.7);b.box(X,Y+h*.5,Z,w,h,d,c)
  b.box(X,Y+h-.82,Z,w+.69,1.38,d+.85,base)
  b.box(X,Y+h+.05,Z,w+1.02,.39,d+1.13,0x3b2c28)
  b.box(X,Y+h+.41,Z,w+.69,.41,d+.89,c)
  for(let i of [-1,1])b.box(X+i*(w*.5-.45),Y+h+.82,Z+d*.45,1.48,1.54,1.38,c)
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
   const a=X+((i+.5)/cols-.5)*(w-1.9),u=Y+1.48+(h-3.65)*(j+.46)/rows
   const ht=min(2.48,(h-3.55)/rows*.66),wd=min(1.59,(w-2)/cols*.58)
   b.box(a,u,Z+d*.5+.041,wd,ht,.17,c===plaster?0x562a1e:0x3d211b)
   b.box(a,u+ht*.54,Z+d*.5+.073,wd+.21,.24,.26,0x2c1b14)
   if(r()>.74)l.box(a,u,Z+d*.5+.17,wd*.63,ht*.7,.18,0xf6b769)
  }
 }
 function pavilion(X,Y,Z,k){
  b.box(X,Y+1.76,Z,9*k,3.6,7*k,0x812f1c)
  l.box(X,Y+3.71,Z,12.53*k,.51,10*k,gold)
  for(let j=0;j<6;j++)l.box(X,Y+4+j*.38,Z,(11.82-j*1.63)*k,.47,(9.8-j*1.23)*k,gold)
  for(let d of [-1,1])l.rod([X+d*5.1*k,Y+3.9,Z+3*k],[X+d*6.49*k,Y+4.89,Z+3*k],.34,gold)
  l.post(X,Y+6,Z,.49,2.67,gold)
 }
 for(let j=0;j<21;j++){
  let w=266-j*6.1,Z=z+9+j*.28
  b.block.box(x,Z,w,108-j*2.1,y-15+j*1.4,y-13+j*1.4)
  b.box(x,y-14+j*1.4,Z,w,2,108-j*2.1,j%3===0?0x7a6347:0x86694d)
  if(j%3===0)b.box(x,y-13.12+j*1.4,Z+54-j*1.05,w,.84,.92,0xb19365)
 }
 wing(x-11,y+9,z,128,21,36,plaster,4,37)
 for(let d of [-1,1]){
  wing(x+d*72,y+6.5,z+8,34,18.5,31,plaster,4,9)
  wing(x+d*101,y+2,z+16,21,13,24,plaster,3,5)
  wing(x+d*46,y+18,z-2,32,22,34,plaster,5,8)
  wing(x+d*47,y+23,z+2,14,20,37,plaster,4,4)
  pavilion(x+d*45,y+44,z+4,.86)
 }
 wing(x-12,y+28,z-12,55,22,40,red,5,16)
 wing(x-22,y+30,z+7,21,19,24,red,4,6)
 wing(x-9,y+39,z-4,35,14.1,34,red,3,9)
 wing(x+17.7,y+22,z+6,26,24,28,plaster,5,7)
 wing(x+29,y+16,z+18,13.6,21,19,plaster,5,3)
 wing(x-3,y+19,z+12,36,10,21,plaster,2,8)
 for(let i=-2;i<=2;i++)pavilion(x-10+i*12.68,y+52.62-abs(i)*1.24,z-7+i*1.2,i===0?1.22:.82)
 for(let j=0;j<6;j++){
  let X=x+15+(j%2?0:13),Y=y+3+j*2.3
  b.box(X,Y,z+60-j*2.6,29,2.63,4.7,plaster)
  b.box(X,Y+1.47,z+60-j*2.6,29,.41,5,base)
 }
 // Leave a passage to the foot of the hill.
 for(let i=-4;i<=4;i++)if(i)wing(x+i*28,y-5,z+78,27,7.8,9,plaster,1,8)
 for(let s of [-1,1]){
  b.block(x+34*s,z+102,.21,'wood',y-6,y+27);b.post(x+34*s,y-6,z+102,.41,33,0xe8d8b1)
  for(let j=0;j<5;j++)b.box(x+34*s,y+12+j*2.67,z+102,1.35,2.72,1.41,[0xc5411d,0x455478,0xf2e2b1,0xc03626,0xf2be3a][j])
  l.box(x+s*34,y+27.44,z+102,1.61,1.56,1.61,gold)
 }
}
export function lamp(b,l,p,side){
 let x=p.x+side*(p.wd+.67)*p.g,y=p.h,z=-p.s
 b.block(x,z,.09,'steel',y-.34,y+7.86);b.post(x,y-.34,z,.18,8.2,0x52575a)
 b.rod([x,y+7.24,z],[x-side*2.86,y+8.37,z],.115,0x646b6e)
 l.box(x-side*2.91,y+8.23,z,.93,.18,.49,0xffdc9f)
}
export function yak(b,x,y,z,a,c){
 let u=cos(a),v=sin(a),rx=-v,rz=u
 const pos=(l,h,d)=>[x+u*l+rx*d,y+h,z+v*l+rz*d]
 b.box(...pos(0,.81,0),1.88,1.08,.87,c,a);b.box(...pos(.32,1.4,0),1,.28,.76,c,a)
 b.box(...pos(1,.84,0),.74,.63,.58,c,a);b.box(...pos(1.39,.64,0),.24,.31,.52,0x8b7461,a)
 for(let side of [-1,1]){
  for(let leg of [-1,1])b.box(...pos(leg*.66,.19,side*.26),.22,.57,.22,0x322625,a)
  b.rod(pos(1,1.1,side*.22),pos(.96,1.27,side*.63),.107,0xe9ddc9)
  b.rod(pos(.96,1.27,side*.63),pos(1.14,1.62,side*.68),.075,0xe9ddc9)
 }
 b.rod(pos(-.91,.95,0),pos(-1.19,.12,0),.169,c)
}
