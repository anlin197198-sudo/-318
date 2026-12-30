import {min,max,sin,cos,TAU,PI,clamp,lerp,road,stage,terrainAt,waterAt,bin,hash} from './route'
import {routes,branch} from './backroads'
import {trailhead,location as host} from './wayside'
import {campAt} from './explore'

const $=id=>document.getElementById(id)
const label=(key,v)=>$(key).textContent=v
const dist=(a,b)=>Math.hypot(a.s-b.s,a.x-b.x)
const spot=p=>({x:p.x,s:p.s,name:p.name,mail:p.mail})
const pretty=d=>d>=1000?(d*.001).toFixed(2)+' km':Math.round(d)+' m'
const nearest=s=>routes.reduce((a,b)=>Math.abs(s-a.mid)<Math.abs(s-b.mid)?a:b)
const scaleSeries=[10,20,50,100,200,500,1000,2000]
export const clockText=t=>bin(Math.floor(t/60))+':'+bin(Math.floor(t%60))+'.'+Math.floor(t*10)%10
export function initField(a){
 const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.s)&&Math.abs(p.x)<1e7&&Math.abs(p.s)<1e7
 return {pins:Array.isArray(a?.pins)?a.pins.filter(finite).slice(-16):[],nav:finite(a?.nav)?spot(a.nav):null,
  done:a?.done|0,seen:a?.seen|0,mail:Number.isInteger(a?.mail)&&routes[a.mail]?a.mail:-1,
  records:Array.from({length:15},(_,i)=>Number(a?.records?.[i])||0)}
}
// Relief is sampled from the same triangulated surface as the wheels. Cached
// pixels allow selection changes, labels and drag previews to redraw cheaply.
function relief(cx,cs,span,w,h,preview){
 const image=document.createElement('canvas'),px=image.width=clamp(Math.round(w*(preview?.19:.63)),85,635)
 const py=image.height=Math.round(h/w*px)
 const g=image.getContext('2d'),buf=g.createImageData(px,py),pixels=buf.data
 const dx=span/py,x0=cx-px*dx*.5,s0=cs+span*.5,stride=px+2
 const z=new Float32Array((px+2)*(py+2)),water=new Uint8Array(z.length)
 let low=Infinity,high=-Infinity
 for(let j=-1;j<=py;j++){
  const s=s0-j*dx
  for(let i=-1;i<=px;i++){
   const x=x0+i*dx,k=(1+j)*stride+1+i,base=terrainAt(x,s),lake=waterAt(x,s)
   if(lake>base+.052)water[k]=1
   const h=z[k]=max(base,lake)
   low=min(low,h);high=max(high,h)
  }
 }
 const band=span>1900?40:span>540?20:10
 for(let j=0;j<py;j++)for(let i=0;i<px;i++){
  const k=(j+1)*stride+1+i,H=z[k]
  const u=(z[k+1]-z[k-1])/(2*dx),v=(z[k+stride]-z[k-stride])/(2*dx)
  const altitude=clamp((H-low)/max(70,high-low))
  const light=(.68+u*.51+v*.545)/Math.sqrt(1+u*u+v*v)
  let intensity=.62+.58*light+(hash(i,j)-.5)*.067
  if(!water[k]&&(Math.floor(H/band)!==Math.floor(z[k+1]/band)||Math.floor(H/band)!==Math.floor(z[k+stride]/band)))intensity*=.81
  const a=4*(j*px+i),falloff=1-.21*((2*i/px-1)**4+(2*j/py-1)**4)
  const m=falloff*intensity
  if(water[k]){
   pixels[a]=26+altitude*22;pixels[a+1]=106+altitude*25;pixels[a+2]=127+altitude*19
  }else{
   pixels[a]=m*(33+98*altitude**1.32);pixels[a+1]=m*(72+61*altitude);pixels[a+2]=m*(70+34*altitude)
  }
  pixels[a+3]=255
 }
 g.putImageData(buf,0,0)
 return image
}
export function expedition(field,hooks){
 const canvas=$('relief'),ctx=canvas.getContext('2d'),buttons=[]
 let cx=0,cs=0,span=1000,w,h,ratio,cache,scale,mark=null,drag=null,r=routes[0],hits=[]
 let timer=0,frame=0,unit=1
 const X=x=>w*.5+(x-cx)*scale,Y=s=>h*.5-(s-cs)*scale
 const xy=p=>[X(p.x),Y(p.s)]
 const mapPoint=(x,y)=>({x:cx+(x-w*.5)/scale,s:cs-(y-h*.5)/scale})
 const path=(pts,color,width,dash=[])=>{
  ctx.beginPath();pts.forEach(([x,y],i)=>{if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)})
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.lineCap='round'
  ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])
 }
 const circle=(x,y,r,color,stroke,width=1)=>{
  ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,TAU);ctx.fill()
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
 }
 function chip(x,y,name,color='#fff8dc',bg='#0c282ad9',align=0,size=13){
  ctx.font='600 '+size*unit+'px "Microsoft YaHei",sans-serif'
  const tw=ctx.measureText(name).width+18*unit,th=(size+10)*unit
  x=clamp(x+align*tw*.5,tw*.5+3,w-tw*.5-3)
  y=clamp(y,th*.5+3,h-th*.5-3)
  ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(x-tw/2,y-th/2,tw,th,4*unit);ctx.fill()
  ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(name,x,y+.9*unit)
 }
 function pin(q,color,name='',kind='dot',off=1){
  const [x,y]=xy(q)
  if(x<0||y<0||x>w||y>h)return
  const t=unit
  ctx.save();ctx.translate(x,y);ctx.scale(t,t)
  ctx.shadowColor='#0b1c1d96';ctx.shadowBlur=7
  if(kind==='host'){
   circle(0,0,13,'#ffc063','#352612',1.5)
   path([[-7,0],[0,-6],[7,0]],'#162c30',2);ctx.fillStyle='#162c30';ctx.fillRect(-5,0,10,6);ctx.fillStyle='#ffc063';ctx.fillRect(-1,3,2,3)
  }else if(kind==='me'){
   ctx.rotate(q.yaw||0);path([[0,-13],[9,10],[0,6],[-9,10],[0,-13]],'#0e3541',3);ctx.fillStyle=color;ctx.fill()
  }else if(kind==='target'){
   circle(0,0,12,'#7bfbd03a',color,1.7);circle(0,0,4,color,'#0d3b37',1.4)
  }else if(kind==='start'){
   circle(0,0,7.3,color,'#152528',2);circle(0,0,3.5,'#152528')
  }else circle(0,0,5.4,color,'#122d32',1.8)
  ctx.restore()
  if(name)chip(x+off*17*t,y,name,kind==='host'?'#ffc063':'#ecf7e7','#0a2228e0',off,kind==='host'?14:12)
  hits.push({x,y,q})
 }
 function paint(fast=false){
  if($('wild').hidden)return
  const W=canvas.clientWidth,H=canvas.clientHeight
  if(!W||!H)return
  const d=min(2,window.devicePixelRatio||1)
  if(w!==W||h!==H||d!==ratio){
   w=W;h=H;ratio=d;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
   ctx.setTransform(d,0,0,d,0,0);cache=null;unit=clamp(min(w/610,h/480),.84,1.42)
  }
  scale=h/span
  if(!cache||cache.x!==cx||cache.s!==cs||cache.span!==span||cache.fast&&!fast)
   cache={x:cx,s:cs,span,fast,img:relief(cx,cs,span,w,h,fast)}
  ctx.drawImage(cache.img,0,0,w,h)
  hits=[]
  let gap=scaleSeries.find(x=>x*scale>=74*unit)||2000
  for(let x=Math.floor((cx-w/2/scale)/gap)*gap;X(x)<w;x+=gap)path([[X(x),0],[X(x),h]],'#e6ffd814',1)
  for(let s=Math.floor((cs-span/2)/gap)*gap;Y(s)>0;s+=gap)path([[0,Y(s)],[w,Y(s)]],'#e6ffd814',1)
  const main=[]
  for(let s=cs-span*.56;s<=cs+span*.57;s+=max(3,span/420))main.push([X(road(s).x),Y(s)])
  const wide=clamp(9*scale,3*unit,18*unit),sw=clamp(7*scale,2.8*unit,15*unit)
  path(main,'#0f282bb0',wide+3);path(main,'#eee4cd',wide)
  if(wide>7.7)path(main,'#887e64',1,[5,6])
  const nearby=routes.filter(u=>u.end>=cs-span*.6&&u.start<=cs+span*.6)
  for(const a of nearby){
   const pts=a.nodes.map(xy)
   path(pts,'#29251cb0',sw+2.7);path(pts,a===r?'#ffb93e':'#dcab59',sw)
   if(sw>7.2)path(pts,'#795c2d99',1,[6,5])
  }
  const chosen=mark||field.nav,me=hooks.here()
  if(chosen)path([xy(me),xy(chosen)],'#9cf3cece',1.83,[4,7])
  const roadX=X(road(cs+.21*span).x)
  if(roadX>-3&&roadX<w)chip(roadX,h*.29,'G318','#113333','#f2dfb9',0,11)
  for(let a of nearby){
   const q=trailhead(a),b=host(a)
   pin({...q,name:a.st.name+'路口'},'#ffe8b2',a===r?'上山路口':'','start',-a.side)
   pin({...branch(a.end-18),name:'返回国道'},'#ffe8b2',a===r?'返回国道':'','start',-a.side)
   pin({...b,name:a.name},'#ffbd54',a.name,'host',a.side)
  }
  for(const a of field.pins)pin(a,'#fff1a8','','dot')
  if(campAt())pin({...campAt(),name:'我的营地'},'#ff9877','营地')
  const vehicle=hooks.parked()
  if(vehicle&&dist(vehicle,me)*scale>31)pin({...vehicle,name:'停车处'},'#ff805f','停车处')
  pin({...me,name:'当前位置'},'#64eaff','','me')
  if(chosen)pin(chosen,'#8cfcd6','','target')
  const size=gap*scale
  if(size<w*.48){
   const x=w-20-size,y=h-19
   path([[x,y-4],[x,y],[x+size,y],[x+size,y-4]],'#fffde7',1.65)
   ctx.textAlign='center';ctx.textBaseline='bottom';ctx.fillStyle='#fffde7'
   ctx.font='600 '+12*unit+'px Arial';ctx.fillText(pretty(gap),x+size*.5,y-5)
  }
 }
 function preview(){
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint(true)})
  clearTimeout(timer);timer=setTimeout(()=>paint(),118)
 }
 const place=()=>mark&&field.pins.findIndex(p=>dist(p,mark)<2.2)
 function select(q){
  mark=q?{...spot(q),name:q.name||stage(q.s).name+'附近'}:null
  $('pinActions').hidden=!mark
  if(mark){
   label('pinHere',mark.name+' · '+pretty(dist(mark,hooks.here())))
   label('pinKeep',place()>=0?'★':'☆')
   $('pinKeep').title=place()>=0?'取消收藏':'收藏地点'
  }
  paint()
 }
 function refresh(){
  const list=$('spotList')
  list.replaceChildren(new Option('我的收藏 · '+field.pins.length,''))
  field.pins.forEach((item,i)=>list.add(new Option((i+1)+'　'+item.name,String(i))))
  if(field.nav)list.add(new Option('查看路标','nav'))
  if(campAt())list.add(new Option('查看营地','tent'))
  label('hostNav',field.nav?'清除路标':'导航到驿站')
  list.value=''
 }
 function profile(a){
  const b=$('profile'),g=b.getContext('2d'),w=b.width,h=b.height
  g.clearRect(0,0,w,h)
  const lo=min(...a.nodes.map(n=>n.h)),hi=max(...a.nodes.map(n=>n.h))
  g.beginPath();g.strokeStyle='#d0f0df29';g.lineWidth=1.3
  for(let j=0;j<=3;j++){g.moveTo(0,h-4-j*30);g.lineTo(w,h-4-j*30)}g.stroke()
  let climb=0
  g.beginPath()
  for(let i=0;i<a.nodes.length;i++){
   const q=a.nodes[i],x=w*q.dist/a.dist,y=109-90*(q.h-lo)/(hi-lo)
   if(i){g.lineTo(x,y);climb+=max(0,q.h-a.nodes[i-1].h)}
   else g.moveTo(x,y)
  }
  g.strokeStyle='#ffc164';g.lineWidth=4;g.stroke()
  g.lineTo(w,h);g.lineTo(0,h);g.closePath()
  const fill=g.createLinearGradient(0,0,0,h)
  fill.addColorStop(0,'#ffc16466');fill.addColorStop(1,'#ffc16403');g.fillStyle=fill;g.fill()
  label('wildLength','全程 '+pretty(a.dist));label('wildClimb','累计爬升 '+Math.round(climb)+' m')
 }
 function choose(i){
  r=routes[(i+routes.length)%routes.length]
  const me=r.st,nav=field.nav
  for(const [k,b] of buttons.entries()){
   b.classList.toggle('selected',k===r.i);b.classList.toggle('delivered',!!(field.done&(1<<k)))
  }
  const btn=buttons[r.i]
  $('wildStops').scrollLeft=btn.offsetLeft-$('wildStops').offsetLeft+btn.clientWidth*.5-$('wildStops').clientWidth*.5
  label('wildRegion',bin(r.i+1)+'  /  '+me.name)
  label('wildName',r.name);label('wildHost',r.role+' '+r.host)
  label('bestTrial',field.records[r.i]>0?'最佳 '+clockText(field.records[r.i]):'自行车 · '+pretty(r.dist-r.station.dist-27))
  profile(r);refresh()
  const lo=min(...r.nodes.map(q=>q.x)),hi=max(...r.nodes.map(q=>q.x))
  cx=.5*(lo+hi);cs=r.mid
  const aspect=canvas.clientWidth/max(1,canvas.clientHeight)
  span=max(r.len*1.33,(hi-lo+162)/max(.4,aspect)*1.47)
  const a=hooks.stats()
  $('expStats').innerHTML=[['步行',pretty(a.walked||0)],['骑行',pretty(a.biked||0)],['飞行',pretty(a.flown||0)],['寄达',String(field.done.toString(2).split('1').length-1)+' / 15']].map(([k,v])=>'<span>'+k+'<strong>'+v+'</strong></span>').join('')
  const dest=field.mail>=0?routes[(field.mail+1)%15]:null
  label('wildTip',dest?'捎信中　去'+dest.st.name+'的'+dest.name+'找'+dest.host+'。':nav?'当前路标　'+nav.name+' · 直线距离 '+pretty(dist(hooks.here(),nav)):'点选地图任意地点，即可标记、收藏或直接前往。')
  select(null)
 }
 function goTo(p){
  choose(nearest(p.s).i);cx=p.x;cs=p.s;span=483;select(p)
 }
 function zoom(amount,x=w/2,y=h/2){
  const anchor=mapPoint(x,y)
  span=clamp(span*amount,103,4260);scale=h/span
  cx=anchor.x-(x-w*.5)/scale;cs=anchor.s+(y-h*.5)/scale
  preview()
 }
 function point(e){
  const rect=canvas.getBoundingClientRect()
  return [e.clientX-rect.left,e.clientY-rect.top]
 }
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId)
  const [x,y]=point(e)
  drag={x,y,cx,cs,id:e.pointerId};canvas.style.cursor='grabbing'
 }
 canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const [x,y]=point(e)
  if(Math.hypot(x-drag.x,y-drag.y)>4)drag.moved=true
  if(!drag.moved)return
  cx=drag.cx-(x-drag.x)/scale;cs=drag.cs+(y-drag.y)/scale
  preview()
 }
 canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return
  const [x,y]=point(e)
  if(!drag.moved){
   const near=hits.map(p=>({...p,d:Math.hypot(p.x-x,p.y-y)})).sort((a,b)=>a.d-b.d)[0]
   select(near?.d<15*unit?near.q:mapPoint(x,y))
  }
  drag=null;canvas.style.cursor=''
 }
 canvas.onlostpointercapture=canvas.onpointercancel=()=>{drag=null;canvas.style.cursor=''}
 canvas.onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.24:.808,...point(e))}
 $('wildPlus').onclick=()=>zoom(.61);$('wildLess').onclick=()=>zoom(1.64)
 $('lastWild').onclick=()=>choose(r.i-1);$('nextWild').onclick=()=>choose(r.i+1)
 $('wildHere').onclick=()=>goTo({...hooks.here(),name:'当前位置'})
 $('pinKeep').onclick=()=>{
  const i=place()
  if(i>=0)field.pins.splice(i,1)
  else{
   if(field.pins.length>=16){label('wildTip','已收藏 16 个地点，先点亮星标取消一个收藏。');return}
   field.pins.push(spot(mark))
  }
  hooks.store();refresh();select(mark)
 }
 $('pinClose').onclick=()=>select(null)
 $('pinGo').onclick=()=>hooks.travel('custom',r,spot(mark))
 $('pinNav').onclick=()=>{field.nav=spot(mark);hooks.nav()}
 $('hostNav').onclick=()=>{field.nav=field.nav?null:{...spot(host(r)),name:r.name};hooks.nav()}
 $('spotList').onchange=e=>{
  const i=e.target.value
  if(i==='')return
  goTo(i==='nav'?field.nav:i==='tent'?{...campAt(),name:'我的营地'}:field.pins[Number(i)])
  e.target.blur()
 }
 for(const q of routes){
  const b=document.createElement('button')
  b.innerHTML='<small>'+bin(q.i+1)+'</small>'+q.st.name
  b.title=q.name;b.onclick=()=>choose(q.i)
  buttons.push(b);$('wildStops').appendChild(b)
 }
 document.querySelectorAll('[data-trip]').forEach(b=>b.onclick=()=>hooks.travel(b.dataset.trip,r))
 window.addEventListener('resize',()=>{if(!$('wild').hidden){cache=null;preview()}})
 return {open(index){
   const me=hooks.here(),n=index??nearest(me.s).i
   choose(n)
  },region(){return r.i},key(k){
   if(k==='ArrowLeft')choose(r.i-1)
   if(k==='ArrowRight')choose(r.i+1)
   if(k==='Enter')hooks.travel(mark?'custom':'host',r,mark)
   if(k==='Minus')zoom(1.4)
   if(k==='Equal')zoom(.714)
  }}
}
