import * as T from 'three'
import {onPath} from './backroads'
import {scene,col,earthMat,lightMat} from './scene'
import {Geo,Forest,boardTexture,plaque} from './geo'
import {register,unregister,collision} from './obstacles'
import {backcountry,outer,waterAt,noise,rand,road,altitude,pf,stage,stops,max,min,abs,floor,sin,cos,clamp,lerp} from './route'
import {write} from './buildings'

const wild=new Map()
let last=''
function makeTile(x0,s0,dir,id){
 const g=new Geo(),tile=new T.Group(),biome=pf(s0)
 for(let j=0;j<=96;j++)for(let k=0;k<=16;k++){
  const x=x0+dir*k*16,s=s0+j*4,h=backcountry(x,s)
  const gray=clamp(noise(x*.014,s*.013)*1.3+h/240-.49)
  const c=col(biome.grass).lerp(col(biome.rock),gray)
  const n=g.add(x,h,-s,c,0,0,.65+noise(x*.023,s*.017)*.67)
  if(j&&k){
   if(dir>0)g.face(n-18,n-17,n,n-1)
   else g.ix.push(n-18,n-1,n-17,n-17,n-1,n)
  }
 }
 const terrain=g.mesh(earthMat);terrain.castShadow=false;tile.add(terrain)
 wild.set(id,tile);scene.add(tile)
 return tile
}
function plantPatch(g,x0,s0,dir,w,d,seed){
 const forest=new Forest(),roll=rand(seed),p=pf(s0),block=register(g)
 const woods=.08+p.trees*.52
 for(let i=0;i<Math.round(w*d*.0046);i++){
  const x=x0+dir*roll()*w,s=s0+roll()*d,y=altitude(x,s)
  if(y<waterAt(x,s)||onPath(x,s,1.4)||abs(x-road(s).x)<max(140,road(s).g*142))continue
  const density=noise(x*.017,s*.012)
  if(roll()<woods*density){
   const size=5+roll()*9
   forest.plant(p.fall>.4?1:0,x,y-.3,-s,size,size,p.fall>.4?0xba7b32:roll()<.5?0x38513e:0x526637,roll(),true)
   block(x,-s,.0105*size,'wood',y-.76,y+size*.55)
  }else if(roll()<.3){
   const k=roll()*1.7+.32
   forest.plant(4,x,y-.23,-s,k,k*.62,p.rock,roll()*6)
  }else{
   const k=roll()*.75+.39
   forest.plant(3,x,y-.1,-s,k,k*.69,p.grass,roll()*6,true)
  }
 }
 forest.fill(g)
}
function retire(g){
 unregister(g);scene.remove(g)
 g.traverse(m=>{if(m.userData.own)m.geometry.dispose();if(m.userData.instance)m.dispose()})
}
export function outlands(x,s,quality){
 const a=floor(x/128),b=floor(s/192),t=a+':'+b+':'+quality
 if(last===t)return
 last=t
 const need=new Set(),X=a*128+64,S=b*192+96,range=[758,1070,1430][quality]
 for(let dir of [-1,1]){
  let u=dir*X
  for(let i=max(0,floor((u-range-outer)/256));i<=(u+range-outer)/256;i++){
   let start=dir*(outer+i*256)
   for(let j=floor((S-range)/384);j<=floor((S+range)/384);j++){
    const id='ridge'+start+','+j
    need.add(id)
    if(!wild.has(id))makeTile(start,j*384,dir,id)
   }
  }
  // Only nearby vegetation needs collisions. More patches are streamed as the player leaves the highway.
  for(let i=max(1,floor((u-322)/128));i<=(u+322)/128;i++){
   for(let j=b-2;j<=b+2;j++){
    let id='grove'+(dir*i)+','+j
    need.add(id)
    if(!wild.has(id)){
     const group=new T.Group()
     plantPatch(group,dir*i*128,j*192,dir,128,192,dir*i*3426+j*7841)
     scene.add(group);wild.set(id,group)
    }
   }
  }
 }
 for(let [key,g] of wild)if(!need.has(key)){retire(g);wild.delete(key)}
}
function stripedPavement(b,s0,s1){
 for(let s=s0;s<s1;s+=4){
  const p=pf(s),q=pf(s+4)
  if(p.ct<.992||s>37746)continue
  const lane=(u,v,offset,c,d)=>{
   const pt=(p,f)=>[p.x+f*d*p.g,p.h+offset,-p.s]
   b.quad(pt(p,u),pt(p,v),pt(q,v),pt(q,u),c)
  }
  for(let dir of [-1,1]){
   lane(49,63,.003,0x53565a,dir)
   lane(50,50.15,.014,0xdbdbd4,dir);lane(61.84,62,.014,0xdbdbd4,dir)
   const across=abs(((s+158)%128+128)%128-60)<8
   if(across){
    lane(p.wd+.31,145,.014,0x545859,dir)
    lane(p.wd+.47,14.47,.103,0x696b6c,dir)
    for(let j=0;j<6;j++)lane(p.wd+.83+j*.71,p.wd+1.13+j*.71,.12,0xf2eee3,dir)
   }else if(s%8===0)lane(55.91,56.09,.013,0xd4bd82,dir)
  }
 }
}

function tent(b,l,block,x,y,s){
 const z=-s,canvas=0xdf6526,hem=0x353930
 const pt=(u,v,w)=>[x+u,y+v,z+w]
 // Ridge tent with an open vestibule, guy lines, ground sheet and a roll mat.
 b.box(x,y+.02,z,3.25,.15,3.65,hem)
 b.box(x,y+.126,z+.22,2.51,.07,2.77,0x365661)
 for(const d of [-1,1]){
  b.quad(pt(0,1.75,-1.8),pt(d*1.72,.09,-1.82),pt(d*1.72,.09,1.86),pt(0,1.75,2.26),canvas)
  b.rod(pt(0,1.75,2.28),pt(d*1.73,.08,1.87),.083,hem)
  b.rod(pt(0,1.76,-1.81),pt(d*1.74,.06,-1.82),.062,0x453625)
  b.tri(pt(0,1.66,1.66),pt(1.65*d,.1,1.66),pt(.82*d,.1,1.66),0xf9b648)
  for(let t of [-1,1]){
   let a=pt(1.21*d,.65,1.25*t),c=pt(2.13*d,0,t*1.81)
   b.rod(a,c,.024,0xffcc47);b.post(c[0],c[1]-.08,c[2],.05,.21,hem)
  }
 }
 b.tri(pt(-1.71,.08,-1.79),pt(1.71,.08,-1.79),pt(0,1.69,-1.79),0x763a1f)
 b.rod(pt(0,1.76,-1.81),pt(0,1.76,2.28),.07,hem)
 b.rod(pt(-.6,.35,.88),pt(.62,.35,.88),.4,0xd4bc79)
 block.box(x,z,3.2,3.61,y-.24,y+1.78,'cloth')
 for(let d of [-1,1])for(let u of [-1,1])
  b.post(x+3.48+d*.41,y-.27,z+.42*u,.052,.91,hem)
 b.box(x+3.48,y+.66,z,1.04,.1,1.05,0xb27636)
 b.post(x+3.39,y+.7,z+.11,.18,.22,0xfff5d4)
 b.post(x+3.83,y+.7,z-.24,.24,.09,hem)
 l.box(x+3.83,y+.94,z-.24,.187,.34,.187,0xffae32)
 b.post(x+3.83,y+1.11,z-.24,.28,.065,hem)
 block.box(x+3.48,z,1.02,1.05,y-.28,y+.73,'wood')
}
let camp=null
export function campAt(){
 return camp?.pos??null
}
export function pitch(pos){
 if(camp){retire(camp.g);camp=null}
 if(!pos)return
 const {x,s}=pos,y=altitude(x,s)
 const b=new Geo(),l=new Geo(),g=new T.Group(),block=register(g)
 tent(b,l,block,x,y,s)
 block.venue({x:x+1.78,s:s-1.97,y,name:'我的营地',kind:'tent',radius:4.9})
 g.add(b.mesh(),l.mesh(lightMat));scene.add(g);camp={g,pos:{x,s}}
}
export function setCamp(foot,car,angle){
 if(camp&&Math.hypot(foot.x-camp.pos.x,foot.s-camp.pos.s)<8){
  pitch(null);return '已收好帐篷'
 }
 if(foot.swim||!foot.grounded)return '先回到干燥平地，再搭帐篷'
 for(const d of [0,.61,-.61,1.57,-1.57,3.14]){
  const x=foot.x+5.77*sin(angle+d)-1.25,s=foot.s+5.77*cos(angle+d),y=altitude(x,s)
  let free=true
  for(let u of [-1.64,0,1.65,3.5])for(let v of [-1.76,0,1.76]){
   const a=x+u,t=s+v,p=road(t),h=altitude(a,t)
   if(abs(h-y)>.46||waterAt(a,t)>h-.19||collision(a,t,1.26,h,2.7)||abs(a-p.x)<(p.wd+1.9)*p.g||onPath(a,t,-2.6)||
    Math.hypot(a-car.x,t-car.s)<4||Math.hypot(a-foot.x,t-foot.s)<1.3||pf(t).ct>.76)free=false
  }
  if(free){pitch({x,s});return '帐篷已搭好　·　靠近按 E 休息，按 K 收起'}
 }
 return '到公路外找块开阔平地再试试'
}
export function wayplaces(group,b,l,forest,block,s0,s1){
 stripedPavement(b,s0,s1)
}
