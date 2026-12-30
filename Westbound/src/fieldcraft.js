import * as T from 'three'
import {road,altitude,waterAt,pf,hash,stage,abs,max,min,clamp,smooth,sin,cos,inTunnel,easeAngle,TAU} from './route'
import {scan,collision,venues} from './obstacles'
import {branch,routes} from './backroads'
import {camera} from './scene'
import {wildlife,fauna,species} from './fauna'
import {fieldProps} from './fieldprops'
import {packUI} from './packui'
import {catalog,pantry,formulas} from './pantry'
import {campAt} from './explore'
import {arrowSpeed} from './dynamics'
import {muzzle,angleTo,dist,advance,trace,findTarget,obstruction} from './projectile'
import {fieldSound} from './sound'
const $=id=>document.getElementById(id)
function dry(x,s){
 const y=altitude(x,s)
 return waterAt(x,s)<y+.018&&!inTunnel(x,s)&&!collision(x,s,.38,y,1.46)
}
function gatherAround(f){
 const row=12,ox=Math.floor(f.x/row),os=Math.floor(f.s/row),items=[]
 for(let j=os-4;j<=os+4;j++)for(let i=ox-4;i<=ox+4;i++){
  const code='p'+i+'/'+j
  const x=(i+.11+.78*hash(i,j))*row,s=(j+.11+.78*hash(i+5777,j))*row
  if(dist(f,{x,s})>48)continue
  const p=pf(s),o=road(s),path=branch(s)
  if(abs(x-o.x)<(o.wd+(p.ct>.52?7:1.46))*o.g||path&&abs(x-path.x)<4.61*path.g)continue
  if(!dry(x,s)||abs(altitude(x+.53,s)-altitude(x-.53,s))>.64||abs(altitude(x,s+.51)-altitude(x,s-.51))>.63)continue
  const choice=hash(i+31,j+4099)
  const id=choice<.26?9:choice<.5?7:choice<.77?3:2
  if(p.snow>.55&&id!==9)continue
  items.push({code,x,s,id,sprite:id,n:id===3?2:1,size:.86+hash(i+9,j)*.37})
 }
 return items
}
function shore(){
 const s=29970,o=road(s)
 for(let x=o.x+7;x<o.x+59;x+=.18)if(waterAt(x,s)>altitude(x,s))return {x:x-1.93,s}
 return {x:o.x+11.4,s}
}
function nearWater(f){
 for(let i=0;i<10;i++){
  const a=i*TAU/10,x=f.x+2.6*sin(a),s=f.s+2.6*cos(a)
  if(waterAt(x,s)-altitude(x,s)>.1&&abs(f.y-waterAt(x,s))<2.05)return true
 }
 return false
}
function hostFor(a){
 let current=routes[stage(a.s).i],range=25,near=false
 for(const r of routes){
  const h=Math.hypot(r.x+r.side*7.83-a.x,r.mid-2.1-a.s)
  if(h<range&&abs(a.y-r.high)<4.8){current=r;range=h;near=true}
 }
 return {index:current.i,name:current.name,near,r:current}
}
function fireSite(f,st,world){
 for(let d of [1.66,2.07,1.4,2.55,3.21,4.1])for(let k of [0,1,-1,2,-2,3,-3,4]){
  const angle=st.walkView+k*Math.PI/4,x=f.x+sin(angle)*d,s=f.s+cos(angle)*d,y=altitude(x,s)
  if(!dry(x,s)||abs(y-f.y)>.61||collision(x,s,.63,y,1.49)||dist(world.c,{x,s})<3.02)continue
  if(abs(x-road(s).x)<road(s).wd*road(s).g||world.traffic.some(q=>q.m.visible&&dist({x,s},q)<3.3))continue
  let fail=false
  for(let j=0;j<6;j++){
   let u=x+.394*sin(j*TAU/6),v=s+.394*cos(j*TAU/6)
   if(abs(altitude(u,v)-y)>.169||altitude(u,v)<waterAt(u,v)){fail=true;break}
  }
  if(!fail)return {x,s,angle}
 }
 return null
}
function marker(element,point,offset=0){
 const v=new T.Vector3(point.x,(point.y??altitude(point.x,point.s))+offset,-point.s).project(camera)
 element.hidden=v.z>1||v.z<0||abs(v.x)>.975||abs(v.y)>.9
 element.style.left=((1+v.x)*50).toFixed(2)+'%';element.style.top=((1-v.y)*50).toFixed(2)+'%'
}
export function outdoors({state,foot:f,car,c,hiker,traffic,view,telemetry,notify,store,show,travel,button,setSave,open}){
 const world={car,c,traffic,routes}
 const props=fieldProps(hiker),tip=$('fieldTip'),target=$('fieldDot'),markers=$('senseTags'),reticle=$('sightPin')
 const tags=Array.from({length:7},()=>markers.appendChild(document.createElement('div')))
 let p,d,ui,tool=0,cast=null,flight=null,draw=0,recoil=0,last=0,tracking=null,sense=false
 let cache='',spots=[],local=[],near=null,drink=false,readyAt=0,storeAt=0,poseAt=0,potWarn=false,inspectAt=0,blocked=false
 const here=()=>f.on?f:c
 const market=()=>hostFor(here())
 const available=()=>!f.on||dist(f,c)<6.01&&abs(f.y-c.y)<3.8
 const fuel=()=>market().near||!!(campAt()&&dist(campAt(),here())<8.8)
 const live=()=>f.on&&!state.board&&!f.gear&&!f.swim
 const useable=()=>live()&&f.depth<.32&&f.grounded
 function save(){
  if(!p||state.bench)return
  p.sync();store();setSave()
 }
 function release(){
  if(tool&&f.on)view.look=0
  state.atStove=null;tool=state.fieldTool=0;tracking=null;draw=0;cast=null
  props.bow.group.visible=props.rod.visible=false
 }
 function reset(){
  release();flight=null;recoil=0;near=null;cache='';local=[];spots=[];readyAt=0;last=-100;storeAt=0
  markers.replaceChildren(...tags);tags.forEach(el=>el.hidden=true);target.hidden=tip.hidden=reticle.hidden=true
  props.root.visible=false
 }
 function start(input,close){
  p=pantry(state,input);d=p.d
  ui=packUI({state,f,p,available,market,fuel,save,journey,cook,equip:id=>id===21?button('KeyK'):equip(id-17),drop,close,notify})
 }
 function equip(k){
  if(!k||tool===k){release();notify('装备已收起');return}
  if(!live()||f.depth>.32){notify('请先下车，站在岸上使用装备');return}
  tool=state.fieldTool=k;cast=null;draw=.1;recoil=0;tracking=null
  state.run=false;state.gesture=null;state.handoff=null
  view.look=k===2?.052:-.128
  if(k===1)notify('猎弓　·　转动镜头瞄准，E 或单击放箭，1 收起',2230)
  if(k===2)notify('钓竿　·　朝水面按 E 抛竿，浮漂下沉后按 E 收线',2370)
 }
 function journey(kind){
  if(state.job||state.trial)return '请先结束当前委托或计时赛'
  if(state.board)return '请先完成上下车'
  const which=kind==='pine'?6:kind==='water'?11:market().index
  const r=routes[which]
  const station=d.station
  if(kind==='shop'){
   travel('host',r)
   open(3);return ''
  }
  if(kind==='fire'&&!station)return '没有正在使用的炉灶'
  const where=kind==='pine'?{x:r.x+12.23,s:r.mid-20.89}:kind==='water'?shore():{x:station.x,s:station.s-1.63}
  travel('custom',r,where)
  if(!f.on)return '未能抵达，请先下车'
  if(kind==='water'){
   f.yaw=state.walkView=Math.PI/2
   equip(2)
  }else if(kind==='pine'){
   wildlife(f,state,true,0,false)
   const candidates=fauna.filter(a=>a.type===0&&a.group.visible&&!a.fallen&&dist(a,f)>6).sort((a,b)=>dist(a,f)-dist(b,f))
   let chosen=candidates.find(a=>!findTarget(f,angleTo(f,a),[a],world)?.block&&dist(f,a)<42)||candidates[0]
   state.crouch=true
   f.yaw=state.walkView=chosen?angleTo(f,chosen):-.5*Math.PI
   equip(1)
   notify(chosen?'理塘草场　·　瞄准牦牛按 E，也可以按 1 收弓拍照':'附近的牛群已经走远，换个地方找找',2500)
  }else{
   f.yaw=state.walkView=angleTo(f,station)
   view.look=.34
  }
  save();return ''
 }
 function cook(recipe){
  const free=fuel(),err=p.reason(recipe,free)
  if(err)return err
  if(!recipe.duration)return p.craft(recipe.index,free,null)
  if(!useable())return '先下车站稳，或从下方前往驿站'
  const site=fireSite(f,state,world)
  if(!site)return '周围地势不合适，请离开车道，去平整空地'
  let result=p.craft(recipe.index,free,site)
  if(result)return result
  release();show('hud');state.handoff=null;f.yaw=state.walkView=site.angle
  state.run=false;state.crouch=true;view.look=.072;potWarn=false;state.atStove={...site,start:d.clock,amount:0}
  save();fieldSound('fire');notify('开始烹饪　·　'+catalog[recipe.id].name)
  return ''
 }
 function drop(id){
  if(!useable()||!d.bag[id])return '请先在干燥地面站稳'
  const u=f.x+sin(state.walkView)*1.04,v=f.s+cos(state.walkView)*1.04
  if(!dry(u,v))return '前方无法放置物品'
  d.bag[id]--
  d.drops.push({x:u,s:v,contents:[[id,1]],bundle:true,expires:d.clock+1200})
  cache=''
  return '已放下'+catalog[id].name+'，靠近可拾回'
 }
 function doAction(){
  if(!live())return false
  refresh(true)
  if(!tool&&near&&(near.kind==='pot'||near.kind==='loot'))return pickup()
  if(tool){actTool();return true}
  if(near)return pickup()
  return false
 }
 function pickup(){
  if(!near)return false
  const q=near.q
  if(near.kind==='pot'){
   if(d.station.done>d.clock)notify('还在炉上　·　剩余 '+Math.ceil(d.station.done-d.clock)+' 秒')
   else serve()
   return true
  }
  if(near.kind==='water'){
   if(p.take(6)){d.count[0]++;notify('净水壶已补充饮用水 ×1');fieldSound('splash');save()}
   else notify('背包已满，先存入车载箱')
   return true
  }
  if(near.kind==='loot'){
   let got=[]
   for(const pair of q.contents){
    let n=0
    while(pair[1]>0&&p.take(pair[0])){n++;pair[1]--}
    if(n)got.push(catalog[pair[0]].name+' ×'+n)
   }
   q.contents=q.contents.filter(v=>v[1])
   if(!q.contents.length)d.drops=d.drops.filter(o=>o!==q)
   notify(got.length?'已取回　'+got.join('　')+(q.contents.length?'　·　还有物品未装下':''):'背包已满，物品仍在原处')
   if(got.length)fieldSound('pick')
  }else if(p.take(q.id,q.n)){
   d.taken[q.code]=d.clock+360;d.count[0]+=q.n
   notify('采到　'+catalog[q.id].name+' ×'+q.n);fieldSound('pick')
  }else{notify('背包已满，先存放一些物品');return true}
  near=null;cache='';save();refresh(true)
  return true
 }
 function serve(){
  const id=p.serve()
  if(id){
   fieldSound('kettle');notify(catalog[id].name+' 已装进背包　·　Tab 查看和食用',3350)
   state.crouch=false;state.atStove=null;save();potWarn=false;near=null;cache=''
  }else{notify('背包已满，饭菜留在炉上。腾出空间后按 E 取回');potWarn=true}
 }
 function actTool(){
  if(!tool||!live()||flight)return
  if(tool===1){
   if(!d.bag[11]){notify('羽箭已用完　·　按 3 用木柴制作');return}
   if(draw<.9){notify('拉满弓再松弦');return}
   tracking=findTarget(f,state.walkView,fauna,world)
   const from=tracking?.from||muzzle(f,state.walkView)
   flight=trace('bow',from,tracking?.yaw??state.walkView,tracking?.pitch??clamp(-view.look-.128,-.64,.65),arrowSpeed)
   d.bag[11]--;draw=0;recoil=1;fieldSound('arrow');save()
  }else if(cast){
   if(cast.bite){
    if(p.take(1)){
     d.count[2]++;save();notify('钓到鲜鱼 ×1　·　按 3 做薄荷烤鱼',2600)
    }else notify('背包满了，鱼已放回水里')
    fieldSound('splash')
   }else notify('已提前收竿　·　等浮漂下沉再按 E')
   cast=null;recoil=1
  }else{
   const yaw=state.walkView,from=muzzle(f,yaw)
   from.y+=.39
   flight=trace('rod',from,yaw,clamp(.534-view.look*.35,.138,.731),10.65)
   recoil=1;fieldSound('throw')
  }
 }
 function finishFlight(q,result){
  const kind=q.kind==='bow',hit=result.hit
  telemetry.shot={type:kind?'羽箭':'浮漂',hit:({ground:'落地',animal:'命中',cover:'遮挡',range:'超距',water:'入水'})[hit],t:q.t,d:q.t*q.v}
  if(kind){
   if(hit==='animal'){
    const a=result.a,yak=a.type===0
    a.fallen={when:state.time}
    a.pace=0;a.alert=0
    d.taken[a.id]=d.clock+840
    d.drops.push({x:a.x,s:a.s,type:a.type,contents:[[0,yak?4:2],[10,1]],expires:d.clock+720,code:a.id,yaw:a.yaw,scale:a.scale})
    d.count[1]++;fieldSound('land')
    for(const b of fauna)if(b!==a&&dist(a,b)<21)b.alert=3.8
    notify('命中'+species[a.type].name+'　·　靠近标记按 E 收取鲜肉和厚皮',3040)
    release();sense=true;cache='';save()
   }else{
    const past=hit==='ground'||hit==='cover'
    let recovered=false
    if(past){
     for(let step=.045;step<1.6;step+=.273){
      const x=q.x-sin(q.yaw)*step,s=q.s-cos(q.yaw)*step
      if(!dry(x,s)||dist(q.origin,{x,s})<.66)continue
      d.drops.push({x,s,contents:[[11,1]],expires:d.clock+240,yaw:q.yaw,bundle:false,type:1})
      recovered=true;cache='';save();break
     }
    }
    fieldSound(hit==='water'?'splash':'land')
    notify((hit==='cover'?'被障碍挡住':hit==='water'?'箭落入了水里':hit==='range'?'已飞出射程':'箭落在地上')+(recovered?'　·　收弓靠近可拾回':''))
   }
  }else{
   const w=waterAt(q.x,q.s)
   if(hit!=='water'||w-altitude(q.x,q.s)<.45){
    notify(hit==='cover'?'鱼线被挡住了，换个方向':'落点不是深水　·　朝湖面再抛一次')
    cast=null;return
   }
   cast={x:q.x,s:q.s,y:w+.009,water:true,start:d.clock,wait:2.15+hash(Math.round(q.x*8),Math.floor(d.clock*7))*2.44,bite:false}
   fieldSound('splash')
  }
 }
 function step(h){
  p.tick(h,f.on&&!f.gear?clamp(f.speed/7.85):f.gear?.type==='bike'?clamp(f.speed/15):0)
  if(state.atStove){
   const sit=state.atStove
   if(!live()||tool||!d.station||f.speed>.45||!state.crouch||abs(state.walkView-sit.angle)>.143||abs(view.look-.072)>.095)state.atStove=null
   else sit.amount=smooth(0,.72,d.clock-sit.start)*smooth(0,.71,d.station.done-d.clock)
  }
  if(!live()&&tool)release()
  if(tool){
   draw=min(1,draw+h*1.68)
   f.yaw=easeAngle(f.yaw,state.walkView,19,h)
   recoil*=Math.exp(-h*5.8)
  }
  if(flight){
   const q=flight
   let result=advance(q,h,world,fauna)
   if(!result&&q.kind==='rod'&&tool===2)cast={x:q.x,y:q.y,s:q.s,water:false}
   if(result){flight=null;if(q.kind==='bow'||tool===2)finishFlight(q,result)}
  }
  if(cast?.water){
   const t=d.clock-cast.start-cast.wait
   if(dist(f,cast)>21||!live()){cast=null;notify('离水面过远，已收竿')}
   else if(t>=2.47){cast=null;notify('鱼脱钩了，按 E 再试一次')}
   else if(t>=0&&!cast.bite){cast.bite=true;fieldSound('bite')}
  }
  if(d.station){
   const hot=d.station.done>d.clock
   if(!hot&&!potWarn){
    if(live()&&dist(f,d.station)<3.64)serve()
    else{potWarn=true;notify('饭做好了　·　回到炉边按 E 取餐')}
   }else if(hot&&live()&&dist(f,d.station)<2.74&&state.time>readyAt){
    readyAt=state.time+.68+hash(Math.floor(d.clock*713))*.5;fieldSound('sizzle')
   }
  }
 }
 function refresh(force=false){
  if(!f.on){near=null;if(cache){cache="";props.spread([])}return}
  const cell=Math.floor(f.x/6)+'/'+Math.floor(f.s/6)
  if(cache!==cell){cache=cell;spots=gatherAround(f);force=true}
  if(!force&&d.clock<inspectAt)return
  inspectAt=d.clock+.124
  local=[];near=null
  function add(kind,q,title,l,priority,offset,sprite){
   const distance=dist(q,f)
   if(distance>85)return
   const desc={q,kind,title,dist:distance,priority,offset,sprite}
   if(kind!=='water')local.push(desc)
   if(distance>l||abs(f.y-altitude(q.x,q.s))>2.2)return
   if(!near||near.priority<priority||near.priority===priority&&near.dist>distance)near=desc
  }
  for(const a of spots)if(!(d.taken[a.code]>d.clock))add('fruit',a,catalog[a.id].name,2.53,2,.77,a.id)
  for(const a of d.drops){
   if(a.expires<=d.clock&&!a.bundle)continue
   const isKill=a.code&&d.taken[a.code]>d.clock
   if(isKill&&fauna.some(b=>b.id===a.code&&b.fallen&&state.time-b.fallen.when<.96))continue
   add('loot',a,isKill?(a.type===0?'牦牛':'斑鹿')+' · 战利品':a.contents.map(([id,n])=>catalog[id].name+' ×'+n).join(' '),2.95,4,.67,a.contents[0][0]===11?11:10)
  }
  if(d.station)add('pot',d.station,catalog[formulas[d.station.index].id].name,3.4,3,1,-1)
  drink=nearWater(f)
  if(drink)add('water',f,'补充饮用水',1,1,.54,-1)
  local.sort((a,b)=>(Number(b.kind==='loot')-Number(a.kind==='loot'))||a.dist-b.dist)
  props.spread(local.filter(a=>a.sprite>=0&&a.dist<32).slice(0,24).map(o=>({...o.q,sprite:o.sprite,turn:o.q.yaw})))
 }
 function pose(){
  if(!p||!state.drive||state.bench){props.root.visible=false;return}
  props.root.visible=true
  refresh()
  if(tool===1)tracking=findTarget(f,state.walkView,fauna,world)
  else tracking=null
  const aim=tracking?.pitch??clamp(-view.look-.128,-.64,.65)
  props.pose(f,state,tool,flight,aim,draw,recoil,cast,state.time,live())
  const pot=d.station
  props.station(pot&&dist(pot,here())<90?pot:null,d.clock)
  if(pot&&live()&&f.speed<.35&&dist(pot,f)<2.32&&pot.done>d.clock&&!tool){
   const j=hiker.joints
   j.head.rotation.x=-.29;j.chest.rotation.x-=.14;j.rarm.rotation.x=.69+.29*sin(state.time*3)
   j.rfore.rotation.x=.463+.1*cos(state.time*3);j.rarm.rotation.z=.071*sin(state.time*3)
  }
 }
 function drawHud(){
  target.hidden=tip.hidden=reticle.hidden=true
  for(const el of tags)el.hidden=true
  $('hud').classList.toggle('isEquipped',!!tool||!!state.atStove)
  if(!live())return
  let text='',button='E',progress=null,important=false
  let at=d.station&&dist(d.station,f)
  if(tool===1){
   const q=tracking?.a
   const aimed=q&&!tracking.block
   if(q){
    marker(target,tracking.point)
    target.className=aimed?'locked':'covered'
    target.innerHTML='<b></b><span>'+species[q.type].name+'　'+Math.round(tracking.r)+' m</span>'
   }else reticle.hidden=false
   text='羽箭 ×'+d.bag[11]+'　·　'+(draw<.91?'正在拉弓':q?aimed?'放箭':'前方有遮挡':'转动镜头瞄准')
   progress=draw;important=!!aimed
  }else if(tool===2){
   if(cast){
    marker(target,cast,.27)
    target.className=cast.bite?'catching':'fishing'
    target.innerHTML='<b></b><span>'+(cast.bite?'咬钩了！':Math.round(dist(f,cast))+' m')+'</span>'
   }
   if(cast?.bite){progress=1-(d.clock-cast.start-cast.wait)/2.47;important=true}
   text=flight?'浮漂飞行中':!cast?'朝水面抛竿':cast.bite?'咬钩了，立即收线':'等待咬钩　·　提前收竿'
  }else if(near?.kind==='pot'){
   const r=formulas[d.station.index],left=d.station.done-d.clock
   text=left>0?near.title+'　·　还需 '+Math.ceil(left)+' 秒':'取走'+near.title
   if(left>0){button='炉';progress=1-left/r.duration}
  }else if(near)text=(near.kind==='fruit'?'采集 ':near.kind==='loot'?'拾取 ':'')+near.title
  let index=0
  for(const a of local){
   if(index>=tags.length)break
   if(state.atStove||a.kind==='fruit'&&(!sense||a.dist>31)||a.kind==='loot'&&a.dist>50||tool&&a.kind==='fruit')continue
   const n=tags[index++]
   marker(n,a.q,a.offset)
   n.textContent=(a.kind==='fruit'?'◇ ':'◆ ')+a.title+'　'+Math.round(a.dist)+' m'
  }
  if(text){
   tip.hidden=false;tip.className=important?'positive':''
   tip.innerHTML='<kbd>'+button+'</kbd>'+text+(tool?'<small>　 /　'+tool+' 收起</small>':'')+(progress!==null?'<i style="width:'+clamp(progress)*100+'%"></i>':'')
   if(!tool||!f.gear){
    $('travelKey').textContent='E';$('travelAction').textContent=tool===1?'放箭':tool===2?cast?'收线':'抛竿':near.kind==='water'?'取水':near.kind==='loot'?'拾取':near.kind==='pot'?'炉灶':'采集'
   }
  }
 }
 return {start,equip,reset,release,step,pose,drawHud,save,journey,refresh,props,
   get p(){return p},get ui(){return ui},get tool(){return tool},get current(){return {flight,cast,tracking,draw,near,local,spots,market:market(),available:available(),world}},
   show(index){ui.open(index)},press:actTool,cook,doAction,drop,market,available,
   key(k){
    if(k==='Digit3'){open(2);return true}
    if(k==='Digit0'||k==='Digit1'||k==='Digit2'){equip(+k.slice(-1));return true}
    if(k==='Digit4'){sense=!sense;notify(sense?'已标记附近的采集物　·　靠近按 E 拾取':'已隐藏采集标记');return true}
    if(k==='KeyE'&&doAction())return true
    if(['KeyF','KeyK','KeyJ','KeyU','KeyR'].includes(k))release()
    return false
   }
 }
}
