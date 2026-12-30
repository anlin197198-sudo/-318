// A separate cockpit pass on the existing WebGL renderer. The wheel is solid
// geometry; its local Z angle is shared with the physical wheel in the cabin.
import * as T from 'three'
import {renderer} from './scene'
import {hands} from './grips'
import {material,kit} from './car'
import {PI,TAU,sin,cos,abs,min,clamp,rand} from './route'
import {actualSpeed,tachLimit,selector} from './handling'

const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
const overlay=new T.Scene(),eye=new T.OrthographicCamera(-4,4,3.7,-.3,.1,20)
eye.position.z=6
const light=new T.DirectionalLight(0xfff3de,2.1),sky=new T.HemisphereLight(0xeaf5ff,0x9f9378,1.49)
light.position.set(-3,5,2.4)
const bounce=new T.DirectionalLight(0xbad9ff,1.28);bounce.position.set(3,1,-1)
overlay.add(light,sky,bounce)
function hideTexture(){
 const r=rand(84247),c=canvas(512,256),g=c.getContext('2d')
 const img=g.createImageData(512,256)
 for(let i=0;i<img.data.length;i+=4){
  const n=117+r()*76
  img.data.set([n,n,n,255],i)
 }
 g.putImageData(img,0,0)
 for(let y=0;y<=256;y+=16)for(let x=0;x<=512;x+=16){
  const v=x+y/16%2*8
  g.fillStyle='#d6d6d6';g.beginPath();g.arc(v,y+.82,2.65,0,TAU);g.fill()
  g.fillStyle='#191919';g.beginPath();g.arc(v,y,2.25,0,TAU);g.fill()
 }
 const bump=new T.CanvasTexture(c);bump.wrapS=bump.wrapT=T.RepeatWrapping
 bump.repeat.set(5,1);bump.anisotropy=4
 return bump
}

function cluster(c,sport,k){
 const w=lcd.width,h=lcd.height,g=lcd.getContext('2d')
 const velocity=Math.round(actualSpeed(c)*3.6),rpm=Math.round(c.rpm/20)*20
 const gear=selector(c),level=[c.absActive>.21,c.handLock>.12,c.esc>.1,c.lamps]
 const key=[velocity,rpm,gear,sport,...level].join()
 if(stamp===key)return
 stamp=key
 g.clearRect(0,0,w,h);g.drawImage(cached,0,0)
 g.save();g.translate(w*.5,h);g.scale(k,k)
 g.textAlign='center';g.textBaseline='middle'
 const text=(s,x,y,r,color='#f8f7ee',weight=600)=>{
  g.font=weight+' '+r+'px Bahnschrift,Arial,sans-serif';g.fillStyle=color;g.fillText(s,x,y)
 }
 const arc=(x,y,r,a,b,ink,width)=>{
  g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=ink;g.lineWidth=width;g.stroke()
 }
 const tick=(x,y,r1,r2,a,w,color)=>{
  g.beginPath();g.moveTo(x+r1*cos(a),y+r1*sin(a));g.lineTo(x+r2*cos(a),y+r2*sin(a))
  g.lineWidth=w;g.strokeStyle=color;g.stroke()
 }
 for(const d of [-1,1]){
  const x=d*.477,y=-.579,r=.286,a=.792*PI,b=1.416*PI
  const accel=d===1,full=accel?8:sport?260:220,value=clamp((accel?rpm/1000:velocity)/full)
  const hue=accel?'#ffae56':'#9ee9f7'
  arc(x,y,r+.016,a-.03,a+b+.03,'#394854',.014)
  arc(x,y,r,a,a+b,'#1b3440',.018)
  arc(x,y,r,a,a+value*b,hue,.018)
  if(accel)arc(x,y,r+.001,a+tachLimit(sport)/8000*b,a+b,'#eb4234',.023)
  const N=accel?32:full/5
  for(let i=0;i<=N;i++){
   const phi=a+i/N*b
   tick(x,y,r*(i%4?.861:.753),r*.927,phi,i%4?.005:.01,i%4?'#95a7ae':'#f8fafc')
   if(i%8===0||!i)text(Math.round(i/N*full),x+r*.606*cos(phi),y+r*.606*sin(phi),.052)
  }
  tick(x,y,-.04,.245,a+b*value,.013,'#ff6038')
  arc(x,y,.022,0,TAU,'#5a6468',.026)
  text(accel?'× 1000':'km/h',x,y+.111,.047,'#bacbd2')
 }
 text(velocity,0,-.786,.213)
 text('KM/H',0,-.646,.054,'#bed3dd')
 text(gear,0,-.525,.116,'#ffb557')
 const flags=['ABS','BRAKE','ESC','◉']
 level.forEach((active,i)=>{if(active)text(flags[i],(i-1.5)*.205,-.96,.052,i===1?'#ff6841':i===3?'#69eba7':'#ffc56c')})
 g.restore();texture.needsUpdate=true
}
export function driverView(c,sport,vw=innerWidth,vh=innerHeight,showHands=false){
 if(!wheel){
  wheel=steeringWheel()
  lcd=canvas(1280,260);texture=new T.CanvasTexture(lcd)
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter
  binnacle=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,alphaTest:.1,transparent:false,depthWrite:true,depthTest:true}))
  binnacle.renderOrder=-1;overlay.add(binnacle)
 }
 const scale=min(1.45,devicePixelRatio,2160/vw)
 const w=Math.floor(vw*scale),k=min(vw*.34,Math.max(vw*.221,vh*.21),vh*.256)*scale,h=Math.ceil(1.146*k)
 const id=w+'/'+h+'/'+vh+'/'+scale+'/'+document.documentElement.style.getPropertyValue('--paint')
 if(id!==dim){
  dim=id;stamp='';lcd.width=w;lcd.height=h
  cached=staticPanel(w,h,k)
  texture.dispose()
  const width=w/k
  eye.left=-width*.5;eye.right=width*.5;eye.bottom=-.326;eye.top=eye.bottom+vh*scale/k
  eye.updateProjectionMatrix()
  binnacle.scale.set(width,h/k,1);binnacle.position.set(0,eye.bottom+h/k*.5,-1)
 }
 cluster(c,sport,k)
 wheel.rotation.z=-c.handAngle
 if(showHands&&!grasp)grasp=hands(wheel.parent,hideTexture())
 if(grasp)grasp(c,showHands)
 // Draw the transparent instrument surface behind the opaque foreground rim.
 const save=renderer.autoClear
 renderer.autoClear=false;renderer.clearDepth()
 renderer.render(overlay,eye)
 renderer.autoClear=save
}
function steeringWheel(){
 const column=new T.Group(),wheel=new T.Group(),k=kit(wheel)
 const hide=material(0x282b30,.69,.04,.13),grip=material(0x24262a,.79,.02,.118)
 const coal=material(0x111418,.45,.26,.17),hub=material(0x25282b,.72,.06,.093)
 const lip=material(0x63656a,.33,.72,.6),metal=material(0xc6c7c9,.23,.87,.82)
 const thread=material(0xb7784e,.67,.04,.17),orange=material(0xf89125,.45,.04,.51)
 const white=material(0xd1d9e0,.39,.21,.67)
 grip.bumpMap=hideTexture();grip.bumpScale=.0018
 const arc=(radius,thick,a,b,mat,z=0)=>{
  k.geom(new T.TorusGeometry(radius,thick,20,Math.ceil((b-a)*35),b-a),mat,0,0,z,0,0,a)
 }
 arc(1,.097,0,TAU,hide)
 arc(.917,.018,0,TAU,coal,.003)
 for(const a of [0,PI]){
  arc(1,.115,a-.77,a+.735,grip)
  arc(.969,.103,a+.16,a+.445,grip,-.008)
  for(const i of [-.775,.742])arc(1,.113,a+i-.012,a+i+.012,coal)
 }
 arc(1,.101,PI/2-.066,PI/2+.066,orange)
 for(let d of [-1,1]){
  const a=PI/2+d*.08
  arc(1,.1,a-.008,a+.008,thread)
 }
 // Saddle stitches around the inside of the rim.
 for(let i=0;i<188;i++){
  const a=TAU*i/188,b=a+.0185,side=abs(cos(a))>.74
  const q=side?.914:.929,z=side?.079:.069
  k.bar([q*cos(a),q*sin(a),z],[(q+.012)*cos(b),(q+.012)*sin(b),z+.012],.0048,thread)
 }
 function spoke(p,d,z,depth,mat,bevel=.012){
  const shape=new T.Shape(p.map(([x,y])=>new T.Vector2(x*d,y)))
  const mesh=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3})
  k.geom(mesh,mat,0,0,z)
 }
 for(let d of [-1,1]){
  spoke([[.182,.12],[.71,.139],[.914,.228],[.96,.038],[.951,-.18],[.775,-.199],[.505,-.242],[.296,-.36]],d,-.074,.103,coal,.041)
  spoke([[.309,.042],[.764,.096],[.87,.089],[.832,-.067],[.677,-.143],[.436,-.224],[.293,-.323]],d,.037,.023,lip)
  spoke([[.289,.099],[.741,.109],[.786,.063],[.721,-.063],[.481,-.146],[.293,-.187]],d,.075,.023,coal)
  k.bar([d*.45,-.176,.091],[d*.784,-.082,.086],.011,metal)
  k.box(d*.534,.01,.123,.104,.096,.031,lip,.012,0,0,d*.074)
  for(let i=-3;i<=3;i++)k.box(d*.536,.009+i*.011,.142,.089,.004,.005,i===0?metal:coal,.001)
  for(let i of [0,1]){
   const x=d*(i?.659:.407),y=.008+(i?.014:0)
   k.box(x,y,.106,.093,.102,.021,hub,.015)
   k.box(x,y,.12,.036,.006,.004,white,.001)
   if(i)k.box(x,y,.12,.006,.036,.004,white,.001)
  }
  spoke([[.115,-.898],[.141,-.663],[.262,-.384],[.333,-.284],[.373,-.317],[.185,-.885]],d,-.027,.061,lip)
 }
 spoke([[-.16,-.957],[-.145,-.586],[-.3,-.342],[.3,-.342],[.145,-.586],[.16,-.957]],1,-.058,.07,coal,.023)
 k.box(0,-.037,.052,.754,.646,.158,coal,.12)
 k.box(0,-.032,.113,.713,.607,.111,hub,.119)
 k.cyl(0,.006,.169,.143,.025,coal,PI/2)
 arc(.132,.008,0,TAU,metal,.187)
 for(const [p,q] of [[[-.093,-.034],[-.013,.069]],[[-.013,.069],[.063,-.034]],[[-.006,-.031],[.043,.032]],[[.043,.032],[.096,-.034]]]){
  k.bar([...p,.193],[...q,.193],.009,metal)
 }
 k.bar([-.051,-.058,.19],[.048,-.058,.19],.005,orange)
 k.bake()
 column.add(wheel);column.rotation.x=-.355;overlay.add(column)
 return wheel
}

let wheel,grasp,lcd,binnacle,texture,dim,stamp='',cached
function staticPanel(w,h,k){
 const c=canvas(w,h),g=c.getContext('2d')
 g.translate(w*.5,h)
 const linear=(a,b,...cs)=>{
  const out=g.createLinearGradient(0,a,0,b)
  cs.forEach((x,i)=>out.addColorStop(i/(cs.length-1),x))
  return out
 }
 const strip=(x,y,a,b,r,ink)=>{
  g.fillStyle=ink;g.beginPath();g.roundRect(x,y,a,b,r);g.fill()
 }
 const coat='#'+(getComputedStyle(document.documentElement).getPropertyValue('--paint').trim().replace('#','')||'f09239')
 // Windscreen sill, hood edge and cowl. All distances use wheel radii.
 g.scale(k,k)
 const half=w/(2*k)
 g.beginPath();g.moveTo(-half,-.369)
 g.bezierCurveTo(-half*.74,-.91,-half*.55,-.836,0,-.839)
 g.bezierCurveTo(half*.58,-.839,half*.75,-.878,half,-.48)
 g.lineTo(half,0);g.lineTo(-half,0);g.closePath()
 g.fillStyle=linear(-.85,-.59,'#ffffffbe',coat,coat,'#131a23')
 g.fill()
 g.beginPath();g.moveTo(-half,-.471)
 g.quadraticCurveTo(0,-.911,half,-.556)
 g.lineTo(half,0);g.lineTo(-half,0);g.closePath()
 g.fillStyle=linear(-.704,-.12,'#0f1116','#45484b','#1e232a','#15191e','#0b1017')
 g.fill();g.lineWidth=.026;g.strokeStyle='#14191d';g.stroke()
 for(let d of [-1,1]){
  g.save();g.scale(d,1)
  strip(.92,-.284,half,.059,.029,linear(-.284,-.225,'#565a61','#7d8084','#2b2e32','#060a0e'))
  strip(1.2,-.51,.674,.402,.076,'#121518')
  strip(1.21,-.5,.656,.384,.074,linear(-.505,-.111,'#848383','#373a40','#1e2226'))
  strip(1.23,-.481,.616,.347,.056,'#07090d')
  for(let i=0;i<6;i++)strip(1.247,-.443+i*.049,.579,.023,.008,linear(-.443+i*.049,-.42+i*.049,'#3a4349','#0b1117'))
  strip(1.433,-.374,.21,.065,.019,'#14181c');strip(1.446,-.358,.186,.016,.008,'#858993')
  g.restore()
 }
 g.shadowColor='#081018aa';g.shadowBlur=.073*k
 strip(-1.096,-1.088,2.192,1.421,.37,linear(-1.08,-.776,'#484d55','#202933','#0c1217','#070e15'))
 g.shadowBlur=0
 strip(-1.008,-1.008,2.016,1.17,.317,linear(-1,-.153,'#0b1017','#12202a','#080f15','#060b0e'))
 return c
}
