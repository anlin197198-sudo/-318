import {changeGear,driveNames,tuning,degrees,rackLimit,locks,syncSteering} from './handling'
import {controls} from './controller'
import {rumble,quietPad} from './feedback'
import {clearDriving,drivingEdge,drivingKeys} from './input'
import {readDamage} from './bodywork'
import {outdoors} from './fieldcraft'
import {proving} from './proving'
import {createLab,logger} from './lab'
import {expose} from './aperture'
import {fieldNotes} from './fieldnotes'
import {animal,poseAnimal} from './creatures'
import {startLocation,startJob,closeJob,jobsBoard} from './jobs'
import {parking,parked,available,initFleet,trade} from './motorpool'
import {village} from './village'
import {conversation,stopChat,animateChat} from './talk'
import {expedition,initField} from './excursion'
import {beginTrial,endTrial} from './race'
import {equip,saveRide,restoreRide,rideAuto} from './mobility'
import {trailhead,launchPoint,location as hostPoint} from './wayside'
import {routes,branch,placeOn} from './backroads'
import {ambient,greet} from './streets'
import {groundCover} from './undergrowth'
import {wildlife,fauna,species,inFrame} from './fauna'
import {mountFoot,callCar,hiker} from './sim'
import {pitch,campAt,setCamp} from './explore'
import {altitude,waterAt,terrainAt,viewpointRange} from './route'
import {nearestVenue,scan,venues} from './obstacles'
import {renderer,resize,scene,camera} from './scene'
import {c,car,foot,install,pose,physics,rescue,swap,held,keys,state,active,pad,traffic,lane} from './sim'
import {road,pf,paints,paintNames,END,stops,stage,clamp,lerp,sin,cos,abs,max,min,bin,km,legLen} from './route'
import {updateWorld} from './world'
import {view,weather,skyNames,filters,weatherTick,resetView,setMode,orbit,zoom,makeView,draw,applyFilter,snapshot} from './view'
import {wake,tap,sound,enable,silence,selectTrack,radio,horn} from './sound'
import {$,str,hud,atlas,count,audioIcon,fmt} from './hud'
import {backup} from './backup'
let screen='loading',fromScreen='front',chosen=0,tip,hideTime=0,last=performance.now(),savedAt=-100,accum=0,time=0,saveOK=true,save,manualHour=false,arrived=false
const saveKey='west318.v2',prefsKey='west318.prefs2'
function fetchLocal(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const prefs=Object.assign({color:0,model:0,outfit:0,coat:0,pack:true,look:1,scarf:false,quality:1,volume:.65,enabled:true,assist:true,lock:900,sportESC:false,sensitivity:1,brakeFeel:1,weather:0,autoClock:true,mode:0,cruise:82,first:false},fetchLocal(prefsKey))
function put(k,d){try{localStorage.setItem(k,JSON.stringify(d))}catch{if(saveOK){saveOK=false;notify('浏览器限制存档，本次进度仅在当前窗口可用')}}}
function settings(){
 Object.assign(prefs,{assist:state.assist,sportESC:state.sportESC,sensitivity:state.sensitivity,brakeFeel:state.brakeFeel,lock:state.lock,weather:state.weather,autoClock:state.autoClock,mode:view.mode,cruise:state.cruise,first:state.first})
 put(prefsKey,prefs)
}
function setSave(){
 if(!state.drive||state.bench)return
 save={damage:c.bodyDamage,s:c.s,x:c.x,yaw:c.yaw,hour:state.hour,stamps:state.stamps,spots:state.spots,travel:c.travel,photoTotal:state.photoTotal,arrived,
  biked:state.biked,flown:state.flown,explorer:foot.on?{ride:saveRide(foot),x:foot.x,s:foot.s,yaw:foot.yaw,look:state.walkView}:null,camp:campAt(),walked:state.walked,sightings:state.sightings||0}
 put(saveKey,save);storeField();savedAt=state.time
}
function notify(t,delay=2150){
 str('notice',t);$('notice').style.opacity=1
 clearTimeout(tip);tip=setTimeout(()=>$('notice').style.opacity=0,delay)
}
function clearInput(){quietPad();dropSteering();clearDriving();keys.clear();pad.x=pad.y=pad.throttle=pad.brake=0;pad.hand=pad.raw=false}
function show(to){
 if(to!=='hud'&&document.pointerLockElement)document.exitPointerLock()
 document.activeElement?.blur()
 if(screen==='hud'&&to!=='hud')setSave()
 for(let id of ['loading','front','hud','pause','map','photo','config','finish','help','journal','wild','talk','jobs','cast','lab','proving','satchel'])$(id).hidden=to!==id
 if(to!=='hud')$('arrival').hidden=true
 screen=to;view.finish=to==='finish';view.photo=to==='photo';view.menu=!state.drive
 applyFilter();clearInput();accum=0
 $('notice').style.opacity=0
 if(to==='hud'){silence(false);last=performance.now();hideTime=last+6900}
 if(to==='pause'){
  let q=stage(active().s)
  str('pausedAt',q.name+'　/　'+q.chapter+'　 · 　'+fmt(state.hour))
 }
 if(to!=='hud')sound(c,foot,state,0,false,0,0,prefs.volume)
}
function choose(i){
 chosen=clamp(i,0,14)
 atlas(chosen,state.drive?active().s:(save?.explorer?.s??save?.s??0),choose)
}
function renderTune(){
 const mode=tuning(state)
 $('driverHands').selectedIndex=state.driverHands===false?1:0
 $('assist').selectedIndex=mode
 $('wheelLock').selectedIndex=locks.indexOf(state.lock)
 for(const k of ['sensitivity','brakeFeel'])$(k).selectedIndex=state[k]
 str('driveTrain',(car.sport?'流星 GT　/　后轮驱动':'远征 4×4　/　四轮驱动')+'　·　六挡变速箱')
 str('lockRange','左 '+state.lock/2+'°　—　0°　—　右 '+state.lock/2+'°')
 str('lockDetail','方向盘共 '+(state.lock/360).toFixed(2)+' 圈　·　转向比 '+(state.lock*.5/(rackLimit(car.sport)*degrees)).toFixed(1)+' ∶ 1')
 str('tuneAdvice',['公路模式会在侧滑时限制驱动扭矩、辅助纠偏。转向始终由你控制。','运动模式允许更大的侧滑角。短拉手刹后松开，反打方向，适当补油。','稳定辅助与牵引力控制已关。请自行控制车尾，雨雪路面更易打滑。'][mode]+'　键盘按住 S 约 '+[.67,.46,.305][state.brakeFeel].toFixed(2)+' 秒踩到底，Shift＋S 急刹。')
}
function tunePage(on=false){
 $('tune').hidden=!on;$('commonOptions').hidden=on
 $('openTune').setAttribute('aria-expanded',String(on))
 str('openTune',on?'常规设置':'驾驶调校')
 if(on)renderTune()
 $('config').querySelector('.dialog').scrollTop=0
}
function changeMode(n){state.assist=n!==2;state.sportESC=n===1}
function drivingKey(k,feedback){
 if(k==='Digit6'){
  changeMode((tuning(state)+1)%3)
  if(!state.bench)settings()
  feedback('稳定辅助　·　'+driveNames[tuning(state)]);return true
 }
 if(!['BracketLeft','BracketRight','Backslash'].includes(k))return false
 state.auto=false;state.branchCruise=null
 const v=changeGear(c,car.sport,k==='BracketLeft'?-1:k==='BracketRight'?1:0)
 feedback(v.length>2?v:c.sequential?'手动换挡　·　M'+c.gear:'自动换挡　·　D'+c.gear)
 return true
}
function configUI(){
 $('quality').selectedIndex=prefs.quality;$('skyChoice').selectedIndex=state.weather;$('cruiseK').value=String(state.cruise)
 $('volume').value=prefs.volume*100;renderTune();$('liveTime').checked=state.autoClock
 $('time').value=state.hour;str('timeLabel',fmt(state.hour))
 paint(prefs.color)
}
function dress(){
 const p=prefs
 p.coat=clamp(p.coat|0,0,2);p.outfit=clamp(p.outfit|0,0,7);p.look=clamp(p.look|0,0,6)
 $('coat').selectedIndex=p.coat;$('pack').checked=p.pack!==false;$('outfit').options[0].textContent=['日照橙','暮蓝','胡桃棕'][p.coat]
 $('outfit').selectedIndex=p.outfit;$('look').selectedIndex=p.look
 $('scarfRow').hidden=!state.field.done;$('scarf').checked=!!p.scarf
 hiker.costume.change({coat:p.coat,pack:p.pack!==false,outfit:p.outfit,look:p.look,scarf:p.scarf&&state.field.done>0})
}
$('scarf').onchange=e=>{prefs.scarf=e.target.checked;dress();settings()}
$('look').onchange=e=>{prefs.look=e.target.selectedIndex;dress();settings()}
$('coat').onchange=e=>{prefs.coat=e.target.selectedIndex;prefs.outfit=0;dress();settings()}
$('pack').onchange=e=>{prefs.pack=e.target.checked;dress();settings()}
$('outfit').onchange=e=>{prefs.outfit=e.target.selectedIndex;dress();settings()}
function paint(k){
 prefs.color=k;car.paint.color.set(paints[k]);car.switchType(prefs.model)
 document.querySelectorAll('[data-model]').forEach(b=>b.classList.toggle('chosen',Number(b.dataset.model)===prefs.model))
 str('paintName',paintNames[k])
 document.documentElement.style.setProperty('--paint','#'+paints[k].toString(16).padStart(6,'0'))
 Array.from($('swatches').children).forEach((b,i)=>b.classList.toggle('chosen',k===i))
}
function volumeUI(){
 document.querySelector('.corners [data-go="sound"]').innerHTML=audioIcon(prefs.enabled)
 str('audioLabel',prefs.enabled?'声音已开启':'声音已关闭')
}
const gallery=fieldNotes(()=>show(fromScreen),({look,coat,pack,outfit,scarf})=>{
 Object.assign(prefs,{look,coat,pack,outfit,scarf});dress();settings()
 show(fromScreen);notify('行装已更新')
})
function open(to){
 if(state.job?.lock){notify('请等乘客关好车门');return}
 if(to==='jobs'){
  if(state.board||!['hud','pause','wild','front','finish'].includes(screen))return
  const index=screen==='wild'?outdoor.region():stage(here().s).i
  if(screen!=='wild')fromScreen=screen
  show('jobs')
  jobsBoard(state.field,index,beginJob,()=>{closeJob(state,car);show('hud');notify('已放弃委托　·　自由驾驶')},!!state.job)
  return
 }
 if(to==='wild'){
  if(state.board){notify('请等车门关好');return}
  const map=screen==='map'
  if(!map&&!['front','hud','pause','finish'].includes(screen))return
  if(!map)fromScreen=screen
  show('wild');outdoor.open(map?chosen:undefined);return
 }
 if(state.board&&['photo','config','cast','lab'].includes(to)){notify('请等车门关好');return}
 if(!['front','hud','pause','finish'].includes(screen))return
 fromScreen=screen
 show(to)
 if(to==='lab')lab.open()
 if(to==='cast')gallery.open(prefs,!!state.field.done)
 if(to==='map')choose(stage(state.drive?active().s:save?.explorer?.s??save?.s??0).i)
 if(to==='config'){tunePage(false);configUI()}
 if(to==='photo'){
  view.rot=foot.on?state.walkView:c.yaw+view.pan
  view.field=foot.on&&state.first;view.lens=44;view.fieldPitch=foot.on?view.look:.05
  view.tilt=.19;view.range=foot.gear?.type==='wing'?14.4:foot.gear?5.21:foot.on?4.26:8.7
  let stopp=stage(active().s)
  str('photoWhere',viewpointRange(active().x,active().s)<93?stopp.place:stopp.name)
 }
}
function home(){
 kit.reset()
 closeJob(state,car)
 endTrial(state);state.retry=null;setSave()
 state.drive=false;pitch(null);parking(c,false)
 str('startName',save?'继续旅程':'开始旅程')
 str('saveLabel',save?'存档 · '+stage(save.explorer?.s??save.s).name+'　/　已到访 '+count(save.stamps)+' 站':'全程 14 段　 /　 15 个站点')
 install(29385,undefined,undefined,true)
 show('front');updateWorld(c.s,true,prefs.quality)
 weatherTick(0,true);pose(0,0,0,0);ambient(c.s,0,true)
}
function arrival(q){
 $('arrival').hidden=true;void $('arrival').offsetWidth
 str('arrivalEn',q.en);str('arrivalCn',q.name);str('arrivalNum',bin(q.i+1)+' / 15　·　'+q.chapter)
 $('arrival').hidden=false
}
const validPos=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.s)&&Math.abs(p.x)<1e7&&Math.abs(p.s)<1e7
function here(){
 return state.drive?active():save?.explorer||save||{x:lane(0),s:0,yaw:road(0).yaw}
}
function storeField(){if(state.bench)return;kit.p?.sync();put('west318.fields.v1',state.field)}
function navFromMap(){
 if(!state.drive)enter(0,!!save)
 else show('hud')
 storeField();setSave()
 notify(state.field.nav?'已标记　·　'+state.field.nav.name:'已清除路标')
}
function safePoint(q){
 let alternate
 const a=road(q.s).yaw
 for(const d of [0,1.05,2,3.75,6,8,12,17,23,31,45,60,82])for(let k=0;k<(d===0?1:16);k++){
  const x=q.x+d*cos(k*Math.PI/8),s=q.s+d*sin(k*Math.PI/8)
  const y=altitude(x,s)
  if(scan(x,s,.39,y+.205,y+1.94,()=>true)||Math.hypot(x-c.x,s-c.s)<3.3||
     traffic.some(a=>a.m.visible&&Math.hypot(x-a.x,s-a.s)<4.5)||abs(y-altitude(x+.6,s))>.65)continue
  const p={x,s,yaw:a}
  if(waterAt(x,s)<=y+.1)return p
  if(!alternate)alternate=p
  if(d>=2.01&&alternate)return alternate
 }
 return alternate
}
function travel(kind,r,where){
 if(state.board)return
 const custom=kind==='custom',first=kind==='car'||kind==='bike'
 const gate=trailhead(r),at=hostPoint(r)
 let driver=first?gate:{x:r.x-r.side*5.43,s:r.mid+14.27,yaw:0}
 let walker=null
 if(custom){
  driver=state.drive?{s:c.s,x:c.x,yaw:c.yaw}:save||{s:where.s}
  walker={x:where.x,s:where.s,yaw:road(where.s).yaw}
 }else if(kind==='bike'){
  walker=gate
  driver=towardTrail(r,11)
 }else if(kind==='wing')walker=launchPoint(r)
 else if(kind==='trail')walker={x:r.x,s:r.mid+7,yaw:0}
 else if(kind==='host')walker={x:at.x-r.side*2.49,s:at.s-1.09,yaw:r.side*1.163,look:r.side*1.163+.389}
 endTrial(state);state.retry=null
 enter(driver.s,false,{driver,walker,custom})
 $('arrival').hidden=true
 if(kind==='bike'||kind==='wing'||kind==='trail'){
  const message=equip(kind==='wing'?'wing':'bike',foot,c,state,traffic)
  if(kind==='trail'&&foot.gear?.type==='bike'){
   beginTrial(state,r,storeField)
   notify('穿过橙色旗门　·　Y 重新出发　J 退出',3200)
  }else notify(message,3600)
 }else if(kind==='host')notify(r.name+'　·　按 E 和'+r.host+'聊聊',3050)
 else if(kind==='car')notify(r.name+'　·　按 X 沿支路巡航',3050)
 else notify((Math.hypot(where.x-foot.x,where.s-foot.s)>1.2?'已在标记附近落脚':'已抵达标记地点')+'　·　E 可叫车')
 pose(0,0,0,0);setSave()
}
function towardTrail(r,d){
 const q=branch(r.start+d)
 return {x:q.x,s:q.s,yaw:q.yaw}
}
function beginJob(r,index){
 const driver=startLocation(r,index)
 enter(driver.s,false,{driver})
 $('arrival').hidden=true
 startJob(r,index,state,car,c,traffic,storeField)
 pose(0,0,0,0)
 notify(['山路急送　·　在驿站的金圈里停稳','顺风接驳　·　靠右停车接乘客','车队同行　·　跟上金色标记的车'][index],3700)
}
let outdoor
function enter(s,cont=false,spawn=null){
 kit.reset()
 closeJob(state,car)
 endTrial(state);state.retry=null
 const old=save
 if(!state.drive){
  state.stamps=old?.stamps||0;state.spots=old?.spots||0;state.photoTotal=old?.photoTotal||0;c.travel=old?.travel||0
  state.biked=old?.biked||0;state.flown=old?.flown||0;state.walked=old?.walked||0;state.sightings=old?.sightings||0
  if(old&&!manualHour)state.hour=old.hour
  if(validPos(old?.camp))pitch(old.camp)
 }
 const p=cont?old?.s:s
 install(p??0,cont?old?.x:spawn?.driver?.x,cont?old?.yaw:spawn?.driver?.yaw)
 if((cont||spawn?.custom)&&old?.damage)c.bodyDamage=readDamage(old.damage)
 state.drive=true;manualHour=false
 if(spawn?.walker){
  let u=spawn.walker
  updateWorld(u.s,true,prefs.quality,u.x)
  if(spawn.custom)u=safePoint(u)||{x:lane(u.s),s:u.s,yaw:road(u.s).yaw}
  mountFoot(u.x,u.s,u.yaw,u.look)
 }else if(cont&&validPos(old?.explorer)){
  let u=old.explorer
  mountFoot(u.x,u.s,u.yaw||0,Number.isFinite(u.look)?u.look:u.yaw||0);restoreRide(foot,u.ride)
 }
 const me=active()
 state.stamps|=1<<stage(me.s).i;arrived=cont?!!old.arrived:me.s>=END
 updateWorld(me.s,true,prefs.quality,me.x);parking(me,true,true);weatherTick(0,true);resetView();show('hud')
 arrival(stage(me.s));setSave()
}
function cycleAuto(){
 if(state.job){notify('委托期间请手动驾驶　·　Y 查看委托');return}
 if(state.trial){notify('计时赛中请手动骑行　·　J 退出');return}
 if(foot.gear){notify(rideAuto(foot));return}
 if(foot.on){state.run=!state.run;notify(state.run?'持续奔跑':'恢复步行');return}
 if(!state.auto){
  // Entering cruise must not erase momentum, damage or nearby traffic.
  if(!c.grounded||abs(c.spin)>.38||abs(c.lateral)>max(.8,abs(c.speed)*.14)){
   notify('等车辆落地、车身回稳后再开启巡航');return
  }
  if(c.speed<-.06){notify('倒车时无法巡航，请先停稳');return}
  const q=road(c.s)
  const p=branch(c.s)
  if(p&&abs(c.x-p.x)<4.26*p.g&&(abs(c.off)>q.wd-.3||cos(c.yaw-p.yaw)>cos(c.yaw-q.yaw)+.05)){
   if(abs(cos(c.yaw-p.yaw))<.9){notify('请先沿支路方向摆正车头');return}
   const dir=cos(c.yaw-p.yaw)<0?-1:1
   // Manual input sampled before this request must not cancel it on the
   // next fixed step. Live keys and subsequent pedal/steer events still do.
   clearDriving();state.branchCruise={way:p.way,dir};state.auto=true
   notify('支路巡航　·　'+p.way.name+'　·　方向键接管');return
  }
  if(c.s>END-1){notify('已抵达拉萨，前方可手动驾驶或按 I 去日光书屋');return}
  if(abs(c.off)>q.wd+2){notify('开回国道或碎石支路即可巡航');return}
  if(abs(c.x-lane(c.s))>2*q.g||cos(c.yaw-q.yaw)<.9){
   notify('请在右侧车道顺向巡航　·　R 可复位');return
  }
  state.branchCruise=null
  clearDriving();state.auto=true
  notify('已开启自动巡航　·　随时按方向键接管')
 }else{state.auto=false;state.branchCruise=null;notify('已切换为手动驾驶')}
 hideTime=performance.now()+4300
}
function journal(){
 show('journal')
 $('enlarge').hidden=true
 str('collection',count(state.spots)+'  /  14')
 const book=$('speciesGrid');book.replaceChildren()
 const bits=state.drive?state.sightings:save?.sightings
 str('seen',count(bits||0)+'  /  4')
 for(let i=0;i<species.length;i++){
  const animal=species[i],b=document.createElement('button')
  b.innerHTML='<small>'+animal.place+'</small><strong>'+animal.name+'</strong>'
  let img
  if(bits&1<<i)try{img=localStorage.getItem('west318.wild.'+i)}catch{}
  if(img?.startsWith('data:image/jpeg;base64,')){
   b.className='has'
   let image=document.createElement('img');image.src=img;image.alt=animal.name;b.append(image)
  }
  b.onclick=()=>{
   if(img){$('enlarge').hidden=false;$('bigPhoto').src=img}
   else {show('map');choose([6,12,10,11][i])}
  }
  book.append(b)
 }
 const holder=$('tiles');holder.replaceChildren()
 for(let q of stops.slice(0,14)){
  const b=document.createElement('button')
  b.type='button'
  const visited=state.spots&(1<<q.i)
  b.innerHTML='<small>'+bin(q.i+1)+' / '+q.name+'</small><strong>'+q.place+'</strong>'
  let photo
  if(visited){
    b.className='has'
    try{photo=localStorage.getItem('west318.photo.'+q.i)}catch{}
    if(photo?.startsWith('data:image/jpeg;base64,')){
     let image=document.createElement('img');image.src=photo;image.alt=q.place;b.append(image)
    }
  }
  b.onclick=()=>{
   if(photo?.startsWith('data:image/jpeg;base64,')){$('enlarge').hidden=false;$('bigPhoto').src=photo}
   else {show('map');choose(q.i)}
  }
  holder.append(b)
 }
}
$('thumb').onclick=()=>{journal();$('bigPhoto').src=$('postcard').src;$('enlarge').hidden=false}
async function fullscreen(){
 try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{notify('浏览器未允许全屏，请按 F11')}
}
function action(go){
 wake()
 if(go!=='sound'&&go!=='shutter')tap()
 switch(go){
 case 'satchel':openBag();break
 case 'start':enter(0,!!save);break
 case 'lab':case 'cast':case 'jobs':case 'wild':case 'map':case 'help':case 'photo':case 'config':open(go);break
 case 'journal':journal();break
 case 'closeBook':show('map');choose(chosen);break
 case 'closeZoom':$('enlarge').hidden=true;break
 case 'pause':show('pause');break
 case 'back':show(fromScreen);break
 case 'jump':enter(stops[chosen].s);break
 case 'viewpoint':enter(stops[chosen].spot-66);break
 case 'resume':show('hud');break
 case 'home':home();break
 case 'fullscreen':fullscreen();break
 case 'zoomIn':zoom(.84);break
 case 'zoomOut':zoom(1.16);break
 case 'portrait':
  if(foot.on&&!foot.gear){view.field=false;view.range=1.09;view.tilt=.052;view.rot=foot.yaw+Math.PI-.266;makeView(0,state.time);draw()}
  break
 case 'aperture':view.aperture=view.aperture===false;break
 case 'lens':view.field=!view.field;makeView(0,state.time);draw();break
 case 'filter':view.art=(view.art+1)%filters.length;str('filterName',filters[view.art]);applyFilter();break
 case 'stamp':view.stamp=!view.stamp;str('stampName','题字'+(view.stamp?'开':'关'));break
 case 'shutter':tap(128,.072,.12,'square');notify(snapshot());setSave();break
 case 'sound':prefs.enabled=!prefs.enabled;enable(prefs.enabled);volumeUI();settings();notify(prefs.enabled?'声音已开启':'声音已关闭');break
 case 'import':$('audiofile').click();break
 case 'resetTime':state.weather=1;state.hour=14.8;manualHour=true;weatherTick(0,true);configUI();settings();break
 }
}
document.querySelectorAll('[data-go]').forEach(el=>el.addEventListener('click',()=>action(el.dataset.go)))
function interact(){
 if(!foot.on)return
 const site=nearestVenue(foot.x,foot.s,5)
 if(site&&Math.hypot(foot.x-site.x,foot.s-site.s)<site.radius){
  if(site.kind==='launch'){
   foot.yaw=state.walkView=site.yaw;button('KeyU');return
  }
  if(['host','fire','lodge'].includes(site.kind)){
   show('talk')
   conversation(site,state,foot,hiker,{
    done(){if(!prefs.scarf){prefs.scarf=true;dress();settings()}},
    store:storeField,
    close(message){
     stopChat(state,foot,hiker);show('hud');weatherTick(0,true);pose(0,0,0,0);setSave();resetView()
     if(message)notify(message)
    }})
   return
  }
  if(site.kind==='tea'){
   state.hour=(state.hour+.5)%24
   notify('喝了杯热茶　·　半小时后，'+fmt(state.hour))
  }else{
   state.hour=state.hour>=7&&state.hour<17?17.4:7.15
   notify(state.hour<8?'在营地睡到清晨　·　07:09':'在营地歇到日落　·　17:24')
  }
  $('flash').animate([{opacity:.42},{opacity:0}],{duration:680})
  setSave();return
 }
 if(Math.hypot(c.x-foot.x,c.s-foot.s)<4.6){notify('车就在附近　·　按 F 上车');return}
 const reply=greet(foot,state)
 if(reply){notify(reply,4660);return}
 notify(callCar());setSave()
}
function practice(){
 if(!['hud','pause','finish','front','config','lab'].includes(screen))return
 if(state.board||state.job||state.trial){notify('请先完成上下车、委托或计时赛');return}
 wake()
 const cfg=lab.data().vars
 const use=screen==='lab'
 const returnScreen=screen
 if(screen==='hud')setSave()
 beginBench({mode:6,sport:use?cfg.sport:+!!car.sport,surface:use?cfg.surface:0,speed:use?cfg.speed:0,
  load:use?cfg.load:Math.round((state.bagMass||0)+(state.trunkMass||0)),manual:true,returnScreen,camera:screen==='hud'?view.mode:0})
}
function button(k){
 if(screen==='proving'){if(k==='F6'&&trialRun()?.cones){endBench();return}if(practiceKey(k,drivingKey)||benchReviewKey(k))return;if(k==='Escape'||k==='F8')endBench();else if(k==='Enter'&&trialRun()?.done)endBench(true);else if(k==='KeyP')benchFreeze();else if(k==='Period')benchNext();return}
 if(k==='F6')return practice()
 if(screen==='lab'){lab.key(k);return}
 if(k==='F8'&&['front','hud','pause','finish'].includes(screen))return action('lab')
 if(k==='F7'&&screen==='hud'){telemetry.on=!telemetry.on;notify(telemetry.on?'实时数据　·　F8 打开试验场':'已隐藏实时数据');return}
 if(screen==='satchel'){kit.ui.key(k);return}
 if(screen==='cast'){gallery.key(k);return}
 if(k==='Tab'&&['front','pause','hud','finish'].includes(screen)){openBag();return}
 if(k==='KeyO'&&['front','pause','hud','finish'].includes(screen))return action('cast')
 if(screen==='talk'){
  if(k==='Escape'||k==='KeyE')$('leaveChat').click()
  else if(k.startsWith('Digit'))$('answers').children[Number(k.slice(5))-1]?.click()
  return
 }
 if(k==='Escape'){
  if(screen==='journal'){action($('enlarge').hidden?'closeBook':'closeZoom');return}
  if(screen==='hud')show('pause')
  else if(['pause','finish'].includes(screen))show('hud')
  else if(!['front','loading'].includes(screen))show(fromScreen)
  return
 }
 if(k==='KeyN'){action('sound');return}
 if(screen==='jobs'){if(k==='KeyY')show(fromScreen);return}
 if(k==='KeyY'&&!(screen==='hud'&&(state.trial||state.retry&&state.time-state.retry.time<13)))return action('jobs')
 if(screen==='wild'){
  if(k==='KeyI'||k==='Tab')show(fromScreen)
  else outdoor.key(k)
  return
 }
 if(k==='KeyI'||k==='Tab')return action('wild')
 if(screen==='journal'){if(k==='KeyM')action('closeBook');return}
 if(screen==='map'){
  if(k==='KeyM')show(fromScreen)
  if(k==='ArrowLeft')choose(chosen+1)
  if(k==='ArrowRight')choose(chosen-1)
  if(k==='Enter')action('jump')
  return
 }
 if(screen==='config'&&k==='KeyG'||screen==='help'&&k==='KeyH'){show(fromScreen);return}
 if(screen==='photo'){
  if(k==='KeyC')action('lens')
  if(k==='KeyO')action('portrait')
  if(k==='KeyB')action('aperture')
  if(k==='KeyP')show(fromScreen)
  if(k==='Enter'||k==='Space')action('shutter')
  if(k==='Equal')zoom(.93)
  if(k==='Minus')zoom(1.07)
  return
 }
 if(k==='KeyM')return action('map')
 if(k==='KeyG')return action('config')
 if(k==='KeyH')return action('help')
 if(screen==='front'&&k==='Enter')return action('start')
 if(k==='Enter'&&['pause','finish'].includes(screen))return action('resume')
 if(screen!=='hud')return
 if(state.board&&k!=='KeyR')return
 if(state.job?.lock&&k!=='KeyR')return
 if(!foot.on&&k==='KeyF'&&!c.grounded){notify('请等车辆落地再开门');return}
 if(state.job&&k==='KeyF'){notify('委托进行中，按 Y 可先放弃再下车');return}
 hideTime=performance.now()+4600
 if(k==='KeyY'&&(state.trial||state.retry&&state.time-state.retry.time<13)){
  travel('trail',state.trial?.r||state.retry.way);return
 }
 if(!foot.on&&drivingKey(k,notify))return
 if(kit.key(k))return
 if(foot.gear&&['KeyK','KeyF','KeyZ'].includes(k)){notify(foot.gear.type==='bike'?'请先按 J 下车':'请先按 U 降落');return}
 if(k==='KeyJ'||k==='KeyU'||k==='KeyE'&&foot.gear){
  const type=k==='KeyE'?foot.gear.type:k==='KeyJ'?'bike':'wing'
  const msg=equip(type,foot,c,state,traffic)
  view.look=0;notify(msg);setSave();return
 }
 switch(k){
 case 'Digit5':
  if(foot.on)break
  if(!c.grounded||Math.hypot(c.speed,c.lateral)>.22||state.auto)notify('停稳后按 5 切换驻车保持')
  else{
   c.parkHold=!c.parkHold
   if(c.parkHold){c.speed=0;c.lateral=0;c.spin=0}
   notify(c.parkHold?'驻车保持　·　W 或 S 自动解除':'驻车已解除　·　斜坡上车辆可能滑动')
  }
  break
 case 'KeyX':cycleAuto();break
 case 'KeyC':
  if(foot.on){state.first=!state.first;view.look=0;settings();notify(state.first?'第一人称视角　·　拖动鼠标环视':'第三人称视角');break}
  setMode((view.mode+1)%4);settings()
  notify(['跟车视角','远景跟车','驾驶舱视角','高空俯瞰'][view.mode]);break
 case 'KeyF':{
  const slot=foot.on&&available(foot,min(4.67,Math.hypot(c.x-foot.x,c.s-foot.s)))
  const text=slot?trade(slot,prefs,()=>{settings();storeField()}):swap()
  if(text)notify(text)
  else if(state.board){
   clearInput();$('notice').style.opacity=0;$('arrival').hidden=true
   setSave()
  }
  break
 }
 case 'KeyE':interact();break
 case 'KeyZ':if(!foot.on){if((state.hornAt??-1)<state.time-.387){horn(car.sport);state.hornAt=state.time}}else if(!foot.swim){state.run=false;state.crouch=!state.crouch;notify(state.crouch?'蹲行　·　轻声靠近动物':'恢复站立')}break
 case 'KeyK':if(foot.on){notify(setCamp(foot,c,state.walkView));setSave()}else notify('停车后按 F 下车，再按 K 扎营');break
 case 'KeyQ':
  if(document.pointerLockElement)document.exitPointerLock()
  else{
   const result=$('land').requestPointerLock?.()
   if(result?.catch)result.catch(()=>notify('可按住鼠标拖动环视'))
   else if(!$('land').requestPointerLock)notify('请按住鼠标拖动环视')
  }
  break
 case 'Space':if(foot.on)foot.wantJump=.2;break
 case 'KeyR':closeJob(state,car);endTrial(state);state.retry=null;clearDriving();rescue();updateWorld(c.s,true,prefs.quality,c.x);resetView();setSave();notify('车身已修复，已复位至右侧车道');break
 case 'KeyL':state.headlights=(state.headlights+1)%3;notify('车灯 · '+['自动','开启','关闭'][state.headlights]);break
 case 'KeyT':state.weather=(state.weather+1)%skyNames.length;settings();notify('天气 · '+skyNames[state.weather]);break
 case 'KeyB':radio(notify);break
 case 'KeyP':action('photo');break
 }
}
function recordKey(k,down,e){
 if((screen==='hud'&&!foot.on&&!state.board)||(screen==='proving'&&trialRun()?.cones&&!trialRun().done)){
  const now=performance.now(),time=e.timeStamp
  drivingEdge(k,down,Number.isFinite(time)&&Math.abs(now-time)<3000?time:now,keys)
 }
 if(down)keys.add(k)
 else keys.delete(k)
}
window.addEventListener('keydown',ev=>{
 if($('saveManager').open)return
 const k=ev.code
 if(k==='Enter'&&ev.altKey){ev.preventDefault();if(!ev.repeat)fullscreen();return}
 if(ev.target instanceof HTMLButtonElement&&(k==='Space'||k==='Enter')&&screen!=='hud')return
 if((ev.target instanceof HTMLInputElement||ev.target instanceof HTMLSelectElement)&&ev.target.id!=='filmTime'){if(!['Escape','KeyG','F6','F7','F8'].includes(k))return}
 if(ev.ctrlKey||ev.metaKey||ev.altKey)return
 if(['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space','Enter','F6','F7','F8'].includes(k)||k==='Tab'&&['hud','wild','cast','satchel','front','pause','finish'].includes(screen))ev.preventDefault()
 if(ev.repeat)return
 wake();recordKey(k,true,ev);button(k)
})
window.addEventListener('keyup',e=>recordKey(e.code,false,e))
$('contextAction').onclick=()=>button('Key'+$('travelKey').textContent)
document.querySelectorAll('[data-key]').forEach(el=>el.onclick=()=>button(el.dataset.key))
document.querySelectorAll('[data-hold]').forEach(el=>{
 const k=el.dataset.hold
 el.onpointerdown=e=>{el.setPointerCapture(e.pointerId);recordKey(k,true,e);wake();if(k==='Space')button(k)}
 el.onlostpointercapture=el.onpointerup=el.onpointercancel=e=>recordKey(k,false,e)
})
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement===$('land')&&screen==='hud'){
  orbit(-e.movementX*.61,e.movementY*.68)
 }
})
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement)notify('鼠标跟随已开启　·　按 Q 或 Esc 释放')
})
// Right drag feeds a continuous steering target, left drag still orbits.
// On the cockpit view a finger can drag the visible rim in the same way.
let steerPointer
function dropSteering(){
 steerPointer=null;pad.pointer=null
}
window.addEventListener('pointerdown',e=>{
 if(foot.on||state.board||state.job?.lock||document.pointerLockElement)return
 if(screen!=='hud'&&!(screen==='proving'&&trialRun()?.cones&&!trialRun().done))return
 if(e.target.closest('button,input,select,[data-hold],a')||steerPointer)return
 const rim=e.pointerType==='touch'&&view.mode===2&&e.clientY>innerHeight*.66&&abs(e.clientX-innerWidth*.5)<innerWidth*.23
 if(e.button!==2&&!rim)return
 e.preventDefault();e.stopPropagation()
 wake()
 const size=min(innerWidth*(rim?.268:.277),innerHeight*.59)
 steerPointer={x:e.clientX,rack:c.steer,id:e.pointerId,size}
 pad.pointer=c.steer
 if(state.auto){state.auto=false;state.branchCruise=null;notify('已接管方向盘',1130)}
 e.target.setPointerCapture(e.pointerId)
},true)
window.addEventListener('pointermove',e=>{
 const p=steerPointer
 if(!p||e.pointerId!==p.id)return
 e.stopPropagation()
 const x=clamp((e.clientX-p.x)/p.size,-1.45,1.45)
 pad.pointer=clamp(p.rack+x*(.36+.64*x*x),-1,1)
},true)
for(const kind of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(kind,e=>{
 if(e.pointerId===steerPointer?.id){dropSteering();e.stopPropagation()}
},true)
let lastPointer
$('land').onpointerdown=e=>{
 if(!['photo','hud'].includes(screen))return
 lastPointer={id:e.pointerId,x:e.clientX,y:e.clientY,ox:e.clientX,oy:e.clientY};$('land').setPointerCapture(e.pointerId);wake()
}
$('land').onpointermove=e=>{
 if(document.pointerLockElement||!lastPointer||lastPointer.id!==e.pointerId)return
 orbit(e.clientX-lastPointer.x,e.clientY-lastPointer.y);view.free=performance.now()+1900
 lastPointer.x=e.clientX;lastPointer.y=e.clientY
}
$('land').onpointerup=e=>{
 const lp=lastPointer;lastPointer=null
 if(kit.tool&&screen==='hud'&&e.button===0&&lp&&Math.hypot(e.clientX-lp.ox,e.clientY-lp.oy)<6)kit.press()
}
$('land').onlostpointercapture=$('land').onpointercancel=()=>{lastPointer=null}
$('land').onwheel=e=>{e.preventDefault();zoom(e.deltaY>0?1.09:.92)}
window.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('blur',()=>{clearInput();if(screen==='hud')show('pause');else if(screen==='proving'&&trialRun()?.params.manual&&!trialRun().paused&&!trialRun().done)benchFreeze();silence(true)})
window.addEventListener('focus',()=>{last=performance.now();if(screen==='hud')silence(false)})
window.addEventListener('pagehide',()=>{quietPad();setSave()})
window.addEventListener('resize',()=>{resize(prefs.quality);if(screen==='map')choose(chosen)})
$('skyChoice').innerHTML=skyNames.map(n=>'<option>'+n+'</option>').join('')
$('skyChoice').onchange=e=>{state.weather=e.target.selectedIndex;weatherTick(0,true);settings()}
$('cruiseK').onchange=e=>{state.cruise=Number(e.target.value);settings()}
$('time').oninput=e=>{state.hour=Number(e.target.value);manualHour=true;str('timeLabel',fmt(state.hour))}
$('quality').onchange=e=>{prefs.quality=e.target.selectedIndex;settings();resize(prefs.quality)}
$('openTune').onclick=()=>tunePage($('tune').hidden)
$('tunePractice').onclick=$('quickPractice').onclick=$('tryDrive').onclick=()=>practice()
$('assist').onchange=e=>{changeMode(e.target.selectedIndex);renderTune();settings()}
$('driverHands').onchange=e=>{state.driverHands=prefs.driverHands=!e.target.selectedIndex;settings()}
$('wheelLock').onchange=e=>{state.lock=locks[e.target.selectedIndex];syncSteering(c,car.sport,state);renderTune();settings()}
for(const k of ['sensitivity','brakeFeel'])$(k).onchange=e=>{state[k]=e.target.selectedIndex;renderTune();settings()}
$('liveTime').onchange=e=>{state.autoClock=e.target.checked;settings()}
$('volume').oninput=e=>{prefs.volume=Number(e.target.value)/100;settings()}
$('audiofile').onchange=e=>{selectTrack(e.target.files?.[0],notify);e.target.value=''}
document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>{
 prefs.model=Number(b.dataset.model);paint(prefs.color);syncSteering(c,car.sport,state);renderTune();settings();tap(278,.18)
})
paints.forEach((x,i)=>{
 let b=document.createElement('button');b.type='button';b.title=paintNames[i];b.setAttribute('aria-label',b.title)
 b.style.backgroundColor='#'+x.toString(16).padStart(6,'0');b.onclick=()=>{paint(i);settings()};$('swatches').append(b)
})
const telemetry=logger(c,foot,state,car)
const lab=createLab({state,c,foot,car,telemetry,run:params=>beginBench(params),close:()=>show(fromScreen)})
const kit=outdoors({state,foot,car,c,hiker,traffic,view,telemetry,notify,store:storeField,show,travel,button,setSave,open:openBag})
function openBag(tab=0){
 if(state.board||state.job?.lock){notify('请等车门关好');return}
 if(!['front','pause','hud','finish'].includes(screen))return
 fromScreen=screen;show('satchel');kit.show(tab)
}
function bagClose(use){
 if(use&&!state.drive)enter(0,!!save)
 else show(use?'hud':fromScreen)
}
const {begin:beginBench,step:benchStep,end:endBench,frame:benchFrame,freeze:benchFreeze,single:benchNext,practiceKey,reviewKey:benchReviewKey,current:trialRun}=proving({kit,prefs,notify,show,lab,drivingKey})
$('padGo').onclick=practice
let previousPad=[]
const pollControls=controls(prefs,settings)
function gamepad(dt){
 const gp=pollControls(pad,foot.on)
 const check=screen==='proving'?trialRun():null
 const active=!foot.on&&!pad.raw&&!state.board&&(screen==='hud'||check?.params.manual&&!check.review&&!check.paused&&!check.done&&check.dt>=0)
 rumble(gp,prefs.vibration,c,performance.now(),active)
 if(!gp||pad.raw||screen==='config'){previousPad=[];return}
 const human=foot.on&&screen==='hud',driving=!human&&(screen==='hud'||screen==='proving'&&trialRun()?.params.manual&&!trialRun()?.done)
 const axis=x=>abs(x)>.14?x:0
 if(screen==='hud'&&(abs(gp.axes[2])>.14||abs(gp.axes[3])>.14))orbit(-axis(gp.axes[2])*436*dt,axis(gp.axes[3])*348*dt)
 const map=[human?'Space':driving?null:'Enter','KeyF',human?'KeyE':'KeyX','KeyC','KeyP','KeyR',null,null,'KeyM','Escape','KeyK',null,driving?'BracketRight':null,driving?'BracketLeft':null,driving?'Backslash':null,driving?'Digit6':null]
 map.forEach((k,i)=>{const down=gp.buttons[i]?.pressed;if(down&&k&&!previousPad[i]){wake();button(k)}previousPad[i]=down})
}
let lastHud=0,lastDraw=0
function tick(now){
 // A screen switch can reset last while the browser is still delivering a
 // previously queued frame. Never integrate that stale timestamp backwards.
 let dt=clamp((now-last)*.001,0,.118);last=max(last,now)
 if(document.hidden){requestAnimationFrame(tick);return}
 time+=dt
 if(screen!=='hud'&&screen!=='photo'&&!(screen==='proving'&&trialRun()?.params.manual)&&now-lastDraw<32){requestAnimationFrame(tick);return}
 if(screen==='satchel'){lastDraw=now;requestAnimationFrame(tick);return}
 if(screen==='lab'){lab.paint(clamp((now-lastDraw)*.001,0,.1));lastDraw=now;requestAnimationFrame(tick);return}
 if(screen==='proving'){if(trialRun()?.params.manual)gamepad(dt);benchFrame(clamp((now-lastDraw)*.001,0,.1),now);lastDraw=now;requestAnimationFrame(tick);return}
 lastDraw=now;gamepad(dt)
 if(screen==='cast'){gallery.draw(dt);requestAnimationFrame(tick);return}
 const playing=screen==='hud'
 if(playing){
  const prev=stage(active().s),boarding=!!state.board
  weatherTick(dt)
  accum+=dt
  while(accum+1e-10>=1/90){
    const h=1/90,a=active(),x=a.x,s=a.s,y=a.y,v=c.speed,stand=foot.grounded
    physics(h,weather.wet,weather.snow,notify,drivingKeys(keys,now-(accum-h*.5)*1000,h*1000))
    kit.step(h);telemetry.step(h,v,x,s,y,stand);accum-=h
   }
   telemetry.draw(now)
  if(boarding&&!state.board){
   resetView();hideTime=now+5200;setSave()
  }
  pose(dt,weather.wet,weather.fog,weather.snow)
  if(prev!==stage(active().s)){
   let q=stage(active().s)
   state.stamps|=1<<q.i;arrival(q);setSave()
  }
  if(active().s>=END&&!arrived){
   // The arrival panel pauses the trip. A manually driven car keeps its
   // momentum across the pause, including lateral speed in a corner.
   arrived=true
   if(state.auto){c.speed=0;c.parkHold=true}
   state.auto=false
   str('summary','本次存档行驶 '+(c.travel/1000).toFixed(1)+' km，步行 '+(state.walked/1000).toFixed(1)+' km，已到访 '+count(state.stamps)+' 站，收集 '+count(state.spots)+' 枚沿途印记。')
   setSave();show('finish')
  }
  if(state.time-savedAt>3.7)setSave()
  sound(c,foot,state,weather.wet,screen==='hud',held('KeyW')||held('ArrowUp')||state.auto,held('Space'),prefs.volume)
  if(now-lastHud>29){hud(weather.label,hideTime);lastHud=now}
 }
 if(screen==='photo')orbit(((held('ArrowLeft')?1:0)-(held('ArrowRight')?1:0))*dt*280,((held('ArrowUp')?1:0)-(held('ArrowDown')?1:0))*dt*235)
 updateWorld(active().s,false,prefs.quality,active().x)
 if(screen==='talk')animateChat(dt,state,foot,hiker)
 parking(active(),state.drive)
 village(active(),state,screen==='hud'||screen==='talk'?dt:0,view.menu)
 ambient(active().s,state.time,view.menu,active().x,active(),state,playing?dt:0)
 wildlife(active(),state,foot.on,playing?dt:0,view.menu)
 kit.pose()
 groundCover(active().x,active().s,prefs.quality,foot.on||view.photo||abs(c.off)>6||abs(c.speed)<12&&!view.menu)
 makeView(dt,view.menu||view.finish?time:state.time,view.menu)
 if(playing)kit.drawHud()
 draw()
 requestAnimationFrame(tick)
}
function init(){
 save=fetchLocal(saveKey)
 if(save&&!validPos(save))save=null
 Object.assign(state,{first:!!prefs.first,assist:prefs.assist,sportESC:!!prefs.sportESC,lock:locks.includes(prefs.lock)?prefs.lock:900,
   driverHands:prefs.driverHands!==false,sensitivity:[0,1,2].includes(prefs.sensitivity)?prefs.sensitivity:1,brakeFeel:[0,1,2].includes(prefs.brakeFeel)?prefs.brakeFeel:1,weather:prefs.weather,autoClock:prefs.autoClock,cruise:prefs.cruise,stamps:save?.stamps||0,spots:save?.spots||0,hour:save?.hour??7.36})
 const savedField=fetchLocal('west318.fields.v1')
 state.field=initField(savedField);state.field.fleet=initFleet(savedField?.fleet)
 state.field.wallet=savedField?.wallet|0;state.field.finished=savedField?.finished|0;state.field.jobs=Array.from({length:45},(_,i)=>savedField?.jobs?.[i]|0)
 kit.start(savedField?.supplies,bagClose)
 backup(()=>{
  setSave();kit.p.sync()
  return {journey:save,settings:prefs,field:state.field}
 },()=>{state.drive=false;location.reload()})
 outdoor=expedition(state.field,{here,travel,nav:navFromMap,store:storeField,stats:()=>state.drive?state:save||{},parked:()=>state.drive?c:save})
 if(!prefs.enabled)enable(false)
 volumeUI();paint(prefs.color);dress();resize(prefs.quality);setMode(prefs.mode);home()
 makeView(0,0,true);draw()
 last=performance.now();requestAnimationFrame(tick)
}
if(__TEST__)window.test={pad,gamepad,kit,openBag,lab,telemetry,benchStep,benchFrame,endBench,beginBench,trialRun,expose,prefs,gallery,animal,poseAnimal,beginJob,parked,parking,available,travel,equip,trailhead,launchPoint,hostPoint,routes,branch,placeOn,c,car,foot,hiker,fauna,species,inFrame,wildlife,mountFoot,scan,venues,altitude,waterAt,terrainAt,campAt,setSave,view,state,traffic,enter,screen:()=>screen,action,button,stops,physics,camera,renderer,scene,road,lane,keys,weatherTick,pose,active,updateWorld,km,END,choose,snapshot,makeView,draw,install,show}
init()
