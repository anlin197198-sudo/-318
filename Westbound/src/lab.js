import {selector,actualSpeed,driveNames,tuning,degrees} from './handling'
import {G,mass,arc,arrowSpeed,jumpSpeed,bumper,stopping,gravity,bend,ramp,headway} from './dynamics'
import {max,min,abs,clamp,lerp} from './route'

const get=id=>document.getElementById(id),metric=(v,n=1)=>v.toFixed(n),sign=v=>v>0?'+'+metric(v):metric(v)
const tones=['#efb153','#79cbee','#eef4fc','#9bd4ac'],tints=['#36332e','#273841','#505e68','#32413c']
const surfaces=['干燥柏油','湿滑柏油','压实雪面','松软土路']
const opt=(a,cur)=>a.map((v,i)=>'<option value="'+i+'" '+(cur===i?'selected':'')+'>'+v+'</option>').join('')
function shape(ctx,x,y,w,h,color,r=0){ctx.fillStyle=color;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()}
function segment(ctx,x,y,x2,y2,color='#acc0c975',w=1){
 ctx.lineWidth=w;ctx.strokeStyle=color;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke()
}
function label(ctx,s,x,y,color='#c3cfd0',size=13,align='left',bold=500){
 ctx.font=bold+' '+size+'px "Bahnschrift", "Microsoft YaHei UI", sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(s,x,y)
}
function sedan(g,x,y,k,color,invert=false,truck=false){
 g.save();g.translate(x,y);g.scale(invert?-k:k,k)
 const edge=(x,y,w,h,c,r)=>shape(g,x,y,w,h,c,r)
 edge(-27,-11,52,24,'#0005',6)
 for(const z of [-1,1]){edge(-19,9*z-2,9,4,'#0e171c',1);edge(11,9*z-2,9,4,'#0e171c',1);edge(6,11*z-1,4,2,color,1)}
 edge(-25,-10,50,20,color,5);edge(-19,-9,33,18,'#111d21',4)
 edge(-13,-7.5,18,15,color,2)
 edge(-10,-6,13,12,'#e9eee532',2)
 edge(15,-7,7,14,'#ffffff28',2)
 for(const z of [-1,1]){edge(22,z*6-2,2,4,'#ffffed',1);edge(-25,z*6-2,2,4,'#f26042',1);edge(-17,z*8,29,1,'#08182088')}
 if(truck)edge(-26,-9,31,18,'#d4dedc',1)
 g.restore()
}
function playValue(q,t){
 let hi=q.path.length-1,lo=0
 if(t>=q.t)return q.path[hi]
 while(hi>lo+1){const m=(hi+lo)>>1;if(q.path[m].t>t)hi=m;else lo=m}
 let a=q.path[lo],b=q.path[hi],r=(t-a.t)/(b.t-a.t)
 return {s:lerp(a.s,b.s,r),v:lerp(a.v,b.v,r)}
}
function brakeGraph(g,list,t){
 const x=131,w=529,last=max(10,Math.ceil(max(...list.map(q=>q.s))/10)*10)
 for(let j=0;j<=5;j++){
  const X=x+w*j/5;segment(g,X,45,X,319,'#e1ebff25')
  label(g,Math.round(last*j/5)+' m',X,26,'#98abaf',12,'center')
 }
 list.forEach((q,i)=>{
  const y=75+69*i,p=playValue(q,t),end=x+w*q.s/last,here=x+w*p.s/last
  label(g,surfaces[i],0,y-7,tones[i],15,'left',700)
  label(g,'μ '+metric(q.mu,3),0,y+14,'#9baeb2',13)
  shape(g,99,y-23,w+72,46,tints[i],4)
  for(let z=108;z<681;z+=29)segment(g,z,y,z+13,y,'#eef5ff38',1)
  for(let k of [-1,1])segment(g,x,y+6*k,here,y+6*k,'#0008',3)
  segment(g,x,y-23,x,y+23,'#eff4edab',2)
  segment(g,end,y-23,end,y+23,tones[i],2)
  sedan(g,here,y,.93,tones[i])
  label(g,metric(q.s)+' m',795,y-8,tones[i],19,'right',700)
  label(g,metric(q.t,2)+' s',795,y+14,'#bfd1d4',14,'right')
 })
 label(g,'0',x,342);label(g,'制动距离  /  m',395,342,'#85989d',12,'center')
}
function collisionGraph(g,d,t){
 const swap=t>=1.5,mark=d.m2?436:598
 const vx=swap?d.v:d.before,ux=swap?d.u:d.other,dt=t-1.5
 const k=min(19,(mark-102)/(d.before*1.5),(766-mark)/(1.5*max(d.u,abs(d.other),1)))
 const u=mark-51+k*vx*dt,v=mark+51+k*ux*dt
 const ink=swap?'#f3b258':'#8fceeb'
 label(g,swap?'碰撞后':'碰撞前',0,33,ink,17,'left',700)
 label(g,'接触时刻  1.50 s　/　速度正向 →',792,33,'#b2c3c7',13,'right')
 for(let y of [134,228])segment(g,3,y,793,y,'#829ba68a',3)
 for(let i=0;i<790;i+=50)segment(g,i,181,i+25,181,'#879da288',2)
 segment(g,mark,68,mark,295,'#eca9556e')
 if(!d.m2){
  shape(g,mark,102,49,154,'#2d3838',3)
  for(let y=105;y<255;y+=14)segment(g,mark+4,y+12,mark+42,y,'#eda850',5)
  label(g,'固定壁',mark+65,180,'#f4c071',15)
 }
 if(abs(dt)<.26){
  g.save();g.globalAlpha=clamp(1-abs(dt)*4)
  for(let i=0;i<23;i++){let a=i*2.39;segment(g,mark,180,mark+Math.cos(a)*(65+i%6*6),180+Math.sin(a)*70,'#ffd190',1.8)}
  g.restore()
 }
 sedan(g,u,181,2,tones[0])
 if(d.m2)sedan(g,v,181,2,tones[1],d.other<0,d.m2>3000)
 label(g,sign(vx*3.6)+' km/h',clamp(u,65,720),105,tones[0],17,'center',700)
 if(d.m2)label(g,sign(ux*3.6)+' km/h',clamp(v,65,735),263,tones[1],17,'center',700)
 label(g,Math.round(d.m)+' kg   /   测试车',10,327,tones[0],16)
 if(d.m2)label(g,d.m2+' kg   /   目标车',790,327,tones[1],16,'right')
}
function arcGraph(g,d,t){
 const X=46,W=702,Y=290,H=224,high=max(1,Math.ceil(d.apex*2)/2)
 for(let y=0;y<=4;y++){
  const py=Y-H*y/4
  segment(g,X,py,X+W,py,'#9daeb03d')
  label(g,metric(high*y/4,2),X-8,py,'#acbdc2',12,'right')
 }
 label(g,'高度  /  m',8,25,'#b9ccce')
 label(g,d.label,788,25,tones[0],15,'right')
 segment(g,X,Y,X+W,Y,'#e4f6ee91',2)
 const pos=t=>[X+W*t/d.duration,Y-H*gravity(d.height,d.vy,t)/high]
 for(let i=0;i<160;i++){
  const a=i*d.duration/160,b=(i+1)*d.duration/160
  segment(g,...pos(a),...pos(b),a<=t?tones[0]:'#afc3c153',3)
 }
 for(let i=0;i<=5;i++){
  const x=X+W*i/5,at=d.duration*i/5
  label(g,metric(at,2)+' s',x,Y+19,'#b5c5c9',13,'center')
  label(g,metric(d.vx*at)+' m',x,Y+42,'#84979d',13,'center')
 }
 const [x,y]=pos(min(t,d.duration))
 segment(g,x,y,x,Y,'#fac47787')
 shape(g,x-6,y-6,12,12,'#fff3cf',6)
 label(g,metric(max(0,gravity(d.height,d.vy,min(t,d.duration))),2)+' m',clamp(x,63,725),y-19,tones[0],15,'center',700)
}
function curveGraph(g,d,t){
 const {r,length,v}=d[0],colors=[tones[3],tones[1],tones[2]]
 const scale=253/(d[2].actual*sinArc(d[2],length)),x=118,y=296
 function sinArc(q,s){return Math.sin(s/q.actual)}
 function pos(q,s){
  return [x+scale*q.actual*(1-Math.cos(s/q.actual)),y-scale*q.actual*sinArc(q,s)]
 }
 function stroke(q,a,b,color,w,dash=[]){
  g.lineWidth=w;g.strokeStyle=color;g.beginPath()
  for(let k=0;k<=70;k++){
   const p=pos(q,lerp(a,b,k/70))
   if(k)g.lineTo(...p);else g.moveTo(...p)
  }
  g.setLineDash(dash);g.stroke();g.setLineDash([])
 }
 const target={actual:r}
 const fin=pos(target,length)
 for(let i=0;i<5;i++){
  const h=y-i*63.25
  segment(g,84,h,409,h,'#9ac1cc35')
  label(g,metric(i*63.25/scale,0)+' m',70,h,'#849ca5',12,'right')
 }
 stroke(target,0,length,'#6c7778',scale*6.68)
 stroke(target,0,length,'#3d4a50',scale*6.27)
 stroke(target,0,length,tones[0],2.5,[9,5])
 label(g,'目标线',fin[0]+14,fin[1]-17,tones[0],14)
 label(g,'起点',x,y+28,'#8fa9ac',14,'center')
 label(g,'定圆　/　行驶 '+metric(length,1)+' m',450,28,'#9fb4ba',15)
 for(let i=2;i>=0;i--){
  const q=d[i],col=colors[i],yy=87+i*78,s=min(length,t*v),[xx,zz]=pos(q,s)
  stroke(q,0,length,col+'65',1.6,[3,5]);stroke(q,0,s,col,2.6)
  g.save();g.translate(xx,zz);g.rotate(-Math.PI/2+s/q.actual)
  sedan(g,0,0,.54,col);g.restore()
  shape(g,437,yy-30,339,66,i===d.selected?'#9ea8ad20':'#050b1018',6)
  shape(g,447,yy-13,4,28,col)
  label(g,surfaces[i],465,yy-6,col,16,'left',700)
  label(g,'μ '+metric(q.mu,3),465,yy+15,'#b2c4cd',12)
  label(g,'半径 '+metric(q.actual,1)+' m',578,yy,'#d2e4e6',14)
  label(g,'外偏 '+metric(q.offset,1)+' m',760,yy,'#e8eff4',15,'right',600)
 }
 label(g,'浅色虚线为等速估算，实车会计入侧滑。',449,318,'#98acb0',13)
}
const hillOptions=['松开制动','踩住脚刹','拉起手刹','全油门起步']
function hillGraph(g,d,t){
 const left=141,right=674,lo=Math.floor(min(-10,...d.map(q=>q.s))/10)*10,hi=Math.ceil(max(10,...d.map(q=>q.s))/10)*10
 const x=s=>lerp(left,right,(s-lo)/(hi-lo))
 for(let j=lo;j<=hi;j+=10){
  segment(g,x(j),53,x(j),308,j?'#70878c40':'#fdca75c0',j?1:2)
  label(g,(j>0?'+':'')+j,x(j),32,j?'#9bb1b6':tones[0],14,'center')
 }
 label(g,'位移 / m',755,32,'#91abb3',14,'center')
 for(let i=0;i<4;i++){
  const k=d[i],data=playValue(k,t),y=86+i*62
  const col=tones[i]
  shape(g,12,y-24,777,49,i===d.selected?'#b8c9d21c':'#060f1918',6)
  label(g,hillOptions[i],28,y,col,16,'left',650)
  segment(g,x(0),y,x(k.s),y,col+'4f',8);segment(g,x(0),y,x(data.s),y,col,4)
  sedan(g,x(data.s),y,.73,col)
  label(g,abs(data.s)<.001?'静止':sign(data.s)+' m',775,y,col,15,'right',600)
 }
 label(g,'车尾方向　←',left,327,'#96abb3',14)
 label(g,'→　车头方向',right,327,'#96abb3',14,'right')
}
function followingGraph(g,d,t){
 const x0=76,w=653,y=299,h=120
 const end=d.cross?.t||d.end,q=d.at(min(t,end))
 const r=clamp(t/end),hit=d.cross&&t>=end-1e-6
 const k=clamp(485/(d.gap+9.4),6.05,19.6)
 const left=111,right=left+q.clearance*k
 const yellow='#f8bb59',red='#ff8164',ice='#9dd5e4'
 label(g,'前车制动　/　0.00 s',14,17,red,15,'left',700)
 label(g,hit?'追尾接触':t<d.reaction?'后车保持原速':'后车制动',788,17,hit?red:yellow,15,'right',700)
 shape(g,9,36,780,81,'#324351',5)
 for(let z=16-(q.rear*6)%36;z<785;z+=36){
  for(let a of [48,105])segment(g,max(z,9),a,Math.min(z+18,787),a,'#edf2f748',2)
 }
 const size=Math.min(1.39,k*.0884)
 sedan(g,left-25*size,77,size,yellow)
 sedan(g,right+25*size,77,size,ice)
 const mid=(right+left)*.5
 segment(g,left,75,right,75,'#e1f3f4aa',1.7)
 for(const v of [left,right])segment(g,v,69,v,81,'#d7f5e9',1.5)
 if(q.clearance*k>79){
  shape(g,mid-37,63,74,26,'#17262e',3)
  label(g,metric(max(0,q.clearance),2)+' m',mid,77,'#ffffff',15,'center',600)
 }
 label(g,'后车   '+metric(q.rearSpeed*3.6)+' km/h',778,63,yellow,14,'right',600)
 label(g,'前车   '+metric(q.frontSpeed*3.6)+' km/h',778,89,ice,14,'right',600)
 label(g,'两车净距 / m',12,144,'#bbcbce',14)
 label(g,'时间从前车刹车灯亮起开始计算',788,144,'#93a8b0',13,'right')
 for(let i=0;i<=3;i++){
  const Y=y-i*h/3
  segment(g,x0,Y,x0+w,Y,'#f1f3f528')
  label(g,metric(d.gap*i/3,1),x0-12,Y,'#92a9b0',13,'right')
 }
 const start=x0+w*clamp(d.reaction/end)
 shape(g,x0,y-h,start-x0,h,'#ecbc5816')
 if(d.reaction<end){
  segment(g,start,y-h,start,y,yellow,1)
  label(g,'后车刹车  '+metric(d.reaction,1)+' s',clamp(start+7,x0+7,628),y-h-11,yellow,12)
 }
 for(let i=0;i<=4;i++){
  const X=x0+w*i/4
  segment(g,X,y+1,X,y+5,'#d4d4cd75')
  label(g,metric(end*i/4,2)+' s',X,321,'#a0b4bb',13,'center')
 }
 const Y=v=>y-h*clamp(v/d.gap)
 g.beginPath()
 for(let i=0;i<=140;i++)g.lineTo(x0+w*i/140,Y(d.at(end*i/140).clearance))
 g.lineWidth=3;g.strokeStyle=ice;g.stroke()
 const cx=x0+w*r,cy=Y(q.clearance)
 segment(g,cx,y-h,cx,y,'#ffffff68')
 g.beginPath();g.arc(cx,cy,5,0,Math.PI*2);g.fillStyle=hit?red:yellow;g.fill()
 label(g,'净距  '+metric(max(0,q.clearance),2)+' m',clamp(cx,x0+42,714),clamp(cy+26,205,291),hit?red:'#ecf6f9',14,'center',700)
}
export function createLab({state,c,foot,car,close,run,telemetry}){
 const root=get('lab')
 root.innerHTML=`<main class="measure-panel">
 <header><div><small class="eyebrow">G318　 /　 VEHICLE DYNAMICS</small><h2>物理试验场</h2></div>
 <nav id="labNav"><button data-mode="0">制动距离</button><button data-mode="1">碰撞冲量</button><button data-mode="2">抛体运动</button><button data-mode="3">弯道抓地</button><button data-mode="4">坡道起步</button><button data-mode="5">前车急刹</button></nav>
 <button class="icon close" id="labExit" aria-label="退出试验场">×</button></header>
 <div id="bench">
  <div class="rig"><div id="labStats"></div>
   <canvas id="trace" width="1600" height="704"></canvas>
   <div id="timeline"><button id="labReplay">暂停</button><input type="range" aria-label="试验进度" id="labTime" value="0" min="0" max="1000"><b id="labClock"></b></div>
  </div>
  <aside><h3><i></i>试验条件</h3><div id="labFields"></div><p id="labExplain"></p><div id="trialActions"><button id="labRun" class="action">实车制动测试　↗</button><button id="labManual" hidden>手动试驾</button></div><small id="actualInfo"></small></aside>
 </div>
 <footer><span id="lastBench">游戏内模拟　·　参数只用于这两款虚构车辆</span><button id="labCsv" hidden>导出上次实测 CSV　↓</button><button id="padGo">练车场　<kbd>F6</kbd></button><button id="liveOn"><kbd>F7</kbd> 实时数据</button></footer></main>`
 const nav=get('labNav'),panel=get('labFields'),clock=get('labClock'),time=get('labTime'),paper=get('trace'),btn=get('labReplay'),stats=get('labStats')
 const ctx=paper.getContext('2d')
 const vars={speed:80,slope:0,sport:0,load:0,obstacle:0,object:0,angle:5,surface:0,offset:0,radius:65,incline:12,action:0,gap:25,reaction:1}
 let mode=0,t=0,end=3,text='',list,playing=true,updated=true
 const range=(key,name,a,b,suffix,step=1)=>'<label><span>'+name+'<b id="lb-'+key+'"></b></span><input type="range" data-val="'+key+'" aria-label="'+name+'" min="'+a+'" max="'+b+'" step="'+step+'" value="'+vars[key]+'" data-unit="'+suffix+'"></label>'
 const select=(key,name,opts)=>'<label><span>'+name+'</span><select aria-label="'+name+'" data-val="'+key+'">'+opt(opts,vars[key])+'</select></label>'
 function fields(){
  const {object}=vars
  panel.innerHTML=mode===2?select('object','测试物体',['羽箭','原地跳跃','助跑起跳','竖直落体'])+(object===0?range('angle','仰角',-1,45,'°'):object===3?range('height','起点高度',1,12,' m'):''):
  select('sport','试验车型',['越野车　2,180 kg','双门车　1,460 kg'])+(mode===4?'':range('speed','初速度',20,120,' km/h',5))+(mode===3?'':range('load','额外载荷',0,230,' kg',5))+
   (mode>=3?select('surface','试验路面',surfaces.slice(0,3))+
    (mode===3?range('radius','目标半径',30,100,' m',5):mode===5?range('gap','初始净距',5,70,' m')+range('reaction','自动反应延迟',0,2.5,' s',.1):range('incline','纵向坡度',-32,32,' %')+select('action','驾驶操作',hillOptions)):
   (mode===0?range('slope','对比坡度',-12,12,' %')+select('surface','实车路面',surfaces.slice(0,3)):select('obstacle','碰撞对象',['固定壁','静止轿车','对向货车　30 km/h'])+(vars.obstacle?range('offset','实车横向错位',-1.6,1.6,' m',.1):'')))
  get('labRun').textContent=['实车制动测试　↗','实车碰撞慢放　↗',['实地射箭　↗','原地试跳　↗','助跑试跳　↗','车辆跌落测试　↗'][object],'自动实测','自动实测','自动实测'][mode]
  get('labManual').hidden=mode<3
  get('actualInfo').textContent=['成都路段按实际坡度制动，测试后回到原位。','实车以标定初速滑行，计入阻力、偏心与旋转。','在成都路段慢放，按实际地形与碰撞体判定接触。','自动定向定速。手动用 WASD 和空格，尽量沿黄线转弯。','自动按所选操作，手动用 W / S / 空格。四秒内记录位移。','手动时前车随机急刹。尾灯亮起按住 S，直至停稳。'][mode]
  update()
 }
 function update(){
  for(let e of panel.querySelectorAll('input'))get('lb-'+e.dataset.val).textContent=e.value+e.dataset.unit
  const {sport,speed,slope,load,obstacle,object,angle}=vars
  let values
  if(mode===0){
   list=[[0,0,0],[1,0,0],[0,1,0],[0,0,1]].map(a=>stopping(speed,...a,Math.atan(slope/100),!!sport,load))
   end=max(...list.map(q=>q.t))
   values=[['干地停车',metric(list[0].s),'m'],['雪地停车',metric(list[2].s),'m'],['干地峰值',metric(list[0].peak/G,2),'g']]
   text='从踏下刹车算起，忽略反应时间。轮胎附着、坡度、滚阻和风阻共同决定距离。正坡为上坡。'
  }else if(mode===1){
   list=bumper(speed,!!sport,load,[0,1570,5480][obstacle],obstacle===2?-30:0)
   end=3
   values=[['碰后车速',sign(list.v*3.6),'km/h'],['法向冲量',metric(list.j/1000,2),'kN·s'],['动能损失',metric(list.loss/1000),'kJ']]
   text='正对质心的一维碰撞，恢复系数 '+list.e+'。负数表示反向。分离后匀速示意，实际路面还有轮胎阻力和偏撞旋转。'
  }else if(mode===3){
   list=[0,1,2].map(i=>bend(speed,vars.radius,i===1,i===2,!!sport));list.selected=vars.surface
   const q=list[vars.surface];end=q.t
   values=[['横向需求',metric(q.required/G,2),'g'],['可用横向',metric(q.limit/G,2),'g'],['理论临界',metric(q.critical,1),'km/h']]
   text='定速平弯中，横向加速度需求随车速的平方增加。需求高于可用抓地力时，转弯半径增大，车辆向弯外偏移。'
  }else if(mode===5){
   list=headway(vars);end=list.cross?.t||list.end
   values=[['反应距离',metric(list.delay,2),'m'],['前车刹停',metric(list.lead.s,2),'m'],list.cross?['预计追尾时速差',metric((list.cross.rearSpeed-list.cross.frontSpeed)*3.6),'km/h']:['预计最小净距',metric(list.smallest,2),'m']]
   text='平地同速跟车。前车是 1,570 kg 轿车，后车在反应期间保持车速。预览在接触时停止，实测会继续计算冲量。'
  }else if(mode===4){
   list=hillOptions.map((q,i)=>ramp(vars.incline,i,vars.surface===1,vars.surface===2,!!sport,load))
   list.selected=vars.action
   const q=list[vars.action];end=q.t
   values=[['下坡重力分量',metric(abs(Math.sin(q.pitch)*G),2),'m/s²'],['四秒位移',metric(q.s,2),'m'],['末速',metric(q.v*3.6,1),'km/h']]
   text='正坡表示车头朝上坡。脚刹作用于四轮，手刹仅作用于后轮。附着不足时，刹住的车轮仍会滑动。'
  }else{
   list=[arc(arrowSpeed,angle*Math.PI/180,1.485),arc(jumpSpeed,Math.PI/2,0),arc(Math.hypot(7.85,jumpSpeed),Math.atan2(jumpSpeed,7.85),0),arc(0,0,vars.height)][object]
   list.label=['羽箭　51.5 m/s','起跳　3.81 m/s','助跑　7.85 m/s','初速度为零'][object]
   end=list.duration
   values=[['滞空',metric(end,2),'s'],['最高点',metric(list.apex,2),'m'],['水平距离',metric(list.range),'m']]
   text='重力加速度 9.80665 m/s²。横轴为时间，下方标出水平位移。忽略风和空气阻力，按平地计算。'
  }
  get('labExplain').textContent=text
  stats.innerHTML=values.map(([key,v,u])=>'<div>'+key+'<b>'+v+'<small> '+u+'</small></b></div>').join('')
  t=0;playing=true;updated=true;paint(0)
 }
 function paint(dt){
  if(!updated&&!playing)return
  t=min(end,t+(playing?dt*(mode===2&&end<1.7?.31:1):0))
  if(t>=end)playing=false
  time.value=Math.round(t/end*1000)
  clock.textContent=metric(t,2)+' / '+metric(end,2)+' s'
  btn.textContent=playing?'暂停':t>=end?'重放':'继续'
  ctx.setTransform(2,0,0,2,0,0);ctx.clearRect(0,0,800,352)
  ;[brakeGraph,collisionGraph,arcGraph,curveGraph,hillGraph,followingGraph][mode](ctx,list,t)
  updated=false
 }
 function tab(i){
  mode=i
  for(const n of nav.children)n.classList.toggle('selected',Number(n.dataset.mode)===i)
  fields()
 }
 function live(){
  get('liveOn').innerHTML='<kbd>F7</kbd> 实时数据　'+(telemetry.on?'开':'关')
 }
 nav.onclick=e=>{let el=e.target.closest('[data-mode]');if(el)tab(Number(el.dataset.mode))}
 get('liveOn').onclick=()=>{telemetry.on=!telemetry.on;live()}
 get('labRun').onclick=()=>run({...vars,mode})
 get('labManual').onclick=()=>run({...vars,mode,manual:true})
 get('labExit').onclick=close
 panel.oninput=e=>{
  let k=e.target.dataset.val
  if(!k)return
  vars[k]=+e.target.value
  if(k==='object'||k==='obstacle')fields()
  else update()
 }
 time.oninput=()=>{playing=false;t=end*(+time.value)/1000;updated=true;paint(0)}
 btn.onclick=()=>{if(t===end)t=0;playing=!playing;updated=true;paint(0)}
 vars.height=10
 return {paint,open(reset=true){
  if(reset){vars.sport=+!!car.sport;vars.load=clamp(Math.round(((state.bagMass||0)+(state.trunkMass||0))/5)*5,0,230)}
  live();tab(mode)
 },key(k){if(k==='Escape'||k==='F8')close()
  else if(k==='F7')get('liveOn').click()
  else if(k==='Space')btn.click()
  else if(k==='ArrowLeft'||k==='ArrowRight')tab((mode+(k==='ArrowRight'?1:nav.children.length-1))%nav.children.length)
 },data:()=>({vars,mode,list,end})}
}

export function logger(c,foot,state,car){
 const box=get('physicsPanel')
 const rec={on:false,stops:[],active:null,jump:null,history:null,shot:null}
 let renderAt=0
 function step(h,oldV,x,s,oldY,standing){
  if(!foot.on&&!state.board&&!state.auto&&(c.brakePedal>.001||c.hand)){
   if(!rec.active&&oldV>1.5)rec.active={speed:oldV,d:0,t:0,peak:0}
   const a=rec.active
   if(a){
    a.d+=Math.hypot(c.x-x,c.s-s,c.y-oldY)
    a.peak=max(a.peak,-c.longG)
    a.t+=h
    if(c.crash>0)a.contact=true
    if(actualSpeed(c)<=.005){
     rec.history=a;rec.stops.unshift(a);rec.stops.length=min(rec.stops.length,8);rec.active=null
    }
   }
  }else rec.active=null
  if(foot.on&&!state.board&&!foot.swim){
   if(!foot.grounded&&standing)rec.jump={start:oldY,high:0,t:0,fall:0,x,s}
   if(rec.jump&&!rec.jump.done){
    const j=rec.jump
    j.high=max(foot.y-j.start,j.high);j.fall=max(j.fall,-foot.vy);j.t+=h;j.dist=Math.hypot(foot.x-j.x,foot.s-j.s);j.done=!!foot.grounded
   }
  }
 }
 function draw(now){
  box.hidden=!rec.on
  if(!rec.on||now<renderAt)return
  renderAt=now+69
  const a=rec.active||rec.history,j=rec.jump,h=c.lastImpact
  let rows
  if(!foot.on){
   const kind={vehicle:'车辆',steel:'钢栏',solid:'固定物',earth:'岩壁',wood:'树木'}[h?.kind]||'障碍物'
   rows=[[c.roadType,'μ '+metric(c.mu,2)],['总质量',Math.round(mass(car.sport)+(state.cargoMass||0))+' kg'],['纵坡',sign(Math.tan(c.pitch)*100)+' %'],['纵向 / 横向',metric(c.longG,2)+' / '+metric(c.latG,2)+' g'],['俯仰 / 侧倾',metric(c.tiltP*57.296)+'° / '+metric(c.tiltR*57.296)+'°']]
   rows.push(['变速箱  '+selector(c),metric(c.rpm,0)+' rpm'],['方向盘 / 前轮',sign(c.handAngle*degrees)+'° / '+sign(c.roadAngle*degrees)+'°'],
    ['油门 / 脚刹',metric(c.throttle*100,0)+'% / '+metric(c.pressure*100,0)+'%'],
    ['车身侧滑角',sign(c.drift*degrees)+'°'],['前 / 后轮侧偏',sign(c.slipF*degrees)+'° / '+sign(c.slipR*degrees)+'°'],
    ['稳定辅助',driveNames[tuning(state)]+(c.esc>.1?' · ESC':'')+(c.absActive>.25?' · ABS':'')])
   if(c.parkHold&&abs(c.speed)<.01)rows.push(['驻车','自动保持'])
   else if(c.grounded)rows.push([c.hand?'手刹':c.slip>.12?'侧滑':'附着利用率',metric(100*(c.gripUse||0),0)+'%'])
   if(!c.grounded)rows.push(['离地',metric(c.air,2)+' m · '+metric(c.airTime,2)+' s'])
   else if(c.lastLanding)rows.push(['落地相对速度',metric(c.lastLanding.fall,2)+' m/s'])
   if(c.depth>.06)rows.push(['水深',metric(c.depth,2)+' m'])
   if(a)rows.push([(a.contact?'含碰撞 ':rec.active?'制动中 ':'上次 ')+metric(a.speed*3.6,0)+' km/h',metric(a.d)+' m · '+metric(a.t,2)+' s'])
   if(c.bodyDamage?.front>.01)rows.push(['车头形变',metric(c.bodyDamage.front*100)+' cm  ·  R 修复'])
   if(h)rows.push([kind+'碰撞',metric(h.before*3.6)+' → '+metric(h.after*3.6)+' km/h'],['法向冲量',metric(h.impulse/1000,2)+' kN·s'])
  }else{
   const q=rec.shot
   rows=[['地速 / 垂速',metric(foot.speed)+' / '+metric(foot.vy)+' m/s'],['背负',metric(state.bagMass||0,2)+' kg'],['地面状态',foot.swim?'游泳':foot.grounded?'着地':'腾空']]
   if(j)rows.push([j.done?'上次腾空':'腾空中',metric(j.high,2)+' m · '+metric(j.t,2)+' s'],['水平位移',metric(j.dist,2)+' m'])
   if(q)rows.push([q.type+' · '+q.hit,metric(q.d)+' m · '+metric(q.t,2)+' s'],['重力下坠',metric(.5*G*q.t*q.t,2)+' m'])
  }
  box.innerHTML='<strong>实时数据 <em>F7</em></strong>'+rows.map(([k,v])=>'<div>'+k+'<b>'+v+'</b></div>').join('')
 }
 return Object.assign(rec,{step,draw})
}
