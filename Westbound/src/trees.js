import * as T from 'three'
import {PI,TAU,sin,cos,rand} from './route'

// A small botanical atlas per species. The left half carries a distant crown.
// Two isolated branches on the right are placed in whorls around the near trunk.
function crown(kind){
 const seed=rand(kind+4819),c=document.createElement('canvas');c.width=c.height=1024
 const g=c.getContext('2d')
 const tone=v=>{v=Math.round(v);return 'rgb('+v+','+v+','+v+')'}
 function stroke(x,y,u,v,w,t){
  g.strokeStyle=tone(t);g.lineWidth=w;g.lineCap='round';g.beginPath()
  g.moveTo(x,y);g.lineTo(u,v);g.stroke()
 }
 function needles(x,y,u,v,count,scale=1){
  const color=118+seed()*72
  stroke(x,y,u,v,1.86*scale,color*.59)
  const side=u<x?-1:1
  for(let j=0;j<count;j++){
   let t=seed(),l=(.22+.74*seed())*(1.13-t*.77)
   const a=x+(u-x)*t,b=y+(v-y)*t,dx=side*22*l*scale,dy=(seed()>.26?1:-.7)*(20+seed()*49)*l*scale
   stroke(a,b,a+dx,b+dy,1.5*scale,color)
   for(let k=0;k<10;k++){
    const f=seed(),s=a+dx*f,z=b+dy*f
    stroke(s,z,s+side*(seed()-.17)*scale*16,z+(seed()-.2)*scale*18,1.16*scale,color+seed()*48)
   }
  }
 }
 function bunch(x,y,R,k){
  for(let j=0;j<k;j++){
   const a=seed()*TAU,r=R*Math.sqrt(seed()),u=x+cos(a)*r,m=y+sin(a)*r*(kind===1?.91:.76)
   const sun=(y-m)*.72+seed()*67
   g.fillStyle=tone(97+seed()*71+sun)
   g.beginPath();g.ellipse(u,m,R*(.061+seed()*.14),R*(.07+seed()*.093),a,0,TAU);g.fill()
   if(j%4===0)stroke(u,m,u+(seed()-.5)*R*.38,m+(seed()-.48)*R*.48,R*.058,118+sun)
  }
 }
 g.save();g.scale(1,2)
 if(!kind){
  for(let j=0;j<68;j++){
   let h=405-j*5.73+seed()*10,side=j%2?1:-1
   const len=(11+h*.42)*(.49+.65*seed()),tilt=(seed()-.36)*.48
   if(seed()<.065)continue
   needles(256,h,256+side*len,h+(.11+tilt)*len,Math.round(18+len*.18),.52+.0052*len)
  }
  stroke(256,433,256,5,2.9,91)
  for(let j=0;j<31;j++)stroke(256,j*.81+6,256+(seed()-.5)*(11+j*.59),j+9+seed()*12,2.3,132+seed()*69)
 }else{
  for(let j=0;j<64;j++){
   const h=(j/64)*.78+.11,t=h*.94+.02
   const r=kind===1?Math.sqrt(1-(t*2-1)**2):Math.pow(Math.sin(h*PI),.51)
   let y=kind===1?425-410*h:361-308*h,x=256+(seed()-.5)*347*r
   stroke(256,y+77,x,y,3,63);bunch(x,y,23+seed()*31,49)
  }
 }
 g.restore()
 for(let k=0;k<2;k++){
  const y=240+512*k
  g.save();g.beginPath();g.rect(515,512*k+6,505,497);g.clip()
  if(!kind){
   const tip=y+46*(k?1:-1)
   for(let j=0;j<33;j++){
    const s=seed(),x=527+s*425,z=y+(tip-y)*s
    const l=(1-s*.7)*(.4+.6*seed())
    needles(x,z,x+32+83*l,z+(j%3?-1:1)*(88*l+seed()*48),48,1.94)
   }
   needles(523,y,997,tip,116,2.47)
  }else{
   for(let i=0;i<17;i++){
    let a=i*2.4,px=800+sin(a)*seed()*160,py=y+cos(a)*seed()*136
    stroke(518,y+53,px,py,3.7,99)
    bunch(px,py,42+seed()*34,52)
   }
  }
  g.restore()
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.NoColorSpace;tex.anisotropy=4
 return tex
}
const masks=[]
export function leafTex(k){return masks[k]??(masks[k]=crown(k))}
export function treeMesh(k,far,Geo){
 let g=new Geo(),r=rand(1768+k)
 const w=[.226,.184,.391][k]
 function card(points,u,v,b,h,tone){
  const j=g.pos.length/3
  for(let i=0;i<4;i++){
   let [x,y,z]=points[i]
   g.add(x,y,z,0xffffff,u+(i===1||i===2?b:0),v+(i>1?h:0),tone*(.49+.56*y+.12*(i>1)))
  }
  g.face(j,j+1,j+2,j+3)
 }
 for(let i=0;i<(far?3:2);i++){
  const a=i*(far?PI/3:PI/2),s=w*(far?1:.61),u=cos(a)*s,z=sin(a)*s
  card([[-u,0,-z],[u,0,z],[u,1,z],[-u,1,-z]],.001,.002,.497,.996,.79+r()*.29)
 }
 if(!far){
  const count=k?26:38
  for(let i=0;i<count;i++){
   const q=i/count,start=(k===1?.214:k===2?.353:.153)+q*(k===1?.673:k===2?.542:.783)
   const a=i*2.39996+r()*.33,dx=cos(a),dz=sin(a)
   const reach=k?Math.sin((.17+.753*q)*PI)**.44:1-.84*q
   const L=w*(.68+r()*.53)*reach
   const X=L*dx,Z=L*dz,y=start+L*(k?.3+r()*.61:-.28+.49*r())
   const spread=(.51+r()*.59)*L
   const dy=spread*(k?.75:.55)
   const vertical=(i%3===1?.93:.17+r()*.32)
   const h=spread*vertical,b=dy*(1.4-vertical)
   const P=[[dz*b*.32,start-h*.54,-dx*b*.32],[X+dz*b,y-h,Z-dx*b],[X-dz*b,y+h,Z+dx*b],[-dz*b*.32,start+h*.54,dx*b*.32]]
   card(P,.502,i%2?.502:.002,.496,.496,1.03+r()*.34)
  }
 }
 const mesh=g.geometry(),norm=mesh.attributes.normal
 for(let i=0;i<norm.count;i++)norm.setXYZ(i,norm.getX(i)*.76,.573,norm.getZ(i)*.76)
 return mesh
}
