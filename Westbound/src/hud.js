import {selector,actualSpeed,degrees} from './handling'
import {routes,branch} from './backroads'
import {closeBy} from './streets'
import {available,parked,vehicleName} from './motorpool'
import {jobsHud} from './jobs'
import {raceStatus} from './race'
import {road,pf,stage,stops,clamp,END,legLen,km,TAU,PI,cos,sin,max,min,abs,lerp,noise,bin,restSide} from './route'
import {foot,c,state,traffic,active} from './sim'
import {viewpointRange,waterRow} from './route'
import {venues,nearestVenue} from './obstacles'
import {campAt} from './explore'
export const $=id=>document.getElementById(id),str=(id,t)=>{if($(id).textContent!==t)$(id).textContent=t}
export const fmt=t=>bin(Math.floor(t)%24)+':'+bin(Math.floor((t%1)*60))
export const count=n=>n.toString(2).split('1').length-1
export const audioIcon=on=>'<svg viewBox="0 0 24 24"><path d="M4 9h4l5-5v16l-5-5H4Z"/>'+(on?'<path d="M16 8q4 4 0 8M19 5q7 7 0 14"/>':'<path d="m16 9 6 6m0-6-6 6"/>')+'</svg>'
export const hintList=[['背包 / 车载箱 / 交易','Tab'],['猎弓 / 钓竿 / 收起','1 / 2 / 0'],['做饭 / 制作','3'],['采集物标记','4'],['公路委托','Y'],['物理测试 / 实时数据','F8 / F7'],['练车场 / 稳定辅助','F6 / 6'],['降挡 / 升挡 / 自动','[ / ] / \\'],['紧急制动','Shift + S'],['山野地图 / 自由落脚','I'],['骑车 / 收车','J'],['动力伞 / 降落','U'],['计时赛重来 / 退出','Y / J'],['油门 / 刹停后再按倒车','W / S'],['左转 / 右转','A / D'],['精细转向','按住右键横拖'],['停稳后切换驻车','5'],['手刹 / 步行跳跃','空格'],['加速 / 跑步','Shift'],['巡航 / 步行时持续跑','X'],['切换驾驶或步行视角','C'],['鸣笛 / 蹲行','Z'],['回看 / 步行时慢走','按住 V'],['互动 / 呼叫车辆','E'],['搭帐篷 / 收帐篷','K'],['鼠标跟随 / 释放','Q'],['旋转镜头','拖动鼠标'],['下车 / 上车','F'],['车辆复位 / 返回车内','R'],['路线地图 / 相册','M'],['自由拍照 / 切换镜头','P / C'],['车库与设置','G'],['车灯模式','L'],['切换天气','T'],['音乐 / 选择音频','B'],['静音','N'],['全屏','Alt + Enter'],['暂停 / 返回','Esc']]
$('manual').innerHTML=hintList.map(([a,b])=>'<div>'+a+'<kbd>'+b+'</kbd></div>').join('')
const mapCtx=$('radarCanvas').getContext('2d'),dial=$('dial').getContext('2d')
let hudKey='',hudTime=0
function line(ctx,points,color,width,dash=[]){
 ctx.beginPath();points.forEach(([x,y],i)=>{if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y)})
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])
}
function radar(q){
 let ctx=mapCtx,a=foot.on?state.walkView:c.yaw,cs=cos(a),sn=sin(a),me=active()
 const scale=foot.gear?.type==='wing'?lerp(.82,.424,clamp(foot.jump/113)):foot.gear?.type==='bike'?1.218:foot.on?1.65:lerp(.81,.53,clamp(abs(c.speed)/35))
 const coord=(x,s)=>[220+((x-me.x)*cs-(s-me.s)*sn)*scale,256-((x-me.x)*sn+(s-me.s)*cs)*scale]
 ctx.clearRect(0,0,440,440)
 ctx.save();ctx.beginPath();ctx.arc(220,220,203,0,TAU);ctx.clip()
 ctx.fillStyle='#1b292bf2';ctx.fillRect(0,0,440,440)
 ctx.save();ctx.translate(220,256);ctx.rotate(-a);let step=44
 ctx.strokeStyle='#9dbeac18';ctx.lineWidth=1.3
 ctx.beginPath()
 for(let t=-330;t<=333;t+=step){
  let x=t-(me.x*scale)%step,y=t+(me.s*scale)%step
  ctx.moveTo(x,-350);ctx.lineTo(x,350);ctx.moveTo(-350,y);ctx.lineTo(350,y)
 }
 ctx.stroke();ctx.restore()
 let pts=[],water=[],coast=[],rail=[]
 let s0=Math.floor(me.s/10)*10
 for(let s=s0-550;s<=s0+550;s+=8){
  let p=pf(s)
  pts.push(coord(p.x,s))
  if(p.lk||p.gb){
   let w=waterRow(p);water.push(coord(w.lo,s));coast.unshift(coord(w.hi,s))
  }
  if(p.ct>.992&&s<37746){
   for(let dir of [-1,1])line(ctx,[coord(p.x+dir*56*p.g,s),coord(pf(s+8).x+dir*56*pf(s+8).g,s+8)],'#627976',12*scale)
   const cross=Math.round((s-32)/128)*128+32
   if(s<=cross&&s+8>cross)line(ctx,[coord(pf(cross).x-145,cross),coord(pf(cross).x+145,cross)],'#728780',14*scale)
  }
 }
 if(water.length){ctx.beginPath();for(const v of water.concat(coast))ctx.lineTo(...v);ctx.closePath();ctx.fillStyle='#28536b';ctx.fill()}
 line(ctx,pts,'#000a',23);line(ctx,pts,'#a7b1ab',17);line(ctx,pts.slice(68),'#ffb83f',9)
 for(let r of routes)if(r.end>me.s-625&&r.start<me.s+625){
  const track=r.nodes.map(p=>coord(p.x,p.s))
  line(ctx,track,'#101d20',15);line(ctx,track,'#db985b',10);line(ctx,track,'#ffe7b9',3,[6,8])
  const [x,y]=coord(r.x+r.side*14,r.mid)
  ctx.fillStyle='#fcbd65';ctx.strokeStyle='#112326';ctx.lineWidth=3;ctx.beginPath()
  ctx.moveTo(x-13,y-2);ctx.lineTo(x,y-14);ctx.lineTo(x+13,y-2);ctx.lineTo(x+11,y+12);ctx.lineTo(x-11,y+12);ctx.closePath()
  ctx.fill();ctx.stroke();ctx.fillStyle='#1c2726';ctx.fillRect(x-3,y+4,6,8)
 }
 for(let v of traffic)if(v.m.visible){let t=coord(v.x,v.s);ctx.beginPath();ctx.arc(...t,4.1,0,TAU);ctx.fillStyle='#ffffffb5';ctx.fill()}
 for(let slot of parked.values()){
  const [x,y]=coord(slot.x,slot.s)
  ctx.save();ctx.translate(x,y);ctx.rotate(slot.yaw-a)
  ctx.strokeStyle='#0a2533';ctx.lineWidth=3;ctx.fillStyle='#7ee8e8'
  ctx.beginPath();ctx.roundRect(-7,-12,14,24,4);ctx.fill();ctx.stroke()
  ctx.fillStyle='#20505c';ctx.fillRect(-5,-6,10,5);ctx.restore()
 }
 for(const v of venues){
  if(v.kind==='lodge'||v.kind==='fire'||v.kind==='host')continue
  let [x,y]=coord(v.x,v.s)
  ctx.fillStyle=v.kind==='tea'?'#ffd684':v.kind==='launch'?'#89e4d8':'#ff9d6e'
  ctx.beginPath()
  if(v.kind==='tea'){ctx.roundRect(x-8,y-6,16,13,3)}
  else{ctx.moveTo(x-12,y+8);ctx.lineTo(x,y-12);ctx.lineTo(x+12,y+8)}
  ctx.fill()
 }
 if(foot.on){
  let [x,y]=coord(c.x,c.s),h=Math.hypot(x-220,y-220),f=min(1,177/max(h,1))
  ctx.save();ctx.translate(220+f*(x-220),220+f*(y-220))
  ctx.fillStyle='#ff9f32';ctx.strokeStyle='#1e3038';ctx.lineWidth=3;ctx.beginPath()
  if(f<1){ctx.rotate(Math.atan2(y-220,x-220));ctx.moveTo(14,0);ctx.lineTo(-10,-11);ctx.lineTo(-5,0);ctx.lineTo(-10,11);ctx.closePath()}
  else{ctx.rotate(c.yaw-a);ctx.roundRect(-8,-13,16,26,4)}
  ctx.stroke();ctx.fill();ctx.restore()
 }
 for(let stop of stops){
  let s=stop.s
  if(abs(s-me.s)<500){
   let [x,y]=coord(pf(s).x,s)
   ctx.fillStyle='#fff9e3';ctx.beginPath();ctx.arc(x,y,11,0,TAU);ctx.fill()
   ctx.fillStyle='#315f61';ctx.beginPath();ctx.arc(x,y,6,0,TAU);ctx.fill()
  }
  if(stop.i<14&&abs(stop.spot-me.s)<450){
   let [x,y]=coord(pf(stop.spot).x+restSide(stop.spot)*17,stop.spot)
   ctx.save();ctx.translate(x,y);ctx.rotate(PI/4);ctx.fillStyle='#ffd364';ctx.fillRect(-9,-9,18,18);ctx.restore()
  }
 }
 const pin=state.job?.goal||state.trial?.gates[state.trial.index].q||state.field?.nav
 if(pin){
  let [x,y]=coord(pin.x,pin.s),dist=Math.hypot(x-220,y-220)
  const u=min(1,180/max(1,dist))
  x=220+(x-220)*u;y=220+(y-220)*u
  line(ctx,[[220,256],[x,y]],'#72f1c1',3,[7,8])
  ctx.beginPath();ctx.arc(x,y,10.5,0,TAU);ctx.strokeStyle='#0b3434';ctx.lineWidth=3
  ctx.fillStyle='#72f1c1';ctx.stroke();ctx.fill();ctx.fillStyle='#144141';ctx.beginPath();ctx.arc(x,y,4,0,TAU);ctx.fill()
 }
 ctx.restore()
 for(let [r,w,color] of [[204,7,'#0b1217cc'],[208,3,'#e9f2edc2']]){ctx.beginPath();ctx.arc(220,220,r,0,TAU);ctx.lineWidth=w;ctx.strokeStyle=color;ctx.stroke()}
 ctx.fillStyle='white';ctx.font='700 23px Arial';ctx.textAlign='center';ctx.fillText('N',220-sin(a)*177,228-cos(a)*177)
 ctx.beginPath();ctx.moveTo(220,227);ctx.lineTo(242,278);ctx.lineTo(220,268);ctx.lineTo(198,278);ctx.closePath()
 ctx.strokeStyle='#092134';ctx.lineWidth=6;ctx.stroke();ctx.fillStyle='#83e7fa';ctx.fill()
}
function speed(){
 const v=Math.round(actualSpeed(c)*3.6),p=clamp(v/220)
 str('velocity',String(v));str('gear',selector(c))
 str('odo',clamp(km(c.s),0,km(END)).toFixed(1)+' / '+km(END).toFixed(1)+' km')
 const beta=Math.round(abs(c.drift)*degrees),deg=Math.round(c.handAngle*degrees)
 const sliding=beta>7&&v>13&&c.tyreR>.2
 const mode=c.absActive>.25?'ABS':c.esc>.22?'ESC':c.tc>.32?'TCS':c.lamps?'近光灯':''
 str('cruise',state.auto?'●  自动巡航':c.hand?'手刹':sliding?(c.counter>.04?'反打':'侧滑')+'  '+beta+'°':mode)
 str('wheelDegrees',(deg>0?'R  ':deg<0?'L  ':'')+abs(deg)+'°')
 $('wheelDegrees').style.color=deg?'#ffd38b':'#ebf2f4'
 $('brakeIn').style.transform='scaleX('+max(c.pressure,c.handLock)+')'
 $('gasIn').style.transform='scaleX('+c.throttle+')'
 const a=PI*.86,d=1.28*PI,ctx=dial
 ctx.clearRect(0,0,448,296)
 let grd=ctx.createRadialGradient(224,177,10,224,177,211)
 grd.addColorStop(0,'#061318a3');grd.addColorStop(1,'#06131a00')
 ctx.fillStyle=grd;ctx.fillRect(0,0,448,296)
 const dot=224+92*c.steer
 line(ctx,[[132,96],[316,96]],'#eaf5f661',4)
 line(ctx,[[224,89],[224,103]],'#f6fbfc',3)
 line(ctx,[[224,96],[dot,96]],'#ffc259',5)
 ctx.beginPath();ctx.arc(dot,96,5,0,TAU);ctx.fillStyle='#ffd474';ctx.fill()
 for(let i=0;i<=42;i++){
  let k=a+d*i/42,rr=i%6?178:166
  line(ctx,[[224+rr*cos(k),223+rr*sin(k)],[224+190*cos(k),223+190*sin(k)]],i/42<p?'#ffbe52':i>36?'#ec634e':'#ffffff88',i%6?2:4)
 }
 for(let [to,t,w] of [[1,'#ffffff55',5],[max(.009,p),'#ffb344',9]]){ctx.beginPath();ctx.arc(224,223,202,a,a+d*to);ctx.strokeStyle=t;ctx.lineWidth=w;ctx.stroke()}
}
export function hud(weather,helpTill){
 const p=active(),q=stage(p.s),n=stops[min(q.i+1,14)]
 const m=legLen(p.s,n.s),progress=clamp(1-m/max(.01,legLen(q.s,n.s)))
 str('to',n.name);str('from',q.i===14?'已抵达':q.name+'　→');str('remain',q.i===14?'终点':m>=1?m.toFixed(1):Math.floor(m*1000)+'');str('unit',q.i===14?'':m>=1?'km':'m')
 $('leg').style.width=(progress*100)+'%';str('radarText',q.chapter)
 str('clock',fmt(state.hour));str('weather',weather)
 const mGear=foot.gear,fly=mGear?.type==='wing'
 const trail=branch(p.s),on=trail&&abs(p.x-trail.x)/trail.g<6+trail.plaza*23&&abs(p.x-road(p.s).x)>5.8
 if(on)str('radarText',trail.way.name)
 const pin=state.field?.nav
 $('waypoint').hidden=!pin||!!state.trial||!!state.board||!!state.job
 if(!$('waypoint').hidden){
  const x=pin.x-p.x,s=pin.s-p.s,dist=Math.hypot(x,s)
  str('pinText',pin.name+'　'+(dist<5?'已到达':dist<1000?Math.round(dist)+' m':(dist*.001).toFixed(2)+' km'))
  $('pinArrow').style.transform='rotate('+(Math.atan2(x,s)-(foot.on?state.walkView:c.yaw))+'rad)'
 }
 jobsHud(state,c);raceStatus(state,foot)
 $('doorStatus').hidden=!state.board
 if(state.board){
  str('doorText',state.board.stage)
  $('doorBar').style.width=100*state.board.elapsed/state.board.total+'%'
 }
 $('cluster').hidden=foot.on||!!state.board;$('walkHint').hidden=!foot.on||!!state.board
 $('walkHint').classList.toggle('riding',!!mGear)
 if(mGear){
  str('onFootTitle',fly?'离地 ':'')
  str('onFoot',fly?Math.round(foot.jump)+' m':Math.round(foot.speed*3.6)+' km/h')
  str('walkMode',fly?(mGear.auto?'定高 ':'飞行 ')+Math.round(foot.speed*3.6)+' km/h':mGear.auto?'自动骑行':foot.jump>.15?'腾空':'山地车')
  str('travelKey',fly?'U':'J')
  str('travelAction',mGear.yielding?'路口让行':mGear.landing?(fly?'取消降落':'继续骑行'):state.trial?'退出计时赛':fly?'降落收伞':'停下收车')
 }else if(foot.on){
  str('onFootTitle','距车辆 ')
  let d=Math.hypot(c.s-foot.s,c.x-foot.x),site=nearestVenue(foot.x,foot.s,5)
  let ready=site&&Math.hypot(foot.x-site.x,foot.s-site.s)<site.radius
  let camp=campAt(),near=camp&&Math.hypot(camp.x-foot.x,camp.s-foot.s)<8
  str('walkMode',foot.swim?'游泳':state.crouch?'蹲行':state.run||foot.pace>.5?'奔跑':'徒步')
  str('onFoot',d>=1000?(d*.001).toFixed(1)+' km':Math.round(d)+' m')
  const activity=ready&&({tea:'喝茶歇脚',lodge:'在驿站歇脚',host:'和'+site.name+'交谈',fire:'坐到篝火旁',launch:'展开动力伞'}[site.kind]||'在营地休息')
  str('travelAction',ready?activity:d<4.6?'上车':'呼叫车辆')
  str('travelKey',ready||d>=4.6?'E':'F')
  const slot=available(foot,min(4.67,d))
  if(!ready&&!slot&&d>=4.6&&closeBy(foot)){str('travelKey','E');str('travelAction','和路人打招呼');str('actLabel','招呼')}
  if(slot){str('travelKey','F');str('travelAction','驾驶'+vehicleName(slot))}
  str('pitchLabel',near?'收帐篷':'扎营')
  str('actLabel',ready?site.kind==='host'?'交谈':site.kind==='launch'?'起飞':'休息':'叫车')
  str('sneakLabel',state.crouch?'起身':'蹲行')
 }
 $('extraKeys').hidden=!foot.on||!!state.board
 let key=state.job?'job':mGear?mGear.type+(mGear.auto?'a':'')+(state.trial?'trial':''):foot.on?(state.run?'run':'walk'):state.auto?'cruise':'car'
 if(key!==hudKey){
  let hints=state.job?[['驾驶','WASD'],['手刹','空格'],['鸣笛','Z'],['委托','Y']]:mGear?(fly?[['操纵','WAD'],['爬升','空格'],['下降','S'],['定高','X'],['降落','U']]:state.trial?[['骑行','WASD'],['冲刺','Shift'],['重来','Y'],['退出','J']]:[['骑行','WASD'],['冲刺','Shift'],['跳跃','空格'],['自动','X'],['下车','J']]):foot.on?[['跑步','Shift'],['跳跃','空格'],['背包','Tab'],['做饭','3'],['互动','E'],['上车','F']]:state.auto?[['退出巡航','X'],['环视','拖动'],['拍照','P'],['地图','M']]:[['驾驶','WASD'],['手刹','空格'],['练车','F6'],['巡航','X'],['视角','C'],['下车','F']]
  $('keyline').innerHTML=hints.map(([a,k])=>'<span><kbd>'+k+'</kbd>'+a+'</span>').join('')
  document.querySelector('[data-key=KeyF]').textContent=foot.on?'上车':'下车'
  document.querySelector('[data-key=KeyF]').hidden=!!mGear
  for(const id of ['pitchLabel','sneakLabel','actLabel'])$(id).hidden=!!mGear
  $('bikeLabel').hidden=fly;$('wingLabel').hidden=mGear?.type==='bike'
  str('bikeLabel',mGear?'下车':'骑车');str('wingLabel',mGear?'降落':'起飞')
  str('jumpLabel',fly?'爬升':'跳跃')
  document.querySelector('[data-key=KeyX]').hidden=!!state.trial
  document.querySelector('[data-key=KeyX]').textContent=mGear?(mGear.auto?'手动':fly?'定高':'自动'):foot.on?(state.run?'慢行':'跑步'):state.auto?'接管':'巡航'
  $('pedalHand').hidden=foot.on||!!state.board;str('pedalS',mGear?fly?'下降':'刹车':foot.on?'后退':'刹车');str('pedalW',mGear?fly?'加速':'蹬踏':foot.on?'前进':'油门');hudKey=key
 }
 $('keyline').style.opacity=!state.board&&performance.now()<helpTill?'1':'0'
 const dd=viewpointRange(p.x,p.s,q)*.001
 $('viewQuest').hidden=dd>.155||q.i>=14||!!state.trial||!!mGear
 if(!$('viewQuest').hidden){str('viewName',q.place);str('questSub',(state.spots&(1<<q.i))?'已留影':dd<.093?'按 P 拍照':Math.round(dd*1000)+' m')}
 if(performance.now()-hudTime>=50){radar(q);if(!foot.on)speed();hudTime=performance.now()}
}
let locations=[]
export function atlas(which,s,choose){
 const cv=$('terrainMap'),ww=cv.clientWidth,hh=cv.clientHeight
 cv.width=ww*2;cv.height=hh*2;const ctx=cv.getContext('2d');ctx.scale(2,2)
 const arr=ctx.createImageData(cv.width,cv.height),d=arr.data
 // Contour lines are decorative, not a geographic basemap.
 for(let yy=0;yy<arr.height;yy+=2)for(let xx=0;xx<arr.width;xx+=2){
  let x=xx*.0025,y=yy*.0025
  let h=noise(x,y)+noise(2.54*x,2.54*y)*.35+noise(6*x,6*y)*.094
  let br=h*14+(h*19%1<.089?15:0)
  let n=4*(yy*arr.width+xx)
  for(let i of [n,n+4,n+arr.width*4,n+arr.width*4+4]){d[i]=13+br;d[i+1]=31+br;d[i+2]=36+br;d[i+3]=255}
 }
 ctx.putImageData(arr,0,0)
 locations=stops.map((v,i)=>[ww*(.942-.884*i/14),hh*(.50+(.13*sin(i*.89)+.074*sin(i*1.88))*(ww<480?.6:1))])
 let current=stage(s).i
 line(ctx,locations,'#14262d',8);line(ctx,locations,'#ccd4c49c',2.3,[5,4])
 let pts=$('points');pts.replaceChildren()
 for(let i=0;i<=14;i++){
  let point=locations[i],q=stops[i],btn=document.createElement('button')
  if(((state.stamps>>i)&3)===3&&i<14)line(ctx,[point,locations[i+1]],'#ffae42',2.7)
  btn.type='button';btn.className='stop '+(i%2?'low ':'')+(state.stamps&(1<<i)?'visited ':'')+(i===which?'chosen ':'')+(i===current?'here':'')
  btn.innerHTML='<i></i><span>'+q.name+'</span>';btn.style.left=point[0]+'px';btn.style.top=point[1]+'px'
  btn.onclick=()=>choose(i);pts.append(btn)
 }
 str('totals','到访 '+count(state.stamps)+' / 15　·　印记 '+count(state.spots)+' / 14')
 let q=stops[which],n=stops[which+1]
 $('thumb').hidden=true
 if(state.spots&(1<<which))try{
   let photo=localStorage.getItem('west318.photo.'+which)
   if(photo?.startsWith('data:image/jpeg;base64,')){$('postcard').src=photo;$('thumb').hidden=false}
 }catch{}
 str('routeNumber',bin(which+1)+'　/　'+q.en+'　·　'+(n?legLen(q.s,n.s).toFixed(1)+' km':'终点')+(state.spots&(1<<which)?'　◆ 已留影':''))
 str('routeTitle',q.name+(n?' → '+n.name:'')+'　'+q.chapter);str('routeStory',q.story)
 str('jump','前往'+q.name);$('viewpoint').hidden=!n;str('viewpoint','在「'+q.place+'」附近出发')
}
