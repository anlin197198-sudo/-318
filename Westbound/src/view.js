import * as T from 'three'
import {expose} from './aperture'
import {drawCab} from './cockpit'
import {hiker} from './sim'
import {inFrame,species} from './fauna'
import {inTunnel,waterAt,viewpointRange} from './route'
import {stopCamera} from './obstacles'
import {camera,scene,renderer,V,setSky,skyVars,haloTex} from './scene'
import {smooth,clamp,stage,pf,road,altitude,damp,easeAngle,rand,PI,TAU,abs,sin,cos,min,max,lerp,bin,stops,legLen} from './route'
import {chatCamera} from './talk'
import {foot,state,c,car,active,held} from './sim'
import {$,fmt} from './hud'
export const skyNames=['沿途天气','晴','薄雾','雨','雪']
export const view={mode:0,yaw:0,rot:0,pitch:0,range:7.3,tilt:.214,look:0,pan:0,zoom:1,photo:false,menu:true,art:0,stamp:true,free:0}
export const weather={wet:0,snow:0,fog:0,label:'晴'}
const random=rand(3187),pts=new Float32Array(3600),linePts=new Float32Array(7200)
for(let i=0;i<pts.length;i+=3){pts[i]=random()*52-26;pts[i+1]=random()*23-4;pts[i+2]=random()*52-26}
const snowG=new T.BufferGeometry(),rainG=new T.BufferGeometry()
snowG.setAttribute('position',new T.BufferAttribute(pts,3))
rainG.setAttribute('position',new T.BufferAttribute(linePts,3))
const snow=new T.Points(snowG,new T.PointsMaterial({color:0xf0f9ff,size:.125,transparent:true,opacity:.82,map:haloTex,depthWrite:false}))
const rain=new T.LineSegments(rainG,new T.LineBasicMaterial({color:0xd0edff,transparent:true,opacity:.37,depthWrite:false}))
rain.frustumCulled=snow.frustumCulled=false;scene.add(snow,rain)
function drops(dt){
 const p=camera.position
 if(inTunnel(p.x,-p.z)){rain.visible=false;snow.visible=false;return}
 rain.visible=weather.wet>.025;snow.visible=weather.snow>.025
 if(!rain.visible&&!snow.visible)return
 const speed=rain.visible?26:2.8
 for(let i=0;i<pts.length;i+=3){
  pts[i+1]-=speed*dt
  if(pts[i+1]<-5)pts[i+1]+=23
  pts[i]+=(rain.visible?4:sin(i+state.time*1.9)*1.2)*dt
  if(pts[i]>26)pts[i]-=52
  if(rain.visible){
   let j=i*2;linePts[j]=pts[i];linePts[j+1]=pts[i+1];linePts[j+2]=pts[i+2]
   linePts[j+3]=pts[i]-.086;linePts[j+4]=pts[i+1]+.62;linePts[j+5]=pts[i+2]+.023
  }
 }
 rain.position.copy(p);snow.position.copy(p)
 rain.material.opacity=weather.wet*.31;snow.material.opacity=weather.snow*.92
 rainG.attributes.position.needsUpdate=true;snowG.attributes.position.needsUpdate=true
}
export function weatherTick(dt,instant=false){
 let s=active().s,q=stage(s),f=pf(s),w=view.menu?'晴':state.weather?skyNames[state.weather]:f.snow>.59?'雪':q.weather
 weather.label=w
 for(const [a,b] of [['wet','雨'],['fog','薄雾'],['snow','雪']])weather[a]=instant?Number(w===b):damp(weather[a],Number(w===b),.53,dt)
}
export function setMode(kind){
 view.mode=kind;view.pan=view.look=0;view.zoom=1
}
export function resetView(){
 view.free=0;view.yaw=c.yaw;view.slide=0;view.inertia=0;view.rot=0;view.pan=view.look=0
}
export const filters=['原色','胶片','山岚','黑白']
const effects=['saturate(1.18) contrast(1.085) brightness(1.07)','sepia(.33) saturate(1.57) contrast(1.16) brightness(1.07)','saturate(.79) hue-rotate(12deg) brightness(1.12) contrast(1.05)','grayscale(1) contrast(1.22) brightness(1.1)']
export function applyFilter(){$('land').style.filter=effects[view.photo?view.art:0]}
export function orbit(dx,dy){
 if(view.photo&&view.field){view.rot-=dx*.000096*view.lens;view.fieldPitch=clamp(view.fieldPitch+dy*.000082*view.lens,-1.4,1.41)}
 else if(view.photo){view.rot-=dx*.0054;view.tilt=clamp(view.tilt+dy*.004,-.12,1.425)}
 else if(foot.on){if(foot.gear)foot.gear.free=1.84;state.walkView-=dx*.005;view.look=clamp(view.look+dy*.004,-1.21,1.19)}
 else{
  view.pan-=dx*.005;view.look=clamp(view.look+dy*.004,-.145,.86)
  view.free=performance.now()+1780
 }
}
export function zoom(f){if(view.photo&&view.field)view.lens=clamp(view.lens*f,9,76);else if(view.photo)view.range=clamp(view.range*f,foot.on&&!foot.gear ? .624 : foot.on ? 1.93 : 4.2,35);else view.zoom=clamp(view.zoom*f,.74,1.85)}
// While walking next to a parked car, slide the camera along a tangent to the
// nearest side. A head-on obstruction lifts the boom over the roof instead of
// hiding the character or driving the camera through a window.
function besideVehicle(eye,focus){
 const a=sin(c.yaw),b=cos(c.yaw),x=focus.x-c.x,z=focus.z+c.s
 const u=x*b+z*a,v=z*b-x*a
 const side=u-clamp(u,-1.17,1.17),end=v-clamp(v,-2.51,2.51)
 const gap=Math.hypot(side,end)
 if(gap<.001||gap>8)return
 const nx=(b*side-a*end)/gap,nz=(a*side+b*end)/gap
 const h=c.y+(car.sport?1.5:2.35)-focus.y
 if(h<=0&&eye.y>=focus.y)return
 const projected=(eye.x-focus.x)*nx+(eye.z-focus.z)*nz
 const depth=gap+projected
 if(depth>=.2)return
 const forward=max(0,-projected),tangent=Math.abs((eye.x-focus.x)*nz-(eye.z-focus.z)*nx)
 const low=1-smooth(.18,1.2,gap)
 const up=smooth(.02,1.11,.2-depth)*(1-smooth(1.05,2.64,tangent))*smooth(0,1.6,forward)
 eye.y+=up*max(0,focus.y+2.12+low*.93-eye.y)
 const pastRoof=h>0?max(1,(eye.y-focus.y)/h):1
 const margin=min(.079,gap*.47)
 const limit=(gap-margin)*pastRoof
 const push=max(0,forward-limit)
 eye.x+=nx*push;eye.z+=nz*push
}
// Blend the boom's azimuth and radius separately. A straight chord would
// move directly across the shoulders during the transition back to free walk.
function arcTo(eye,origin,x,z,w){
 if(w<=0){eye.copy(origin);return}
 if(w>=1)return
 const a=origin.x-x,b=origin.z-z,cx=eye.x-x,cz=eye.z-z
 const r=lerp(Math.hypot(a,b),Math.hypot(cx,cz),w)
 const angle=Math.atan2(a,b)+w*Math.atan2(b*cx-a*cz,a*cx+b*cz)
 eye.set(x+sin(angle)*r,lerp(origin.y,eye.y,w)+.107*sin(PI*w),z+cos(angle)*r)
}
export function makeView(dt,t,menu=false){
 const me=active(),x=me.x,s=me.s,y=me.y
 let fov=58,eye=camera.position,focus=V(x,y+1.18,-s),tilt=0
 const transfer=state.board&&!menu&&!view.finish
 const handoff=state.handoff&&!menu&&!view.photo&&!view.finish
 let dash=!menu&&!view.photo&&!view.finish&&!foot.on&&!transfer&&view.mode===2
 const duration=foot.on?.903:.659
 const reenter=handoff&&state.time-state.handoff.time<duration
 if(reenter&&!state.handoff.origin){
  state.handoff.origin=eye.clone()
  state.handoff.oldFov=camera.fov
  state.handoff.aim=camera.getWorldDirection(V()).multiplyScalar(eye.distanceTo(focus)).add(eye)
 }
 const handoffTime=handoff?state.time-state.handoff.time:10
 if(dash&&reenter&&handoffTime<.42)dash=false
 $('cockpit').hidden=!dash;car.root.visible=!dash
 hiker.man.visible=!!transfer||(!menu&&!foot.on)||foot.on&&(!state.first||view.photo||view.finish)
 if(menu){
  const a=c.yaw+.58+.12*sin(t*.195),dist=innerWidth/innerHeight<1?10.9:7.26+.2*sin(t*.16)
  fov=54
  eye.set(x-sin(a)*dist,y+2.06+.28*sin(t*.203),-s+cos(a)*dist)
  const m=innerWidth/innerHeight<1?.36:1.94
  focus.set(x-m*cos(a)+sin(a)*1.35,y+(innerWidth/innerHeight<1?1.11:1.69),-s-m*sin(a)-cos(a)*1.35)
 }else if(state.job?.lock&&!view.photo){
  const r=state.job.lock.board
  const a=cos(c.yaw),b=sin(c.yaw),d=5.28+1.14*(1-smooth(0,1.52,r.elapsed))
  eye.set(c.x+d*a-2.2*b,c.y+2.36,-c.s+d*b+2.2*a)
  focus.set(c.x+1.27*a,c.y+1.06,-c.s+1.27*b)
  stopCamera(eye,focus);fov=48.5
 }else if(state.talk){
  fov=chatCamera(eye,focus,state,foot,hiker)
 }else if(view.finish){
  const a=.185+.155*sin(t*.162),d=innerWidth/innerHeight>1.2?8.72:12.9
  fov=48;eye.set(x-sin(a)*d,y+1.94+.15*sin(t*.203),-s+cos(a)*d)
  const turn=-.225+.047*cos(t*.16)
  focus.copy(eye).add(V(sin(turn),.091,-cos(turn)))
 }else if(transfer){
  const b=state.board,d=b.side
  if(!b.cam)b.cam={start:eye.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,cut:b.enter?state.first:view.mode===2}
  const p=b.elapsed/b.total,dist=innerWidth/innerHeight<1?1.41:1
  const k=b.enter?smooth(max(0,b.walk-1.08),b.walk+.081,b.elapsed):1
  car.body.updateWorldMatrix(true,false)
  const locate=(x,y,z)=>V(x,y,z).applyMatrix4(car.body.matrixWorld)
  // Start on the latch side so the first reach is visible. Follow the
  // swing to the rear quarter to reveal the sill, feet and driver's seat.
  const sweep=smooth(.235,1.672,b.time)
  const endTurn=b.enter?0:.52*smooth(b.total-b.walk-.21,b.total+.16,b.elapsed)
  const phi=lerp(-.601,.517,sweep)+.047*(p-.5)+endTurn
  const radius=(3.465+.13*cos(p*PI))*dist
  const pivot=locate(d*(1.212-.155*sweep),car.sport?.868:1.016,.108-.141*sweep)
  const from=locate(d*(1.172+cos(phi)*radius),(car.sport?1.477:1.671)+.19*(1-sweep),sin(phi)*radius)
  if(k<1){
   const a=b.preview
   const start=V(a.x-3.16*sin(state.walkView),a.y+2.03,-a.s+3.16*cos(state.walkView))
   besideVehicle(start,V(a.x,a.y+1.18,-a.s))
   arcTo(from,start,a.x,-a.s,k)
   besideVehicle(from,V(a.x,a.y+1.18,-a.s))
   pivot.lerp(V(a.x,a.y+1.16,-a.s),1-k)
  }
  eye.copy(from);focus.copy(pivot)
  eye.y=max(eye.y,altitude(eye.x,-eye.z)+.32,waterAt(eye.x,-eye.z)+.28)
  if(stopCamera(eye,focus)<2.24){
   const opts=[[3.38,2.31,3.09],[3.8,2.76,.13],[2.25,4.03,2.65],[2.99,4.41,-1.81]]
   let best=0
   for(let [x,y,z] of opts){
    const candidate=locate(d*x,y,z)
    const len=stopCamera(candidate,pivot)
    if(len>best){eye.copy(candidate);best=len}
    if(len>3.19)break
   }
  }
  const w=b.cam.cut?1:smooth(0,b.enter?.41:.48,b.elapsed)
  const actor=b.enter&&b.elapsed<b.walk?b.preview:c
  arcTo(eye,b.cam.start,actor.x,-actor.s,w)
  fov=lerp(b.cam.fov,51.7,w)
 }else if(view.photo&&view.field){
  hiker.man.visible=false
  if(!foot.on)car.root.visible=false
  const a=view.rot,p=view.fieldPitch
  fov=view.lens
  const h=foot.on?1.64-.38*foot.bend:car.sport?1.27:1.78
  eye.set(x,y+h,-s)
  focus.set(x+sin(a)*cos(p),eye.y-sin(p),-s-cos(a)*cos(p))
 }else if(view.photo){
  const r=view.range,a=view.rot
  const portrait=foot.on&&!foot.gear?smooth(2.96,1.27,r):0
  fov=lerp(49,27.4,portrait);focus.y=y+(foot.gear?.type==='wing'?2.97:foot.on?1.08:1.21)
  if(portrait)focus.lerp(hiker.joints.head.localToWorld(V(0,.074,0)),portrait)
  eye.set(focus.x-sin(a)*r*cos(view.tilt),focus.y+r*sin(view.tilt),focus.z+cos(a)*r*cos(view.tilt))
  eye.y=max(eye.y,altitude(eye.x,-eye.z)+.24,waterAt(eye.x,-eye.z)+.16)
  if(foot.on)stopCamera(eye,focus,{...c,sport:car.sport})
 }else if(foot.on&&foot.gear){
  const m=foot.gear,fly=m.type==='wing',a=state.walkView+(held('KeyV')?PI:0)
  const v=clamp(foot.speed/22),jump=clamp(foot.jump/5)
  if(state.first){
   const look=clamp(view.look+(fly?.267:.148)-m.pitch*.78,-1.2,1.2)
   eye.set(x+.18*sin(foot.yaw),y+(fly?1.57:1.626)-.068*m.bump,-s-.18*cos(foot.yaw))
   focus.set(eye.x+sin(a)*cos(look),eye.y-sin(look),eye.z-cos(a)*cos(look))
   fov=79+4*v;tilt=m.lean*.38
  }else{
   const pitch=clamp(view.look+(fly?.229+.105*jump:.185-m.pitch*.442),-.73,1.31)
   const r=(fly?11.58+v*1.7:4.82+v*.843)*view.zoom
   focus.set(x,y+(fly?2.94:1.136)-.097*m.bump,-s)
   eye.set(x-r*sin(a)*cos(pitch),focus.y+r*sin(pitch),-s+r*cos(a)*cos(pitch))
   eye.y=max(eye.y,altitude(eye.x,-eye.z)+.31,waterAt(eye.x,-eye.z)+.19)
   if(!fly)besideVehicle(eye,focus)
   const dist=stopCamera(eye,focus,{...c,sport:car.sport})
   if(dist<1.25){
    eye.set(x,y+1.585,-s);focus.set(x+sin(a),eye.y-.112,-s-cos(a));hiker.man.visible=false
   }
   fov=(fly?53:55)+v*5.1;tilt=m.lean*.137
  }
 }else if(foot.on){
  const a=state.walkView,sw=foot.swimming
  const bob=sin(foot.step*2)*foot.amp*.025+sw*(.045*sin(foot.gait*4.2))-.054*foot.land
  const walkY=y+1.63+bob-.38*foot.bend
  if(state.first){
   const tilt=clamp(view.look,-1.21,1.19)
   eye.set(x,walkY,-s)
   focus.set(x+sin(a)*cos(tilt),walkY-sin(tilt),-s-cos(a)*cos(tilt))
   fov=74+foot.pace*3
  }else{
   const tool=state.fieldTool,bow=tool===1
   const cooking=state.atStove
   const pitch=clamp((bow?.138:.18)+view.look,-.86,1.32),d=(tool?(bow?2.36:2.79):3.59+.39*foot.pace)*view.zoom
   const slide=(tool?.93:.32)*view.zoom
   focus.set(x,y+(tool?1.435:1.22)+sw*.27+bob*.21-.28*foot.bend,-s)
   eye.set(x-sin(a)*d*cos(pitch)+cos(a)*slide,focus.y+sin(pitch)*d,-s+cos(a)*d*cos(pitch)+sin(a)*slide)
   if(cooking){
    const center=V((x+cooking.x)*.5,y+.677,-(s+cooking.s)*.5)
    const angle=Math.atan2(cooking.x-x,cooking.s-s)+1.256
    const shoulder=V(center.x+sin(angle)*2.54,center.y+1.17,center.z-cos(angle)*2.54)
    eye.lerp(shoulder,cooking.amount);focus.lerp(center,cooking.amount)
   }
   eye.y=max(eye.y,altitude(eye.x,-eye.z)+.26,waterAt(eye.x,-eye.z)+.18)
   besideVehicle(eye,focus)
   let dist=stopCamera(eye,focus,{...c,sport:car.sport})
   if(dist<1.13){
    eye.set(x,walkY,-s)
    focus.set(x+sin(a)*cos(view.look),walkY-sin(view.look),-s-cos(a)*cos(view.look))
    hiker.man.visible=false
   }else{
    const shift=slide*(tool?.837:.8)*(1-(cooking?.amount||0))
    focus.x+=cos(a)*shift;focus.z+=sin(a)*shift
   }
   fov=(tool?(bow?45:52):56)+foot.pace*4.3
  }
 }else{
  if(performance.now()>view.free){view.pan=damp(view.pan,0,3.45,dt);view.look=damp(view.look,0,3.5,dt)}
  const groundSpeed=Math.hypot(c.speed,c.lateral)
   const slip=clamp(c.drift,-1.08,1.08)*smooth(2.2,10,c.speed)
   view.slide=damp(view.slide||0,slip,10.8,dt)
   view.inertia=damp(view.inertia||0,clamp(c.longG,-1,1),7.5,dt)
   view.yaw=easeAngle(view.yaw,c.yaw-view.slide*.68,7.79,dt)
  const rear=held('KeyV'),a=view.yaw+view.pan+(rear?PI:0)
  const v=clamp(groundSpeed/44)
  if(dash){
   eye.set(x-.41*cos(c.yaw)+.45*sin(c.yaw),y+(car.sport?1.19:1.61),-s-.41*sin(c.yaw)-.45*cos(c.yaw))
   focus.copy(eye).add(V(sin(c.yaw+clamp(view.pan-view.slide*.24,-1.6,1.6)),c.pitch-.023-view.look,-cos(c.yaw+clamp(view.pan-view.slide*.24,-1.6,1.6))))
   fov=72+7*v+view.inertia*1.05;tilt=c.roll*.41
  }else{
   let far=view.mode===1,air=view.mode===3
   let d=(air?13.1:far?10.65:7.61)*view.zoom+v*.82+view.inertia*.59+abs(view.slide)*1.25
   let h=(air?16.1:far?5.23:car.sport?2.99:3.58)*view.zoom+v*.21
   const diff=cos(a-c.yaw)
   eye.set(x-sin(a)*d,y+h-d*c.pitch*diff+view.look*d,-s+cos(a)*d)
   eye.y=max(eye.y,(state.course?state.course.floor(eye.x,-eye.z):altitude(eye.x,-eye.z))+1.08)
   const ahead=air?5.7:2.7
   focus.set(x+sin(a)*ahead,y+(far?1.48:car.sport?1.06:1.29)+c.pitch*ahead*diff,-s-cos(a)*ahead)
   fov=(air?57:56)+v*9+view.inertia*2.51;tilt=-clamp(c.latG,-1,1)*v*.018
  }
  if(!dash&&!state.course&&abs(c.off)>6.2){
   const pivot=V(x,y+1.35,-s)
   if(stopCamera(eye,pivot)<3.7){
    // Preserve visibility when reversing up to the face of a building.
    eye.set(x-sin(a)*1.48,y+6.13,-s+cos(a)*1.48)
    focus.set(x+sin(a)*.65,y+1.04,-s-cos(a)*.65)
    stopCamera(eye,pivot)
   }
  }
  const u=c.shockTime,fade=Math.exp(-u*7.8),k=fade*c.shake
  const side=(c.shockX*.36*sin(u*26)+c.shake*.103*sin(u*84))*fade
  const jolt=-c.shockZ*fade*sin(u*30)*.84
  eye.x+=cos(a)*side+sin(a)*jolt
  eye.z+=sin(a)*side-cos(a)*jolt
  eye.y+=c.bump*.022*sin(t*53)+k*(.12*sin(u*89)-.31*sin(u*32))
  if(dash){
   focus.x+=cos(a)*side*.8+sin(a)*jolt;focus.z+=sin(a)*side*.8-cos(a)*jolt
   focus.y=eye.y+c.pitch-.023-view.look+(c.tiltP*.51+k*.026*sin(u*89))
  }
  tilt+=c.tiltR*.36+k*.029*sin(u*57)
  fov+=k*4.7*sin(u*21)
 }
 // Keep high and orbit cameras inside the arch when entering a tunnel.
 const inside=!state.course&&!transfer&&inTunnel(x,s)&&!(foot.on&&state.first&&!view.photo)&&!(view.photo&&view.field)
 if(inside){
   const q=road(-eye.z)
   eye.x=q.x+clamp((eye.x-q.x)/q.g,-5.59,5.59)*q.g
   eye.y=clamp(eye.y,q.h+.39,q.h+5.05)
   if(view.mode===3&&!view.photo&&!foot.on)focus.y=y+1.18
 }
 camera.lookAt(focus);camera.rotateZ(tilt)
 if(transfer){
  const b=state.board
  if(!b.cam.cut)camera.quaternion.slerp(b.cam.quaternion,1-smooth(0,b.enter?.41:.48,b.elapsed))
 }else if(reenter){
  const a=state.handoff,w=(foot.on?state.first:view.mode===2)?(dash||foot.on?1:0):smooth(0,duration,handoffTime)
  arcTo(eye,a.origin,x,-s,w);fov=lerp(a.oldFov,fov,w)
  if(foot.on&&!state.first&&w>0&&w<1){
   besideVehicle(eye,focus)
   stopCamera(eye,focus,{...c,sport:car.sport})
  }
  focus.lerp(a.aim,1-w);camera.lookAt(focus);camera.rotateZ(tilt*w)
 }
 if(abs(camera.fov-fov)>.006){camera.fov=fov;camera.updateProjectionMatrix()}
 setSky(t,menu?17.21:state.hour,s,x,y,weather.wet,weather.snow,weather.fog,weather.snow,menu,state.course?.skid?state.course.floor(x,s):0)
 drops(dt)
}
const glow=$('fx'),position=V(0,0,0)
export function draw(){
 const a=view.photo&&view.field?inFrame(camera):null
 const h=state.talk?.kind==='host'?state.talk.site:null
 if(view.photo&&view.aperture!==false&&foot.on&&!foot.gear&&!view.field&&view.range<3){
  const point=hiker.joints.head.localToWorld(V(0,.109,-.031))
  expose(camera.position.distanceTo(point),smooth(3,1.49,view.range)*.0227)
 }else if(view.aperture!==false&&a&&view.lens<29){
  const point=a.group.localToWorld(V(0,a.type===3?.3:species[a.type].size,0))
  expose(camera.position.distanceTo(point)+.33*a.scale,smooth(29,10,view.lens)*.012)
 }else if(h)expose(camera.position.distanceTo(V(h.x,h.y+1.566,-h.s))-.043,.0138)
 else renderer.render(scene,camera)
 if(view.photo){
  $('portraitView').hidden=!foot.on||!!foot.gear
  $('blurToggle').hidden=!foot.on&&!view.field
  $('blurToggle').textContent=view.aperture===false?'景深关':'景深开'
  $('wildMark').hidden=!view.field
  $('lensSwitch').textContent=view.field?'环拍 C':'长焦 C'
  if(view.field)$('wildMark').textContent=(56/view.lens).toFixed(1)+'×　'+(a?'●  '+species[a.type].name+'   ·   '+a.action:'野外观察')
 }
 if(!$('cockpit').hidden)drawCab(pf(c.s).tn?0:weather.wet)
 position.copy(skyVars.sunDir.value).multiplyScalar(200).add(camera.position).project(camera)
 if(inTunnel(camera.position.x,-camera.position.z)||position.z>1||position.z<0||abs(position.x)>1.4||abs(position.y)>1.3)glow.style.opacity=0
 else {
  let x=(position.x+1)*50,y=(1-position.y)*50
  glow.style.background='radial-gradient(circle at '+x+'% '+y+'%, #ffe9a7a1, #ffaf6358 4%, #ffa05122 14%, transparent 32%)'
  glow.style.opacity=String(skyVars.warm.value*(1-skyVars.overcast.value)*.89)
 }
}
export function snapshot(){
 draw()
 const src=$('land'),cv=document.createElement('canvas'),k=cv.getContext('2d'),w=cv.width=src.width,h=cv.height=src.height
 k.filter=effects[view.art];k.drawImage(src,0,0,w,h);k.filter='none'
 const s=active().s,q=stage(s),near=q.i<14&&viewpointRange(active().x,s,q)<93
 const wildlife=view.field?inFrame(camera):null
 const title=wildlife?species[wildlife.type].name+'  ·  '+q.name:near?q.place:q.name
 if(near)state.spots|=1<<q.i
 if(view.stamp){
  const size=min(w*.046,h*.085)
  const g=k.createLinearGradient(0,h*.57,0,h);g.addColorStop(0,'#0c141e00');g.addColorStop(1,'#071119b6')
  k.fillStyle=g;k.fillRect(0,h*.56,w,h*.44)
  k.font='800 '+size+'px "Microsoft YaHei"';k.fillStyle='#fff6da';k.fillText(title,w*.045,h-size*1.27)
  k.font='600 '+size*.31+'px Arial';k.fillText('G318     /     '+q.en+'     ·     '+fmt(state.hour),w*.046,h-size*.55)
  k.fillStyle='#ffaf48';k.textAlign='right';k.font='italic 900 '+size*.59+'px "Microsoft YaHei"';k.fillText('向西 318',w*.95,h-size*.74)
 }
 state.photoTotal++
 if(wildlife)state.sightings=(state.sightings||0)|(1<<wildlife.type)
 if(near||wildlife){
  const thumb=document.createElement('canvas')
  thumb.width=420;thumb.height=Math.round(420*h/w)
  thumb.getContext('2d').drawImage(cv,0,0,thumb.width,thumb.height)
  try{
   const data=thumb.toDataURL('image/jpeg',.75)
   if(near)localStorage.setItem('west318.photo.'+q.i,data)
   if(wildlife)localStorage.setItem('west318.wild.'+wildlife.type,data)
  }catch{}
 }
 const url=cv.toDataURL('image/jpeg',.95)
 const a=document.createElement('a');a.href=url;a.download='向西318-'+title+'-'+bin(state.photoTotal)+'.jpg';a.click()
 $('flash').animate([{opacity:.8},{opacity:0}],{duration:370})
 return (wildlife?'已记录「'+species[wildlife.type].name+'」':near?'已收集「'+title+'」印记':'旅途照片')+' · 已导出 JPG'
}
