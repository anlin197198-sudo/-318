// Standard pads and wheel/pedal sets exposed by the browser Gamepad API.
// A hardware profile is bound to its device ID; never guess pedal polarity.
import {supportsRumble} from './feedback'
import {abs,clamp,max,min} from './route'
const $=id=>document.getElementById(id)
const dead=(v,n)=>Math.sign(v)*clamp((abs(v)-n)/(1-n))
export function validMapping(p){
 const range=x=>Number.isFinite(x)&&x>=-1.002&&x<=1.002
 const index=x=>Number.isInteger(x)&&x>=0&&x<256
 const pedal=v=>v&&(v.k==='axes'||v.k==='buttons')&&index(v.i)&&range(v.zero)&&range(v.full)&&abs(v.zero-v.full)>.25
 return !!(p&&typeof p.id==='string'&&p.id.length<512&&index(p.i)&&range(p.center)&&range(p.left)&&range(p.right)&&abs(p.left-p.center)>.32&&abs(p.right-p.center)>.32&&(p.left-p.center)*(p.right-p.center)<0&&pedal(p.gas)&&pedal(p.stop))
}
const snapshot=g=>({axes:Array.from(g.axes),buttons:Array.from(g.buttons,x=>x?.value||0)})
const pedals=(gp,b)=>{
 const v=b.k==='axes'?gp.axes[b.i]:gp.buttons[b.i]?.value
 return v==null?0:max(0,dead((v-b.zero)/(b.full-b.zero),.029))
}
export function mappedInput(gp,p){
 if(!gp)return {x:0,y:0,throttle:0,brake:0,raw:false}
 if(p&&gp.id===p.id&&validMapping(p)&&gp.axes[p.i]!=null){
  const u=gp.axes[p.i]-p.center,dir=u*(p.right-p.center)>0
  const rack=u/abs((dir?p.right:p.left)-p.center)*Math.sign(p.right-p.center)
  return {x:dead(rack,.008),y:0,throttle:pedals(gp,p.gas),brake:pedals(gp,p.stop),raw:true}
 }
 const trigger=i=>max(0,dead(gp.buttons[i]?.value||0,.028))
 return {x:dead(gp.axes[0]||0,.112),y:dead(gp.axes[1]||0,.112),throttle:trigger(7),brake:trigger(6),raw:false}
}
export function controls(prefs,save){
 let base=null,stage=0,values={},device=null,prevKey='',hint='',wasOpen=false
 const instructions=['回正方向盘，松开踏板','向右打满，保持不动','向左打满，保持不动','回正，只踩油门到底','松油门，只踩刹车到底']
 const reset=()=>{base=device=null;values={};stage=0}
 function poll(){
  const list=Array.from(navigator.getGamepads?.()||[]).filter(g=>g&&g.connected!==false)
  const open=!$('config').hidden&&!$('tune').hidden
  const gp=(open?list.find(g=>String(g.index)===$('padDevice').value):null)||
   list.find(g=>g.id===prefs.mapping?.id)||list.find(g=>g.mapping==='standard')||list[0]
  if(!open&&wasOpen){reset();hint='';prevKey=''}
  wasOpen=open
  return {gp,list,open}
 }
 function read(pad,foot){
  const {gp,list,open}=poll()
  const values=mappedInput(gp,foot?null:prefs.mapping)
  Object.assign(pad,values)
  pad.hand=!!(gp&&!values.raw&&!foot&&gp.buttons[0]?.pressed)
  if(open){
   const rumbleText=values.raw?'已映射实体方向盘，振动停用。':supportsRumble(gp)?'手柄双马达可用，制动、打滑与碰撞时会振动。':'当前设备未提供手柄双马达振动。'
   if($('rumbleState').textContent!==rumbleText)$('rumbleState').textContent=rumbleText
   const key=list.map(g=>g.index+'-'+g.id).join('|')
   if(prevKey!==key){
    $('padDevice').replaceChildren(...list.map(g=>new Option(g.id,String(g.index))))
    if(gp)$('padDevice').value=gp.index
    prevKey=key
   }
   if(stage&&gp?.id!==device){reset();hint='设备已更换，请重新校准'}
   $('padDevice').hidden=!gp;$('bindWheel').disabled=!gp;$('clearWheel').hidden=!prefs.mapping&&!stage
   $('bindWheel').textContent=stage?'记录　'+(stage+1)+'/5':'开始校准'
   $('clearWheel').textContent=stage?'取消':'恢复手柄'
   $('padHint').textContent=hint||(gp?(stage?'':values.raw?'方向盘已校准　·　':'默认手柄　·　')+instructions[stage]: '连接方向盘或手柄后按一下设备按钮。浏览器需要能读到转向轴与踏板。')
   $('padLive').hidden=!gp||!!stage
   if(gp)$('padLive').textContent='转向 '+Math.round(values.x*100)+'%　油门 '+Math.round(values.throttle*100)+'%　刹车 '+Math.round(values.brake*100)+'%'
  }
  return gp
 }
 prefs.vibration=[0,1,2].includes(prefs.vibration)?prefs.vibration:0
 $('padVibration').selectedIndex=prefs.vibration
 $('padVibration').onchange=e=>{prefs.vibration=e.target.selectedIndex;save()}
 $('padDevice').onchange=()=>{reset();hint=''}
 $('clearWheel').onclick=()=>{
  if(!stage){prefs.mapping=null;save()}
  reset();hint=''
 }
 $('bindWheel').onclick=()=>{
  const {gp}=poll()
  if(!gp)return
  $('bindWheel').blur()
  const pos=snapshot(gp)
  hint=''
  if(!stage){base=pos;device=gp.id;values.id=gp.id;stage=1;return}
  const moved=['axes','buttons'].flatMap(k=>pos[k].map((full,i)=>({k,i,full,zero:base[k][i]}))).sort((a,b)=>abs(b.full-b.zero)-abs(a.full-a.zero))
  if(stage===1){
   const q=moved.find(x=>x.k==='axes'&&abs(x.full-x.zero)>.32)
   if(!q){hint='未读到足够的转向幅度，请向右打满再记录';return}
   Object.assign(values,{i:q.i,center:q.zero,right:q.full})
  }else if(stage===2){
   const v=pos.axes[values.i]
   if((v-values.center)*(values.right-values.center)>=0||abs(v-values.center)<.32){hint='请向左打满再记录';return}
   values.left=v
  }else{
   const q=moved.find(x=>(x.k!=='axes'||x.i!==values.i)&&abs(x.full-x.zero)>.25)
   if(!q){hint='没有读到踏板行程，请单独踩下'+(stage===3?'油门':'刹车')+'并保持';return}
   if(stage===3)values.gas=q
   else{
    const gas=values.gas
    if(q.k===gas.k&&q.i===gas.i&&(q.full-q.zero)*(gas.full-gas.zero)>0){hint='与油门输入重复，请完全松开油门再踩刹车';return}
    values.stop=q
    if(validMapping(values)){prefs.mapping=values;save();hint='校准完成，转向按实际轴行程输入。空格可拉手刹。'}
    else hint='无法识别轴，请检查设备后重新校准'
    reset();return
   }
  }
  stage++
 }
 return read
}
