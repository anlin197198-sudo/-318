import {Geo,boardTexture,plaque} from './geo'
import {gravelMat} from './scene'
import {routes,rowAt} from './backroads'
import {altitude,bin,road,pf,sin,cos,rand,PI,TAU,abs,min,max,clamp,lerp,hash} from './route'
import {write,flag} from './buildings'
const iron=0x273434,timber=0x794a2e,beam=0x482d21,dark=0x283234,stone=0xb9afa1,white=0xf3e6c9,brass=0xe3a747,brick=0xa7452c,jade=0x216058,blue=0x295679
const stains=[0x775038,0x835437,0x71462e,0x86583a,0x704b30,0x805539]
export function location(r){
 return {x:r.x+r.side*7.83,s:r.mid-2.1,y:r.high-.076,i:r.i,kind:'host',radius:3.7,name:r.host}
}
export function launchPoint(r){
 return {x:r.x-r.side*18,s:r.mid+2,y:r.high-.076,yaw:-PI*.5*r.side}
}
export function trailhead(r){
 const n=r.nodes[6]
 return {x:n.x,s:n.s,y:n.h,yaw:n.yaw}
}
function pathSign(group,b,x,y,s,r,style,yaw=0){
 const short=style==='wall',wide=short?4.05:3.14,h=short?.725:1.52
 const surface=boardTexture('way'+style+r.i,short?896:640,short?160:304,(g,W,H)=>{
  g.fillStyle=short?'#633823':'#144d4a';g.fillRect(0,0,W,H)
  g.strokeStyle='#f7dc92';g.lineWidth=6;g.strokeRect(10,10,W-20,H-20)
  if(short){write(g,r.name,W/2,H*.52,'800 95px','#fff4d1');return}
  g.fillStyle='#f3b759';g.fillRect(23,23,W-46,67)
  let num=bin(r.i+1)
  write(g,'支 路  '+num+'     /     '+(r.dist*.001).toFixed(2)+'  km',320,58,'bold 39px','#173836')
  const dir=style==='in'?r.side:-r.side
  write(g,(dir<0?'↖ ':'')+r.name+(dir>0?' ↗':''),320,161,'bold 73px','#fff7dc')
  write(g,'绕 行 后 接 回   G 3 1 8',320,250,'bold 32px','#c8e0cc')
 })
 if(!short){
  for(let k of [-1,1]){
   let px=x+cos(yaw)*k*1.08,pz=-s+sin(yaw)*k*1.08
   b.post(px,y-3.16,pz,.119,4.11,timber)
   b.block(px,pz,.063,'wood',y-3.16,y+.95)
  }
  b.box(x,y,-s,wide+.091,h+.092,.128,timber,yaw)
 }
 plaque(group,surface,x-sin(yaw)*.083,y,-s+cos(yaw)*.083,wide,h,yaw)
}
function marker(b,l,n,k,r){
 const x=n.x+k*4.79*n.g,y=altitude(x,n.s),z=-n.s
 b.post(x,y-.09,z,.136,.9,stains[r.i%6]);l.box(x,y+.669,z,.144,.123,.144,k>0?0xffb141:0xfff3da)
 if(n.s%48===0){
  b.post(x,y+.805,z,.074,1.136,iron)
  b.box(x,y+1.645,z,.89,.743,.093,jade,n.yaw)
  const p=(u,v)=>[x+u*cos(n.yaw)-.063*sin(n.yaw),y+1.645+v,z+u*sin(n.yaw)+.063*cos(n.yaw)]
  for(let a of [-1,1])l.rod(p(n.curve>0?.173:-.173,0),p(n.curve>0?-.173:.173,.245*a),.093,brass,.074)
 }
}
// Local coordinates for the host buildings: +u points away from the through lane.
function yard(group,b,l,r){
 const side=r.side,H=r.high-.076,X=r.x,S=r.mid
 const p=(u,h,v)=>[X+side*u,H+h,-S-v]
 const box=(u,h,v,w,k,d,m,lit=false)=>(lit?l:b).box(...p(u,h,v),w,k,d,m)
 const post=(u,h,v,w,k,m)=>b.post(...p(u,h,v),w,k,m)
 const rod=(u,h,v,U,Y,V,w,m,t=w)=>b.rod(p(u,h,v),p(U,Y,V),w,m,t)
 const solid=(u,h,v,w,k,d,m,type='wood')=>{
  box(u,h,v,w,k,d,m)
  b.block.box(X+side*u,-S-v,w,d,H+h-k*.5,H+h+k*.5,type)
 }
 const sign=(u,h,v,label,w=2.1,k=.48)=>{
  const t=boardTexture('sign'+label,580,128,(g,W,F)=>{
   g.fillStyle='#203d3a';g.fillRect(0,0,W,F);g.strokeStyle='#d8be83';g.lineWidth=5;g.strokeRect(6,6,W-12,F-12)
   write(g,label,290,65,'bold 70px','#ffe3a9')
  })
  plaque(group,t,...p(u,h,v),w,k,side*PI/2)
 }
 return {p,box,post,rod,solid,sign,H,X,S,side}
}
function lodge(group,b,l,r,Y){
 const {p,box,post,rod,solid,sign,H,X,S,side}=Y
 const chalet=[0,1,4,7,8,11,12,13].includes(r.i),style=[jade,iron,brick,0xb14434,0x736443,jade,brick,0x59573e][r.i%8]
 const wall=chalet?(r.i===12?0x9c6644:0xe6ce9f):white
 const W=5.46
 // A true doorway and open interior. The sill is a physical, walkable step.
 solid(15.73,.004,0,12,.182,11.8,0x82664c)
 for(let j=0;j<28;j++)box(9.98+j*.42,.102,0,.41,.021,11.68,stains[(j*7+r.i)%6])
 solid(21.34,1.74,0,.31,3.47,W*2+.35,wall,'solid')
 for(let d of [-1,1]){
  solid(16.78,1.74,W*d,9.29,3.47,.28,wall,'solid')
  // Windows are recessed between separate wall pieces.
  solid(12.24,1.74,1.58*d,.27,3.47,.34,timber)
  solid(12.24,1.74,5.055*d,.31,3.47,.828,wall,'solid')
  solid(12.24,.553,3.2*d,.29,1.11,3.27,wall,'solid')
  solid(12.24,3,3.2*d,.29,1,3.27,style)
  for(let h of [1.13,2.49])box(12.11,h,3.2*d,.392,.126,3.07,beam)
  for(let j=0;j<5;j++)post(12.14,1.117,(1.79+.695*j)*d,.071,1.32,timber)
  for(let u of [10.09,12.09,21.3])solid(u,1.75,d*5.318,.285,3.5,.285,beam)
  for(let u of [10.06,20.53])rod(u,2.44,5.29*d,u,3.249,4.357*d,.108,style)
  // Lanterns, lintel and carved beams.
  post(10.07,2.693,3.69*d,.032,.612,iron)
  box(10.07,2.51,3.69*d,.36,.41,.36,0xf17a25,true)
  for(let h of [2.277,2.729])box(10.07,h,3.69*d,.41,.066,.41,brick)
  for(let k of [-1,1])for(let j of [-1,1])post(10.07+.17*k,2.263,3.69*d+.17*j,.028,.476,brick)
  // Worktop, coloured tins, notebooks and thermos.
  solid(17.418,.564,d*4.71,5.68,.91,1.066,style)
  box(17.418,1.068,d*4.71,5.74,.11,1.12,timber)
  for(let i=0;i<11;i++){
   const u=14.956+.449*i,sz=.16+hash(r.i+3,i)*.39
   post(u,1.133,d*(4.68+hash(r.i,i)*.19),.182,sz,[brass,white,brick,jade,blue][i%5])
   post(u,1.133+sz,d*(4.68+hash(r.i,i)*.19),.147,.046,iron)
  }
  solid(18.76,.373,d*1.74,1.76,.59,.6,0x854c2a)
 }
 solid(12.24,2.994,0,.254,1.012,3.01,style)
 box(12,2.473,0,.416,.155,3.141,timber)
 solid(15.84,3.475,0,12.85,.256,12.1,beam)
 for(let v=-4.8;v<5;v+=1.6)box(16,3.223,v,12,.32,.177,timber)
 pathSign(group,b,X+side*9.52,H+3.052,S,r,'wall',side*PI/2)
 if(chalet){
  for(let d of [-1,1]){
   b.quad(p(9,3.54,d*6.37),p(9,5.728,0),p(22.58,5.728,0),p(22.58,3.54,d*6.37),style)
   rod(9,3.54,d*6.37,9,5.728,0,.194,timber)
   for(let u=9.02;u<22.6;u+=.547)rod(u,3.547,d*6.37,u,5.749,0,.054,d===1?beam:timber)
   b.tri(p(12,3.493,6.149*d),p(12,5.71,0),p(12,3.494,0),timber)
  }
  box(15.8,5.767,0,13.92,.174,.29,iron)
 }else{
  box(15.85,3.71,0,12.24,.39,11.781,style)
  box(15.85,3.96,0,12.884,.192,12.146,dark)
  for(let v=-5.48;v<=5.51;v+=.42)box(9.47,3.613,v,.357,.163,.146,white)
  for(let d of [-1,1])for(let u of [10,21.47]){
   post(u,3.9,5.5*d,.467,.549,white);box(u,4.48,5.5*d,.6,.176,.6,style)
  }
 }
 post(19.33,3.62,-2.86,.481,chalet?2.31:1.32,stone)
 box(19.33,chalet?5.946:4.955,-2.86,.678,.141,.678,iron)
 // A route map, lighting and a hand-woven rug.
 const tex=boardTexture('trailmap'+r.i,592,392,(g,w,h)=>{
  g.fillStyle='#e2d2aa';g.fillRect(0,0,w,h)
  write(g,r.st.name+'  /  '+r.name,296,56,'bold 39px','#2c463c')
  for(let j=0;j<10;j++){
   g.beginPath()
   for(let k=0;k<80;k++)g.lineTo(k*8,101+j*26+sin(.14*k+j*.08)*21+cos(.46*k)*9)
   g.strokeStyle='#ac9878';g.stroke()
  }
  g.beginPath();g.moveTo(21,335);g.bezierCurveTo(271,118,441,354,546,94)
  g.lineWidth=12;g.strokeStyle='#b85b2e';g.stroke()
  for(let x of [21,546]){g.beginPath();g.arc(x,x===21?335:94,15,0,TAU);g.fillStyle='#284437';g.fill()}
 })
 box(21.127,1.915,0,.14,2.113,3.15,beam)
 plaque(group,tex,...p(21.047,1.915,0),3,1.993,side*PI/2)
 box(19.02,.125,0,3.89,.015,2.404,brick)
 for(let v of [-.928,0,.928])box(19.02,.14,v,3.8,.018,.076,brass)
 box(16.74,3.152,0,1.682,.107,.684,0xffe2a9,true)
 b.block.venue({x:X+side*17.16,s:S,y:H+.13,name:r.name,radius:3.63,kind:'lodge',i:r.i})
 const owner=location(r)
 b.block(owner.x,-owner.s,.236,'cloth',owner.y,owner.y+1.75)
 b.block.venue(owner)
}
// Objects in a clearing are arranged around the unobstructed road and launch apron.
function extras(group,b,l,forest,r,Y,random){
 const {p,box,post,rod,solid,sign,H,X,S,side}=Y
 const trees=(kind,h,i,j,col)=>{
  const [x,y,z]=p(i,0,j),base=altitude(x,-z)
  forest.plant(kind,x,base-.18,z,h*.84,h,col,random()*TAU)
  b.block(x,z,h*.009,'wood',base-.25,base+h*.7)
 }
 function fence(u,a,n){
  for(let j=0;j<=n;j++){post(u,0,a+j*2,.114,1.14,timber);post(u,1.121,a+j*2,.116,.097,white)}
  for(const h of [.49,.888])rod(u,h,a,u,h,a+2*n,.088,timber)
  b.block.rail(p(u,.89,a),p(u,.89,a+2*n),.065,'wood',-.89,.167)
 }
 const board=launchPoint(r)
 // Windsock and twin stripes indicate an unobstructed takeoff direction.
 const pole=p(-17.18,0,7.73)
 b.block(pole[0],pole[2],.069,'steel',H,H+5.92)
 post(-17.18,0,7.73,.103,5.92,iron)
 for(let n=0;n<7;n++)rod(-17.18-n*.422,5.798-.045*n,7.73,-17.18-(n+1)*.422,5.753-.045*n,7.73,.57-n*.059,n%2?white:0xe84d29)
 for(let d of [-1,1]){
  for(let i=0;i<9;i++)box(-11.837-1.64*i,.018,2+3.607*d,.956,.035,.16,white)
  for(let i=0;i<3;i++)rod(-19.26-i*1.72,.026,2,-18.182-i*1.72,.026,2+d*1.94,.131,0xffb636,.029)
 }
 b.block.venue({...board,name:'起飞点',kind:'launch',radius:4.73,i:r.i})
 // A fire pit with individual stones and log seats.
 for(let k=0;k<13;k++){
  const a=k*TAU/13
  box(11+.827*cos(a),.127,-11+.827*sin(a),.337,.264,.331,k%2?0x857460:0xa09181)
 }
 for(let d of [-1,1]){
  rod(10.41,.23,-11+d*.41,11.45,.23,-11-d*.41,.152,beam)
  solid(11,.26,-11+d*2,2.5,.48,.472,stains[r.i%6])
 }
 b.block.venue({x:X+side*11,s:S-11,y:H,kind:'fire',radius:3.35,name:'篝火',i:r.i})
 if(r.kind==='tea'||r.kind==='bamboo'||r.kind==='fruit'||r.kind==='honey'||r.kind==='forest'||r.kind==='photo'){
  for(let i=0;i<4;i++)for(let j=0;j<5;j++){
   let u=7.85+i*4.7,v=10+j*2.97,h=4.05+random()*2.9
   if(r.kind==='tea'){
    for(let m=0;m<3;m++)forest.plant(5,...p(u+m*1.34,-.08,v),1.904,1.52,0x5f812b,random()*TAU)
   }else if(r.kind==='bamboo'){
    for(let m=0;m<7;m++){
     const x=u+(random()-.5)*1.416,z=v+(random()-.5)*1.33,H=h+.93*random()
     post(x,-.14,z,.08,H,0x527036)
     for(let k=2;k<6;k++)rod(x,k,z,x+.847*sin(k+m),k+.334,z+.667*cos(k+m),.054,0x627e30)
     forest.plant(5,...p(x,H-1,z),1.322,1.84,0x6e983e,random()*5)
    }
   }else trees(r.kind==='forest'?0:r.kind==='photo'?1:2,r.kind==='forest'?h*1.91:h,u,v,r.kind==='honey'?0xf3b9ca:r.kind==='photo'?0xd89927:r.kind==='forest'?0x375c3a:0x619437)
  }
 }else if(r.kind==='sky'||r.kind==='weather'){
  solid(14,.669,15,4.85,1.327,4.85,jade)
  post(14,1.26,15,.801,2.96,iron)
  rod(13.117,3.641,13.716,15.278,5.55,16.84,.419,white)
  const center=p(14,4.297,15)
  for(let i=0;i<28;i++){
   const point=a=>p(14+cos(a)*2.358,4.87+1.57*sin(a),15.645-1.281*sin(a))
   const a=point(TAU*i/28),c=point(TAU*(i+1)/28)
   b.tri(center,a,c,i%2?0xe3e6df:0xd4dbd6)
   if(i%7===0)b.rod(a,p(15.278,5.55,16.84),.047,iron)
  }
  sign(11.56,.81,15,'观测平台')
 }else if(r.kind==='camp'||r.kind==='flight'||r.kind==='ranch'){
  for(let [u,v,m] of [[11,11,0xca6637],[17,17,jade],[21,-14,brass]]){
   for(let d of [-1,1]){
    b.quad(p(u,2.819,v+2.1),p(u+2.694*d,.025,v+2.46),p(u+2.694*d,.025,v-2.46),p(u,2.819,v-2.1),m)
    b.tri(p(u,2.819,v+d*2.1),p(u-2.694,.025,v+d*2.46),p(u+2.694,.025,v+d*2.46),m)
    rod(u,2.84,v+2.127,u+2.756*d,.027,v+2.505,.078,white)
   }
   b.block.box(X+side*u,-S-v,3.69,4.311,H,H+2.04,'cloth')
  }
 }else{
  for(let i=0;i<3;i++){
   const u=9+i*4.46,v=13+(i%2)*2.4
   for(let d of [-1,1]){
    rod(u-.41,0,v+d*.731,u+.12,2.93,v,.086,timber)
    rod(u+.947,0,v+d*.282,u+.12,2.93,v,.066,timber)
   }
   box(u-.04,1.76,v,.172,1.832,2.58,beam)
   box(u-.14,1.759,v,.043,1.63,2.39,0xa8d1ce)
   for(let j=0;j<4;j++){
    b.tri(p(u-.17-j*.013,1.11,v-1.1),p(u-.17-j*.013,1.11,v+1.1),p(u-.17-j*.013,2.52-.24*j,v+.79*sin(j*1.73)),[white,0x709f9e,0x385959,0x4f815b][j])
   }
   b.block.box(X+u*side,-S-v,.815,2.28,H,H+2.54,'wood')
  }
 }
 // Ring of trees and a low split-rail fence on the uphill side.
 for(let k=0;k<9;k++)trees(r.i===13?2:r.i===4?1:0,6.19+random()*4.3,24.63,-19+5*k,r.i===13?0xefabb2:r.i===4?0xeab337:0x3a5537)
 fence(6.04,-18,5);fence(6.04,7,5)
 if(r.i>=3)flag(b,...p(-9.8,0,-9.4),random,5.5)
}
export function wayRoad(group,b,l,forest,s0,s1){
 const g=new Geo()
 for(let r of routes){
  if(s1<r.start-40||s0>=r.end+48)continue
  for(let s=max(s0,r.start);s<min(r.end,s1);s+=4){
   const n=rowAt(s),next=rowAt(s+4)
   const add=(q,k)=>{
    const p=pf(q.s),X=q.x+q.g*k
    const x=p.x+r.side*max((p.wd-.012)*p.g,(X-p.x)*r.side)
    return g.add(x,q.h+.005,-q.s,r.i===8?0xac6940:r.i<4?0x99876d:0xa18b66,k,q.dist)
   }
   const i=add(n,-4.046);add(n,4.046);add(next,4.046);add(next,-4.046);g.face(i,i+1,i+2,i+3)
   if(abs(s-r.mid)>41&&s>r.start+30&&s<r.end-30&&s%16===0)for(let k of [-1,1])marker(b,l,n,k,r)
  }
  for(let d of [1,-1]){
   const S=d>0?r.start-22:r.end+22
   if(S<s0||S>=s1)continue
   const p=road(S)
   pathSign(group,b,p.x+r.side*(p.wd+2.8)*p.g,p.h+2.116,S,r,d>0?'in':'out',p.yaw+(d<0?PI:0))
  }
  if(r.mid>=s0&&r.mid<s1){
   const Y=yard(group,b,l,r)
   lodge(group,b,l,r,Y);extras(group,b,l,forest,r,Y,rand(3641+r.i*33))
  }
 }
 if(g.pos.length){
  const m=g.mesh(gravelMat);m.castShadow=false;group.add(m)
 }
}
