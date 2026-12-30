import * as T from 'three'
import {camera,renderer,scene,V} from './scene'
import {sin,cos,TAU,PI,clamp,min,max,abs,rand} from './route'
import {driverView} from './driver'
import {c,state,car} from './sim'
// The interior overlays a live rear-facing 3D camera. No prerendered road is used.
const mirror=new T.PerspectiveCamera(22,4,.4,3950),windowCam=new T.OrthographicCamera(-1,1,1,-1,0,1)
const monitor=new T.Scene(),target=new T.WebGLRenderTarget(480,116,{minFilter:T.LinearFilter,magFilter:T.LinearFilter})
const glass=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:target.texture,depthTest:false,depthWrite:false}))
target.texture.repeat.x=-1;target.texture.offset.x=1
monitor.add(glass)
let last=0,wipers=0
const draw=document.getElementById('instruments'),ctx=draw.getContext('2d'),frame=document.getElementById('rearMirror')
const r=rand(3141),drops=Array.from({length:390},()=>[r(),r(),r()*2+1.1,r()*2+1])
function panel(w,h,wet){
 const bar=(x,y,a,b,width,color)=>{
  ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(a,b);ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()
 }
 ctx.clearRect(0,0,w,h)
 if(wet>.15){
  ctx.save();ctx.globalAlpha=wet
  const left=.186*w,right=.801*w
  wipers=(.5-.5*cos(state.time*4.23))
  let phi=.08+1.14*wipers
  for(const [x,y,size,k] of drops){
   let dx=x*w,dy=((y+state.time*k*.071)%1)*h*.799
   let radius1=Math.hypot(dx-left,dy-h*.854),radius2=Math.hypot(dx-right,dy-h*.854)
   if((radius1<w*.526&&dx>left-30||radius2<w*.465&&dx<right+30)&&sin(k*state.time*3)<.65)continue
   ctx.fillStyle='#c5e4eb59';ctx.strokeStyle='#142a3c48';ctx.lineWidth=.9
   ctx.beginPath();ctx.ellipse(dx,dy,size*.8,size*1.4,-.17,0,TAU);ctx.fill();ctx.stroke()
  }
  for(let d of [-1,1]){
   let a=d<0?w*.497:w*.91,z=h*.857
   const x=a-w*.439*cos(phi),y=z-min(h*.741,w*.471)*sin(phi)
   bar(a,z,x,y,4,'#101b23');bar(a+(x-a)*.31,z+(y-z)*.31,x,y,7,'#1a2024')
   bar(a+(x-a)*.33,z+(y-z)*.33-3,x,y-3,1.4,'#676e71')
  }
  ctx.restore()
 }
}
export function drawCab(wet){
 const dt=state.time-last
 if(dt>.066||dt<0||last===0){
  last=state.time
  const h=car.sport?1.134:1.697
  mirror.position.set(c.x-2.49*sin(c.yaw),c.y+h-2*c.pitch,-c.s+2.49*cos(c.yaw))
  mirror.lookAt(mirror.position.clone().add(V(-sin(c.yaw),-c.pitch-.038,cos(c.yaw))))
  renderer.shadowMap.autoUpdate=false
  renderer.setRenderTarget(target)
  renderer.render(scene,mirror)
  renderer.setRenderTarget(null)
  renderer.shadowMap.autoUpdate=true
 }
 let x=frame.getBoundingClientRect(),y=innerHeight-x.bottom,sw=x.width-12,sh=x.height-12
 renderer.autoClear=false;renderer.setViewport(x.left+6,y+6,sw,sh)
 renderer.render(monitor,windowCam)
 renderer.setViewport(0,0,innerWidth,innerHeight);renderer.autoClear=true
 let scale=min(devicePixelRatio,1.5)
 if(draw.width!==Math.floor(innerWidth*scale)||draw.height!==Math.floor(innerHeight*scale)){
  draw.width=Math.floor(innerWidth*scale);draw.height=Math.floor(innerHeight*scale)
 }
 driverView(c,car.sport,innerWidth,innerHeight,state.driverHands!==false)
 panel(draw.width,draw.height,wet)
}
