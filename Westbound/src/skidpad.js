// Free practice shares the road solver. All markings are distances in metres.
// The flat apron follows the car beyond the painted area, with no invisible wall.
import * as T from 'three'
import {cuePad} from './coach'
import {Geo} from './geo'
import {surface,detailMat} from './scene'
import {PI,TAU,abs,cos,sin,clamp,max,min,rand} from './route'
import {G} from './dynamics'
import {degrees,actualSpeed,driveline,selector,driveNames,tuning,tachLimit} from './handling'

const $=id=>document.getElementById(id)
const put=(id,value)=>{const el=$(id);if(el.textContent!==String(value))el.textContent=value}
const amber=0xffae27,chalk=0xf2ebd9,teal=0x279f9f,grey=0x242f36,red=0xd94e2e
const asphalt=surface('apron')
const hue=['干燥','雨地','雪地']
const pylon=new Geo()
pylon.box(0,.045,0,.49,.088,.49,0x171c23)
for(let i=0;i<12;i++){
 const a=TAU*i/12,b=a+TAU/12
 const pt=(an,h)=>[(.188-h*.204)*cos(an),h,-(.188-h*.204)*sin(an)]
 for(const [u,v,tint] of [[.075,.288,0xff5417],[.288,.387,0xfffcf5],[.387,.507,0xff5514],[.507,.576,0xfbf9f1],[.576,.721,0xff6214]]){
  pylon.quad(pt(a,u),pt(b,u),pt(b,v),pt(a,v),tint)
 }
 pylon.tri(pt(a,.721),pt(b,.721),[0,.707,0],grey)
}

const n=(v,d=1)=>v.toFixed(d)
function overview(t,c){
 const cv=$('padPlan'),g=cv.getContext('2d'),x=c.x-t.x0,s=c.s-t.s0
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,cv.width,cv.height)
 const scale=260/max(124,abs(x-13)+12,abs(s-78)+12)
 g.translate(184,137);g.scale(scale,-scale);g.translate(-13,-79)
 const line=(u,v,z,y,ink,w=1)=>{
  g.beginPath();g.moveTo(u,v);g.lineTo(z,y);g.strokeStyle=ink;g.lineWidth=w;g.stroke()
 }
 const ring=(x,s,r,w,color)=>{
  g.beginPath();g.arc(x,s,r,0,TAU);g.lineWidth=w;g.strokeStyle=color;g.stroke()
 }
 for(const d of [-1,1]){
  ring(d*37.2,52,30,11,'#667786');ring(d*37.2,52,30,1.6,'#fbc35b')
 }
 for(const u of [0,98])line(u,-15,u,227,'#667786',u?17:9)
 line(0,-15,0,225,'#e6e9eb')
 for(const p of t.cones){
  g.fillStyle=p.events.length?'#61737a':'#ff8439';g.fillRect(p.x-1.45,p.s-1.45,2.9,2.9)
 }
 const a=t.frames
 g.beginPath()
 for(let k=max(0,a.length-720);k<a.length;k+=3)g.lineTo(a[k].c.x-t.x0,a[k].c.s-t.s0)
 g.strokeStyle='#57d9ce';g.lineWidth=2.6/scale;g.stroke()
 g.translate(x,s);g.scale(1/scale,1/scale);g.rotate(-c.yaw);g.beginPath()
 g.moveTo(0,15);g.lineTo(10,-9);g.lineTo(0,-5);g.lineTo(-10,-9);g.closePath()
 g.fillStyle='#fffdf2';g.strokeStyle='#10232e';g.lineWidth=3.2;g.stroke();g.fill()
}
export function displayPad(t,c,state){
 const deg=Math.round(c.handAngle*degrees),v=actualSpeed(c)*3.6,slip=abs(c.drift)*degrees
 const counter=c.counter>.04&&slip>=7&&v>12
 const mode=t.paused?'已暂停':t.dt<0?'滚动起步　'+Math.ceil(-t.dt):v<.6?'静止':c.hand?'手刹':slip>68?'失控':counter?'反打':t.sliding>.12?'侧滑':c.pressure>.05?'制动':c.tyreF>.24?'前轮推头':c.throttle>.09?'加速':'滑行'
 put('padMode',mode)
 put('padGear',selector(c));put('padSpeed',Math.round(v));put('padTach',Math.round(c.rpm)+' rpm')
 put('padWheel',(deg>0?'右 ':deg<0?'左 ':'')+abs(deg)+'°');put('padSlip',n(slip)+'°')
 put('padRoad',hue[t.params.surface]+'　/　稳定辅助 '+driveNames[tuning(state)])
 put('roadKey',hue[t.params.surface]+' T');put('stabilityKey','辅助'+driveNames[tuning(state)]+' 6')
 put('padGrip',c.absActive>.32?'ABS':c.esc>.17?'ESC':c.tc>.18?'TCS':c.hand?'手刹':'')
 const a=t.stopping||t.stopDist
 put('padResult',a?(t.stopping?'制动中　':'上次刹停　')+n(a.v*3.6,0)+' → '+n(a.d,1)+' m':'最长侧滑　'+n(t.best)+' m')
 put('padRecord','峰值 '+n(t.recordSlip)+'°　·　碰桩 '+t.hits)
 const bar=(id,q)=>$(id).style.transform='scaleX('+q+')'
 bar('padThrottle',c.throttle);bar('padPressure',max(c.pressure,c.handLock));bar('padRev',clamp(c.rpm/tachLimit(t.params.sport)))
 $('padSteer').style.left=50+49*c.steer+'%'
 $('padSteer').parentElement.style.setProperty('--pct',50+49*c.steer+'%')
 put('padTask',t.done?'本轮结束':t.dt<0?'前方直道　·　按住 S 刹停，或 A / D 入弯':t.paused?'按 P 继续　·　按句号单步':counter?'松开手刹，随着车尾回稳逐步回正':slip>9&&v>18?'松手刹，向'+(c.drift>0?'左':'右')+'反打并轻补油':a&&!t.stopping&&v<.6?'刹停 '+n(a.d,2)+' m　/　'+n(a.t,2)+' s　·　R 重新起步':v<2?'W 起步　·　R 从 65 km/h 开始　·　T 切换路面':'短拉空格入漂　·　松开后向弯外反打')
 if(t.t>0||!t.painted)overview(t,c)
 t.painted=true
}
export function padMotion(t,c,time){
 t.slab.position.set(c.x-t.x0,0,t.s0-c.s)
 conePose(t,time)
 if(t.guide)cuePad(t,time)
}
export function finishPad(t){
 if(t.t<.04)return false
 t.done=true;t.paused=false
 t.result='练车记录　·　'+n(t.d,1)+' m　·　峰值侧滑 '+n(t.recordSlip)+'°　·　最长侧滑 '+n(t.best)+' m　·　碰桩 '+t.hits
 if(t.stopDist)t.result+='　·　末次刹停 '+n(t.stopDist.d,2)+' m'
 $('skidRead').hidden=$('padStop').hidden=true;$('benchRead').hidden=false
 $('proving').classList.add('finished')
 return true
}
function markings(t,root){
 const g=new Geo(),signs=[]
 const line=(x,s,u,v,w,tint,lift=.007)=>{
  const len=Math.hypot(u-x,v-s),a=(v-s)*w/len*.5,b=(u-x)*w/len*.5
  g.quad([x-a,lift,-s-b],[x+a,lift,-s+b],[u+a,lift,-v+b],[u-a,lift,-v-b],tint)
 }
 const band=(x,s,r,w,color,n=180,skip=0)=>{
  for(let i=0;i<n;i++){
   if(skip&&i%skip)continue
   const a=i*TAU/n,b=(i+1)*TAU/n,p=(an,rad)=>[x+cos(an)*rad,.009,-s+sin(an)*rad]
   g.quad(p(a,r),p(b,r),p(b,r+w),p(a,r+w),Array.isArray(color)?color[Math.floor(i/2)%color.length]:color)
  }
 }
 const cone=(x,s)=>t.cones.push({x,s,events:[]})
 // 220 m braking strip, two 30 m-radius skid circles and a 20 m slalom.
 for(let d of [-1,1]){
  for(let edge of [3.2,3.52])line(d*edge,-38,d*edge,242,.128,chalk)
  for(let i=0;i<=220;i+=5){
   const major=i%20===0
   line(d*3.22,i,d*(major?5.25:3.95),i,major?.213:.118,major?amber:chalk)
   if(major&&d<0)signs.push([String(i),-6.84,i,2.34,1.74])
   if(major&&(i<20||i>=100))cone(d*4.04,i)
  }
  const x=d*37.2,s=52
  for(const r of [24.46,35.5])band(x,s,r,.45,[red,chalk])
  for(const r of [24.99,35.31])band(x,s,r,.12,chalk)
  band(x,s,29.86,.24,amber,100,2)
  band(x,s,4.35,.67,[teal,chalk],48)
  band(x,s,5.245,.104,chalk,48)
  signs.push([d===1?'R 30':'L 30',x,s,6.49,3.54])
  for(let i=0;i<12;i++){
   const a=i*TAU/12
   cone(x+23.52*cos(a),s+23.52*sin(a))
  }
  for(const x0 of [89,107])line(x0,-5,x0,211,.183,teal)
 }
 for(let s=-36;s<240;s+=8)line(0,s,0,s+3,.135,amber)
 for(let i=0;i<10;i++){
  const s=10+i*20
  cone(98,s);band(98,s,.94,.11,amber,32)
  line(98+(i%2?5:-5),s-1.35,98+(i%2?5:-5),s+1.35,.35,chalk)
 }
 signs.push(['SLALOM',98,0,10,2.4],['G 318',0,-10,5.95,2.2],['BRAKE',0,85,5.19,1.47])
 for(const s of [-3.4,80,220]){
  for(let i=0;i<16;i++)for(let j=0;j<2;j++){
   const x=-3.2+i*.4
   line(x,s+j*.4,x+.4,s+j*.4,.4,(i+j)%2?chalk:grey,.015)
  }
 }
 for(let d of [-1,1]){
  for(let z of [27,57]){
   const x=d*1.59
   line(x,z,x,z+5,.164,chalk)
   for(const f of [-1,1])line(x+f*.61,z+3.32,x,z+5,.195,chalk)
  }
 }
 const paint=g.mesh();paint.castShadow=false;root.add(paint)
 const sheet=document.createElement('canvas')
 sheet.width=1024;sheet.height=1024
 const ctx=sheet.getContext('2d'),b=new Geo()
 ctx.textBaseline='middle';ctx.textAlign='center'
 signs.forEach(([name,x,s,w,h],i)=>{
  const u=i%4,v=Math.floor(i/4)
  ctx.font='bold '+(name.length>=5?66:98)+'px Bahnschrift,Arial'
  ctx.fillStyle=name.includes('30')?'#ffc454':'#fffdeb'
  ctx.fillText(name,128+u*256,89+v*171,240)
  const a=b.add(x-w*.5,.023,-s+h*.5,0xf5f2df,u/4,1-(v+1)*171/1024)
  b.add(x+w*.5,.023,-s+h*.5,0xf5f2df,(u+1)/4,1-(v+1)*171/1024)
  b.add(x+w*.5,.023,-s-h*.5,0xf5f2df,(u+1)/4,1-v*171/1024)
  b.add(x-w*.5,.023,-s-h*.5,0xf5f2df,u/4,1-v*171/1024)
  b.face(a,a+1,a+2,a+3)
 })
 const map=new T.CanvasTexture(sheet);map.anisotropy=8;map.colorSpace=T.SRGBColorSpace
 const mat=t.surfaceMaterial=new T.MeshLambertMaterial({map,transparent:true,depthWrite:false,opacity:.9})
 const letters=b.mesh(mat);letters.castShadow=false;root.add(letters)
 const marks=t.pylons=new T.InstancedMesh(pylon.geometry(),detailMat,t.cones.length)
 marks.frustumCulled=false;marks.castShadow=marks.receiveShadow=true;root.add(marks)
}
const transform=new T.Object3D()
export function conePose(t,time){
 const friction=[.57,.419,.229][t.params.surface]*G
 for(let i=0;i<t.cones.length;i++){
  const o=t.cones[i],p=transform.position
  const hit=o.events[0]
  transform.rotation.set(0,0,0);p.set(o.x,0,-o.s)
  if(hit&&time>hit.t){
   const age=time-hit.t,T=min(age,hit.speed/friction)
   const d=hit.speed*T-.5*friction*T*T
   const air=2*hit.up/G
   const rise=age<air?hit.up*age-.5*G*age*age:max(0,(age-air)*(hit.up*.31-.5*G*(age-air)))
   const turn=min(1,age*hit.rate),tip=turn*(1.49+sin(19*age)*.268*Math.exp(-2.6*age))
   p.x+=hit.x*d;p.z-=hit.s*d;p.y=rise+.168*sin(tip)
   transform.rotation.set(-tip,-Math.atan2(hit.x,hit.s),hit.side*d*.457,'YXZ')
  }
  transform.updateMatrix();t.pylons.setMatrixAt(i,transform.matrix)
 }
 t.pylons.instanceMatrix.needsUpdate=true
}
export function setupPad(t,c,state){
 const y=t.y0=604,s=t.s0,x=t.x0
 t.yaw=0;t.cones=[];t.hits=0;t.recordSlip=0;t.sliding=0;t.best=0;t.held=0;t.spinouts=0;t.peakBrake=0;t.stopDist=null
 t.rollStart=!!t.params.speed;t.dt=t.rollStart?-1.5:0
 state.course={skid:true,floor:()=>y,manual:true}
 Object.assign(c,{x,s,y,yaw:0,pitch:0,roll:0,steer:0,parkHold:!t.params.speed,speed:t.params.speed/3.6,up:0})
 driveline(c,!!t.params.sport,.55,false)
 const ground=new Geo()
 ground.quad([-720,0,720],[720,0,720],[720,0,-720],[-720,0,-720],0x51585e)
 const slab=t.slab=ground.mesh(asphalt)
 slab.castShadow=false
 t.rig.position.set(x,y,-s);t.rig.add(slab)
 markings(t,t.rig);conePose(t,0)
 $('proving').classList.add('skid')
 $('padStop').hidden=false;$('benchRead').hidden=true
 $('skidRead').hidden=false
}
export function removePad(t){
 if(!t.cones)return
 t.pylons.dispose()
 $('proving').classList.remove('skid','rolling','finished')
 $('skidRead').hidden=$('padStop').hidden=true
 $('benchRead').hidden=false
}
export function strikeCones(t,c,x,s,v){
 if(v<.17)return
 const sn=sin(c.yaw),cs=cos(c.yaw)
 for(const item of t.cones){
  if(item.events.length)continue
  const dx=item.x-x,ds=item.s-s
  if(abs(dx)>3||abs(ds)>3)continue
  const across=cs*dx-sn*ds,fwd=sn*dx+cs*ds
  const a=abs(across),b=abs(fwd)
  const length=t.params.sport?2.52:2.34
  if(Math.hypot(max(0,a-1.036),max(0,b-length))>.157)continue
  const vx=c.lateral+fwd*c.spin,vs=c.speed-across*c.spin
  const nx=vx+Math.sign(across)*min(4,abs(vs)*.19),ns=vs
  const n=max(.01,Math.hypot(nx,ns))
  item.events.push({t:t.t,speed:min(13.65,n*.712),up:min(n*.128,2.4),x:(nx*cs+ns*sn)/n,s:(ns*cs-nx*sn)/n,rate:clamp(v*.71,2.54,9.27),side:across<0?-1:1})
  t.hits++
  // A flexible cone transfers little momentum to a car.
  const q=1.87/(t.params.sport?1460:2180)
  c.speed*=1-q;c.lateral*=1-q
 }
}
export function samplePad(t,c,h,x0,s0,v0){
 const d=Math.hypot(c.x-x0,c.s-s0),v=actualSpeed(c),angle=abs(c.drift)*degrees
 t.t+=h;t.d+=d
 t.peak=max(t.peak,abs(c.latG));t.peakBrake=max(t.peakBrake,-c.longG)
 if(v>4.16)t.recordSlip=max(t.recordSlip,angle)
 const slipping=v>5&&angle>9&&angle<68&&abs(c.slipR)>.137&&c.speed>0
 if(slipping){
  t.sliding+=h;t.held+=d;t.lost=0
  if(t.sliding>.22)t.best=max(t.best,t.held)
 }else{
  t.lost=(t.lost||0)+h
  if(t.lost>.125||angle>68){t.sliding=0;t.held=0}
 }
 if(c.brakePedal>.001&&v0>1&&!t.stopping)t.stopping={v:v0,d:0,t:0}
 if(t.stopping){
  const a=t.stopping
  a.d+=d;a.t+=h
  if(v<.05){t.stopDist=a;t.stopping=null}
  else if(c.pressure<.02&&!c.brakePedal)t.stopping=null
 }
 strikeCones(t,c,c.x-t.x0,c.s-t.s0,v)
}
