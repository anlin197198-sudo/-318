import * as T from 'three'
import {routes,branch,placeOn} from './backroads'
import {trailhead} from './wayside'
import {beginRide,stepRide,boardingPose,rideGuest,pedestrian} from './boarding'
import {traveller} from './traveller'
import {scene,haloTex,V} from './scene'
import {stand} from './roam'
import {Geo} from './geo'
import {arm,vec} from './rig'
import {road,END,altitude,sin,cos,abs,min,max,clamp,PI,TAU,smooth,bin} from './route'
import {clockText} from './excursion'
const $=id=>document.getElementById(id),str=(k,v)=>$(k).textContent=v
const titles=['山路急送','顺风接驳','车队同行']
const faces=[3,1,5,4,2,5,3,1,6,4,1,3,2,1,5]
const nicknames=['小满','许川','周姐','央金','扎西','文姨','知夏','阿木','老孟','次仁','程凯','叶雨','云登','林尧','苏姐']
const dist=(a,b)=>Math.hypot(a.x-b.x,a.s-b.s)
let guest,cargo,signal
function createPieces(car){
 if(signal)return
 signal=new T.Group();scene.add(signal)
 const ground=new T.Mesh(new T.RingGeometry(3.64,3.91,72),new T.MeshBasicMaterial({transparent:true,color:0xffce60,opacity:.88,side:T.DoubleSide,depthWrite:false}))
 ground.rotation.x=-PI*.5;ground.position.y=.067;signal.add(ground)
 const arrow=new T.Mesh(new T.OctahedronGeometry(.43),new T.MeshBasicMaterial({color:0xffcb5b}))
 arrow.scale.set(1,1.44,1);signal.add(arrow)
 const light=new T.Sprite(new T.SpriteMaterial({color:0xffbc4f,map:haloTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:.71}))
 light.scale.set(3.91,3.91,1);arrow.add(light)
 const b=new Geo()
 b.box(0,0,0,1.138,.552,.714,0xc49250);b.box(0,.23,0,1.151,.126,.723,0xe0b678)
 for(const x of [-.44,.44]){
  b.box(x,0,0,.069,.59,.742,0x244847)
  for(const d of [-1,1])b.box(x,0,d*.389,.105,.072,.042,0xeee7ce)
 }
 for(let d of [-1,1]){
  b.box(0,-.029,d*.37,.39,.193,.013,0xf4ecda)
  b.box(0,-.027,d*.391,.124,.04,.012,0xbf2d20)
  b.box(0,-.027,d*.391,.04,.13,.012,0xbf2d20)
 }
 cargo=b.mesh();cargo.position.set(0,2.584,1.276);car.body.add(cargo)
}
function createGuest(j){
 guest=guest||traveller();pedestrian(guest);guest.man.visible=true
 guest.costume.change({look:faces[j.r.i],coat:(j.r.i+1)%3,outfit:j.r.i%7,index:0,scarf:j.r.i>=4})
 const f=j.rider={}
 stand(f,j.r.x+3.573,j.r.mid-.14,-2.18)
}
function wave(r,guest,t){
 const j=guest.joints
 pedestrian(guest);guest.man.visible=true
 guest.man.position.set(r.x,r.y,-r.s);guest.man.rotation.y=-r.yaw
 r.gait=t;guest.pose(0,0,false,r)
 const hello=smooth(.1,.72,t%4.81)*(1-smooth(2.93,3.57,t%4.81))
 const p=guest.man.worldToLocal(j.rhand.getWorldPosition(vec()))
 p.lerp(vec(.409+.121*sin(t*8.3),1.684+.041*sin(t*4),-.167),hello)
 arm(guest,'r',p,vec(.33,-.75,.41),.16)
 j.rhand.rotation.z=.29*hello*sin(t*9.41)
}
export function startLocation(r,kind){
 if(kind===0)return trailhead(r)
 if(kind===1)return {x:r.x,s:r.mid-26,yaw:0}
 const s=min(END-1150,r.st.s+118),p=road(s)
 return {x:p.x+2.58*p.g,s,yaw:p.yaw}
}
export function startJob(r,kind,state,car,c,traffic,store){
 createPieces(car)
 const j=state.job={kind,r,store,elapsed:0,health:100,contact:null,last:null,hold:0,leg:0,cool:0,
  follow:0,away:0,lock:null,name:titles[kind],bonus:0}
 j.limit=kind===0?38+r.station.dist/9.9:kind===1?67+(r.dist-r.station.dist)/8.34:87
 j.goal={x:r.x,s:r.mid,h:r.high,yaw:0}
 j.start=state.time;state.retry=null
 cargo.visible=!car.sport&&kind===0
 if(kind===1)createGuest(j)
 if(kind===2){
  const v=j.lead=traffic.find(v=>v.dir===1&&v.i%5!==0)
  v.s=c.s+23.9;v.flowV=v.v=13.58;v.x=road(v.s).x+road(v.s).g*2.53
  v.park=v.angle=v.offset=v.kx=v.ks=v.spin=0;v.wait=false
  j.goal=v
 }
 signal.visible=true
}
export function closeJob(state,car){
 if(!state.job)return
 if(state.job.lock)car.closeDoors()
 if(guest){
  pedestrian(guest);guest.man.visible=false;guest.ripple.visible=false
 }
 if(signal)signal.visible=cargo.visible=false
 state.job=null
}
function finish(state,car,notify,fail=''){
 const j=state.job
 if(!fail){
  const pay=Math.round([198,273,312][j.kind]*(j.health*.01)+max(0,j.limit-j.elapsed)*1.63)
  const a=state.field
  a.wallet+=pay;a.finished++
  const k=j.r.i*3+j.kind
  a.jobs[k]=max(a.jobs[k]||0,pay)
  j.store()
  notify(j.name+'完成　+'+pay+' 旅费　·　'+clockText(j.elapsed)+'　·　Y 再接一单',5650)
 }else notify(fail+'　·　已回到自由驾驶',4380)
 closeJob(state,car)
}
export function advanceJob(dt,state,car,c,traffic,notify){
 const j=state.job
 if(!j)return
 if(j.lock){
  j.lock.time=state.time
  stepRide(dt,car,c,guest,j.lock,(move)=>{
   car.closeDoors()
   j.lock=null
   if(move.enter){
    const end=branch(j.r.end-32)
    j.leg=1;j.hold=0;j.goal={x:end.x,s:end.s,h:end.h,yaw:end.yaw}
    notify(nicknames[j.r.i]+'已上车　·　请开到山脚的金色标记')
   }else{
    j.leg=2;j.goodbye=0;j.rider.on=true
    stand(j.rider,move.dest.x,move.dest.s,c.yaw-.293)
   }
  })
  return
 }
 if(j.leg===2){
  j.goodbye+=dt
  if(j.goodbye>1.681)finish(state,car,notify)
  return
 }
 j.elapsed+=dt;j.cool=max(0,j.cool-dt)
 if(c.contact&&c.contact!==j.contact&&c.contact.time>=j.start){
  j.contact=c.contact
  j.health=max(0,j.health-Math.round(c.contact.strength*(j.kind===0?61:34)))
  if(j.health<=0){finish(state,car,notify,'碰撞过多，委托终止');return}
 }
 const d=dist(j.goal,c)
 if(j.kind===2){
  const target=j.lead
  target.v=13.8+sin(j.elapsed*.39)*2.38+2.14*smooth(10,20,j.elapsed)
  const ds=target.s-c.s
  const good=d>=7&&d<=42&&ds>1.48
  if(good&&j.elapsed>2.9)j.follow+=dt
  j.away=good?0:j.away+dt
  if(j.follow>=30){finish(state,car,notify);return}
  if(d>174||j.away>16){finish(state,car,notify,'跟车距离过远或失去目标');return}
 }else{
  const parked=d<3.89&&Math.hypot(c.speed,c.lateral)<.79
  j.hold=parked?j.hold+dt:0
  if(j.hold>.68){
   if(j.kind===0){finish(state,car,notify);return}
   if(j.cool>0)return
   j.rider.on=j.leg===0
   const lock={time:state.time}
   if(beginRide(car,c,guest,j.rider,lock,traffic,true)||!lock.board){
    notify('请移到标记中央，给副驾车门留出空间');j.cool=2.24
   }else{
    state.auto=false;state.branchCruise=null
    j.lock=lock
   }
  }
 }
 if(j.elapsed>=j.limit){finish(state,car,notify,'已超时');return}
}
export function jobPose(state,car,c){
 const j=state.job
 if(!j)return
 const p=j.goal,lead=j.kind===2,base=lead?road(p.s).h:p.h
 signal.visible=!j.lock&&j.leg<2
 signal.position.set(p.x,base,-p.s)
 signal.rotation.set(lead?0:roadIncline(p),-(p.yaw||0),0,'YXZ')
 signal.children[0].visible=!lead
 signal.children[1].position.y=(lead?3.89:2.507)+.201*sin(state.time*3.71)
 signal.children[1].rotation.y=state.time*1.743
 if(j.kind!==1)return
 guest.costume.face.express(state.time)
 if(j.lock)boardingPose(car,c,guest,j.lock)
 else if(j.leg===1)rideGuest(car,guest,state.time)
 else{
  j.rider.yaw=Math.atan2(c.x-j.rider.x,c.s-j.rider.s)
  wave(j.rider,guest,j.leg===2?j.goodbye+.51:state.time)
  if(j.leg===2)guest.man.position.x+=min(1.32,j.goodbye)*cos(c.yaw)*.71
 }
}
function roadIncline(p){
 const a=sin(p.yaw),b=cos(p.yaw)
 return Math.atan((altitude(p.x+1.95*a,p.s+1.95*b)-altitude(p.x-1.95*a,p.s-1.95*b))/3.9)
}
export function jobsHud(state,c){
 const j=state.job
 $('jobHUD').hidden=!j
 if(!j)return
 const dx=j.goal.x-c.x,ds=j.goal.s-c.s,dist=Math.hypot(dx,ds)
 const angle=Math.atan2(dx,ds)-c.yaw
 $('jobDir').style.transform='rotate('+angle+'rad)'
 const name=j.kind===2?dist<7?'保持车距':ds<0?'已超车，慢一点':dist>42?'追上前车':'保持跟随':j.leg===2?'送达':dist<3.89?'停车等候':j.kind===0?'送到'+j.r.name:j.leg?'前往山脚':'接上'+nicknames[j.r.i]
 str('jobAim',j.lock?j.lock.board.enter?'乘客上车中':'乘客下车中':name)
 str('jobMeta',j.lock?j.lock.board.stage:Math.round(dist)+' m　·　'+(j.kind===2?j.follow.toFixed(1)+' / 30 s':(j.kind?'舒适度 ':'完好度 ')+Math.round(j.health)+'%'))
 str('jobClock',clockText(max(0,j.limit-j.elapsed)).split('.')[0])
 $('jobClock').classList.toggle('urgent',j.limit-j.elapsed<16)
}
export function jobsBoard(field,index,begin,abort,active){
 const select=$('jobPlace')
 select.replaceChildren(...routes.map(r=>new Option(bin(r.i+1)+'　'+r.st.name+' · '+r.name,r.i)))
 select.selectedIndex=index
 str('wallet',field.wallet+'　旅费')
 str('jobsDone','已完成 '+field.finished+' 单')
 const update=()=>{
  const r=routes[select.selectedIndex],s=field.jobs
  str('jobsRegion',r.st.name)
  const goals=[
   '从碎石路口送物资到'+r.name+'，驾车驶入标记，停稳交货。碰撞会扣除货物完好度。',
   '到山顶接上'+nicknames[r.i]+'，沿支路送到山脚。接送时在标记里停稳，给副驾留出空间。',
   '沿国道跟随金色标记的领航车，保持 7 至 42 米，累计跟够 30 秒。'
  ]
  for(let [i,b] of Array.from(document.querySelectorAll('[data-job]')).entries()){
   b.querySelector('p').textContent=goals[i]
   b.querySelector('strong').textContent=s[r.i*3+i]?'最高 +'+s[r.i*3+i]+' 旅费':'基础 +'+[198,273,312][i]+' 旅费'
   b.onclick=()=>begin(r,i)
  }
 }
 update();select.onchange=()=>{update();select.blur()}
 $('quitJob').hidden=!active;$('quitJob').onclick=abort
 str('dispatchNote',active?'换单会结束当前委托。关闭此页可继续当前委托。':'接单后从所选路段出发。委托可随时退出，剩余时间与车况会影响报酬。')
}
