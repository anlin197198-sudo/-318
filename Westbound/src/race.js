import {Geo} from './geo'
import {scene} from './scene'
import {placeOn} from './backroads'
import {max,min,clamp,sin,cos,lerp,abs,altitude} from './route'
import {clockText} from './excursion'

// The banners are soft sports markers, never walls. They follow the grades
// under each foot instead of floating on the centre of the road.
function banner(q,finish){
 const g=new Geo(),a=sin(q.yaw),b=cos(q.yaw),tint=finish?0x1f4742:0xe75021
 const pos=(r,h,v=0)=>[q.x+b*r+a*v,q.h+h,-q.s+a*r-b*v]
 for(let d of [-1,1]){
  const X=d*3.63,pt=pos(X,0),low=altitude(pt[0],-pt[2])-q.h
  g.rod(pos(X,low-.08),pos(X,4.55),.091,0x242f36)
  g.box(...pos(X,low+.18),.33,.38,.42,0x223238,q.yaw)
  g.box(...pos(X+d*.34,2.69),.711,3.61,.053,tint,q.yaw)
  g.box(...pos(X+d*.34,4.42),.728,.21,.059,0xffc667,q.yaw)
  for(let j=0;j<3;j++){
   let Y=1.58+j*.85
   for(let s of [-1,1])g.rod(pos(X+.58*d,Y+.27*s,-.049),pos(X+.086*d,Y,-.049),.118,0xffffd1,.041)
  }
 }
 if(finish){
  g.box(...pos(0,4.11),7.39,.84,.122,0x192423,q.yaw)
  for(let j=0;j<3;j++)for(let k=0;k<26;k++)if((k+j)%2===0)
   g.box(...pos((k-12.5)*.274,3.84+.272*j,-.061),.273,.271,.024,0xfff1cf,q.yaw)
 }
 for(let j=0;j<18;j++){
  const x=(j-8.5)*.395,p=pos(x,0),y=altitude(p[0],-p[2])
  g.box(p[0],y+.032,p[2],.392,.032,.17,j%2?0xffd06b:0xfff3d3,q.yaw)
 }
 return g.mesh()
}
export function endTrial(state){
 if(!state.trial)return
 for(let g of state.trial.gates){scene.remove(g.mesh);g.mesh.geometry.dispose()}
 state.trial=null
}
export function beginTrial(state,r,store){
 endTrial(state)
 const gates=[],start=r.station.dist+7,last=r.dist-20,count=max(5,Math.round((last-start)/58))
 for(let i=1;i<=count;i++){
  const q=placeOn(r,lerp(start,last,i/count)/r.dist)
  const mesh=banner(q,i===count);scene.add(mesh);gates.push({q,mesh})
 }
 state.trial={r,store,gates,index:0,countdown:3,elapsed:0,last:-1,pulse:0}
}
export function tickTrial(dt,f,state,notify){
 const race=state.trial
 if(!race)return
 if(f.gear?.type!=='bike'||f.gear.landing){endTrial(state);return}
 const {r,gates}=race
 if(race.countdown>0){
  race.countdown=max(0,race.countdown-dt)
  f.gear.age+=dt;f.wantJump=0
  return
 }
 race.elapsed+=dt;race.pulse=max(0,race.pulse-dt)
 const {q,mesh}=gates[race.index],dx=f.x-q.x,ds=f.s-q.s
 const a=sin(q.yaw),b=cos(q.yaw)
 const side=dx*b-ds*a,along=dx*a+ds*b
 if(race.last<.08&&along>=-.08&&abs(side)<=3.89&&f.jump<3.73){
  mesh.visible=false;race.index++;race.last=-1;race.pulse=.54
  if(race.index===gates.length){
   const previous=state.field.records[r.i]
   const best=!previous||race.elapsed<previous
   if(best)state.field.records[r.i]=race.elapsed
   race.store()
   notify((best?'新纪录　':'完赛　')+clockText(race.elapsed)+'　·　'+r.name+'　·　Y 再来一局',6800)
   state.retry={way:r,time:state.time}
   endTrial(state)
  }
 }else race.last=along
}
export function raceStatus(state,f){
 const race=state.trial,bar=document.getElementById('raceBar'),txt=document.getElementById('raceCount')
 bar.hidden=!race;txt.hidden=!race||race.countdown<=0&&race.elapsed>1.13
 if(!race)return
 const {q}=race.gates[race.index]
 const d=Math.hypot(f.x-q.x,f.s-q.s)
 if(!txt.hidden)txt.textContent=race.countdown>0?Math.ceil(race.countdown):'出发'
 const gap=Math.atan2(q.x-f.x,q.s-f.s)-state.walkView
 document.getElementById('raceArrow').style.transform='rotate('+gap+'rad)'
 document.getElementById('raceTime').textContent=clockText(race.elapsed)
 document.getElementById('raceStage').textContent=race.index+' / '+race.gates.length+'　'+(race.last>.3?'折返　':'')+Math.round(d)+' m'
 bar.classList.toggle('cleared',race.pulse>.11)
}
