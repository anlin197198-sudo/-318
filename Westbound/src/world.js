import * as T from 'three'
import {wayRoad} from './wayside'
import {onPath} from './backroads'
import {blenderModel} from './models'
import {tunnels,hairpin,terrainRow,waterRow,outer,backcountry,waterAt} from './route'
import {register,unregister} from './obstacles'
import {outlands,wayplaces} from './explore'
import {tunnel,entrance,chevron} from './tunnels'
import {bannerPost,cityBlock,towerLandmark,windFarm} from './streets'
import {V,col,scene,earthMat,lightMat,waterMat,roadMat,detailMat} from './scene'
import {Geo,Forest,boardTexture,plaque} from './geo'
import {clamp,lerp,PI,TAU,sin,cos,min,max,abs,pf,road,rand,hash,noise,stage,stops,END,altitude,ground,edge,rest,restSide,bin,smooth} from './route'
import {house,tower,bridge,flag,sign,palace,lamp,yak,write} from './buildings'
const step=192,chunks=new Map(),asphalt=col(0x51545a)
function make(id){
 const group=new T.Group(),s0=id*step,s1=s0+step,b=new Geo(),l=new Geo(),g=new Geo(),water=new Geo(),deck=new Geo(),forest=new Forest()
 const block=register(group);b.block=block
 const roll=rand(id*1179+256)
 let pr
 for(let s=s0;s<=s1;s+=4){
  let p=pf(s),wd=p.wd,ww=wd*p.g
  let c=asphalt.clone();c.b=wd*.01
  const uv=(x,y)=>deck.add(p.x+x*p.g,p.h-y,-s,c,x,p.dist)
  const k=uv(-wd,.002);uv(wd,.002)
  if(s!==s0)deck.face(k-2,k-1,k+1,k)
  if(p.tn&&pr&&pr.tn){
   tunnel(b,l,pr,p)
   for(let d of [-1,1]){
    const wall=(u,n)=>[u.x+d*u.g*n,u.h,-u.s]
    block.rail(wall(pr,6.76),wall(p,6.76),.27,'solid',-1,6.2)
    block.rail(wall(pr,12),wall(p,12),.13,'solid',-7,12)
   }
  }
  if(!p.tn&&p.turn>.49&&abs(p.curve)>.012&&s%12===0&&!onPath(p.x+(p.curve>0?-1:1)*(p.wd+.98)*p.g,s,2))chevron(group,b,p)
  for(let dir of [-1,1]){
   let point=(q,o,h)=>[q.x+dir*(q.wd+o)*q.g,q.h+h,-q.s]
   if(pr){
    b.quad(point(pr,-.045,-.03),point(pr,.55,-.033),point(p,.55,-.033),point(p,-.045,-.03),0x918a7c)
    b.quad(point(pr,.55,-.033),point(pr,.55,-.4),point(p,.55,-.4),point(p,.55,-.033),0x65645f)
    if(p.ct>.8){
     b.quad(point(pr,.45,.093),point(pr,5.6,.093),point(p,5.6,.093),point(p,.45,.093),0xafa89b)
     b.quad(point(pr,.45,-.035),point(pr,.45,.093),point(p,.45,.093),point(p,.45,-.035),s%8?0xebe7d7:0x434748)
    }
    if(!p.tn&&(p.br>.01||(p.gb>.09&&dir===p.side)||(p.lk>.1&&dir===1)||(p.snow>.12&&dir===1&&rest(p.s)===0))){
     block.rail(point(pr,.44,.68),point(p,.44,.68),.079)
     b.rod(point(pr,.44,.68),point(p,.44,.68),.145,0xb9c2bd,.25)
     b.rod(point(pr,.44,.53),point(p,.44,.53),.12,0x687481,.086)
     b.post(...point(p,.5,-.22),.118,.98,0x919792)
     if(s%8===0)l.box(...point(p,.40,.79),.114,.098,.1,dir<0?0xf7c047:0xfdf3cc)
    }else if(!p.tn&&s%24===0&&p.ct<.12&&rest(s)===0&&!onPath(point(p,.92,0)[0],s,2)){
     b.post(...point(p,.92,-.25),.143,1.03,0xfaf5dc)
     b.post(...point(p,.92,.42),.153,.225,0x303334)
     l.box(...point(p,.92,.54),.097,.095,.173,dir>0?0xff5020:0xffcf39)
    }
   }
  }
  let a=stops[max(0,stage(s+270).i-1)],d=stage(s+270)
  let blend=smooth(d.s-270,d.s+250,s)
  let base=col(a.grass).lerp(col(d.grass),blend),stone=col(a.rock).lerp(col(d.rock),blend)
  for(let m=0;m<2;m++){
   let direction=m?1:-1
   let offsets=terrainRow(s)[m]
   for(let q=0;q<offsets.length;q++){
    let {r,x:xx,h:hh}=offsets[q],off=direction*r
    let c=base.clone()
    let scatter=noise(xx*.052,s*.053)
    const gray=smooth(.34,.87,Math.abs(ground(p,off+1)-ground(p,off-1))*.36+scatter*.38+smooth(60,180,r)*.21)
    c.lerp(stone,gray)
    if(p.ct>.5)c.lerp(col(0x757370),p.ct*.84)
    if(r<edge(p,direction)+.95)c.lerp(col(0xb1a18a),.78)
    let mlt=(.73+scatter*.34+noise(xx*.016,s*.015)*.19)*(.92+roll()*.14)
    const ix=g.add(xx,hh,-s,c,0,0,mlt),cols=offsets.length*2
    if(s>s0&&q>0){
     if(m)g.face(ix-cols-1,ix-cols,ix,ix-1)
     else g.face(ix-cols,ix-cols-1,ix-1,ix)
    }
   }
  }
  if(pr&&(p.gb||p.lk||p.br)){
   const a=waterRow(pr),d=waterRow(p)
   water.quad([a.lo,a.y,-pr.s],[a.hi,a.y,-pr.s],[d.hi,d.y,-s],[d.lo,d.y,-s],0xffffff)
  }
  pr=p
 }
 // Place features deterministically so travelling back through a section restores it.
 for(let n=0;n<1700;n++){
  const s=s0+roll()*step,p=road(s),f=pf(s),side=roll()>.5?1:-1
  const tree=n<400,grass=n>=400&&n<1610,far=n>=125&&n<400
  let off=side*((tree?2.75:grass?.25:2)+edge(p,side)+(far?35+roll()*99:tree?roll()*34:grass?(roll()**2)*13:roll()*42))
  if(f.tn||f.br>.06||f.lk>.07&&side>0||f.gb>.20&&side===f.side||f.ct>.62)continue
  let x=p.x+off*p.g,h=altitude(x,s),a=roll()*TAU
  let i=f.i
  if(onPath(x,s,2))continue
  if(tree){
   if(roll()>f.trees*(far?1.37:.86)*(1-.93*f.snow)||abs(s-stops[i].s)<101&&abs(off)<36)continue
   let kind=f.fall>.23&&roll()<.85?1:i===13||i===0||i===1?2:0
   let size=(5.6+roll()*8.7)*(1.05-f.snow*.47)*(kind===2?.86:1)
   let c=kind===1?[0xc48124,0xc89634,0xeeb947,0x9c6c1b]:i===13&&kind===2?[0xedabb1,0xdf9990,0xffc7c5,0x758641]:kind===2?[0x59833c,0x61782c,0x778735,0x386737]:[0x385132,0x204c3d,0x2a5936,0x456533]
   let width=size*(.80+roll()*.51),tint=c[Math.floor(roll()*4)]
   if(h<waterAt(x,s)-.1)continue
   forest.plant(kind,x,h-.31,-s,width,size,tint,a,far)
   block(x,-s,width*.0105,'wood',h-.6,h+.62*size)
  }else if(grass){
   if(f.snow>.57||roll()>.84-.37*f.gb)continue
   let c=col(f.grass).lerp(col(0xffce6b),roll()*.44).multiplyScalar(.62+roll()*.86)
   let size=.20+roll()*.49
   forest.plant(3,x,h-.08,-s,size*1.65,size,c,a,n%3!==0)
  }else{
   let stone=roll()<.58||i===8||i===10
   let sz=stone?.5+roll()*2.93:.66+roll()*1.89
   let scale=sz*(1-f.field*.26)
   if(stone&&scale>1.36&&h>=waterAt(x,s))block(x,-s,scale*.32,'rock',h-.35,h+scale*.414-.24)
   forest.plant(stone?4:5,x,h-.24,-s,scale,scale*.63,stone?f.rock:0x67672a,a)
  }
 }
 for(let s=s0;s<s1;s+=12){
  let p=pf(s)
  if(p.ct>.44&&s<END+72){
   for(let side of [-1,1]){
    let x=p.x+side*(p.wd+3)*p.g
    if(s%24===0){block(p.x+side*(p.wd+.67)*p.g,-s,.11,'steel');lamp(b,l,p,side);bannerPost(group,b,p,side)}
    if(s%24!==0&&abs(((s%128)+128)%128-32)>7){block(x,-s,.077);forest.plant(2,x,p.h,-s,7.15,8.25,roll()>.6?0x688830:0x456b43,0)}
   }
  }
  if(p.ct<.25&&p.br<.1&&s%72===0&&p.gb<.5&&!p.tn&&!pf(s+72).tn&&p.turn<.3&&pf(s+72).turn<.3){
   let x=p.x-10.7*p.g
   if(onPath(x,s,1)||onPath(pf(s+72).x-10.7*pf(s+72).g,s+72,1))continue
   block(x,-s,.14,'wood',p.h-.85,p.h+8.5);b.post(x,p.h-.85,-s,.27,9.35,0x675f54)
   b.box(x,p.h+7.9,-s,3.28,.16,.16,0x4c4d4e)
   let q=pf(s+72)
   for(let d of [-1.37,1.37]){
    let X=q.x-10.7*q.g
    let last
    for(let j=0;j<=6;j++){
     let t=j/6,n=[lerp(x,X,t)+d,lerp(p.h,q.h,t)+8.21-sin(PI*t)*1.32,-s-72*t]
     if(last)b.rod(last,n,.035,0x28282a);last=n
    }
   }
  }
 }
 for(let s=s0;s<s1;s+=32){
  let p=pf(s)
  if(p.ct>.15&&s<END-30){
   cityBlock(group,b,l,forest,s,roll,block)
  }
 }
 const inside=s=>s>=s0&&s<s1
 for(let q of stops){
  if(inside(q.s+90)&&q.i!==14)sign(group,b,q.s+90,stops[q.i+1].name,stops[q.i+1].en,false,true)
  if(inside(q.s-84)&&q.i>0)sign(group,b,q.s-84,q.name,q.en)
  if(q.i>0&&q.i<14){
   for(let k=-5;k<=6;k++)for(const side of [-1,1]){
    let s=q.s+k*17;if(!inside(s))continue
    let p=road(s),f=pf(s)
    if(f.gb&&side===f.side||f.lk&&side===1)continue
    let x=p.x+side*(15+roll()*3)*p.g
    house(b,l,x,altitude(x,s),-s,roll,q.i>=3,k===0)
    if(k%3===1)lamp(b,l,p,side)
   }
  }
  if(q.i===14)continue
  let spot=q.spot
  if([3,4,6,8,10,11,13].includes(q.i)&&inside(spot+17)){
   const ss=spot+17,p=road(ss),d=restSide(ss),x=p.x+d*(p.wd+7.4)*p.g
   let model=blenderModel('summit');model.position.set(x,p.h-.161,-ss);model.rotation.y=-p.yaw-.7*d
   model.scale.setScalar(.84);group.add(model);block.box(x,-ss,2.9,2.9,p.h-.22,p.h+7)
  }
  if(inside(spot-48))sign(group,b,spot-48,q.place,'VIEWPOINT',true)
  if(inside(spot)&&[2,7].includes(q.i))bridge(b,l,spot)
  if(inside(spot)){
   let p=road(spot),side=restSide(spot),x=p.x+side*(p.wd+9)*p.g
   if(pf(spot).br<.1){
    b.box(x,p.h-.5,-spot,2,.92,1.2,0x9f927e)
    b.box(x,p.h+1.04,-spot,1.52,2.32,.64,0xf2eddb)
    b.box(x,p.h+2.22,-spot,1.56,.42,.68,0xb83a24)
    plaque(group,boardTexture('view'+q.place,384,448,(c,w,h)=>{
     write(c,'G318',192,78,'900 88px','#af2822');write(c,q.place,192,211,'bold 72px','#292d2b')
     write(c,'沿途印记  '+bin(q.i+1),192,340,'bold 39px','#55595b')
    }),x,p.h+1.035,-spot+.328,1.51,1.81)
    block.box(x,-spot,1.56,.7,p.h-.5,p.h+2.44)
    if(q.i>1)flag(b,x+side*1.95,p.h,-spot-8,roll,6)
   }
  }
 }
 for(let [a,z,name] of tunnels){if(inside(a))entrance(group,b,l,a,name,1);if(inside(z))entrance(group,b,l,z,name,-1)}
 wayplaces(group,b,l,forest,block,s0,s1)
 wayRoad(group,b,l,forest,s0,s1)
 if(inside(521))towerLandmark(group,b,l,pf(521))
 for(let t=15610;t<17400;t+=156)if(inside(t)&&!onPath(pf(t).x-93,t,4))windFarm(b,l,pf(t),-1)
 if(inside(END+120))palace(b,l,pf(END).x+5,pf(END).h+4,-END-223)
 if(inside(END-66))sign(group,b,END-66,'拉萨','LHASA',false,true)
 group.add(b.mesh(),l.mesh(lightMat))
 const terrain=g.mesh(earthMat);terrain.castShadow=false;group.add(terrain)
 const pavement=deck.mesh(roadMat);pavement.castShadow=false;group.add(pavement)
 if(water.pos.length){const m=water.mesh(waterMat);m.castShadow=false;group.add(m)}
 forest.fill(group);scene.add(group);chunks.set(id,group)
}
export function updateWorld(s,immediate=false,quality=1,x=road(s).x){
 outlands(x,s,quality)
 let i=Math.floor(s/step),n=[4,6,8][quality]
 for(const [id,g] of chunks)if(abs(id-i)>n+1){
  unregister(g);scene.remove(g);g.traverse(m=>{if(m.userData.own)m.geometry.dispose();if(m.userData.instance)m.dispose()});chunks.delete(id)
 }
 for(let d=0;d<=n;d++)for(const id of (d===0?[i]:[i+d,i-d])){
  if(!chunks.has(id)){
   make(id);if(!immediate&&d>=2)return
  }
 }
}
