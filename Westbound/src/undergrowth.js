import * as T from 'three'
import {onPath,branch} from './backroads'
import {scene,skyVars} from './scene'
import {pf,road,rand,waterAt,altitude,edge,noise,abs,floor} from './route'
// Seven small botanical studies, drawn once and planted in irregular drifts on the ground mesh.
function plants(){
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 c.width=2048;c.height=256
 const random=rand(3028)
 for(let k=0;k<8;k++){
  ctx.save();ctx.translate(k*256,0)
  ctx.beginPath();ctx.rect(3,3,250,253);ctx.clip()
  const fern=k===3,reeds=k===4,straw=k===2,flower=k===5||k===6||k===7
  const blade=(x,y,ex,ey,w,tint)=>{
   const bend=(x-ex)*.22+(random()-.5)*17
   ctx.fillStyle=tint;ctx.beginPath();ctx.moveTo(x-w,y);ctx.quadraticCurveTo((x+ex)*.5+bend-w,(y+ey)*.47,ex,ey)
   ctx.quadraticCurveTo((x+ex)*.5+bend+w,(y+ey)*.47,x+w,y);ctx.fill()
  }
  for(let j=0;j<(reeds?22:47);j++){
   const x=39+random()*178,ex=x+(random()-.5)*91
   const y=251-(32+random()*172)*(fern||flower?.55:1),g=.65+.55*random()
   let base=straw?[198,163,89]:k===1||fern?[81,128,57]:reeds?[162,151,69]:[146,157,61]
   blade(x,262,ex,y,.81+random()*3.4,'rgb('+base.map(v=>Math.round(v*g)).join(',')+')')
  }
  if(fern){
   for(let i=-3;i<=3;i++){
    const f=174+random()*64-abs(i)*27,l=34*i
    const pos=t=>[128+l*t,256-f*t+abs(l)*t*t*.55]
    ctx.beginPath();ctx.moveTo(128,256);ctx.strokeStyle='#567030';ctx.lineWidth=2.6
    for(let j=0;j<=14;j++)ctx.lineTo(...pos(j/14))
    ctx.stroke()
    for(let j=1;j<13;j++)for(let d of [-1,1]){
     const [x,y]=pos(j/13),w=(14-j)*2.52
     blade(x,y,x+d*w+l*.09,y-w*.56+d*.16*l,4.45,i%2?'#588437':'#799248')
    }
   }
  }
  if(reeds||flower)for(let i=0;i<(reeds?9:12);i++){
   const x=35+random()*185,y=31+random()*127,dx=(random()-.5)*38
   blade(x+dx,260,x,y,2.4,reeds?'#a59949':'#628134')
   if(reeds){
    ctx.fillStyle=i%3?'#78482f':'#d8b16d';ctx.beginPath();ctx.ellipse(x,y,3.8,22,-dx*.004,0,Math.PI*2);ctx.fill()
   }else{
    const r=4+random()*6.6
    for(let j=0;j<7;j++){
     let a=6.283*j/7
     ctx.fillStyle=k===5?'#ffd554':k===6?'#b8a3fc':'#fff7db'
     ctx.beginPath();ctx.ellipse(x+Math.sin(a)*r*.67,y-Math.cos(a)*r*.67,.36*r,.67*r,a,0,Math.PI*2);ctx.fill()
    }
    ctx.fillStyle='#bd6f18';ctx.beginPath();ctx.arc(x,y,r*.39,0,Math.PI*2);ctx.fill()
   }
  }
  ctx.restore()
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return tex
}
let mat
function material(){
 return new T.ShaderMaterial({side:T.DoubleSide,uniforms:{...skyVars,flora:{value:plants()}},
 vertexShader:`
  uniform float timeF;
  attribute vec2 variety;
  varying vec2 lookup;
  varying float shade;
  varying float distanceF;
  void main(){
   vec4 a=instanceMatrix*vec4(position,1.);
   float wind=.068*sin(1.63*timeF+a.z*.69+a.x*.41)+.046*sin(2.24*timeF+a.z*.27);
   a.x+=wind*uv.y*uv.y;
   a.z+=.23*wind*uv.y;
   shade=variety.y*(.23+.98*uv.y);
   lookup=vec2((uv.x+variety.x)/8.,uv.y);
   distanceF=distance(a.xyz,cameraPosition);
   gl_Position=projectionMatrix*modelViewMatrix*a;
  }`,
 fragmentShader:`
  varying vec2 lookup;
  varying float shade;
  varying float distanceF;
  uniform sampler2D flora;
  uniform float dayF,wet,warm;
  void main(){
    vec4 c=texture2D(flora,lookup);
    float f=smoothstep(20.,36.,distanceF);
    if(c.a<.36+f*.645)discard;
    vec3 tint=mix(vec3(.12,.16,.27),vec3(1.,1.,.98),dayF);
    tint=mix(tint,vec3(1.12,.78,.52),warm*.68);
    gl_FragColor=vec4(c.rgb*tint*shade*(1.-.25*wet),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`})
}
const tiles=new Map(),size=16,o=new T.Object3D()
let prev=''
function plant(i,j,q){
 const random=rand(5231+i*11879+j*8933),budget=[184,394,614][q]
 const data=[],variety=[]
 for(let n=0;n<budget;n++){
  const x=(i+random())*size,s=(j+random())*size,p=road(s),f=pf(s),off=(x-p.x)/p.g
  const trail=branch(s)
  let inside=onPath(x,s,-1.49)
  const meadow=inside&&f.field>.26&&trail&&abs(x-trail.x)>4.4*trail.g&&abs(trail.way.mid-s)>9
  if(inside&&!meadow||f.ct>.43||abs(off)<edge(p,off<0?-1:1)+.31||f.br>.03||f.tn&&abs(off)<15)continue
  const y=altitude(x,s),water=waterAt(x,s)
  const cover=noise(x*.21,s*.13),patch=noise(x*.12+123,s*.16-68)
  let k=f.snow>.34||f.fall>.6||f.gb>.4?2:f.trees>.48?1:0
  const bank=water-y>-.73
  if(y<water-.4||random()<.75*f.snow||(!bank&&cover<.26*random()+.085))continue
  if(bank)k=4
  else if(k===1&&patch>.52&&random()<.4)k=3
  else if(k!==2&&patch>.54&&random()<.14+f.field*.18)k=patch>.75?6:f.i===13?7:5
  const h=(k===4?1.7:k===3?1.1:k>=5?.85:.75)*(.4+random()*.66)*(.43+cover*.95)*(meadow?.437:1)
  let tint=.65+random()*.55
  const a=random()*Math.PI
  for(let l=0;l<(q===0?1:2);l++){
   o.position.set(x,y+h*.392,-s);o.rotation.set(0,a+1.57*l,0)
   o.scale.set(h*(k===4?.65:1.46),h,1);o.updateMatrix()
   data.push(o.matrix.clone());variety.push(k,tint)
  }
 }
 if(!data.length)return null
 const g=new T.PlaneGeometry(1,1,1,2)
 g.setAttribute('variety',new T.InstancedBufferAttribute(new Float32Array(variety),2))
 const m=new T.InstancedMesh(g,mat||(mat=material()),data.length)
 data.forEach((a,i)=>m.setMatrixAt(i,a))
 m.computeBoundingSphere();scene.add(m)
 return m
}
export function groundCover(x,s,quality,visible){
 const a=floor(x/size),b=floor(s/size),n=visible?2:0,code=[a,b,quality,n].join(':')
 if(code===prev)return
 prev=code
 const need=new Set()
 if(visible)for(let i=a-n;i<=a+n;i++)for(let j=b-n;j<=b+n;j++){
  const id=i+','+j+','+quality;need.add(id)
  if(!tiles.has(id))tiles.set(id,plant(i,j,quality))
 }
 for(let [id,m] of tiles)if(!need.has(id)){
  if(m){m.geometry.dispose();m.dispose();scene.remove(m)}
  tiles.delete(id)
 }
}
