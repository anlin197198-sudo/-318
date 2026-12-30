import {routes} from './backroads'
import {location} from './wayside'
import {vec,rot,arm,leg} from './rig'
import {sin,cos,abs,min,max,PI,clamp,smooth,lerp,bin,altitude} from './route'
import {stopCamera} from './obstacles'
const $=id=>document.getElementById(id),str=(id,v)=>$(id).textContent=v
const messages=[
 '今年头一茬竹篾编成了茶筛。给你留了两只，等第一锅春茶。',
 '你总说过桥那天淋透了。下回经过雅安，记得把落在店里的伞带上。',
 '上次寄的那张山口照片到了。孩子们想知道，云到你窗前是什么颜色？',
 '今天的第一束光从云缝穿过，只亮了三分钟。你会喜欢的。',
 '那天你飞得很高，底片上只有一只橙色的伞和一整片天。照片洗好了。',
 '我从天上认出了你家屋后的风车。下次想在草坡上坐一下午。',
 '两箱苹果都收到了。小牛被纸箱吓得跑了一圈，我笑了好久。',
 '那辆老自行车又能跑了。多亏你的扳手，赶集不必再走半天。',
 '给你装了一盏手摇灯。夜路上要是看见一颗挪动的星星，那就是它。',
 '今晚篝火旁有个人，指着满天的星星，一颗一颗教我们认。',
 '我记下了凌晨五点的天色。你调颜料的时候，记得添一点灰蓝。',
 '湖边那幅画还没收笔。我总觉得少一棵树，想来你的林子里看看。',
 '昨天在林间捡到一片粉色花瓣。是不是你那边的春风先到了？',
 '新采的蜂蜜分了一小瓶。留给那些在你店里读书读到天黑的人。',
 '书架的空格已放进十五张明信片。下一趟，我们从成都重新出发吧。'
]
export const destination=sender=>routes[(sender+1)%routes.length]
const clock=t=>bin(Math.floor(t))+':'+bin(Math.floor(t%1*60))
function response(name,fn,primary=false){
 const b=document.createElement('button'),where=$('answers')
 if(primary)b.className='mainAnswer'
 const n=document.createElement('kbd');n.textContent=where.children.length+1
 b.append(n,document.createTextNode(name));b.onclick=fn;where.append(b)
}
function textCard(title,name,text){
 str('visitorTitle',title);str('visitorName',name);str('visitorWords',text)
 $('answers').replaceChildren();$('letter').hidden=true
}
function letter(sender){
 const d=destination(sender),from=routes[sender]
 $('letter').hidden=false
 str('mailTo',from.host+'　寄往　'+d.st.name+' · '+d.host)
 str('postNote',messages[sender])
}
export function conversation(site,state,f,h,hooks){
 const {i,kind}=site,r=routes[i],a=state.field,at=location(r)
 const distance=Math.hypot(at.x-f.x,at.s-f.s)
 state.talk={i,kind,at,site,elapsed:0,old:{x:f.x,y:f.y,s:f.s,yaw:f.yaw},chair:f.s<site.s?1:-1}
 if(kind==='host'){
  f.yaw=Math.atan2(at.x-f.x,at.s-f.s)
  a.seen|=1<<i;hooks.store()
 }
 const close=msg=>hooks.close(msg)
 $('leaveChat').onclick=()=>close()
 const rest=(title,name)=>{
  textCard(title,name,'现在是 '+clock(state.hour)+'。背包放在这儿，给自己留点时间。')
  for(const [phrase,t] of [['等到明天日出',7.16],['看傍晚的山',17.57],['等到满天繁星',22.14]]){
   response(phrase+'　'+clock(t),()=>{
    state.hour=t
    $('flash').animate([{opacity:.58},{opacity:0}],{duration:960})
    close((kind==='fire'?'离开篝火':'休息好了')+'　·　'+clock(t))
   })
  }
  response('继续出发',()=>close())
 }
 if(kind==='fire')return rest(r.name+'　/　野外歇脚','篝火旁')
 if(kind==='lodge')return rest(r.st.name+'　/　山中歇脚',r.name)
 function home(custom){
  const occupied=a.mail>=0,send=occupied?a.mail:i,to=destination(send)
  const handover=occupied&&to.i===i,done=!!(a.done&(1<<i))
  textCard(r.name+'　 /　'+r.role,r.host,custom||(handover?'你从'+routes[send].st.name+'过来？好久没收到那边的消息了。':r.story))
  if(handover){
   letter(send)
   response('递交明信片',()=>{
    const first=!a.done
    a.done|=1<<send;a.mail=-1
    if(a.nav?.mail===send||a.nav&&Math.hypot(a.nav.x-at.x,a.nav.s-at.s)<2)a.nav=null
    if(first)hooks.done()
    hooks.store()
    home(a.done===32767?'十五张信都送到了，整条路上的朋友都记得你。坐下来，喝杯茶吧。':first?'谢谢你跑这一趟！山口风大，这条围巾送给你。在设置里可以随时摘下。':'收到了！以后再路过这里，记得来坐坐。')
   },true)
  }else if(occupied){
   const dest=destination(a.mail)
   letter(a.mail)
   response('标记'+dest.name,()=>{mark(a.mail);close('已标记　·　'+dest.name)},true)
   response('先寄存这封信',()=>{
    if(a.nav?.mail===a.mail)a.nav=null
    a.mail=-1;hooks.store();home('好，我把信退回寄件人。以后还能再去取。')
   })
  }else if(!done){
   response('帮忙捎一封信',()=>{
    textCard('山野邮路　/　'+bin(i+1),r.host,'能帮我带到'+to.st.name+'的'+to.name+'吗？不着急，顺路去就好。')
    letter(i)
    response('收下，标记目的地',()=>{a.mail=i;mark(i);close('送往'+to.st.name+' · '+to.name+'　按 I 可看地图')},true)
    response('改天再来',()=>home())
   },true)
  }
  response('这附近有什么好玩的？',()=>{
   textCard(r.st.name+'　/　附近走走',r.host,[
    '沿碎石路向下骑，过了最后一面旗就是国道。在山野地图里能参加下山计时赛。',
    '到路对面的白线中间，朝着箭头按 E。飞起来就能看见山路的两头。',
    '篝火旁有几根圆木，坐着等日落吧。也可以自己找块平地，按 K 支帐篷。'
   ][i%3])
   response('标记起飞坡',()=>{
    a.nav={x:r.x-r.side*18,s:r.mid+2,name:'起飞坡'};hooks.store();close('已标记起飞坡')
   },true)
   response('回到刚才的话题',()=>home())
  })
  response('喝杯热茶再走',()=>{state.hour=(state.hour+.5)%24;close('半小时后　·　'+clock(state.hour))})
  response('回见',()=>close())
 }
 function mark(sender){
  const to=destination(sender),p=location(to)
  a.nav={x:p.x,s:p.s,name:to.name+' · '+to.host,mail:sender};hooks.store()
 }
 home()
}
export function stopChat(state,f,h){
 const info=state.talk
 if(!info)return
 if(info.kind==='fire'){
  const a=info.chair,s=info.site.s-a*1.33
  f.x=info.site.x;f.s=s;f.y=altitude(f.x,s);f.yaw=a>0?0:PI
  state.walkView=f.yaw
 }
 f.grounded=true;f.amp=f.jump=f.speed=f.vy=f.vx=f.vs=f.wantJump=f.bend=0;f.feet={}
 state.talk=null;state.crouch=false
}
export function animateChat(dt,state,f,h){
 const q=state.talk
 q.elapsed+=dt
 if(q.kind!=='fire'){
  if(q.kind==='host'){
   h.man.rotation.y=-f.yaw
   h.joints.head.rotation.x=.081+.037*sin(q.elapsed*3)
  }
  return
 }
 const {site,chair,old}=q,T=q.elapsed
 const sit=smooth(.4,1.14,T),go=smooth(0,.72,T),breath=sin(2*T)
 const x=lerp(old.x,site.x,go),s=lerp(old.s,site.s-1.899*chair,go)
 const yaw=old.yaw+go*Math.atan2(sin((chair>0?0:PI)-old.yaw),cos((chair>0?0:PI)-old.yaw))
 const j=h.joints
 h.man.position.set(x,site.y,-s);h.man.rotation.y=-yaw
 h.shade.visible=true;h.shade.position.set(0,.023,0)
 j.hips.position.set(0,.932-.343*sit,.073*sit);j.hips.rotation.set(-.13*sit,0,.012*breath)
 j.chest.position.set(0,.06+.004*breath,0);j.chest.rotation.set(-.05-.201*sit,.062*sin(T*.8),0)
 j.head.rotation.set(.038+.21*sit+.029*breath,.13*cos(T*.9),0)
 j.pack.position.set(0,.355,.165);j.pack.rotation.set(.057,0,0)
 for(let d of [-1,1]){
  let n=d<0?'l':'r'
  leg(h,n,vec(d*(.126+.109*sit),.114,-(.379+.054*d)*sit),vec(.18*d,.03,-1),rot(.011,-.09*d))
  arm(h,n,vec(d*(.288-.104*sit),.829-.078*sit,-.129-.39*sit),vec(.538*d,-.73,.29),.29)
 }
}
export function chatCamera(eye,focus,state,f,h){
 const q=state.talk,at=q.site,narrow=innerWidth/innerHeight<1.13
 const x=at.x,s=at.s,y=at.y,t=q.elapsed
 if(q.kind==='host'){
  const yaw=Math.atan2(f.x-x,f.s-s)+.229+.024*sin(.31*t)
  const a=sin(yaw),b=cos(yaw),d=narrow?1.89:1.613+.184*Math.exp(-2*t),offset=narrow?0:.321*min(1.96,innerWidth/innerHeight)
  h.man.visible=false
  eye.set(x+a*d,y+1.593,-s-b*d)
  focus.set(x-b*offset,y+(narrow?1.262:1.397)+.009*sin(t*.83),-s-a*offset)
  const len=stopCamera(eye,vec(x+a*.583,y+1.458,-s-b*.583))
  if(len<.41){eye.set(x+a*1.09,y+1.563,-s-b*1.09);focus.set(x-b*offset*.61,y+1.493,-s-a*offset*.61)}
  return narrow?42:34
 }
 if(q.kind==='fire'){
  h.man.visible=true
  const a=q.chair,d=routes[q.i].side
  eye.set(x-d*3.251,y+1.527+.137*sin(t*.244),-s-1.22*a)
  focus.set(x,y+(narrow?.53:.828),-s+.783*a+.863*d)
  return 47
 }
 h.man.visible=false
 const side=routes[q.i].side
 eye.set(x-side*4.214,y+1.563,-s+2.32)
 focus.set(x+3.26*side,y+1.4,-s-.67)
 return 63
}
