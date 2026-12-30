// Optional dry/wet/snow right-turn lesson. Replay steering inputs, never poses.
import * as T from 'three'
import {handle,actualSpeed} from './handling'
import {adhesion} from './dynamics'
import {sin,cos,min,abs,max,clamp} from './route'

const $=id=>document.getElementById(id)
const put=(id,txt)=>{if($(id).textContent!==txt)$(id).textContent=txt}
const duration=360
const cues=[
 [0,'D','向右入弯'],[27,'D + 空格','短拉手刹'],[64,'D + W','松手刹、补油'],
 [71,'A + W','向左反打'],[109,'W','松开方向、保持油门'],[153,'松开','稳住车身']
]
const drive=(i,load)=>({
 key:i<71?1:i<109?-1:0,axis:0,gas:+(i>=64&&i<153),stop:0,hand:i>=27&&i<64,
 fast:false,keyBrake:false,load,loose:0,deep:0
})
// Generate a second car's path locally. It has no collider or inputs in the
// player's session. Positions and headings come only from the tyre model.
export function lesson(t,c,state,weather,strikeCones){
 const automatic=t.params.lesson===1
 const {load,sport}=t.params
 const cones={params:t.params,t:0,hits:0,cones:t.cones.map(({x,s})=>({x,s,events:[]}))}
 const positions=[],q={...c,mu:adhesion(weather.wet,weather.snow,0,!!sport)}
 const point=()=>positions.push({x:q.x-t.x0,s:q.s-t.s0,a:q.yaw})
 point()
 for(let i=0;i<duration;i++){
  const xy=handle(q,!!sport,state,1/90,drive(i,load))
  q.x=xy.x;q.s=xy.s;cones.t+=1/90
  strikeCones(cones,q,q.x-t.x0,q.s-t.s0,actualSpeed(q));point()
 }
 const g=t.guide={automatic,positions,spent:false,switched:null}
 // Draw two dashed tyre paths and a moving contact outline. Match the
 // roll angle of the apron by expressing the guide in local coordinates.
 const marker=g.marker=new T.Group(),trail=g.trail=new T.Group()
 t.rig.add(marker,trail)
 const geom=(v,body,alpha=1)=>{
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  const mat=new T.MeshBasicMaterial({color:0x65f6e3,transparent:true,opacity:alpha,depthWrite:false,side:T.DoubleSide,toneMapped:false})
  body.add(new T.Mesh(geo,mat))
 }
 const line=(v,p,z,w)=>{
  const dx=z[0]-p[0],ds=z[1]-p[1],l=Math.hypot(dx,ds)
  if(l<1e-5)return
  const a=ds*w/(l*2),b=dx*w/(l*2)
  const edge=(x,d)=>[x[0]+d*a,.038,-x[1]+d*b]
  v.push(...edge(p,-1),...edge(p,1),...edge(z,1),...edge(p,-1),...edge(z,1),...edge(z,-1))
 }
 const path=[],rim=[]
 const [length,width]=sport?[2.18,1]:[2.48,1.03]
 for(const d of [-1,1]){
  const at=p=>[p.x+.93*d*cos(p.a),p.s-.93*d*sin(p.a)]
  for(let i=0;i<duration;i+=3)if(i%12!==9)line(path,at(positions[i]),at(positions[i+3]),.135)
  line(rim,[-width,d*length],[width,d*length],.092)
  line(rim,[d*width,-length],[d*width,length],.092)
  line(rim,[0,1.7],[d*.67,.41],.185)
 }
 geom(path,trail,.82);geom(rim,marker,.95)
 trail.visible=marker.visible=!automatic
 $('coachPanel').hidden=false;$('padTask').hidden=true
}
export function instructor(t,state,keys,pad){
 const g=t.guide,i=Math.round(t.t*90)
 if(!g||i>=duration)return
 if(g.automatic&&(
  ['KeyA','KeyD','KeyS','KeyW','ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Space'].some(k=>keys.has(k))||
  abs(pad.x)>.08||pad.pointer!==null||pad.throttle>.03||pad.brake>.03||pad.hand||t.overrideLesson
 )){
  g.automatic=false;g.switched=t.t
 }
 state.course.demo=g.automatic?drive(i,t.params.load):null
}
export function coachTick(t,c,state){
 const g=t.guide
 if(!g||g.spent)return false
 const i=Math.round(t.t*90)
 const p=g.positions[min(duration,i)]
 const dx=c.x-t.x0-p.x,ds=c.s-t.s0-p.s
 g.error=Math.hypot(dx,ds)
 if(i<duration)return false
 state.course.demo=null
 g.final=g.error;g.spent=true;t.paused=true
 return true
}
export function cuePad(t,time){
 const g=t.guide
 if(!g)return
 const i=Math.round(time*90),p=g.positions[min(i,duration)]
 const show=!g.automatic&&i<=duration&&!t.done
 g.trail.visible=g.marker.visible=show
 g.marker.position.set(p.x,.008,-p.s);g.marker.rotation.y=-p.a
 const visible=i<=duration&&!t.done
 $('coachPanel').hidden=!visible;$('padTask').hidden=visible
 if(!visible)return
 const ready=t.dt<0,done=g.spent,j=cues.findLastIndex(v=>v[0]<=i)
 const [start,command,detail]=cues[j],next=cues[j+1]
 const ratio=ready?clamp(1+t.dt/1.5):clamp((i-start)/max(1,(next?.[0]??duration)-start))
 const action=g.automatic?'示范':g.switched!==null?'已接管':'跟练'
 const label=done?'完成':ready?'准备':t.paused?'暂停':'0.5×'
 put('coachMode',action+'  '+label)
 put('coachDo',done?'J 再练':ready?'D 右转':command)
 put('coachInfo',done?(g.automatic?'J 跟随青色轨迹':'与示范车相距 '+g.final.toFixed(1)+' m'):ready?'公路辅助 · 900°':detail)
 put('coachNext',done?'R 自由练习':ready?(-t.dt).toFixed(1)+' s':next?'接着  '+next[1]:g.automatic?'J 跟练':'相距 '+(g.error||0).toFixed(1)+' m')
 $('coachProgress').style.transform='scaleX('+ratio+')'
}
export function closeGuide(t){
 if(!t.guide)return
 $('coachPanel').hidden=true;$('padTask').hidden=false
 for(const group of [t.guide.trail,t.guide.marker])group.traverse(o=>o.material?.dispose())
}
