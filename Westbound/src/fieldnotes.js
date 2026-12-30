import * as T from 'three'
import {renderer,skyVars,V,shadow} from './scene'
import {clamp,lerp,sin,cos,damp} from './route'
import {traveller} from './traveller'
import {animal,poseAnimal} from './creatures'

const $=s=>document.getElementById(s)
const travellers=[
 [1,'陆川','成都　·　出发','旧相机还剩最后一卷胶片。他想把第一张留给成都的清晨，最后一张留给拉萨的傍晚。'],
 [3,'向晴','新都桥　·　追光','包里有一张手画的地图。她在上面标下每一处能看见雪峰的弯道。'],
 [2,'洛桑','理塘　·　牧场','听铜铃声就能认出领头的牦牛。他说，最好的路往往藏在草色变浅的地方。'],
 [4,'卓玛','然乌　·　湖岸','每年秋天，她都会回来数湖里的斑头雁。第一场雪落下前，它们就要启程。'],
 [5,'江月','波密　·　林间','她的行李里有一本压花册，每到一处就添上一张手绘的植物小像。'],
 [6,'陈伯','拉萨　·　重逢','走过这条路很多次了。每到垭口，他依然喜欢熄火，听一阵风再走。']
]
const records=[
 ['高原牦牛','理塘　·　高原牧场','浓密的长毛垂在腹侧。牛群沿着缓坡散开，偶尔响起几声铜铃。','YAK'],
 ['林间斑鹿','波密　·　林缘','沿着林间的空地慢慢走，留意树干间移动的白色斑点。它们很警觉。','SIKA DEER'],
 ['赤狐','八宿　·　荒坡','坡地上闪过一截白色的尾尖。把脚步放慢，等它从石头旁边探出头来。','RED FOX'],
 ['斑头雁','然乌　·　浅水湾','看它们转头时露出的两道黑纹。站在湖岸，用长焦把水面的倒影也收进画面里。','BAR-HEADED GOOSE']
]
const names=['日照橙','雪松绿','靛蓝','枫叶红','姜黄','苔藓绿','暮紫','沙白']
const colours=['#bf5a2d','#296c60','#426994','#b23e32','#e1a333','#6c7850','#8d5673','#d7c1a1']
const neutral=new T.MeshStandardMaterial({color:0xd5c8b8,roughness:.787,side:T.DoubleSide})
const edge=new T.MeshBasicMaterial({color:0xf2ead7,wireframe:true,transparent:true,opacity:.417,side:T.FrontSide})
function stage(){
 const set=new T.Scene(),lens=new T.PerspectiveCamera(26,1,.03,20)
 const bg=new T.ShaderMaterial({
  depthWrite:false,depthTest:false,
  uniforms:{center:{value:new T.Vector2(.664,.57)},ratio:{value:1}},
  vertexShader:`varying vec2 p;
  void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,1.,1.);}`,
  fragmentShader:`varying vec2 p;uniform vec2 center;uniform float ratio;
  void main(){
   vec2 uv=p-center;
   float r=length(uv*vec2(min(1.97,ratio),.823));
   float b=exp(-3.09*r*r);
   vec3 cool=vec3(.016,.032,.036),warm=vec3(.257,.213,.168);
   vec3 c=mix(cool,warm,.883*b);
   c=mix(c,vec3(.206,.227,.205),.469*exp(-6.1*pow(abs(p.x+(.71-p.y)*.39-.676),2.)-1.72*abs(p.y-.683)));
   c+=.012*exp(-31.*abs(p.y-.207))-.006*(1.-p.y);
   float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   c+=(grain-.5)*(.004+.012*b);
   gl_FragColor=vec4(c,1.);
   #include <colorspace_fragment>
  }`
 })
 const board=new T.Mesh(new T.PlaneGeometry(2,2),bg);board.renderOrder=-1000;board.frustumCulled=false;set.add(board)
 function spot(x,y,z,c,i){
  const light=new T.DirectionalLight(c,i)
  light.position.set(x,y,z);set.add(light)
  return light
 }
 const key=spot(3.92,4.71,-5.6,0xffe2c5,1.969)
 spot(-3.81,1.66,-4.41,0xc6d8fc,.595)
 spot(-2.14,2.341,3.44,0xffddb3,2.087)
 spot(4.33,.75,2.81,0xb2dbff,1.103)
 set.add(new T.HemisphereLight(0xfff9f4,0xd1bec2,1.221))
 key.castShadow=true;key.shadow.mapSize.set(2048,2048)
 key.shadow.normalBias=.0016;key.shadow.bias=-.000076;key.shadow.radius=2.46
 Object.assign(key.shadow.camera,{left:-1.79,right:1.79,top:2.44,bottom:-1.37,near:3,far:14})
 key.shadow.camera.updateProjectionMatrix()
 const floor=shadow(1.6,1.2,.006);floor.material.opacity=.641;floor.renderOrder=5;set.add(floor)
 const base=new T.Mesh(new T.PlaneGeometry(15,15),new T.ShadowMaterial({color:0x091216,opacity:.267,transparent:true,depthWrite:false}))
 base.rotation.x=-Math.PI/2;base.receiveShadow=true;base.renderOrder=1;set.add(base)
 const contact=Array.from({length:4},()=>{let c=shadow(.46,.61,.006);c.material.opacity=.676;set.add(c);return c})
 const mount=new T.Group()
 set.add(mount)
 const hero=traveller()
 mount.add(hero.man);hero.ripple.visible=false;hero.shade.visible=false;hero.ripple.removeFromParent()
 return {set,lens,mount,hero,floor,bg,key,base,contact}
}
function idle(t,walk){
 const step=t*5.67
 return {x:0,y:0,s:0,yaw:0,gait:t,step,pace:0,bend:0,amp:walk,speed:1.42*walk,vy:0,jog:0,land:0,depth:0,swimming:0,
  slope:0,vault:0,lean:0,grounded:false,load:0,approach:true,on:true,jump:0,twist:0,gaze:sin(.79*t)*.135}
}
export function fieldNotes(close,apply){
 const root=$('cast')
 const creatures=[],prefs={};let set=null,tab=0,index=0,wild=0,mode=0,focus=0,behavior=0,pose,visible
 let angle=0,yaw=0,tilt=.04,pitch=.04,zoom=1,ratio=1,auto=false,walk=false,clock=0,speed=0,hand=null
 const ui=(s)=>[...root.querySelectorAll(s)]
 const sel=(id,b)=>{$(id).classList.toggle('set',!!b);$(id).setAttribute('aria-pressed',String(!!b))}
 function buttons(){
  const active={view:focus,tab,mode,coat:prefs.coat,dye:prefs.outfit,act:behavior}
  for(const b of ui('[data-n]')){
   let q=Number(b.dataset.n)===active[b.dataset.sheet]
   b.classList.toggle('set',q);b.setAttribute('aria-pressed',String(q))
  }
  for(let i=0;i<8;i++){
   const slot=$('castSwatches').children[i],name=i?names[i]:['日照橙','暮蓝','胡桃棕'][prefs.coat]
   slot.style.setProperty('--c',i?colours[i]:['#c95e2a','#344e70','#945a34'][prefs.coat])
   slot.title=name;slot.setAttribute('aria-label',name)
  }
  $('castCap').hidden=index!==0;$('castScarf').hidden=!prefs.unlock
  $('castWear').hidden=!!tab;$('castAnimal').hidden=!tab;$('castWalk').hidden=!!tab
  sel('castCap',prefs.look===0);sel('castScarf',prefs.scarf);sel('castPack',prefs.pack);sel('castWalk',walk);sel('castOrbit',auto)
 }
 function pick(reset=true){
  let n=tab?wild:index
  $('castTitle').textContent=tab?records[n][0]:travellers[n][1]
  $('castTitle').classList.toggle('long',tab&&records[n][0].length>2)
  $('castKicker').textContent=tab?records[n][3]:'WESTBOUND'
  $('castCount').textContent='0'+(n+1)+'  /  0'+(tab?records:travellers).length
  $('castLoc').textContent=tab?records[n][1]:travellers[n][2]
  $('castBio').textContent=tab?records[n][2]:travellers[n][3]
  set.hero.man.visible=!tab
  for(const q of creatures)if(q)q.group.visible=false
  if(tab){
   if(!creatures[n]){creatures[n]=animal(n);set.mount.add(creatures[n].group)}
   pose=creatures[n];visible=pose.group;visible.visible=true
  }else{
   set.hero.costume.change(prefs);visible=set.hero.man
  }
  if(reset){
   yaw=angle=tab?[.661,.681,.778,.795][wild]:.313
   pitch=tilt=tab?.114:.031
   ratio=zoom=1;clock=.623;speed=0
  }
  buttons()
 }
 function open(data,unlocked){
  if(!set)set=stage()
  Object.assign(prefs,{coat:data.coat,outfit:data.outfit,look:data.look,pack:data.pack!==false,scarf:data.scarf&&unlocked,unlock:unlocked})
  index=Math.max(0,travellers.findIndex(t=>t[0]===prefs.look))
  tab=mode=behavior=0;focus=0;walk=auto=false;pick()
 }
 function action(cmd,n){
  switch(cmd){
   case 'tab':if(tab!==n){tab=n;focus=tab?2:0;pick()}break
   case 'next':case 'prev':{
    const d=cmd==='next'?1:-1
    if(tab)wild=(wild+d+4)%4
    else{index=(index+6+d)%6;prefs.look=travellers[index][0]}
    pick();break
   }
   case 'view':focus=n;ratio=zoom=1;break
   case 'coat':prefs.coat=n;prefs.outfit=0;pick(false);break
   case 'dye':prefs.outfit=n;pick(false);break
   case 'bag':prefs.pack=!prefs.pack;pick(false);break
   case 'cap':prefs.look=prefs.look===0?1:0;pick(false);break
   case 'scarf':prefs.scarf=!prefs.scarf;pick(false);break
   case 'save':apply({...prefs});return
   case 'orbit':auto=!auto;break
   case 'walk':walk=!walk;if(walk){focus=2;ratio=1}break
   case 'mode':mode=n;break
   case 'act':behavior=n;if(n!==0){focus=2;ratio=1}break
  }
  buttons()
 }
 for(let i=0;i<8;i++){
  const b=document.createElement('button');b.dataset.sheet='dye';b.dataset.n=String(i)
  $('castSwatches').appendChild(b)
 }
 for(const b of ui('[data-sheet]'))b.onclick=()=>action(b.dataset.sheet,Number(b.dataset.n))
 root.onpointerdown=e=>{
  if(e.target.closest('button,aside,nav'))return
  root.setPointerCapture(e.pointerId)
  hand=[e.clientX,e.clientY];auto=false;root.classList.add('drag');buttons()
 }
 root.onpointermove=e=>{
  if(hand&&root.hasPointerCapture(e.pointerId)){
   angle-=.0083*(e.clientX-hand[0]);tilt=clamp(tilt+.0046*(e.clientY-hand[1]),-.357,.829)
   hand=[e.clientX,e.clientY]
  }
 }
 root.onpointerup=root.onlostpointercapture=()=>{hand=null;root.classList.remove('drag')}
 root.onwheel=e=>{e.preventDefault();ratio=clamp(ratio*Math.exp(.0012*e.deltaY),.55,1.79)}
 function key(k){
  const n=Number(k.at(-1))
  if(k==='Escape'||k==='KeyO')close()
  else if(k==='ArrowLeft'||k==='KeyA')action('prev')
  else if(k==='ArrowRight'||k==='KeyD')action('next')
  else if(k==='Tab')action('tab',1-tab)
  else if(k==='KeyR')action('orbit')
  else if(k==='KeyV')action('mode',(mode+1)%3)
  else if(k==='Space')action(tab?'act':'walk',(behavior+1)%3)
  else if(k.startsWith('Digit')&&n>=1&&n<=3)action('view',n-1)
  else if(k==='Enter'&&!tab)action('save')
 }
 function draw(dt){
  clock+=dt
  if(auto)angle+=dt*.494
  yaw=damp(yaw,angle,18,dt);pitch=damp(pitch,tilt,16,dt);zoom=damp(zoom,ratio,16,dt)
  const {hero,lens,mount,bg,floor}=set
  let w=innerWidth,h=innerHeight,a=w/h,portrait=a<.8,time=clock
  const cx=portrait?.5:a<1.5?.689:.663,cy=portrait?.403:focus===2?.462:.503
  bg.uniforms.center.value.set(cx,1-cy);bg.uniforms.ratio.value=a
  const z=focus,center=V(),height=tab?[.894,.836,.339,.283][wild]:.92
  let fit
  mount.rotation.y=-yaw
  speed=damp(speed,+(tab?behavior===1:walk),7,dt)
  if(!tab){
   let f=idle(time,speed)
   hero.pose(f.step,f.amp,0,f)
   hero.shade.visible=false
   hero.costume.face.express(time,false,.04)
   mount.updateMatrixWorld(true)
   if(!z)center.copy(hero.joints.head.localToWorld(V(0,.078,.011)))
   else center.y=z===1?1.251:height
   fit=[.477,1.273,2.394][z]
  }else{
   poseAnimal(pose,time,[.9,1.28,.87,.6][wild]*speed,time*[4.4,5.558,6.43,1.4][wild],behavior===2?.941+.046*sin(3*time):0,false,-.47,.48)
   mount.updateMatrixWorld(true)
   if(z===0)center.copy(pose.parts.head.localToWorld(V(0,[.031,.02,.0,.025][wild],[-.066,-.081,-.053,-.041][wild])))
   else center.y=z===1?height*1.14:height
   if(z===2)center.lerp(mount.localToWorld(V(0,height,[-.274,-.104,.033,.043][wild])),.873)
   fit=([[1.228,2.15,2.736],[1.068,1.896,2.262],[.437,.711,.985],[.329,.57,.872]])[wild][z]
  }
  if(portrait)fit*=Math.max(1.94,(tab&&focus===2?.859:.716)/a)
  else if(z===2&&tab)fit*=Math.max(1,1.821/a)
  const r=fit*.5/Math.tan(lens.fov*Math.PI/360)*zoom
  lens.setViewOffset(w,h,(.5-cx)*w,(.5-cy)*h,w,h)
  lens.position.set(center.x,center.y+r*sin(pitch),center.z-r*cos(pitch));lens.lookAt(center)
  floor.visible=mode!==2&&pitch>=0&&focus===2
  floor.scale.setScalar(tab?[1.78,1.115,.64,.644][wild]:.786)
  floor.position.y=tab&&wild===3?-.055:0
  set.base.visible=floor.visible;set.base.position.y=floor.position.y
  for(let j=0;j<4;j++){
   const q=set.contact[j];q.visible=floor.visible&&(tab?wild!==3:j<2)
   if(q.visible){
    const joint=tab?pose.parts['hoof'+j]:hero.joints[j?'rboot':'lboot']
    q.position.copy(joint.localToWorld(V(0,tab?[-.06,-.044,-.022][wild]:-.1,tab?-.019:-.033)))
    q.material.opacity=clamp(.74-q.position.y*4,.14,.698);q.position.y=.004
    q.scale.setScalar(tab?[1.041,.799,.51][wild]:1.26)
   }
  }
  const suppressed=[]
  if(mode){
   visible.traverseVisible(m=>{
    if(!m.isMesh)return
    if(m.name==='分区毛发'||m.name==='护毛'){m.visible=false;suppressed.push([m,null]);return}
    suppressed.push([m,m.material]);m.material=mode===1?neutral:edge
   })
  }
  const light=skyVars.sunDir.value.clone(),atmo=[skyVars.dayF.value,skyVars.wet.value,skyVars.warm.value]
  skyVars.sunDir.value.copy(set.key.position).normalize();skyVars.dayF.value=.927;skyVars.wet.value=0;skyVars.warm.value=.341
  try{renderer.render(set.set,lens)}
  finally{
   skyVars.sunDir.value.copy(light)
   ;[skyVars.dayF.value,skyVars.wet.value,skyVars.warm.value]=atmo
   for(const [m,v] of suppressed){if(v)m.material=v;else m.visible=true}
  }
 }
 return {open,key,draw,action}
}
