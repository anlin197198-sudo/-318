import * as T from 'three'
import {Geo} from './geo'
import {scene,shadow,haloTex,V,lightMat} from './scene'
import {arm,vec} from './rig'
import {rand,sin,cos,min,max,smooth,clamp,TAU,altitude} from './route'

// Small props share materials. Rings also give the kettle, reel and bowls real rims.
function lathe(g,x,y,z,rows,color,N=24){
 for(let q=1;q<rows.length;q++){
  const [r,h]=rows[q-1],[d,w,t]=rows[q]
  const pt=(i,r,h)=>[x+r*cos(i*TAU/N),y+h,z+r*sin(i*TAU/N)]
  for(let i=0;i<N;i++)g.quad(pt(i,r,h),pt(i,d,w),pt(i+1,d,w),pt(i+1,r,h),t||color)
 }
}
function pebble(g,x,y,z,rx,ry,rz,color,N=8,detail=5,turn=0){
 const pt=(k,j)=>{
  const a=k/N*TAU,b=Math.PI*(j/detail-.5),dx=rx*sin(a)*cos(b),dz=rz*cos(a)*cos(b)
  return [x+dx*cos(turn)+dz*sin(turn),y+ry*sin(b),z+dz*cos(turn)-dx*sin(turn)]
 }
 for(let j=0;j<detail;j++)for(let i=0;i<N;i++)g.quad(pt(i,j),pt(i+1,j),pt(i+1,j+1),pt(i,j+1),color)
}
function curve(g,pts,r,c,segments=14,taper=0){
 const p=new T.CatmullRomCurve3(pts.map(a=>V(...a)))
 let a=p.getPoint(0)
 for(let i=1;i<=segments;i++){
  const b=p.getPoint(i/segments)
  g.rod(a.toArray(),b.toArray(),r*(1-taper*i/segments),c);a=b
 }
}
function shafts(g,origin=[0,0,0]){
 const [x,y,z]=origin
 g.rod([x,y,z+.014],[x,y,z-.788],.0097,0xb68c53)
 g.rod([x,y,z-.699],[x,y,z-.79],.012,0x687378)
 for(let k=0;k<3;k++){
  const a=k*TAU/3,b=cos(a),d=sin(a)
  g.quad([x,y,z-.028],[x+b*.023,y+d*.023,z-.04],[x+b*.014,y+d*.014,z-.132],[x,y,z-.15],k===1?0xf26a32:0xf0dcad)
  g.tri([x,y,z-.79],[x+b*.016,y+d*.016,z-.742],[x,y,z-.75],0x454749)
 }
}
function string(count,color=0xf1d4a0){
 const pos=new T.BufferAttribute(new Float32Array(count*3),3)
 const line=new T.Line(new T.BufferGeometry().setAttribute('position',pos),new T.LineBasicMaterial({color,opacity:.88,transparent:true,depthWrite:false}))
 line.frustumCulled=false
 line.update=(i,v)=>{pos.setXYZ(i,v.x,v.y,v.z);pos.needsUpdate=true}
 return line
}
function recurve(){
 const g=new Geo(),group=new T.Group()
 for(let d of [-1,1]){
  const pts=[[0,0,0],[0,.187*d,-.034],[0,.37*d,.012],[0,.56*d,.114],[0,.68*d,.119],[0,.769*d,.081]]
  curve(g,pts,.044,0x714028,24,.69)
  curve(g,pts.map(([x,y,z])=>[x,y,z-.0095]),.026,0xdfac58,24,.63)
  curve(g,pts.map(([x,y,z])=>[x,y,z+.0085]),.021,0x362d27,24,.63)
  for(let i=0;i<3;i++)g.box(0,d*(.134+i*.012),-.027,.047,.007,.047,i===0?0xd69d37:0x171e24)
 }
 for(let i=0;i<19;i++)g.box(0,-.112+i*.009,-.008,.044,.0081,.049,i%5?0x2d201c:0x9d542c)
 const arrow=new Geo();shafts(arrow)
 const line=string(3),shaft=arrow.mesh()
 group.add(g.mesh(),line,shaft)
 return {group,line,shaft}
}
function fishing(){
 const g=new Geo()
 curve(g,[[0,0,.39],[0,0,-.2],[0,.033,-.95],[0,.036,-1.83],[0,-.061,-2.61]],.032,0x222c30,28,.82)
 for(let i=0;i<16;i++)g.box(0,0,.378-i*.033,.04,.042,.032,i%4===0?0x4d3326:0xcd9d62)
 for(let z of [.387,-.176,-.211,-.51,-.537,-1.152,-1.173,-1.67,-1.69,-2.09,-2.48,-2.55]){
  let h=z<-2.28?-.052:z<-.8?.029:0
  g.box(0,h,z,z<-1?.015:.028,z<-1?.015:.028,.024,0xe7a841)
  g.box(0,h-.018,z,.008,.035,.008,0x161b1e)
 }
 g.post(0,-.146,.021,.024,.134,0x1d292e)
 lathe(g,0,-.097,.018,[[.054,0],[.065,.011],[.069,.025,0xad6829],[.049,.029],[.049,.065,0xa9aca2],[.059,.069],[.05,.08],[0,.08]],0x283339,16)
 g.rod([0,-.096,0],[.107,-.106,-.053],.013,0xbfcad1);g.box(.119,-.106,-.053,.048,.031,.034,0x282222)
 return g.mesh()
}
function float(){
 const g=new Geo()
 lathe(g,0,0,0,[[.01,-.16],[.023,-.072],[.04,-.024],[.044,.041],[.032,.079,0xf04410],[.009,.108,0xf04410],[.009,.176,0x111315],[.007,.23,0xff7f15]],0xe9e6cd,12)
 const group=new T.Group();group.add(g.mesh())
 const light=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:0xff6c15,transparent:true,opacity:.85,depthWrite:false}))
 light.position.y=.17;light.scale.set(.45,.45,.45);group.add(light)
 const ripple=new T.Mesh(new T.RingGeometry(.977,1,40),new T.MeshBasicMaterial({color:0xb4ddda,side:T.DoubleSide,transparent:true,depthWrite:false,opacity:.58}))
 ripple.rotation.x=-Math.PI/2;group.add(ripple)
 return {group,ripple}
}
function stove(){
 const group=new T.Group(),pan=new Geo(),wood=new Geo(),food=new Geo(),glow=new T.Group(),steam=new T.Group(),rng=rand(946)
 for(let i=0;i<13;i++){
  const a=i*TAU/13
  pebble(wood,.386*cos(a),.071,.386*sin(a),.092+rng()*.048,.078+rng()*.069,.074+rng()*.024,[0x5a5350,0x443f3c,0x82786d,0x72685d][i%4],9,6,-a)
 }
 for(let i=0;i<7;i++){
  const a=i*TAU/7,x=sin(a),z=cos(a)
  wood.rod([.287*x,.061,.287*z],[-.091*x,.168,-.091*z],.084,i%2?0x583520:0x2e241e)
  for(let k of [-1,1])wood.rod([.284*x+.026*k*z,.085,.284*z-.026*k*x],[.102*x+.026*k*z,.133,.102*z-.026*k*x],.019,0x251c18)
 }
 for(let n=0;n<3;n++){
  const a=n*TAU/3
  wood.rod([sin(a)*.27,.01,cos(a)*.27],[sin(a)*.194,.278,cos(a)*.194],.023,0x30302f)
 }
 const iron=0x212529,edge=0x716e63
 lathe(pan,0,.251,0,[[0,0],[.145,0],[.199,.022],[.23,.093],[.246,.193],[.247,.213,edge],[.238,.22,edge],[.231,.215],[.22,.159],[0,.159]],iron,42)
 for(let k of [-1,1]){
  curve(pan,[[.215*k,.414,-.081],[.312*k,.439,-.087],[.31*k,.44,.073],[.221*k,.414,.071]],.018,0x3d3930)
  pan.box(.244*k,.398,0,.03,.049,.063,0x353633)
  for(let s of [-1,1])pebble(pan,k*.229,.428,s*.054,.011,.011,.01,edge)
 }
 let handle=Array.from({length:13},(_,i)=>{const a=i*Math.PI/12;return [.26*cos(a),.398+.293*sin(a),-.081*sin(a)]})
 curve(pan,handle,.009,0x393631,26)
 pan.rod([-.076,.687,-.081],[.076,.687,-.081],.021,0x7a4f2d)
 lathe(food,0,.431,0,[[0,0],[.228,0],[.229,.011],[0,.011]],0xc97a2c,38)
 for(let i=0;i<48;i++){
  const a=rng()*TAU,r=Math.sqrt(rng())*.189
  pebble(food,sin(a)*r,.442+rng()*.004,cos(a)*r,.009+rng()*.021,.005+rng()*.014,.016+rng()*.016,[0x98412c,0xe9ae5e,0x4b6729,0xe2c699,0x8b4a1b][i%5],7,4,a)
 }
 const emberMat=new T.MeshBasicMaterial({color:0xf55f19}),core=new T.MeshBasicMaterial({color:0xffce59})
 const geometry=new T.IcosahedronGeometry(1,1)
 for(let i=0;i<28;i++){
  const q=new T.Mesh(geometry,i%3?emberMat:core),a=i*TAU/27,r=.095+rng()*.135
  q.position.set(sin(a)*r,.15,cos(a)*r);glow.add(q)
 }
 const halo=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:0xfe7823,transparent:true,opacity:.86,blending:T.AdditiveBlending,depthWrite:false}))
 halo.scale.setScalar(1.59);halo.position.y=.176
 for(let i=0;i<11;i++){
  const q=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:0xfff5dd,transparent:true,opacity:.3,depthWrite:false}))
  steam.add(q)
 }
 const light=new T.PointLight(0xff853b,1.2,3.4,2)
 light.position.set(0,.295,.169)
 group.add(wood.mesh(),pan.mesh(),food.mesh(),glow,halo,steam,shadow(1.32,1.32))
 const animate=(time,cooking)=>{
  light.visible=halo.visible=glow.visible=cooking
  if(cooking){
   if(!light.parent)group.add(light)
   light.intensity=1+.28*sin(time*19)+.11*sin(time*39.2)
   glow.children.forEach((q,i)=>{
    q.scale.set(.029+.016*sin(i+time*12),.077+.051*sin(i*14+time*12.67),.041)
    q.rotation.z=.24*sin(time*19+i)
   })
  }else if(light.parent)group.remove(light)
  steam.children.forEach((q,i)=>{
   const k=(time*.794+i*.093)%1
   q.material.opacity=(cooking?.43:.17)*sin(k*Math.PI);q.scale.setScalar(.15+k*.43)
   q.position.set(.113*sin(i*31+time)+k*k*.19,.454+k*.76,.128*cos(i*23+time*.778))
  })
 }
 return {group,animate}
}
function pickable(id){
 const rng=rand(823+id*643),g=new Geo(),group=new T.Group()
 if(id===9){
  for(let i=0;i<6;i++){
   const x=(i%3-1)*.111,y=.077+Math.floor(i/3)*.107,k=rng()-.5
   for(let j=0;j<12;j++){
    const bark=(m,z=0,r=1)=>[x+z*k*.21+.058*r*sin(m*TAU/12),y+.055*r*cos(m*TAU/12),-.32+.075*k+z*(.64-.075*k)]
    g.quad(bark(j),bark(j,1),bark(j+1,1),bark(j+1),[0x71462c,0x705139,0x523729,0x463020][(i+j*j)%4])
    for(let t of [0,1]){
     g.quad(bark(j,t),bark(j,t,.84),bark(j+1,t,.84),bark(j+1,t),0x483126)
     g.tri(bark(j,t,.84),bark(j+1,t,.84),bark(0,t,0),0xc88a54)
    }
   }
   if(i>3)g.rod([x,y,.075],[x+.164*k,y+.134,.125],.027,0x68452e)
  }
 }else if(id===2){
  for(let j=0;j<9;j++){
   const a=rng()*TAU,r=rng()*.271,x=sin(a)*r,z=cos(a)*r,h=rng()*.149+.087
   lathe(g,x,0,z,[[.038,0],[.041,h*.43],[.019,h*.88],[.087,h],[.083,h+.023,0x974c1e],[.039,h+.059,0xac6228],[0,h+.06,0xcc7232]],0xebbf82,9)
  }
 }else if(id===3||id===7){
  const berry=id===3
  for(let i=0;i<(berry?15:9);i++){
   const a=i*2.49,r=.058+.31*rng(),u=sin(a),w=cos(a),h=(.72-r*.817+rng()*.116)*(berry?1.04:.67)
   g.rod([.034*u,0,.034*w],[u*r,h,w*r],.015,berry?0x4a3827:0x668242)
   for(let k=0;k<7;k++){
    const f=.38+.1*k,x=u*r*f,y=h*f,z=w*r*f,b=a+sin(k*9)*1.99,dx=.095*sin(b),dz=.095*cos(b)
    g.quad([x,y,z],[x+.57*dx+.34*dz,y+.062,z+.57*dz-.34*dx],[x+dx*1.51,y+.079,z+dz*1.51],[x+.57*dx-.34*dz,y+.061,z+.57*dz+.34*dx],(berry?[0x5c7a26,0x8b983b,0x465c22]:[0x4c9a4c,0x6eb75a,0x558b44])[k%3])
    if(berry&&k>=4)pebble(g,x+dx*.43,y+.02,z+dz*.45,.031,.031,.031,i%3?0xbc2e26:0x7a1527,7,5)
    if(!berry&&k===6)for(let d=0;d<5;d++)pebble(g,x,y+.017*d,z,.024,.021,.019,0xc4a8d8,6,4)
   }
  }
 }else if(id===11){
  const shaft=new Geo();shafts(shaft)
  const arrow=shaft.mesh();arrow.rotation.x=-.22;arrow.position.set(0,.154,.393);group.add(arrow)
 }else{
  // Rolled hides or the traveller's tied parcel, visible after leaving the area.
  for(let k of [-1,1])pebble(g,.133*k,.118,0,.147,.133,.329,k===1?0x955f34:0x604029,13,8)
  for(let z of [-.172,.172]){
   curve(g,[[-.24,.048,z],[-.231,.21,z],[0,.242,z],[.226,.21,z],[.24,.048,z]],.027,0xceb282)
  }
  g.box(0,.233,.018,.325,.118,.279,0x72381d)
  g.box(0,.296,.018,.033,.011,.283,0xe2bc76)
 }
 if(g.pos.length)group.add(g.mesh())
 group.add(shadow(id===11?.31:.82,.89));return group
}

export function fieldProps(hiker){
 const root=new T.Group(),rig=new T.Group(),bow=recurve(),rod=fishing(),bob=float(),line=string(23,0xd6eadc),pot=stove()
 const arrowGeo=new Geo();shafts(arrowGeo,[0,0,.78]);const projectile=arrowGeo.mesh()
 const pools=new Map(),cursor=new Map(),from=V(),to=V()
 rig.add(bow.group,rod);root.add(rig,pot.group,projectile,bob.group,line);root.visible=false;scene.add(root)
 function station(q,time){
  pot.group.visible=!!q
  if(q){
   pot.group.position.set(q.x,altitude(q.x,q.s)+.008,-q.s)
   pot.animate(time,time<q.done)
  }
 }
 function spread(all){
  cursor.clear()
  for(const list of pools.values())for(const g of list)g.visible=false
  for(const q of all){
   const id=q.sprite,n=cursor.get(id)||0
   if(!pools.has(id))pools.set(id,[])
   const list=pools.get(id)
   if(!list[n]){list[n]=pickable(id);root.add(list[n])}
   const obj=list[n]
   obj.visible=true;obj.position.set(q.x,altitude(q.x,q.s),-q.s);obj.rotation.y=q.turn??q.x*1.96
   obj.scale.setScalar(q.size||1);cursor.set(id,n+1)
  }
 }
 function pose(f,st,tool,flight,aim,draw,recoil,cast,time,active){
  const archery=tool===1
  rig.visible=active&&!!tool
  line.visible=bob.group.visible=!!cast
  projectile.visible=flight?.kind==='bow'
  if(projectile.visible){
   projectile.position.set(flight.x,flight.y,-flight.s)
   projectile.rotation.set(Math.atan2(flight.vy,flight.v),-flight.yaw,0,'YXZ')
  }
  if(!rig.visible)return
  bow.group.visible=archery;rod.visible=!archery
  rig.position.set(f.x,f.y,-f.s)
  rig.rotation.y=-st.walkView
  const j=hiker.joints
  const brace=st.first?.068:0,crouch=f.bend*.34
  const poseY=(archery?1.456:1.12)-crouch+sin(time*2)*.007
  const side=archery?-.1:.19,base=archery?-.553:-.421
  const pull=archery?.081+draw*.509:0
  const lift=archery?clamp(aim,-.64,.63):.42+recoil*.48-.15*+(!!cast)
  const prop=archery?bow.group:rod
  prop.position.set(side,poseY-brace,base)
  prop.rotation.set(lift,0,archery?-.17:.025,'YXZ')
  const strum=.016*recoil*sin(91*time)
  if(archery){
   bow.line.update(0,vec(0,.764,.084));bow.line.update(1,vec(strum,.037,pull));bow.line.update(2,vec(0,-.764,.084))
   bow.shaft.visible=draw>.05;bow.shaft.position.set(strum,.037,pull)
  }
  if(cast){
   const rip=bob.ripple
   bob.group.position.set(cast.x,cast.y+(cast.bite?-.072+.072*sin(time*25):.021*sin(time*4)), -cast.s)
   rip.visible=cast.water; rip.position.y=cast.y+.021-bob.group.position.y;rip.scale.setScalar(.096+((time*(cast.bite?2.6:.97))%1)*.55)
   from.set(0,-.061,-2.61);rod.localToWorld(from)
   for(let i=0;i<23;i++){
    let u=i/22
    to.copy(from).lerp(bob.group.position,u);to.y-=u*(1-u)*(cast.water?.48:.81)
    line.update(i,to)
   }
  }
  j.chest.rotation.y=archery?-.68*draw:.114
  j.head.rotation.y=archery?.62*draw:-.104
  j.head.rotation.x=.065-lift*(archery?.72:.34)
  const upper=hiker.man
  function hand(side,target,pole,k){
   prop.localToWorld(target);upper.worldToLocal(target)
   arm(hiker,side,target,pole,k)
  }
  if(archery){
   hand('l',vec(0,-.045,0),vec(-.71,-.9,.13),.87)
   hand('r',vec(.044,.046,pull-.017),vec(.91,.065,.75),.71)
  }else{
   hand('r',vec(0,0,.133),vec(.61,-.83,.37),.88)
   hand('l',vec(-.056,-.072,-.011+.028*sin(time*4)),vec(-.68,-.9,.42),.69)
  }
 }
 return {root,pose,spread,station,pot,bow,rod,bob,projectile}
}
