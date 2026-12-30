import * as T from 'three'
import '../src/game'
import {driverView} from '../src/driver'
import {degrees,actualSpeed} from '../src/handling'
import {padMotion} from '../src/skidpad'
import {sun,hemi,V,setSky} from '../src/scene'
import {sin,cos,smooth} from '../src/route'

const W=1920,H=1080,DUR=36,cream='#fff9eb',gold='#ffc275',mint='#85f9d1'
const SHOTS=[
 [0,-1,0,'向西 318','驾驶手感实测'],
 [3.5,0,0,'方向盘总行程 900°',''],
 [8.5,80,0,'松开油门',''],
 [14,80,0,'渐进刹车','按住 S'],
 [18,80,0,'紧急制动','按住 Shift + S'],
 [22,65,1,'',''],
 [27.5,65,1,'反打回正',''],
 [32,-1,1,'练车场','驾驶调校']
]
window.initFilm=async(w,h)=>{
 const game=window.test,{renderer:r,camera:cam,scene,c,car,state}=game
 const pending=[]
 scene.traverse(o=>{const a=o.material?.map?.image;if(a?.decode)pending.push(a.decode())})
 await Promise.all(pending);await document.fonts.ready
 game.prefs.quality=2
 r.setPixelRatio(1);r.setSize(w,h,false);cam.aspect=w/h
 const sheet=document.createElement('canvas')
 sheet.width=W;sheet.height=H
 const b=sheet.getContext('2d'),tex=new T.CanvasTexture(sheet)
 tex.colorSpace=T.SRGBColorSpace
 const ui=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}))
 quad.frustumCulled=false;ui.add(quad)
 const box=(x,y,w,h,c)=>{b.fillStyle=c;b.fillRect(x,y,w,h)}
 function ink(str,x,y,size,tone=cream,align='left',weight=650){
  b.font=weight+' '+size+'px "Microsoft YaHei UI", "Microsoft YaHei", Arial'
  b.textAlign=align;b.fillStyle=tone;b.fillText(str,x,y)
 }
 const shade=(x,y,X,Y,from,to)=>{
  const g=b.createLinearGradient(x,y,X,Y)
  g.addColorStop(0,from);g.addColorStop(1,to)
  box(0,0,W,H,g)
 }

 let active=-1,t,clock=0
 function change(i){
  if(t)game.endBench()
  clock=0;active=i
  const [,speed,sport]=SHOTS[i]
  game.keys.clear();state.lock=900;state.brakeFeel=1;state.sensitivity=1
  if(speed<0){
   t=null
   car.switchType(sport);game.enter(i?29444:29385)
   state.auto=true;c.speed=13.8
  }else{
   game.beginBench({mode:6,manual:true,sport,speed,surface:0,stability:0,load:0})
   t=game.trialRun();t.dt=0
  }
  game.fauna.forEach(a=>a.group.visible=false)
  game.kit.props.root.visible=false
  const radius=t?25:42
  Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius})
  sun.shadow.camera.updateProjectionMatrix()
 }
 function simulate(i,seconds){
  while(clock<Math.round(seconds*90)){
   const q=clock++/90,k=game.keys
   k.clear()
   if(!t)game.physics(1/90,0,0,()=>{})
   else{
    if(i===1){
     if(q<1.19)k.add('KeyD')
     if(q>=2.11&&q<3.46)k.add('KeyA')
    }else if(i===3||i===4){
     k.add('KeyS')
     if(i===4)k.add('ShiftLeft')
    }else if(i>=5){
     if(q<.78)k.add('KeyD')
     else if(q<1.21)k.add('KeyA')
     if(q>.29&&q<.71)k.add('Space')
     if(q>.71&&q<1.7)k.add('KeyW')
    }
    game.benchStep(1/90)
   }
  }
  if(t)padMotion(t,c,t.t)
  game.pose(0,0,0,0);game.updateWorld(c.s,false,2,c.x)
  game.traffic.forEach(v=>v.m.visible=false)
 }
 function overlay(time,i,s,len,u,dash){
  b.clearRect(0,0,W,H)
  const [,,sport,title,sub]=SHOTS[i],q=clock/90,angle=Math.round(c.handAngle*degrees)
  const wheel=angle?(angle>0?'右 ':'左 ')+Math.abs(angle)+'°':'回正 0°'
  const v=(actualSpeed(c)*3.6).toFixed(1)+' km/h'
  const drift=i>=5&&t
  const move=q<.29?'D  右转':q<.71?'D + 空格  拉手刹':q<.78?'D + W  松开手刹':q<1.21?'A + W  反打补油':q<1.7?'W  逐步回正':'松油门  稳住车身'
  if(!dash)shade(0,616,0,1052,'#06131b00','#06131bf8')
  shade(0,0,0,dash?526:262,'#071622e6','#08131b00')
  if(!t)shade(0,0,1240,0,'#031521c7','#04152100')
  const opacity=smooth(.015,.32,s)*smooth(.04,.34,len-s),x=103+19*(1-opacity)
  b.save();b.globalAlpha=opacity;b.shadowColor='#071118d6';b.shadowBlur=9;b.shadowOffsetY=3
  ink('向 西   3 1 8      /      '+(t?'0'+i+'     '+(sport?'流星  GT':'远征  4×4'):'山 野 公 路'),102,105,36,gold)
  ink(t?(drift?'0.5 倍速　·　':'')+'游戏实测     '+q.toFixed(2)+' s':'游戏画面     ·     虚构车型',1814,105,36,cream,'right',500)
  if(!t){
   if(!i){
    ink(title,x,559,164,cream,'left',800);box(x+5,649,74,8,gold);ink(sub,x+109,675,74,gold)
   }else{
    ink('F6',x,510,130,gold);ink(title,x+215,509,105)
    ink('G',x+2,648,115,gold);ink(sub,x+214,648,95)
    ink('按 2 换 GT，H 看示范，J 跟练',x+4,763,61,cream,'left',500)
   }
  }else if(dash){
   ink(title,x,231,77)
   ink(i===1?'长按 D 或 A 打满，松手回正':move,x,324,61,cream,'left',500)
   ink(wheel,1816,239,94,gold,'right',750)
   if(i===1){
    const px=1376,py=313,L=440
    box(px,py,L,7,'#fff9eb8b')
    for(let a=-1;a<=1;a++)box(px+L*.5*(1+a)-2,py-9,4,26,cream)
    box(px+L*.5*(1+c.steer)-7,py-14,14,36,gold)
   }else ink('侧滑 '+Math.abs(c.drift*degrees).toFixed(1)+'°',1817,326,62,mint,'right')
  }else{
   const braking=i===3||i===4
   const result=braking?(t.stopDist?.d??t.d).toFixed(2)+' m':drift?t.recordSlip.toFixed(1)+'°':v
   const desc=braking?(t.stopDist?'刹停距离':'已制动')+'   /   '+v:drift?'峰值侧滑角':'当前车速'
   ink(drift?move:title,x,866,83)
   ink(drift?'入弯 65 km/h　·　公路辅助':(braking?sub+'　·　':'')+'初速 80 km/h'+(braking?'':'　·　平地滑行'),x,953,60,cream,'left',500)
   ink(desc,1819,832,49,cream,'right')
   ink(result,1822,954,93,gold,'right',720)
  }
  b.restore()
  for(let j=0;j<SHOTS.length;j++){
   const xx=104+j*216
   box(xx,1005,200,5,'#ffffff46')
   if(j<=i)box(xx,1005,j===i?200*u:200,5,gold)
  }
  box(0,0,W,30,'#07151d');box(0,H-30,W,30,'#07151d')
  b.globalAlpha=1-smooth(0,.54,time)*smooth(0,.6,DUR-time)
  box(0,0,W,H,'#07151d');b.globalAlpha=1;tex.needsUpdate=true
 }

 function draw(time){
  const i=SHOTS.findLastIndex(a=>a[0]<=time)
  if(i!==active)change(i)
  const s=time-SHOTS[i][0],len=(SHOTS[i+1]?.[0]??DUR)-SHOTS[i][0],u=s/len,e=smooth(0,1,u)
  const dash=i===1||i===6
  simulate(i,i===2?Math.min(s,5):i===5||i===6?s*.5:s)
  let aim=V(c.x,c.y+.86,-c.s),d,az,hour=15.71,el,fov=43
  if(!t){
   hour=i?17.02:7.86
   d=i?13+3*e:13-3.36*e;az=c.yaw+(i?2.39+.33*e:.81+.45*e)
   el=i?3.85-1.27*e:3.34-1.23*e
   aim.add(V(cos(az)*d*.279,.6,sin(az)*d*.279))
  }else if(dash){
   const a=c.yaw
   cam.position.set(c.x-.41*cos(a)+.45*sin(a),c.y+(car.sport?1.19:1.61),-c.s-.41*sin(a)-.45*cos(a))
   aim=cam.position.clone().add(V(sin(a),c.pitch-.032,-cos(a)))
   fov=72
  }else if(i===5){
   d=9.2+.8*e;az=Math.PI+c.yaw*.34-.439+.374*e;el=2.21+1.94*e;fov=46;aim.y-=.67
  }else if(i===2){
   d=13-1.9*e;az=2.93-.58*e;el=4.81-2.45*e
  }else{
   d=12.1-1.6*e;az=1.84-.66*e;el=3.8-1.94*e
  }
  if(!dash)cam.position.copy(aim).add(V(sin(az)*d,el,-cos(az)*d))
  cam.lookAt(aim);cam.fov=fov;cam.updateProjectionMatrix()
  setSky(time,hour,c.s,c.x,c.y,0,0,0,0,false,t?604:0)
  hemi.intensity*=1.2;sun.intensity*=1.12
  car.root.visible=!dash;game.hiker.man.visible=!dash
  r.render(scene,cam)
  if(dash)driverView(c,car.sport,w,h,true)
  overlay(time,i,s,len,u,dash)
  r.autoClear=false;r.render(ui,ortho);r.autoClear=true
 }
 return {draw,gl:r.getContext()}
}
