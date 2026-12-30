// Instrumented driving surface for the curved and sloping F8 courses.
// World axes, X to the right and s forward, as on the normal road.
import * as T from 'three'
import {sin,cos,rand} from './route'
import {Geo} from './geo'
import {bend,rackForRadius} from './dynamics'

const span=216,pixels=2048
function paintCourse(curve,pitch,surface,ox,oz,chase){
 const map=document.createElement('canvas')
 map.width=chase?1024:pixels;map.height=chase?4096:pixels
 const g=map.getContext('2d'),scale=chase?4096/544:pixels/span
 const tints=[
  ['#667278','#353f42','#465256','#38685a','#faf4df','#ffae2a'],
  ['#445860','#243034','#283e46','#1b5249','#fffde9','#efaa28'],
  ['#bccbd0','#758495','#9eafb6','#407273','#374654','#bf5127']
 ][surface]
 const [base,grid,road,strip,white,amber]=tints
 g.fillStyle=base;g.fillRect(0,0,map.width,map.height)
 g.translate(map.width*.5-ox*scale,map.height*.5+oz*scale);g.scale(scale,-scale)
 g.strokeStyle=grid;g.lineWidth=.057
 g.beginPath()
 for(let i=-120;i<(chase?530:169);i+=6){
  g.moveTo(i,-133);g.lineTo(i,chase?530:160);g.moveTo(-123,i);g.lineTo(161,i)
 }
 g.stroke()
 function stroke(d,width,color,dash=[],phase=0){
  g.beginPath()
  if(curve){
   const r=curve.r,angle=curve.length/r
   g.moveTo(d,-38);g.lineTo(d,0)
   g.arc(r,0,r-d,Math.PI,Math.PI-angle,true)
   g.lineTo(r-(r-d)*cos(angle)+48*sin(angle),(r-d)*sin(angle)+48*cos(angle))
  }else{
   g.moveTo(d,-99);g.lineTo(d,chase?531:99)
  }
  g.setLineDash(dash);g.lineDashOffset=phase;g.lineWidth=width;g.strokeStyle=color;g.stroke()
 }
 stroke(0,14,grid);stroke(0,13.69,strip);stroke(0,8.14,road)
 for(let d of [-1,1]){
  stroke(d*5.98,.074,white)
  stroke(d*4.04,.69,'#e9e2c9');stroke(d*4.04,.69,'#ce4933',[2.38,2.38],d<0?1:0)
  stroke(d*3.28,.13,white)
  stroke(d*1.013,.38,'#09090818')
 }
 stroke(0,.176,amber,[1.96,1.34])
 g.textAlign='center';g.textBaseline='middle'
 g.fillStyle=white;g.fillRect(-3.4,-.13,6.8,.26)
 function stencil(x,s,a,txt,h,color=white){
  g.save();g.translate(x,s);g.rotate(-a);g.scale(1,-1)
  g.font='bold '+h+'px Arial';g.fillStyle=color;g.fillText(txt,0,0);g.restore()
 }
 for(let d=curve?0:-70;d<=(curve?curve.length:chase?490:78);d+=10){
  const a=curve?d/curve.r:0
  const xx=curve?curve.r*(1-cos(a)):0,ss=curve?curve.r*sin(a):d
  g.save();g.translate(xx,ss);g.rotate(-a)
  for(let side of [-1,1]){
   g.fillStyle=white;g.fillRect(side*3.2-.35,-.08,.7,.16)
   stencil(side*5.17,0,0,String(d),.754)
  }
  g.restore()
 }
 stencil(0,-5.35,0,'START',1.25)
 stencil(-10.2,2.5,-Math.PI/2,'G 3 1 8',3.77)
 stencil(-13.5,2.5,-Math.PI/2,curve?'R '+curve.r+' M':chase?'BRAKE':Math.round(Math.tan(pitch)*100)+' %',1.75,amber)
 if(curve){
  const r=curve.r,a=curve.length/r
  for(let j=0;j<2;j++)for(let i=0;i<16;i++){
   g.save();g.translate(r*(1-cos(a)),r*sin(a));g.rotate(-a)
   g.fillStyle=(j+i)%2?'#edf1e4':'#21272b';g.fillRect((i-8)*.4,j*.4,.401,.401);g.restore()
  }
 }
 const noise=document.createElement('canvas');noise.width=noise.height=192
 const q=noise.getContext('2d'),data=q.createImageData(192,192),random=rand(791)
 for(let i=0;i<data.data.length;i+=4){
  const v=random()<.7?0:255
  data.data.set([v,v,v,random()*31],i)
 }
 q.putImageData(data,0,0);g.setTransform(1,0,0,1,0,0)
 g.fillStyle=g.createPattern(noise,'repeat');g.fillRect(0,0,map.width,map.height)
 const tex=new T.CanvasTexture(map)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8
 return new T.MeshStandardMaterial({map:tex,roughness:surface===1?.39:.83,metalness:surface===1?.18:.02})
}

export function setCourse(t,c,state){
 const {mode,radius,surface,speed,sport,incline,action}=t.params
 const curve=t.curve=mode===3?bend(speed,radius,surface===1,surface===2,!!sport):null
 const chase=mode===5,pitch=curve||chase?0:Math.atan(incline/100)
 const x=t.x0,s=t.s0,y=t.y0=215,ox=curve?34:0,oz=curve?29:chase?225:0
 const floor=(xx,ss)=>y+(ss-s)*Math.tan(pitch)
 const rack=curve?rackForRadius(speed/3.6,radius,!!sport):0
 state.course={floor,rack,radius:curve?radius:0,manual:t.params.manual}
 Object.assign(c,{x,s,y,yaw:0,pitch,roll:0,steer:t.params.manual?0:rack,parkHold:false,speed:curve||chase?speed/3.6:0,up:0,heldBrake:!curve&&!t.params.manual&&action===1})
 t.yaw=t.offset=t.peak=t.peakOut=0
 const mat=t.surfaceMaterial=paintCourse(curve,pitch,surface,ox,oz,chase)
 const plane=new T.Mesh(new T.PlaneGeometry(chase?136:span,chase?544:span),mat)
 plane.receiveShadow=true;plane.rotation.x=pitch-Math.PI/2;plane.position.set(x+ox,y+oz*sin(pitch),-s-oz*cos(pitch))
 t.rig.add(plane)
 const g=new Geo()
 // Low rubber distance markers sit off the painted lane.
 for(const side of [-1,1])for(let d=curve?-20:chase?-30:-75;d<(curve?curve.length+1:chase?493:76);d+=chase?10:5){
  const a=curve?Math.max(d,0)/curve.r:0
  const dx=(curve?curve.r*(1-cos(a)):0)+side*cos(a)*6.43
  const ds=(curve&&d>0?curve.r*sin(a):d)-side*sin(a)*6.43
  const xx=x+dx,zz=-s-cos(pitch)*ds,yy=y+sin(pitch)*ds
  const red=side===1?0xf77432:0x26cda9
  g.box(xx,yy+.05,zz,.44,.125,.44,0x1a282f,a)
  for(let i=0;i<5;i++)g.box(xx,yy+.161+.114*i,zz,.266-i*.041,.114,.266-i*.041,i%2?0xfff0d4:red,a)
 }
 if(!curve){
  // The outside railing follows the surveyed grade.
  for(const side of [-1,1]){
   const xx=x+side*12.8
   const at=(i,h)=>[xx,y+h+i*sin(pitch),-s-i*cos(pitch)]
   for(let i=chase?-42:-90;i<(chase?490:87);i+=3){
    g.rod(at(i,-.17),at(i,1.012),.134,0x63747f)
    g.rod(at(i,.61),at(i+3,.61),.175,0xe4e9e5,.164)
    g.rod(at(i,.82),at(i+3,.82),.129,0xcbd7db,.115)
    g.rod(at(i,.94),at(i,1.08),.139,i%2?0xffad39:0xf4f2d6)
   }
  }
 }
 t.rig.add(g.mesh())
 const geometry=new T.BufferGeometry(),samples=chase?2450:800
 const pos=new T.BufferAttribute(new Float32Array(samples*4*3),3).setUsage(T.DynamicDrawUsage)
 const indices=[]
 for(let i=1;i<samples;i++)for(const j of [0,2]){
  const z=i*4+j;indices.push(z-4,z-3,z,z,z-3,z+1)
 }
 geometry.setAttribute('position',pos);geometry.setIndex(indices);geometry.setDrawRange(0,0)
 const trail=t.trail=new T.Mesh(geometry,new T.MeshBasicMaterial({color:surface===2?0x1f3642:0x12191b,opacity:.62,transparent:true,depthWrite:false,side:T.DoubleSide}))
 trail.frustumCulled=false;t.rig.add(trail)
 let n=0,lastX=x-100,lastS=s
 t.mark=()=>{
  if(n>=samples||Math.hypot(c.x-lastX,c.s-lastS)<.152)return
  const u=sin(c.yaw),v=cos(c.yaw),r=1.395*cos(pitch)
  for(let i=0;i<4;i++){
   const offset=(i<2?-1:1)*.973+(i%2?.133:-.133)
   const xx=c.x-r*u+offset*v,ss=c.s-r*v-offset*u
   pos.setXYZ(n*4+i,xx,floor(xx,ss)+.019,-ss)
  }
  geometry.setDrawRange(0,12*n++);pos.needsUpdate=true;lastX=c.x;lastS=c.s
 }
 t.mark()
}
