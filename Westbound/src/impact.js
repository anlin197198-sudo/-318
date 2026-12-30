import * as T from 'three'
import {scene,haloTex} from './scene'
import {road,pf,edge,clamp,cos,sin,min,max,abs,altitude,END,rand} from './route'
import {resetControls} from './handling'
import {impactDent} from './bodywork'
import {G,rebound,resolveImpulse,mass as bodyMass} from './dynamics'
import {scan,sweepBox} from './obstacles'

// A horizontal rigid body with a three-disc footprint. Coordinates are east x and forward s.
export function resetBody(c){
 resetControls(c)
 Object.assign(c,{spin:0,bodyDamage:null,lastImpact:null,longG:0,latG:0,mu:0,turnRate:0,parkHold:true,reverse:false,heldBrake:false,slip:0,gripUse:0,hand:false,roadType:"干燥",grounded:true,up:0,depth:0,airTime:0,airPeak:0,lastLanding:null,wheelY:[0,0,0,0],lateral:0,tiltP:0,tiltR:0,lift:0,dp:0,dr:0,dy:0,shake:0,shockX:0,shockZ:0,shockTime:10,cut:0,scrape:0,contact:null,streak:0})
 clearFX()
}
export function suspension(c,dt){
 for(const [key,v,k,b,r] of [['tiltP','dp',192,10,.16],['tiltR','dr',160,9,.19],['lift','dy',305,13,.079]]){
  const rest=key==='tiltP'?clamp(c.longG||0,-1.1,1.1)*.042:key==='tiltR'?clamp(c.latG||0,-1.1,1.1)*.063:0
  c[v]+=(-k*(c[key]-rest)-b*c[v])*dt
  c[key]=clamp(c[key]+c[v]*dt,-r,r)
 }
 c.shockTime+=dt;c.cut=max(0,c.cut-dt);c.scrape*=Math.exp(-12*dt)
 c.streak=max(0,c.streak-dt)
}
export function resolve(c,X,S,dt,npcs,state,sport){
 let hit=null
 const fx=sin(c.yaw),fs=cos(c.yaw),radius=sport?.991:1.005,half=sport?1.33:1.29
 let vx=fx*c.speed+fs*c.lateral,vs=fs*c.speed-fx*c.lateral
 const stepX=X-c.x,stepS=S-c.s
 const consider=(x,s,nx,ns,depth,kind,obj,fraction=1,ux=0,us=0)=>{
  if(hit&&(hit.fraction<fraction||hit.fraction===fraction&&hit.depth>=depth))return
  const px=x-radius*nx,ps=s-radius*ns,back=1-fraction
  hit={x:px-stepX*back,s:ps-stepS*back,nx,ns,depth,kind,obj,fraction,ux,us,rx:px-X,rs:ps-S}
 }
 const deformation=c.bodyDamage?.sport===!!sport?c.bodyDamage:null
 for(let along of [half-(deformation?.front||0),0,-half+(deformation?.back||0)]){
  const x=X+fx*along*cos(c.pitch),s=S+fs*along*cos(c.pitch)
  const base=c.y+along*sin(c.pitch),bottom=base+.095,top=base+(sport?1.38:2.11)
  if(!state.course)scan(x,s,radius,bottom,top,(nx,ns,depth,o)=>{
   consider(x,s,nx,ns,depth,o.kind)
  })
  for(let m of npcs){
   if(!m.m.visible||abs(s-m.s)>6.2||abs(x-m.x)>6.2)continue
   const rp=state.course?{yaw:0,dh:0,g:1,h:state.course.floor(m.x,m.s)}:road(m.s),a=rp.yaw+(m.angle||0),u=sin(a),v=cos(a),dx=x-m.x,ds=s-m.s
   const truck=m.i%5===0,van=m.i%3===1&&!truck
   const width=truck?1.066:.94,length=truck?3.16:van?2.37:2.21
   const side=dx*v-ds*u,fore=dx*u+ds*v
   const deck=rp.h+clamp(fore,-length,length)*rp.dh/rp.g
   const roof=truck?(fore*m.dir>1.21?2.32:3.094):van?1.94:1.52
   if(bottom>=deck+roof||top<=deck+.087)continue
   const speed=m.park>0||m.wait?0:m.dir*(state.bench?m.v:m.flowV??m.v)
   const ux=sin(rp.yaw)*speed+(m.kx||0),us=cos(rp.yaw)*speed+(m.ks||0)
   const relX=stepX-ux*dt,relS=stepS-us*dt
   const q=sweepBox(side-stepX*v+stepS*u,fore-stepX*u-stepS*v,relX*v-relS*u,relX*u+relS*v,width,length,radius)
   if(q)consider(x,s,q.nx*v+q.ns*u,q.ns*v-q.nx*u,q.depth,'vehicle',m,q.fraction,ux,us)
  }
 }
 c.x=X;c.s=S
 if(!hit)return
 let {nx,ns,depth,x,s,obj:m,kind,ux,us,fraction,rx,rs}=hit
 if(state.course)hit.floor=state.course.floor(x,s)
 const mass=bodyMass(sport)+(state.cargoMass||0),ratio=m?mass/(m.i%5===0?5480:m.i%3===1?2200:1570):0
 const lever=rs*nx-rx*ns
 const mx=m?x-m.x-ux*dt*fraction:0,ms=m?s-m.s-us*dt*fraction:0
 const otherLever=ms*nx-mx*ns
 const normal=(vx-ux)*nx+(vs-us)*ns+c.spin*lever-(m?.spin||0)*otherLever
 const tangent=rs*ns+rx*nx,otherTangent=ms*ns+mx*nx
 const slip=(vx-ux)*ns-(vs-us)*nx+c.spin*tangent-(m?.spin||0)*otherTangent
 // Separate the hulls along the collision normal without moving the car to the lane centre.
 const fix=min(.63,depth+.004)/(1+ratio)
 c.x+=nx*fix;c.s+=ns*fix
 if(m){m.s-=ns*fix*ratio;m.offset=(m.offset||0)-nx*fix*ratio}
 if(normal>=0)return
 const inertia=sport?2.16:2.38
 const otherInertia=!m?1:m.i%5===0?3.86:m.i%3===1?2.23:1.94
 const rubbing=(kind==='earth'?.52:kind==='wood'?.43:kind==='vehicle'?.32:.26)*(1-.27*(c.wet||0)-.43*(c.snow||0))
 const {j,t:friction,loss}=resolveImpulse(normal,slip,rebound(kind),rubbing,ratio,lever,tangent,otherLever,otherTangent,inertia,otherInertia)
 const before=Math.hypot(vx,vs)
 const dx=j*nx+friction*ns,ds=j*ns-friction*nx
 vx+=dx;vs+=ds
 c.speed=clamp(vx*fx+vs*fs,-36,66)
 c.lateral=clamp(vx*fs-vs*fx,-42,42);c.drift=0
 c.spin=clamp(c.spin+(lever*j+tangent*friction)/inertia,-4.7,4.7)
 if(m){
  m.kx=clamp(ux-ratio*dx,-23,23);m.ks=state.course?us-ratio*ds:clamp(us-ratio*ds,-30,30)
  m.spin=clamp((m.spin||0)-(otherLever*j+otherTangent*friction)*ratio/otherInertia,-4.3,4.3)
  // Only the rest of this tick travels at the new velocity.
  c.x+=dt*(1-fraction)*dx;c.s+=dt*(1-fraction)*ds
  m.preImpactX=(ux-m.kx)*dt*fraction;m.preImpactS=(us-m.ks)*dt*fraction
  m.preImpactT=dt*fraction
  m.park=max(m.park,.48+min(1.2,j*.07))
  if(j>1.45){
   let a=pf(m.s).yaw
   m.jolt=0
   m.kickP=clamp(-ratio*m.dir*(dx*sin(a)+ds*cos(a))/16,-1,1)
   m.kickR=clamp(-ratio*m.dir*(dx*cos(a)-ds*sin(a))/13,-1,1)
  }
 }
 state.auto=false
 const strength=clamp((j+.14*abs(normal)-.29)/22)
 if(abs(slip)>2.7&&(kind==='steel'||kind==='vehicle')){
  c.scrape=max(c.scrape,clamp(abs(slip)/22)*clamp(.14+j*1.3))
  if(!c.streak){particles(hit,.22*c.scrape,vx,vs,true);c.streak=.047}
 }
 if((strength<.026||c.crash>0&&strength<state.hit+.135)&&!(state.course?.follow&&!c.lastImpact))return
 c.crash=.195;state.hit=strength
 const fwd=clamp((dx*fx+ds*fs)/19,-1,1),side=clamp((dx*fs-ds*fx)/15,-1,1)
 c.cut=abs(fwd)*.32;c.dp+=fwd*2.37;c.dr+=side*2.65;c.dy-=strength*1.47
 c.shake=strength;c.shockTime=0;c.shockX=side;c.shockZ=fwd
 c.contact={kind,strength,side,slip:abs(slip),time:state.time}
 impactDent(c,rx*fs-rs*fx,-rx*fx-rs*fs,nx*fs-ns*fx,-nx*fx-ns*fs,j,sport)
 c.lastImpact={...c.contact,x,s,nx,ns,before,after:Math.hypot(c.speed,c.lateral),approach:-normal,fraction,impulse:j*mass,friction:friction*mass,loss:loss*mass,spin:c.spin,delta:Math.hypot(dx,ds)}
 if(strength>.08)particles(hit,strength,vx,vs,false)
}
// Local particles have their own ballistic trajectories, drag and floor contact.
const N=224,positions=new Float32Array(N*6),colors=new Float32Array(N*6)
const geometry=new T.BufferGeometry()
geometry.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage))
geometry.setAttribute('color',new T.BufferAttribute(colors,3).setUsage(T.DynamicDrawUsage))
const lines=new T.LineSegments(geometry,new T.LineBasicMaterial({vertexColors:true,blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false}))
scene.add(lines);lines.frustumCulled=false;lines.visible=false
const random=rand(291),bits=[],puffs=[]
for(let i=0;i<26;i++){
 const sprite=new T.Sprite(new T.SpriteMaterial({map:haloTex,transparent:true,depthWrite:false,color:0xd2c7ad}))
 sprite.visible=false;scene.add(sprite);puffs.push(sprite)
}
export function resetParticles(){clearFX()}
function clearFX(){bits.length=0;lines.visible=false;for(let p of puffs)p.visible=false}
function particles(h,p,vx,vs,slide){
 let floor=h.floor??altitude(h.x,h.s),hot=h.kind==='steel'||h.kind==='vehicle',speed=4+12*p
 if(hot)for(let i=0;i<(slide?7:15+59*p);i++){
  let a=(random()-.5)*speed*1.8,b=1+random()*speed*.5
  if(bits.length>=N)bits.shift()
  bits.push({x:h.x,y:floor+.39+random()*.36,s:h.s,vx:h.nx*b+h.ns*a+vx*.28,vs:h.ns*b-h.nx*a+vs*.28,vy:(random()-.22)*speed*.82,floor,life:.12+random()*.39})
 }
 for(let i=0;i<(slide?1:3+8*p);i++){
  let a=puffs.find(x=>!x.visible);if(!a)break
  a.visible=true;a.position.set(h.x,floor+.58,-h.s)
  a.material.color.set(hot?0xcdc9c1:0xc5aa88)
  a.userData={p,t:0,life:.37+.52*random(),vx:(random()-.5)*4+h.nx+vx*.16,vz:(random()-.5)*4-h.ns-vs*.16}
 }
}
export function impactFX(dt){
 for(let q of puffs)if(q.visible){
  const d=q.userData;d.t+=dt;const t=d.t/d.life
  q.position.x+=d.vx*dt;q.position.z+=d.vz*dt;q.position.y+=dt*.93
  q.scale.setScalar((.85+3.6*t)*(.5+d.p));q.material.opacity=(1-t)*.58
  if(t>=1)q.visible=false
 }
 for(let i=bits.length-1;i>=0;i--){
  const b=bits[i];b.life-=dt
  if(b.life<=0){bits.splice(i,1);continue}
  b.vy-=G*dt;b.x+=b.vx*dt;b.s+=b.vs*dt;b.y+=b.vy*dt
  if(b.y<b.floor+.04){b.y=b.floor+.04;b.vy=abs(b.vy)*.44}
 }
 lines.visible=bits.length>0
 if(!lines.visible)return
 bits.forEach((b,i)=>{
  const a=i*6,e=clamp(b.life*6)
  positions.set([b.x,b.y,-b.s,b.x-b.vx*.037,b.y-b.vy*.037,-b.s+b.vs*.037],a)
  colors.set([e*2.2,e*.89,e*.29,e*.92,e*.125,.009],a)
 })
 geometry.setDrawRange(0,bits.length*2);geometry.attributes.position.needsUpdate=geometry.attributes.color.needsUpdate=true
}
