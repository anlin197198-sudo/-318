import * as T from 'three'
import {panels as damagePanels} from './bodywork'
import {ackermann} from './handling'
import {buildCabin} from './cabin'
import {blenderModel} from './models'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {V,col,shadow,haloTex,scene} from './scene'
import {PI,TAU,sin,cos,paints,lerp} from './route'
import {write} from './buildings'
import {boardTexture,plaque,Geo} from './geo'
const H=PI/2
// Small environmental reflection map, independent of network services.
const ec=document.createElement('canvas');ec.width=512;ec.height=256
const e=ec.getContext('2d'),grad=e.createLinearGradient(0,0,0,256)
for(const [k,c] of [[0,'#2366a1'],[.27,'#94c2e8'],[.423,'#fff3cf'],[.49,'#bfc4c5'],[.5,'#73766d'],[.6,'#837969'],[1,'#282323']])grad.addColorStop(k,c)
e.fillStyle=grad;e.fillRect(0,0,512,256);e.fillStyle='#384244'
e.beginPath();for(let i=0;i<=512;i++)e.lineTo(i,114+6*sin(i*.089)+4*sin(i*.31)+sin(i*1.7)*2.5);e.lineTo(512,136);e.lineTo(0,136);e.fill()
e.fillStyle='#ffedd3';e.fillRect(211,73,24,28)
const environment=new T.CanvasTexture(ec);environment.colorSpace=T.SRGBColorSpace;environment.mapping=T.EquirectangularReflectionMapping
export function material(color,roughness=.55,metalness=.08,env=.36){
 return new T.MeshStandardMaterial({color,roughness,metalness,envMap:environment,envMapIntensity:env})
}
const trim=material(0x22272b,.38,.19,.29),tire=material(0x15171b,.88,.03,.09),alloy=material(0xb4babf,.28,.7,.78),rim=material(0x454b50,.34,.6,.43),rubber=material(0x0b0c0d,.95,.0,.08)
const glass=material(0x263649,.12,.56,.91),lightGlass=material(0x617885,.22,.42,.69),red=new T.MeshStandardMaterial({color:0xba140b,emissive:0xf51a12,emissiveIntensity:.42})
const white=new T.MeshStandardMaterial({color:0xd8edff,emissive:0xffeabb,emissiveIntensity:.22})
const led=new T.MeshBasicMaterial({color:0xffdabc}),gold=material(0xffac2d)
const store=material(0x4a5046,.77,.05,.23),straps=material(0x753f21)
export function kit(parent){
 const list=new Map()
 function geom(g,mat,x,y,z,rx=0,ry=0,rz=0){
  if(g.index)g=g.toNonIndexed()
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz)))
  g.translate(x,y,z)
  if(!list.has(mat))list.set(mat,[])
  list.get(mat).push(g)
 }
 function box(x,y,z,w,h,d,mat,r=0,rx=0,ry=0,rz=0){
  geom(r>0?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2,h/2,d/2)):new T.BoxGeometry(w,h,d),mat,x,y,z,rx,ry,rz)
 }
 function cyl(x,y,z,r,w,m,rx=0,ry=0,rz=0,n=32){geom(new T.CylinderGeometry(r,r,w,n),m,x,y,z,rx,ry,rz)}
 function bar(a,b,w,m){
  const p=V(...a),d=V(...b).sub(p),c=p.addScaledVector(d,.5),g=new T.CylinderGeometry(w,w,d.length(),8)
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),d.normalize()));geom(g,m,c.x,c.y,c.z)
 }
 function bake(){
  for(let [mat,geos] of list){let g=mergeGeometries(geos),m=new T.Mesh(g,mat);m.castShadow=true;m.receiveShadow=true;parent.add(m);geos.forEach(t=>t.dispose())}
 }
 return {geom,box,cyl,bar,bake}
}
function wheel(){
 const parent=new T.Group(),{box,cyl,geom,bake}=kit(parent)
 // Wheels face local +Z.
 cyl(0,0,0,.432,.291,tire,H,0,0,48)
 geom(new T.TorusGeometry(.36,.083,12,54),tire,0,0,.074)
 for(let j=0;j<36;j++){
  let a=j*TAU/36
  box(.43*cos(a),.43*sin(a),0,.045,.048,.305,trim,0,0,0,a)
  if(j%3===0)box(.395*cos(a),.395*sin(a),.142,.051,.049,.024,tire,0,0,0,a)
 }
 cyl(0,0,.146,.283,.028,rim,H)
 cyl(0,0,.162,.242,.022,rubber,H)
 geom(new T.TorusGeometry(.26,.012,6,40),alloy,0,0,.159)
 for(let j=0;j<6;j++){
  let a=j*PI/3
  box(.156*cos(a),.156*sin(a),.18,.21,.072,.03,rim,.009,0,0,a+.2)
  box(.155*cos(a),.155*sin(a),.198,.145,.018,.012,alloy,0,0,0,a+.2)
  cyl(.065*cos(a),.065*sin(a),.208,.014,.02,alloy,H,0,0,8)
 }
 cyl(0,0,.184,.085,.044,rim,H)
 cyl(0,0,.217,.039,.018,alloy,H)
 bake();return parent
}
function buildCoupe(paint,lic){
 const body=new T.Group()
 const {box,bar,cyl,geom,bake}=kit(body)
 // Each transverse section gives the half-width, deck height and rolled shoulder height.
 function panels(rows,material,roof=false){
  const g=new Geo(),rings=[]
  for(let [z,w,t,h] of rows){
    let r=roof?[[0,t],[w*.79,t-.02],[w*.94,t-.056],[w*1.121,h+.022],[w*1.133,h]]:
    [[0,t],[.57*w,t+.012],[.88*w,t+.059],[w,t-.025],[w*1.006,h+.103],[w*.969,h],[w*.792,h-.024],[0,h-.024]]
    let ring=[]
    for(let v of r)ring.push([v[0],v[1],z])
    rings.push(ring)
  }
  for(let i=0;i<rings.length-1;i++){
   let a=rings[i],b=rings[i+1]
   for(let j=0;j<a.length-1;j++){
    g.quad(a[j],b[j],b[j+1],a[j+1],0xffffff)
    const flip=v=>[-v[0],v[1],v[2]]
    g.quad(flip(a[j+1]),flip(b[j+1]),flip(b[j]),flip(a[j]),0xffffff)
   }
  }
  for(let i of [0,rings.length-1]){
   let a=rings[i]
   for(let j=1;j<a.length-2;j++){
    g.tri(a[0],a[j],a[j+1],0xffffff);g.tri([0,a[0][1],a[0][2]],[-a[j+1][0],a[j+1][1],a[0][2]],[-a[j][0],a[j][1],a[0][2]],0xffffff)
   }
  }
  const mesh=new T.Mesh(g.geometry(),material);mesh.material.side=T.DoubleSide;mesh.castShadow=mesh.receiveShadow=true;body.add(mesh)
 }
 const shell=paint.clone();shell.roughness=.20
 panels([[-2.35,.85,.605,.175],[-2.23,.964,.667,.16],[-1.92,1.008,.758,.182],[-1.46,1.02,.824,.188],[-.914,.98,.812,.157]],shell)
 panels([[.61,1.022,.88,.167],[1.31,1.079,.926,.196],[1.88,1.057,.91,.18],[2.273,1.012,.856,.209],[2.347,.914,.802,.262]],shell)
 box(0,1.391,.141,1.387,.056,.896,trim,.028)
 box(0,.305,-1.55,1.935,.24,1.198,rubber,.067)
 box(0,.325,1.405,1.94,.25,1.53,rubber,.06)
 for(const d of [-1,1]){
  bar([d*.88,.856,-1.107],[d*.671,1.369,-.29],.042,paint)
  bar([d*.662,1.365,-.299],[d*.646,1.41,.39],.038,paint)
  bar([d*.646,1.41,.39],[d*.917,.916,1.43],.066,paint)
  bar([d*.751,1.265,.83],[d*.844,.91,1.049],.07,paint)
  for(let j of [-1,1]){
   let t=j*1.46
   cyl(d*.992,.381,t,.409,.05,trim,0,0,H,40)
   geom(new T.TorusGeometry(.409,.024,6,40,PI),trim,d*1.02,.386,t,0,H,0)
  }
  box(d*.987,.184,0,.106,.089,2.12,trim,.016)
  box(d*1.022,.494,.841,.046,.297,.347,trim,.019,-.18)
  for(let i=0;i<4;i++)box(d*1.049,.38+i*.064,.836,.018,.025,.314,rim,0,-.18)
  box(d*.686,.414,-2.316,.377,.239,.061,rubber,.029)
  box(d*.692,.675,-2.26,.432,.082,.15,glass,.028,0,d*-.26,-d*.033)
  box(d*.681,.684,-2.331,.413,.038,.056,white,.015,0,d*-.24,-d*.031)
  box(d*.563,.384,2.314,.608,.169,.077,rubber,.026)
  for(let t of [-1,1]){
   cyl(d*.681+t*.092,.315,2.336,.077,.19,alloy,H)
   cyl(d*.681+t*.092,.315,2.437,.062,.014,rubber,H)
   box(d*.378+t*.129,.217,2.228,.034,.141,.36,rim,.011,-.14)
  }
  box(d*.682,.948,2.083,.087,.21,.152,trim,.02,.15)
  box(d*.91,1.07,2.114,.049,.084,.4,trim,.023,.12)
  box(d*.678,.722,2.346,.577,.104,.052,red,.021)
  box(d*.727,.723,2.38,.332,.024,.017,trim)
  box(d*.68,.756,2.384,.572,.026,.023,red,.009)
 }
 box(0,.563,2.329,1.754,.401,.053,trim,.024)
 box(0,.735,2.369,1.267,.045,.046,red,.017)
 box(0,.527,2.368,.546,.199,.043,rubber,.014)
 box(0,.193,2.273,1.77,.092,.19,trim,.023)
 box(0,1.074,2.135,1.834,.046,.299,trim,.021,.086)
 box(0,.389,-2.355,1.023,.267,.037,rubber,.015)
 for(let i=0;i<4;i++)box(0,.317+.055*i,-2.376,.942,.016,.013,rim)
 box(0,.175,-2.297,1.975,.062,.236,trim,.021)
 plaque(body,lic,0,.523,2.394,.491,.15)
 plaque(body,lic,0,.43,-2.401,.418,.137,PI)
 bake();body.userData.paint=shell
 return body
}

export class Vehicle{
 constructor(){
  this.root=new T.Group();scene.add(this.root)
  this.body=new T.Group();this.root.add(this.body)
  const paint=this.paint=material(paints[0],.21,.28,.94)
  const {box,cyl,bar,bake,geom}=kit(this.body)
  for(const [z,d] of [[-1.602,1.337],[1.279,1.985]]){
   box(0,.619,z,1.97,.439,d-.09,rubber,.07)
   box(0,.937,z,2.024,.665,d,paint,.079)
   box(0,1.177,z,1.983,.268,d,paint,.047)
   for(let s of [-1,1])box(s*1.012,.735,z,.058,.122,d-.06,trim,.016)
  }
  box(0,1.22,-1.724,1.946,.159,1.146,paint,.06)
  box(0,1.298,-1.678,1.486,.071,1.081,paint,.035)
  box(0,1.593,1.223,1.887,.64,1.877,glass,.068)
  box(0,1.912,.527,1.987,.154,3.486,trim,.07)
  box(0,1.984,.525,1.859,.071,3.279,paint,.026)
  box(0,1.306,-1.073,1.869,.063,.334,trim,.018)
  box(0,1.277,-1.264,1.88,.065,.14,trim,.019)
  for(let d of [-1,1]){
   box(d*.947,1.593,-1.095,.145,.736,.142,paint,.046,.288)
   box(d*.929,1.607,1.098,.102,.594,.142,paint,.041)
   box(d*.925,1.615,2.116,.146,.592,.189,paint,.044)
   box(d*.971,1.318,1.233,.045,.066,1.896,trim,.014)
   box(d*.955,1.83,.436,.027,.023,3.19,trim)
   box(d*1.037,.547,.028,.171,.096,1.886,trim,.024)
   box(d*1.062,.56,0,.127,.036,1.493,alloy)
   box(d*.629,1.284,-1.738,.148,.072,.588,trim,.018)
   box(d*.967,.974,2.174,.166,.522,.19,trim,.065)
   box(d*.839,.993,2.255,.267,.48,.14,trim,.044)
   box(d*.84,.993,2.329,.221,.408,.027,red,.012)
   box(d*.84,1.009,2.348,.159,.21,.019,rubber,.009)
   box(d*.84,.885,2.347,.156,.031,.018,led)
   box(d*.84,1.022,2.359,.111,.049,.013,red)
   box(d*.865,.571,2.332,.201,.043,.032,red)
   for(let h of [-.953,.291,1.055])box(d*1.013,1.008,h,.008,.442,.012,trim)
   for(let z of [.873]){
    box(d*1.037,1.195,z,.053,.057,.211,trim,.022)
    box(d*1.052,1.20,z,.026,.018,.142,alloy)
   }
   for(let f of [-1,1]){
    let t=f*1.46
    const shape=new T.Shape(),a=.18
    shape.absarc(0,0,.625,-a,PI+a,false);shape.absarc(0,0,.525,PI+a,-a,true)
    geom(new T.ExtrudeGeometry(shape,{depth:.18,bevelEnabled:true,bevelSegments:1,bevelSize:.014,bevelThickness:.014,curveSegments:14}),trim,d===1?.943:-1.122,.477,t,0,H,0)
    for(let i=0;i<7;i++){
     let v=i*PI/6
     cyl(d*1.145,.477+.57*sin(v),t+.57*cos(v),.012,.016,alloy,0,0,H,8)
    }
    box(d*.968,.362,t+.457,.299,.38,.046,rubber)
   }
   // Edge rails and stowed expedition cases.
   box(d*.826,2.115,.463,.046,.055,2.72,trim,.018)
   box(d*.826,2.199,.463,.045,.041,2.68,trim,.017)
   for(let j=0;j<5;j++)box(d*.825,2.124,-.845+j*.653,.037,.18,.049,trim)
   box(d*.768,2.044,.47,.058,.093,2.58,rim)
   for(let z of [.284,1.3])box(d*.518,2.221,z,.058,.303,.781,straps,.023)
   box(d*.722,.958,-2.263,.527,.37,.11,trim,.052)
   cyl(d*.73,1.019,-2.326,.158,.043,white,H)
   cyl(d*.73,1.019,-2.351,.104,.01,lightGlass,H)
   cyl(d*.73,1.019,-2.36,.068,.017,led,H)
   box(d*.94,1.009,-2.317,.049,.211,.048,gold)
   box(d*.81,.578,-2.333,.175,.055,.031,led)
  }
  for(let j=0;j<8;j++)box(0,2.074,-.874+j*.38,1.643,.042,.085,trim)
  box(0,2.17,.29,1.365,.232,.783,store,.049)
  box(0,2.18,1.295,1.405,.267,.763,store,.037)
  for(let z of [.283,1.294])for(let i=-2;i<=2;i++)box(i*.233,2.311,z,.048,.057,.686,rim,.008)
  box(0,2.146,-.913,1.562,.123,.093,trim,.025)
  for(let i=-6;i<=6;i++)box(i*.107,2.146,-.966,.085,.07,.019,white)
  box(0,.553,2.244,2.078,.281,.244,trim,.061)
  box(0,.422,2.284,1.298,.086,.119,rim,.032)
  box(0,.989,2.265,1.312,.623,.09,paint,.04)
  box(0,1.584,2.141,1.74,.55,.112,trim,.047)
  box(0,1.582,2.201,1.567,.445,.036,glass,.016)
  box(0,1.86,2.219,1.549,.053,.048,trim,.01)
  box(0,1.854,2.247,.564,.029,.026,red,.01)
  box(-.371,1.419,2.255,.633,.029,.029,trim,.01,0,0,.15)
  box(-.52,1.255,2.339,.245,.057,.07,trim,.015)
  box(-.56,.964,2.335,.214,.104,.054,alloy,.02)
  box(0,.559,-2.23,2.105,.326,.269,trim,.058)
  box(0,.456,-2.347,1.063,.125,.078,alloy,.017)
  box(0,.978,-2.29,1.039,.404,.094,trim,.049)
  for(let j=-3;j<=3;j++)box(j*.133,.971,-2.34,.073,.305,.021,rubber,.006)
  bar([-.873,1.807,2.159],[-.983,2.58,2.25],.008,trim)
  cyl(.613,.365,2.204,.074,.223,rim,H)
  cyl(.613,.365,2.323,.05,.027,rubber,H)
  bake()
  const proto=wheel();let spare=proto.clone();spare.position.set(.095,1.322,2.461)
  this.body.add(spare)
  const lic=boardTexture('plate',480,150,(c,w,h)=>{
   c.fillStyle='#155396';c.fillRect(0,0,w,h);c.strokeStyle='#ffffff';c.lineWidth=4;c.strokeRect(5,5,w-10,h-10);write(c,'川A·G0318',240,80,'bold 84px')
  })
  plaque(this.body,lic,0,.572,2.37,.531,.158)
  plaque(this.body,lic,0,.618,-2.382,.436,.135,PI)
  plaque(this.body,boardTexture('badge',320,96,(c)=>write(c,'T R A I L   4x4',160,50,'900 43px','#eee7d9')),-.561,.802,2.322,.307,.089)
  this.trail=new T.Group()
  this.trail.add(...this.body.children.slice(),blenderModel('kit'))
  this.coupe=buildCoupe(paint,lic)
  this.panels=[damagePanels(this.trail,false),damagePanels(this.coupe,true)]
  const materials={trim,rubber,rim,alloy,glass,lightGlass,red}
  this.cabs=[buildCabin(this.trail,false,paint,kit,materials),buildCabin(this.coupe,true,paint,kit,materials)]
  this.cab=this.cabs[0]
  this.coupe.visible=false
  this.body.add(this.trail,this.coupe)
  this.wheels=[]
  for(let d of [-1,1])for(let side of [-1,1]){
   let base=new T.Group(),w=proto.clone();w.rotation.y=H*side;base.add(w);base.position.set(side*.983,.456,d*1.46)
   this.root.add(base);this.wheels.push({base,w,side,front:d<0})
  }
  this.shadow=shadow(4.45,8.55,.052);this.root.add(this.shadow)
  for(const d of [-1,1])for(const k of [-1,1]){
   let m=shadow(1.24,1.93,.067);m.position.x=.971*k;m.position.z=1.46*d
   this.root.add(m)
  }
  this.bulbs=[]
  for(let s of [-1,1])for(let d of [-1,1]){
   let mat=new T.SpriteMaterial({map:haloTex,transparent:true,color:d>0?0xff250a:0xffe7bb,depthWrite:false,blending:T.AdditiveBlending})
   let light=new T.Sprite(mat);light.scale.set(1.39,.96,1);light.position.set(s*(d>0?.84:.73),1.019,d*2.424)
   this.body.add(light);this.bulbs.push({light,d})
  }
 }
 closeDoors(){for(const cab of this.cabs)for(let d of [-1,1])cab.doors[d].rotation.y=0}
 switchType(k){
  this.cab=this.cabs[Number(!!k)];this.closeDoors()
  this.sport=!!k;this.trail.visible=!k;this.coupe.visible=!!k
  this.coupe.userData.paint.color.copy(this.paint.color)
  for(let {base,side} of this.wheels){base.scale.setScalar(k?.826:1);base.position.x=side*(k?.973:.983);base.position.y=k?.371:.456}
  for(let {light,d} of this.bulbs){light.position.y=k?.732:1.019;light.position.x=Math.sign(light.position.x)*(k?.69:d===1?.84:.73)}
 }
 update(c,dt,t){
  const {x,s,y,yaw,pitch,roll,steer,speed,brake,lamps}=c
  const bent=c.bodyDamage?.sport===!!this.sport?c.bodyDamage:null
  this.panels[Number(!!this.sport)](bent)
  this.cab.steering.rotation.z=-c.handAngle
  this.root.position.set(x,y+.022,-s)
  this.root.rotation.set(pitch,-yaw,roll,'YXZ')
  this.body.rotation.z=(c.tiltR||0)*(this.sport?.61:1)
  this.body.rotation.x=(c.tiltP||0)*(this.sport?.72:1)+.007*sin(t*16)*c.bump
  this.body.position.y=(c.lift||0)+c.bump*sin(t*22)*.018
  let i=0
  for(let a of this.wheels){
   a.base.position.y=(this.sport?.371:.456)+(c.wheelY?.[i++]||0)
   a.base.rotation.y=a.front?-ackermann(c.roadAngle,this.sport,a.side):0
   // Integrated wheel travel survives slow motion, pauses and rewinding.
   const roll=a.front?c.frontSpin:c.rearSpin,arc=a.front?c.frontPath:c.rearPath
   a.w.rotation.x=-(roll-a.base.position.x*arc)/(this.sport?.371:.456)
  }
  red.emissiveIntensity=.31+brake*2.8+lamps*.5;white.emissiveIntensity=.07+lamps*1.7
  for(let {light,d} of this.bulbs){
   light.material.opacity=d===1?.05+.64*brake+.15*lamps:.07+lamps*.71
   light.position.z=d*(2.424-(d===1?bent?.back||0:bent?.front||0))
  }
 }
}
export function trafficCar(seed,bodyColor){
 const car=new T.Group(),truck=seed%5===0,van=seed%3===1&&!truck
 const k=kit(car),{cyl,box,bar,geom,bake}=k
 const stopLamp=car.userData.stopLamp=red.clone()
 const skin=material(bodyColor,.3,.24,.46),metal=material(0xcbccbe,.41,.23,.44)
 let h=truck?1.22:van?1.14:.932,d=truck?6.3:van?4.76:4.42
 const half=d*.5,front=truck?-1.927:van?-1.24:-1.03,back=truck?-1.06:van?2.07:1.52
 const roof=truck?2.32:van?1.94:1.52
 box(0,.548,0,1.82,.36,d,trim,.11)
 box(0,h*.5+.232,0,1.906,h-.32,d-.052,skin,.117)
 box(0,.474,half-.057,1.84,.156,.252,trim,.058)
 box(0,.518,-half+.016,1.85,.226,.143,trim,.046)
 box(0,h+.02,-half+(truck?.46:.61),1.742,.132,truck?.59:1.16,skin,.086)
 box(0,(h+roof)*.5,(front+back)/2,1.746,roof-h+.033,back-front,glass,.168)
 box(0,roof,(front+back)/2,1.706,.105,back-front-.16,skin,.06)
 let lean=truck?.23:.45,zmid=front+.01
 box(0,(h+roof)*.5,zmid,1.622,(roof-h)*1.074,.104,glass,.038,lean)
 box(0,(h+roof)*.5,back-.03,1.652,(roof-h)*1.06,.089,glass,.042,-lean*.7)
 for(let a of [-1,1]){
  box(a*.838,(h+roof)*.5,zmid,.109,(roof-h)*1.075,.084,skin,.019,lean)
  box(a*.84,(h+roof)*.5,back-.036,.13,(roof-h)*1.08,.17,skin,.034,-lean*.7)
  box(a*.877,(h+roof)*.5,(front+back)*.5,.06,roof-h,.116,trim)
  box(a*.959,h*.7,-.03,.019,.055,3.58,trim)
  box(a*.989,h+.202,front+.199,.27,.116,.14,trim,.036)
  for(let z of [-.21,.91])box(a*.961,h-.058,z,.038,.042,.187,alloy)
  for(let b of [-1,1]){
   const z=b*d*.315
   cyl(a*.88,.361,z,.352,.261,tire,0,0,H,20)
   cyl(a*1.014,.361,z,.237,.027,alloy,0,0,H,18)
   cyl(a*1.031,.361,z,.161,.015,rim,0,0,H,16)
   for(let j=0;j<3;j++)box(a*1.041,.361,z,.023,.397,.057,alloy,0,j*PI/3)
  }
  box(a*.684,h-.117,-half,.485,.195,.052,glass,.019)
  box(a*.657,h-.119,-half-.033,.404,.095,.019,white)
  box(a*.763,h-.086,half,.35,.169,.062,stopLamp,.026)
  box(a*.765,h-.074,half+.036,.278,.033,.011,stopLamp)
  box(a*.671,.49,-half-.068,.259,.042,.018,led)
 }
 box(0,h-.16,-half,.87,.229,.077,trim,.038)
 box(0,h-.102,-half-.043,.88,.025,.021,alloy)
 box(0,h-.166,half,.48,.162,.028,alloy)
 if(!truck)box(0,roof-.072,back-.014,.62,.064,.084,stopLamp)
 box(0,.511,-half-.063,.48,.142,.039,rim)
 if(truck){
  box(0,1.822,1.122,2.216,2.541,4.176,metal,.085)
  for(let a of [-1,1]){
   box(a*.544,1.933,3.225,1.065,2.221,.024,rim)
   box(a*.544,1.933,3.247,.993,2.165,.024,metal)
   box(a*.324,1.933,3.277,.055,2.032,.056,rim)
   box(a*1.104,1.321,1.13,.025,.143,3.97,red)
  }
 }
 bake();car.add(shadow(3.94,d+1.64,.052));scene.add(car);return car
}
export {traveller as walker} from './traveller'
