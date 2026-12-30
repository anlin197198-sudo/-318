import * as T from 'three'
import '../src/game'
import {applySample} from '../src/review'
import {sun,hemi,V,setSky} from '../src/scene'
import {sin,cos,clamp,smooth} from '../src/route'

const W=1920,H=1080,DUR=36,cream='#fff9eb',gold='#ffbd5b'
const follow=reaction=>({mode:5,reaction,speed:80,gap:25,surface:0})
const wall={mode:1,obstacle:2,speed:80}
const SHOTS=[
 [0,null,'向西 318','公路物理实测'],
 [4,follow(.5),'反应 0.5 秒','停车净距'],
 [9,follow(1),'反应 1.0 秒','停车净距'],
 [14,follow(1.6),'反应 1.6 秒','追尾速差'],
 [19,{mode:3,surface:1,radius:65},'湿滑弯道','最大外偏'],
 [23,{mode:4,surface:2,incline:19,action:2},'雪坡拉手刹','向后滑动'],
 [27,wall,'对向碰撞','法向冲量'],
 [32,null,'物理试验场','回看每一帧']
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
 let active=-1,t,label,detail
 function change(i){
  if(t)game.endBench()
  active=i
  const params=SHOTS[i][1]
  if(!params){
   t=null
   game.enter(i?29444:29385);game.traffic.forEach(v=>v.m.visible=false)
  }else{
   game.beginBench({...params,sport:0,load:0})
   game.benchStep(22)
   t=game.trialRun()
   if(!t.done)throw Error('unfinished dynamics')
   if(t.follow){
    if(!!t.impact!==(i===3))throw Error('unexpected contact')
    label=t.impact?(3.6*t.impact.approach).toFixed(1)+' km/h':t.clearance.toFixed(2)+' m'
    detail='两车均为 80 km/h　·　初始净距 25 m'
   }else if(i===4){
    label=t.peakOut.toFixed(2)+' m'
    detail='初速 80 km/h　·　目标半径 65 m'
   }else if(i===5){
    label=(-t.d).toFixed(2)+' m'
    detail='纵坡 19%　·　从静止开始，计时 4 秒'
   }else{
    label=(t.impact.impulse/1000).toFixed(2)+' kN·s'
    detail='越野车 80 km/h　·　迎面货车 30 km/h'
   }
  }
  game.fauna.forEach(a=>a.group.visible=false)
  game.kit.props.root.visible=false
  const radius=t?24:46
  Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius})
  sun.shadow.camera.updateProjectionMatrix()
 }
 function overlay(time,i,s,len,u,f){
  b.clearRect(0,0,W,H)
  const title=SHOTS[i][2],sub=SHOTS[i][3]
  shade(0,625,0,1060,'#06131b00','#08131bed')
  shade(0,0,0,212,'#06131ba1','#06131b00')
  if(!t)shade(0,0,1190,0,'#041521ad','#04152100')
  const opacity=smooth(.04,.46,s)*smooth(.04,.41,len-s)
  const x=103+21*(1-opacity)
  b.save();b.globalAlpha=opacity;b.shadowColor='#09131f83';b.shadowBlur=10;b.shadowOffsetY=3
  ink('向 西   3 1 8     /     '+(t?'0'+i+'     试验回放':'G 3 1 8     山野公路'),102,107,32,gold)
  ink('游戏模拟     ·     虚构车型',1814,107,30,cream,'right',500)
  if(!t){
   if(!i){
    ink(title,x,580,173,cream,'left',800);box(x+6,657,74,7,gold);ink(sub,x+113,681,68,gold)
   }else{
    ink('F8',x,516,137,gold);ink(title,x+209,515,107)
    ink('R',x+5,638,79,gold);ink(sub,x+100,638,71)
    ink('←  /  →    逐帧　　C    切换机位',x+7,732,46,cream,'left',500)
   }
  }else{
   const contact=f.c.lastImpact
   const cue=t.follow?!f.light?'同速跟车':contact?'追尾接触':f.c.speed===0&&f.lead===0?'两车停稳':f.c.brake?'后车制动':'前车急刹':i===4?f.crossed?'外轮越线':'沿弧线行驶':i===5?'后轴制动':contact?'首次接触后':'接近目标'
   box(104,167,5,41,gold);ink(cue,130,204,41)
   ink(f.time.toFixed(3)+' s',1816,204,43,cream,'right',500)
   ink(title,x,869,89)
   ink(detail,x+2,950,52,cream,'left',500)
   ink(sub,1819,837,45,cream,'right')
   ink(label,1822,955,94,gold,'right',720)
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
  let f,aim,d,az,hour=14.3,el,fov=41,wet=0,snow=0
  if(!t){
   hour=i?17.42:7.21
   game.pose(0,0,0,0)
   d=i?15+5*e:14-3.25*e;az=c.yaw+(i?2.04+.41*e:.8+.51*e)
   el=(i?4.5:3.8)-1.51*e
   aim=V(c.x,c.y+1.48,-c.s).add(V(cos(az)*d*.276,.21,sin(az)*d*.276))
  }else{
   const q=i<3?.61+s:i===3?s<3?.7+s:3.7+(s-3)*.34:i===6?s<1.47?.23+.35*s:s<3.3?.7445+.121*(s-1.47):.966+(s-3.3)*.53:s*t.t/len
   f=t.frames[Math.min(t.frames.length-1,Math.round(q*90))]
   applySample(t,f)
   wet=+(i===4);snow=+(i===5)
   game.pose(0,wet,0,snow);game.updateWorld(c.s,false,2,c.x)
   aim=V(c.x,c.y+.1,-c.s)
   if(t.follow||i===6){
    const next=f.target.p.clone(),gap=aim.distanceTo(next)
    aim.lerp(next,.5);aim.y=c.y+.31
    az=t.yaw+(i===1?1.88-.39*e:i===2?1.03+.71*e:i===3?2.15-.76*e:1.99-.69*e)
    d=gap*(i===6?.64:.84)+(i===1?8.2-1.1*e:i===6?7.55:6.9)
    el=i===6?4.75-2.65*e:d*(i===1?.68:i===2?.37:.42)
    fov=i===6?46:42
   }else if(i===4){
    aim.x-=f.offset*(-cos(c.yaw))*.34;aim.z+=sin(c.yaw)*f.offset*.34
    d=15.4+1.5*e;az=c.yaw+Math.PI+.26-.47*e;el=14.5+5*e;fov=49
   }else{
    d=10.1-.4*e;az=1.85-.66*e;el=3.3+1.4*e;aim.y+=.21
   }
  }
  cam.position.copy(aim).add(V(sin(az)*d,el,-cos(az)*d))
  cam.lookAt(aim);cam.fov=fov;cam.updateProjectionMatrix()
  setSky(time,hour,-aim.z,aim.x,aim.y,wet,snow,0,snow,false)
  hemi.intensity*=1.22;sun.intensity*=1.14
  r.render(scene,cam);overlay(time,i,s,len,u,f)
  r.autoClear=false;r.render(ui,ortho);r.autoClear=true
 }
 return {draw,gl:r.getContext()}
}
