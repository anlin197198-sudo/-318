import * as T from 'three'
import {scene,haloTex} from './scene'
import {cos,sin,altitude,waterAt,abs,max,min,clamp,rand} from './route'
import {G} from './dynamics'

// Two pooled draw calls. Treads follow the four contact patches, spray and
// gravel keep their release velocity after a steering change or a jump.
const count=1280,cap=176,random=rand(812)
const dyn=(n,size)=>new T.BufferAttribute(new Float32Array(n*size),size).setUsage(T.DynamicDrawUsage)
const tyre=new T.BufferGeometry(),xyz=dyn(count*6,3),ink=dyn(count*6,4),uv=dyn(count*6,2)
tyre.setAttribute('position',xyz);tyre.setAttribute('color',ink);tyre.setAttribute('uv',uv)
tyre.setDrawRange(0,0)
function tread(){
 const c=document.createElement('canvas');c.width=c.height=64
 const g=c.getContext('2d')
 g.fillStyle='white'
 for(let i=0;i<4;i++)g.fillRect(3+i*15,0,12,64)
 g.globalCompositeOperation='destination-out'
 for(let i=0;i<4;i++)for(let j=0;j<=8;j++){
  const x=3+i*15,y=j*8
  g.beginPath();g.moveTo(x,y);g.lineTo(x+12,y+(i%2?3:-3))
  g.strokeStyle='rgba(0,0,0,.73)';g.lineWidth=1.76;g.stroke()
 }
 const tex=new T.CanvasTexture(c)
 tex.anisotropy=4;tex.wrapT=T.RepeatWrapping
 return tex
}
export function clearTracks(){
 for(const a of memory)a.good=false
 spray.length=n=cursor=0;last=spawn=stampAt=-1
 black.visible=scatter.visible=false;changed=true
}
const black=new T.Mesh(tyre,new T.MeshBasicMaterial({map:tread(),vertexColors:true,transparent:true,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
black.name='Tyre tracks';black.material.forceSinglePass=true
const cloud=new T.BufferGeometry(),dust=dyn(cap,3),tint=dyn(cap,4)
cloud.setAttribute('position',dust);cloud.setAttribute('color',tint)
const scatter=new T.Points(cloud,new T.PointsMaterial({map:haloTex,vertexColors:true,transparent:true,depthWrite:false,size:.57}))
scatter.name="Wheel spray"
for(const m of [black,scatter]){scene.add(m);m.frustumCulled=false;m.visible=false}
const fresh=()=>({x:0,s:0,t:-2,good:false,q:0})
const memory=Array.from({length:4},fresh),spray=[],stamps=new Array(count)
let cursor=0,n=0,spawn=0,stampAt=-1,last=-1,changed=false
const seq=[0,1,2,1,3,2]
function lay(i,x,s,y,yaw,t,level,pale){
 const a=memory[i]
 if(level<.025){a.good=false;return}
 const d=Math.hypot(x-a.x,s-a.s)
 if(a.good&&d<.22&&t-a.t<.116)return
 const w=.159,xx=cos(yaw)*w,ss=-sin(yaw)*w
 if(a.good&&d<2.5&&t-a.t<.17&&d>.001){
  const base=cursor*6,alpha=clamp(level*.88),next=a.q+d
  const rgb=pale?[.078,.108,.149]:[.014,.017,.019]
  for(let j=0;j<6;j++){
   const k=seq[j],past=k<2,side=k%2?1:-1
   xyz.setXYZ(base+j,(past?a.x:x)+side*(past?a.dx:xx),past?a.y:y,-(past?a.s:s)-side*(past?a.ds:ss))
   ink.setXYZW(base+j,...rgb,alpha)
   uv.setXY(base+j,k%2,past?a.q:next)
  }
  a.q=next%1
  stamps[cursor]={t,alpha}
  cursor=(cursor+1)%count;n=min(n+1,count);changed=true
 }
 Object.assign(a,{x,s,y,t,dx:xx,ds:ss,good:true})
}
export function wheelsOnGround(c,state,sport,wet,snow,soft,gravel){
 if(state.bench&&!state.course?.skid)return
 const time=state.time
 if(last>time+.06||time-last>.25){
  for(const a of memory)a.good=false
  if(last>time+.06){spray.length=n=cursor=0;stampAt=-1}
 }
 last=time
 const v=Math.hypot(c.speed,c.lateral)
 if(!c.grounded||v<1.2){for(const a of memory)a.good=false;return}
 const u=sin(c.yaw),z=cos(c.yaw),w=sport?.973:.983
 const road=max(soft,gravel?.64:0),water=max(wet*.67,clamp(c.depth*4))
 const wear=clamp(max(c.tyreF,c.tyreR,c.absActive*.268))
 const cover=max(road*.39,snow*.69,water*.29)
 const amount=clamp(max(wear,cover)*min(v/11,1))
 if(amount<.025){for(const a of memory)a.good=false;return}
 const emit=time>=spawn&&v>2.8
 if(emit)spawn=time+.018+.031*(1-amount)
 for(let i=0;i<4;i++){
  const rear=i>=2,side=i%2?1:-1,k=rear?-1.46:1.46
  const x=c.x+z*w*side+u*k,s=c.s-u*w*side+z*k
  const h=state.course?.skid?c.y:altitude(x,s),height=max(h,c.depth>.01?waterAt(x,s):h)
  const air=c.y+k*sin(c.pitch)+side*w*sin(c.roll)+(c.wheelY?.[i]||0)-height
  if(air>.109){memory[i].good=false;continue}
  const slip=max(rear?c.tyreR:c.tyreF,c.absActive*(rear?.176:.245))
  const level=height-h>.02?0:max(cover,slip)*clamp(v/4)
  lay(i,x,s,h+.026,c.yaw+(rear?0:c.roadAngle),time,level,snow>.65)
  if(!emit||!rear||spray.length>cap-5||slip<.16&&cover<.08)continue
  const plume=max(water,road,snow)
  const color=water>.22||snow>.32?[.65,.821,.98]:road>.12?[.52,.373,.197]:[.573,.593,.589]
  for(let j=0;j<1+amount*2;j++){
   const lateral=side*(.45+random()*2.73)+c.lateral*.56,along=c.speed*(.31+random()*.37)
   const life=.217+.41*random()
   spray.push({x,y:height+.062,s,born:time,life,color,alpha:(.21+.77*random())*max(plume,.5*wear),
    vx:z*lateral+u*along,vs:-u*lateral+z*along,up:.88+random()*min(3.55,v*.125),floor:height})
  }
 }
}
export function tyreEffects(state){
 if(state.bench&&!state.course?.skid||!state.drive){black.visible=scatter.visible=false;return}
 const time=state.time
 if(changed){
  xyz.needsUpdate=ink.needsUpdate=uv.needsUpdate=true;tyre.setDrawRange(0,n*6)
  changed=false
 }
 if((time>stampAt||time<stampAt-.16||state.course?.replay)&&n){
  stampAt=time+.155
  let active=0,fading=false
  for(let i=0;i<n;i++){
   const q=stamps[i],age=time-q.t
   if(age>=0&&age<25&&!state.course?.skid){active++;continue}
   fading=true
   const a=age<0?0:q.alpha*clamp((35-age)*.1)
   if(a>.006)active++
   for(let j=i*6;j<i*6+6;j++)ink.setW(j,a)
  }
  if(fading)ink.needsUpdate=true
  if(!active&&!state.course?.skid)n=cursor=0
 }
 for(let i=spray.length-1;i>=0;i--){
  const q=spray[i],t=time-q.born,p=t/q.life
  const y=q.y+t*(q.up-.5*G*t)
  if(t<0||p>=1||y<q.floor){spray.splice(i,1);continue}
 }
 for(let i=0;i<spray.length;i++){
  const q=spray[i],t=time-q.born,p=t/q.life
  const move=(1-Math.exp(-3.15*t))/3.15
  dust.setXYZ(i,q.x+move*q.vx,q.y+t*(q.up-.5*G*t),-q.s-move*q.vs)
  tint.setXYZW(i,...q.color,q.alpha*(1-p*p))
 }
 black.visible=n>0;scatter.visible=spray.length>0
 if(scatter.visible){cloud.setDrawRange(0,spray.length);dust.needsUpdate=tint.needsUpdate=true}
}
