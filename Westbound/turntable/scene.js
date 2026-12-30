import * as T from 'three'
import '../src/game'
import {setSky,sun,hemi,V,shadow} from '../src/scene'
import {groundCover} from '../src/undergrowth'
import {smooth,altitude} from '../src/route'
const {sin,cos,PI}=Math
const SHOTS=[
 [0,29385,7.09,'向西 318','成都　—　拉萨',0],
 [4.6,16492,14.9,'陆川','翻过垭口',1,1,0,0],
 [8.6,10925,15.2,'向晴','新都桥',2,3,1,2],
 [12.8,16503,16.08,'洛桑','理塘',1,2,2,0],
 [16.7,16494,15.74,'牧场','牦牛与铜铃',3],
 [21.6,29970,16.65,'然乌','等一条鱼',4,4,1,1],
 [26.2,16490,17.87,'营地','第一锅热饭',5,1,0,0],
 [31.3,29444,17.35,'向西 318','十五站　一路向西',0]
]
window.initFilm=async(W,H)=>{
 const t=window.test,{scene,camera:cam,renderer:r,c,foot:f,hiker:h,car,state,kit,routes}=t
 const p=kit.props
 const yak=t.animal(0),rim=new T.DirectionalLight(0xffe6b8,1.72)
 scene.add(rim,rim.target)
 scene.add(yak.group);yak.group.add(shadow(2.24,3.07))
 const pending=[]
 scene.traverse(o=>{
  let image=o.material?.map?.image
  if(image&&image.decode)pending.push(image.decode())
 })
 await Promise.all(pending);await document.fonts.ready
 r.setPixelRatio(1);r.setSize(W,H,false)
 cam.aspect=W/H
 t.prefs.quality=2;state.weather=1;state.autoClock=false
 const board=document.createElement('canvas')
 board.width=1920;board.height=1080
 const b=board.getContext('2d')
 const tex=new T.CanvasTexture(board);tex.colorSpace=T.SRGBColorSpace
 const overlay=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,depthTest:false,toneMapped:false})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 quad.frustumCulled=false;overlay.add(quad)
 const gold='#ffbd61',ivory='#fff8e9'
 function cards(t,i,sec,len,u){
  const [,,,title,where]=SHOTS[i],hero=i===0||i===7
  b.clearRect(0,0,1920,1080)
  const grad=b.createLinearGradient(0,550,0,1070)
  grad.addColorStop(0,'#04151b00');grad.addColorStop(1,'#030b1094')
  b.fillStyle=grad;b.fillRect(0,0,1920,1080)
  const shade=b.createRadialGradient(952,458,285,960,540,1188)
  shade.addColorStop(0,'#0d252a00');shade.addColorStop(1,'#13171158')
  b.fillStyle=shade;b.fillRect(0,0,1920,1080)
  if(hero){
   let a=b.createLinearGradient(0,0,1050,0)
   a.addColorStop(0,'#06161c81');a.addColorStop(1,'#07182000')
   b.fillStyle=a;b.fillRect(0,0,1100,1080)
  }
  const fade=smooth(.11,.71,sec)*smooth(.05,.55,len-sec)
  const x=116+27*(1-fade),y=hero?526:906
  const ink=(s,size,X,Y,tint,weight=700)=>{
   b.font=weight+' '+size+'px "Microsoft YaHei UI","Microsoft YaHei",Arial,sans-serif'
   b.fillStyle=tint;b.fillText(s,X,Y)
  }
  b.save();b.globalAlpha=fade
  b.shadowBlur=16;b.shadowColor='#07151ba3';b.shadowOffsetY=3
  if(hero){
   b.save();b.transform(1,0,-.12,1,0,0)
   ink('向西',159,x+56,y,ivory,900);ink('318',178,x+387,y+1,gold,900)
   b.restore()
   b.fillStyle=gold;b.fillRect(x,y+72,64,5)
   ink(where,60,x+94,y+96,ivory,500)
  }else{
   b.fillStyle=gold;b.fillRect(x,y-58,7,70)
   ink(title,78,x+34,y+2,ivory)
   ink(where,60,x+243,y+3,gold,500)
  }
  b.restore()
  for(let j=0;j<8;j++){
   b.fillStyle='#fff5';b.fillRect(116+j*212,994,198,4)
   if(j<=i){b.fillStyle=gold;b.fillRect(116+j*212,994,198*(j===i?u:1),4)}
  }
  b.fillStyle='#071319';b.fillRect(0,0,1920,38);b.fillRect(0,1042,1920,38)
  b.globalAlpha=1-smooth(0,.47,t)*smooth(0,.59,36-t)
  b.fillRect(0,0,1920,1080);b.globalAlpha=1;tex.needsUpdate=true
 }
 let previous=-1,anchor
 function locate(i){
  const [,s,hour,,,kind,look,coat,outfit]=SHOTS[i]
  t.enter(s);state.hour=hour;state.weather=1
  if(kind===4)kit.journey('water')
  else if(kind)t.mountFoot((i===2?routes[4]:routes[6]).x+(i===2?-.79:10.39),s,0)
  anchor={x:f.x,s:f.s,y:f.y,yaw:f.yaw}
  t.weatherTick(0,true)
  if(look)h.costume.change({look,coat,outfit,pack:i!==3})
  for(let a of t.traffic)a.m.visible=false
  yak.group.visible=kind===3;car.root.visible=!kind;h.man.visible=!!kind&&kind!==3
  p.root.visible=kind===4||kind===5
  for(const o of p.root.children)o.visible=false
  const rad=kind===0?43:kind===3?6:4.5
  Object.assign(sun.shadow.camera,{left:-rad,right:rad,bottom:-rad,top:rad});sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=kind?.004:.026
  sun.shadow.bias=kind?-.000034:-.00019
  groundCover(f.on?f.x:c.x,s,2,!!kind)
  previous=i
 }
 function frame(time){
  let i=0
  while(i<7&&time>=SHOTS[i+1][0])i++
  if(previous!==i)locate(i)
  const [start,s,hour,,,kind]=SHOTS[i]
  const sec=time-start,len=(SHOTS[i+1]?.[0]||36)-start,u=sec/len,e=smooth(0,1,u)
  let aim,blur=.0,radius,theta,elev,fov,focus
  state.time=time+2.13
  if(!kind){
   const end=i===7,z=s+sec*(end?9.57:10.46)
   const road=t.road(z),a=c.yaw=road.yaw
   Object.assign(c,{s:z,x:t.lane(z),y:road.h,pitch:Math.atan(road.dh/road.g),roll:-road.dh*sin(a),speed:end?9.57:10.46,steer:road.curve*19,lamps:1})
   t.pose(0,0,0,0)
   for(const w of car.wheels)w.w.rotation.x=-sec*c.speed/.456
   const shift=end?2.37:1.96
   aim=V(c.x-shift*cos(a),c.y+1.455,-z-shift*sin(a))
   theta=(end?-.48+.35*e:.76-.48*e)-a
   radius=end?9.55+5.4*e:9.28-1.04*e
   elev=end?2.14+3.33*e:1.36-.54*e;fov=end?43:48
  }else if(kind===3){
   const base=yak.group.position.set(anchor.x,anchor.y,-s)
   yak.group.rotation.y=-.32
   t.poseAnimal(yak,sec,0,1.2,.52*(1-smooth(.19,2.7,sec)),false,-.87,3.3)
   aim=base.clone().add(V(.17,1.068+.15*e,-.41-.35*e))
   radius=4.53-1.11*e;elev=.34-.18*e;theta=1.72+.57*e;fov=31;blur=.0071
  }else{
   const move=kind===2?1.22:0
   f.s=anchor.s+sec*move;f.y=altitude(f.x,f.s);f.gait=time
   f.speed=move;f.amp=move?.874:0;f.step=1.81+3.96*sec;f.cadence=3.96
   f.feet={};f.bend=kind===5?1:0
   if(kind===4)f.yaw=state.walkView=PI/2
   t.pose(0,0,0,0)
   if(kind===1){
    const herder=i===3
    h.costume.face.express(time,false,.075+.073*e)
    const face=h.joints.head.localToWorld(V(0,.071,-.024))
    aim=face.clone();aim.x+=herder?-.071:.043;aim.y-=herder?-.013:.009
    focus=face;radius=herder?1.19-.216*e:.899+.183*e
    theta=PI+(herder?-.16-.66*e:.86-.73*e);elev=.021+.031*e;fov=27.8;blur=.0167
   }else if(kind===2){
    aim=V(f.x+.24,f.y+1.098+.26*e,-f.s)
    theta=PI+.712-.497*e;radius=3.88-1.26*e;elev=.22+.12*e;fov=34;blur=.007
   }else if(kind===4){
    const a=f.yaw
    const cast={x:f.x+13.82,s:f.s+.1,y:t.waterAt(f.x+13.82,f.s)+.012,water:true,bite:sec>3.88}
    p.pose(f,state,2,null,0,1,.24*smooth(3.9,4.5,sec),cast,time,true)
    aim=V(f.x+.46,f.y+1.212,-f.s-.846)
    theta=-a+.84-.45*e;radius=4.33+.93*e;elev=.66+.71*e;fov=43
   }else{
    p.station({x:f.x,s:f.s+1.4,done:99},time)
    h.joints.head.rotation.x=-.22;h.joints.rarm.rotation.x=.65+.09*sin(2.7*time)
    aim=V(f.x,f.y+.681,-f.s-.732);theta=1.68+.53*e;radius=2.86-.39*e;elev=.69-.31*e;fov=39;blur=.0041
   }
  }
  cam.fov=fov;cam.position.copy(aim).add(V(sin(theta)*radius,elev,cos(theta)*radius))
  cam.lookAt(aim);cam.updateProjectionMatrix()
  setSky(time,hour,-aim.z,aim.x,aim.y,0,0,0,0,false)
  hemi.intensity*=kind===1?1.31:1.29
  sun.intensity*=kind===1?1.07:1.21
  rim.intensity=kind===1?2.22:kind?1.63:.54
  rim.color.set(kind===4?0xbaf3ff:kind===5?0xffa64b:0xffe2b9)
  rim.target.position.copy(aim)
  rim.position.copy(aim).add(V(sin(theta+2.265)*4,1.78,cos(theta+2.265)*4))
  t.expose(cam.position.distanceTo(focus||aim),blur)
  cards(time,i,sec,len,u)
  r.autoClear=false;r.render(overlay,ortho);r.autoClear=true
 }
 return {draw:frame,gl:r.getContext()}
}
