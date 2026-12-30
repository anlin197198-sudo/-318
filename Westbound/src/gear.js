import * as T from 'three'
import {V,scene,shadow} from './scene'
import {kit,material} from './car'
import {sin,cos,PI,TAU} from './route'

const ink=material(0x1b2225,.48,.27),rubber=material(0x16191c,.84,.06),steel=material(0xaeb8bc,.31,.67,.8)
const accent=material(0xf3ab40,.45,.36),red=material(0xe95027,.36,.17),linen=material(0xffeabf,.71)
const enamel=material(0x1a9d9b,.31,.43,.64),gold=material(0xde9341,.24,.49)
const H=PI/2
function group(parent,x=0,y=0,z=0){
 const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g
}
export const wheelR=.367,base=.577,crank=.169
function hoop(k,x,y,z,r,t,m,n=54){
 k.geom(new T.TorusGeometry(r,t,8,n),m,x,y,z,0,H,0)
}
function bikeWheel(parent){
 const hub=group(parent),k=kit(hub)
 hoop(k,0,0,0,.331,.033,rubber,64)
 hoop(k,0,0,0,.3,.014,ink)
 for(let d of [-1,1]){
  hoop(k,d*.027,0,0,.321,.0033,gold)
  k.cyl(d*.039,0,0,.038,.008,steel,0,0,H,16)
  for(let j=0;j<18;j++){
   const q=(j+d*.23)*TAU/18
   k.bar([d*.032,.024*sin(q+d*.32),.024*cos(q+d*.32)],[d*.002,.298*sin(q),.298*cos(q)],.00168,steel)
  }
  for(let j=0;j<44;j++){
   const q=TAU*(j+(d>0?.5:0))/44
   k.box(d*.014,.358*cos(q),.358*sin(q),.034,.015,.027,rubber,0,q,d*.3,0)
  }
 }
 k.cyl(0,0,0,.021,.148,ink,0,0,H)
 hoop(k,-.057,0,0,.083,.007,steel,32)
 hoop(k,-.059,0,0,.093,.003,steel,32)
 for(let j=0;j<7;j++){
  const a=TAU*j/7
  k.bar([-.06,.028*cos(a),.028*sin(a)],[-.06,.082*cos(a+.47),.082*sin(a+.47)],.0041,steel)
 }
 k.box(-.06,.066,.066,.022,.04,.052,red,.006)
 k.bake();return hub
}
function mountainBike(){
 const root=group(scene),rig=group(root)
 root.visible=false;root.name='山风 · Trail bike'
 const k=kit(rig),C=[0,.338,.034],stem=[0,.789,-.418],seat=[0,.832,.157]
 k.bar(C,[0,.94,.181],.027,ink)
 k.bar(C,seat,.0332,enamel);k.bar(stem,seat,.029,enamel)
 k.bar([0,.708,-.446],C,.045,enamel);k.bar([0,.708,-.446],[0,.877,-.387],.037,ink)
 k.bar([0,.793,-.412],[0,.984,-.376],.021,steel)
 k.bar([0,.67,-.395],[0,.575,-.273],.047,accent)
 k.bar([0,.507,-.149],[0,.65,-.201],.036,linen)
 k.bar([0,.65,-.201],[0,.688,-.214],.022,ink)
 k.cyl(...C,.058,.163,ink,0,0,H)
 for(const d of [-1,1]){
  const hub=[.076*d,wheelR,base]
  k.bar(hub,[.057*d,.352,.025],.021,enamel)
  k.bar(hub,[.021*d,.775,.144],.016,enamel)
  k.bar([.042*d,.923,.201],[.017*d,.898,.147],.007,steel)
 }
 k.bar([0,.604,.108],[0,.734,-.076],.021,ink)
 k.bar([0,.624,.083],[0,.713,-.052],.024,red)
 k.box(0,.958,.191,.172,.062,.222,rubber,.029,-.031)
 k.box(0,.956,.073,.088,.049,.132,ink,.02)
 k.box(0,.916,.264,.09,.032,.04,red,.009)
 for(let i=0;i<6;i++)k.cyl(.046+i*.007,.367,.577,.074-.007*i,.006,steel,0,0,H,22)
 for(let d of [-1,1])k.bar([.088,.367+d*.052,.576],[.088,.338+d*.095,.033],.0053,ink)
 k.bar([.074,.368,.574],[.082,.294,.512],.012,ink)
 k.bake()
 const rear=bikeWheel(rig);rear.position.set(0,wheelR,base)
 const fork=group(rig,0,.785,-.431),w=kit(fork)
 const front=bikeWheel(fork);front.position.set(0,wheelR-.785,-base+.431)
 const grips=[]
 for(const d of [-1,1]){
  w.bar([d*.076,-.418,-.146],[d*.077,-.187,-.074],.021,ink)
  w.bar([d*.077,-.188,-.074],[d*.07,-.068,-.012],.016,gold)
  w.bar([d*.069,-.07,-.013],[0,-.067,-.011],.02,ink)
  w.bar([0,.22,-.039],[d*.181,.262,-.033],.015,ink)
  w.bar([d*.18,.262,-.033],[d*.351,.274,.001],.019,rubber)
  w.bar([d*.215,.26,-.035],[d*.331,.226,-.1],.007,steel)
  w.box(d*.215,.256,-.035,.026,.043,.064,ink,.006)
  w.cyl(d*.35,.274,0,.022,.011,accent,0,0,H,12)
  const curve=new T.CatmullRomCurve3([V(d*.214,.245,-.04),V(d*.107,.161,-.138),V(-d*.049,.047,-.134),V(-d*.067,-.108,-.042)])
  w.geom(new T.TubeGeometry(curve,15,.004,5,false),ink,0,0,0)
  grips.push(group(fork,d*.286,.266,-.014))
 }
 w.bar([0,.088,.023],[0,.212,.057],.018,ink)
 w.bar([0,.212,.057],[0,.22,-.04],.022,ink)
 w.box(0,.255,-.049,.082,.056,.102,steel,.011,-.28)
 w.box(0,.28,-.039,.069,.022,.087,ink,.007,-.28)
 w.box(0,.19,-.087,.098,.068,.087,ink,.012)
 w.box(0,.19,-.136,.071,.041,.018,new T.MeshBasicMaterial({color:0xffefc7}),.006)
 w.bake()
 const drive=group(rig,...C),z=kit(drive),pedals=[]
 hoop(z,.086,0,0,.088,.011,ink,32)
 for(let j=0;j<6;j++)z.bar([.086,0,0],[.086,.084*sin(j*TAU/6),.084*cos(j*TAU/6)],.0093,steel)
 for(const d of [-1,1]){
  z.bar([d*.092,0,0],[d*.103,crank*d,0],.015,ink)
  const platform=group(drive,d*.148,d*crank,0)
  const e=kit(platform);e.box(0,0,0,.101,.025,.088,ink,.005)
  e.box(0,0,.046,.069,.017,.012,accent)
  e.bake();pedals.push(platform)
 }
 z.bake()
 const shade=shadow(1.222,2.38,.016);root.add(shade)
 return {root,rig,drive,front,rear,fork,pedals,grips,shade}
}
function wing(){
 const root=group(scene),pilot=group(root),sail=group(root,0,5.72,0)
 root.name='浮风 · Powered paraglider';root.visible=false
 const k=kit(pilot)
 // Propeller guard, engine frame, webbing, seat and fuel cell.
 for(let d of [-1,1]){
  k.geom(new T.TorusGeometry(.617,.014,8,64),ink,0,1.106,.504+d*.062)
  k.bar([d*.212,.858,.072],[d*.156,1.499,.224],.016,ink)
  k.bar([d*.169,1.444,.203],[d*.193,.983,.423],.013,steel)
  k.bar([d*.163,.897,-.198],[d*.224,1.266,.072],.015,ink)
 }
 k.geom(new T.TorusGeometry(.602,.006,6,60),accent,0,1.106,.569)
 for(let i=0;i<18;i++){
  const a=i*TAU/18,x=.612*sin(a),y=1.106+.612*cos(a)
  k.bar([x,y,.447],[x,y,.569],.007,ink)
  k.bar([0,1.106,.419],[x,y,.44],i%3===0?.008:.002,steel)
 }
 k.box(0,1.162,.305,.37,.421,.225,ink,.04)
 k.box(0,.851,.323,.346,.211,.196,linen,.034)
 for(let i=0;i<7;i++)k.box(0,1.034+i*.047,.334,.415,.026,.194,i%2?steel:rubber,.009)
 k.box(0,.791,-.005,.484,.097,.497,rubber,.035)
 k.box(0,.768,-.003,.438,.032,.451,enamel,.015)
 k.cyl(0,1.106,.498,.066,.122,steel,H)
 k.bake()
 const motor=group(pilot,0,1.106,.501),m=kit(motor)
 for(let d of [-1,1]){
  m.box(0,.301*d,0,.081,.53,.027,rubber,.011,0,d*.171)
  m.box(0,.549*d,0,.078,.052,.027,accent,.011)
 }
 m.bake()
 const blades=new T.Mesh(new T.CircleGeometry(.568,48),new T.MeshBasicMaterial({color:0xb8a384,opacity:.093,transparent:true,depthWrite:false,side:T.DoubleSide}))
 blades.position.set(0,1.106,.504);pilot.add(blades)
 const pos=[],uv=[],idx=[],colors=[],cellCount=36,steps=15
 // A double-skin arc with a thicker leading edge. Panels follow the chord
 // rather than being painted on a flat plane.
 const fabric=[0xf5a638,0xf15b24,0x174750,0xf5efdc,0x2c8584,0xc94122].map(q=>new T.Color(q))
 function wingSection(u,v,top=true){
  const a=Math.abs(u),chord=2.79-.58*u*u
  const puff=Math.pow(Math.abs(sin((u+1)*cellCount*.5*PI)),.527)*.069
  const section=Math.sqrt(max0(v))*(1-v)
  return V(u*5.272,(top?.85:-.18)*section+(top?1:-1)*puff*sin(PI*v)-a*a*1.51-a**6*.73-.36*v,.61*u*u+(v-.48)*chord)
 }
 const max0=t=>Math.max(0,t)
 for(let i=0;i<cellCount;i++)for(let side=0;side<2;side++){
  for(let l=0;l<4;l++)for(let j=0;j<steps;j++){
   const u=(i+l/4)/cellCount*2-1,r=(i+(l+1)/4)/cellCount*2-1,a=Math.abs(u),v=j/steps,q=(j+1)/steps
   const center=(Math.abs((i+.5)/cellCount*2-1))
   const ink=center>.93?2:center>.877?3:center>.745?4:v<.061?5:v<.143?1:v<.23?0:v<.34+.35*center?0:v<.544+.33*center?1:v<.592+.33*center?3:v<.93?2:4
   const c=fabric[ink],base=pos.length/3
   for(const [x,y] of [[u,v],[r,v],[r,q],[u,q]]){
    const p=wingSection(x,y,!side),shade=.981+(i%2?.018:-.023)-(side?.087:0)
    pos.push(...p.toArray());uv.push((x+1)*.5,y);colors.push(c.r*shade,c.g*shade,c.b*shade)
   }
   if(side)idx.push(base,base+1,base+2,base,base+2,base+3)
   else idx.push(base,base+3,base+2,base,base+2,base+1)
  }
 }
 const canvas=new T.BufferGeometry()
 for(const [name,values,n] of [['position',pos,3],['color',colors,3],['uv',uv,2]])canvas.setAttribute(name,new T.Float32BufferAttribute(values,n))
 canvas.setIndex(idx);canvas.computeVertexNormals()
 const nylon=new T.MeshStandardMaterial({vertexColors:true,roughness:.84,side:T.DoubleSide,metalness:0})
 nylon.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 cloth;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloth=uv;')
  shader.fragmentShader='varying vec2 cloth;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float rib=abs(sin(cloth.x*113.09734));
   float grid=abs(sin(cloth.y*264.));
   diffuseColor.rgb*=(.81+.189*sqrt(rib))*(1.-.06*(1.-smoothstep(.0,.26,grid)));
   diffuseColor.rgb*=.943+.057*smoothstep(0.,.165,rib);`)
 }
 const canopy=new T.Mesh(canvas,nylon);canopy.castShadow=true;canopy.receiveShadow=true;sail.add(canopy)
 // Dyneema lines split from the two risers into chord-wise fans.
 const ends=[]
 for(let d of [-1,1])for(let lane of [.219,.697])for(let j=0;j<12;j++){
  ends.push({start:V(d*.304,1.421,-.034),end:wingSection((.04+j*.086)*d,lane,false),d,j})
 }
 const g=new T.BufferGeometry(),cords=new Float32Array(ends.length*6)
 g.setAttribute('position',new T.BufferAttribute(cords,3))
 const lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0x30302c,transparent:true,opacity:.71,depthWrite:false}))
 lines.frustumCulled=false;root.add(lines)
 const shade=shadow(1.42,1.669,.021);scene.add(shade)
 return {root,pilot,motor,sail,shade,canopy,updateLines(){
  sail.updateMatrix()
  const tmp=V()
  ends.forEach(({start,end},i)=>{start.toArray(cords,6*i);tmp.copy(end).applyMatrix4(sail.matrix).toArray(cords,6*i+3)})
  g.attributes.position.needsUpdate=true
 }}
}
let headgear
export function helmet(h,enabled){
 if(!headgear&&!enabled)return
 if(!headgear){
  headgear=group(h.joints.head)
  const k=kit(headgear)
  const dome=new T.SphereGeometry(1,32,18,0,TAU,0,1.59)
  dome.scale(.112,.122,.141);k.geom(dome,ink,0,.146,-.005)
  const shell=new T.SphereGeometry(1,32,14,0,TAU,0,1.524)
  shell.scale(.114,.123,.144);k.geom(shell,linen,0,.145,-.006)
  for(let d of [-1,1]){
   for(let i=0;i<4;i++)k.box(d*(.036+.014*i),.265-i*.008,-.019+.063*(i%2),.02,.009,.08,ink,.004,.075,0,-d*.46)
   k.bar([d*.094,.148,-.044],[d*.061,.032,-.067],.0035,ink)
   k.bar([d*.106,.153,.03],[d*.061,.032,-.067],.0035,ink)
  }
  k.box(0,.176,.132,.088,.031,.019,red,.007);k.bake()
 }
 headgear.visible=!!enabled;h.costume.helmet(!!enabled)
}
let bike,glider
export function gear(which,h){
 if(which==='bike'&&!bike)bike=mountainBike()
 if(which==='wing'&&!glider)glider=wing()
 if(bike)bike.root.visible=which==='bike'
 if(glider){glider.root.visible=which==='wing';glider.shade.visible=which==='wing'}
 helmet(h,which)
 return which==='bike'?bike:which==='wing'?glider:null
}
