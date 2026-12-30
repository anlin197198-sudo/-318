import * as T from 'three'
import {leafTex,treeMesh} from './trees'
import {PI,TAU,sin,cos,rand,lerp} from './route'
import {col,V,detailMat,surface} from './scene'
const cache=new Map()
export function clr(c){
 if(c.isColor)return c
 if(!cache.has(c))cache.set(c,col(c))
 return cache.get(c)
}
export class Geo{
 pos=[];rgb=[];uv=[];ix=[];
 add(x,y,z,c,u=0,v=0,m=1){let k=this.pos.length/3;this.pos.push(x,y,z);let t=clr(c);this.rgb.push(t.r*m,t.g*m,t.b*m);this.uv.push(u,v);return k}
 quad(a,b,c,d,t,m=1){let n=this.pos.length/3;this.add(...a,t,0,0,m);this.add(...b,t,1,0,m);this.add(...c,t,1,1,m);this.add(...d,t,0,1,m);this.face(n,n+1,n+2,n+3)}
 face(a,b,c,d){this.ix.push(a,b,d,b,c,d)}
 tri(a,b,c,t,m=1){let j=this.pos.length/3;this.add(...a,t,0,0,m);this.add(...b,t,0,0,m);this.add(...c,t,0,0,m);this.ix.push(j,j+1,j+2)}
 box(x,y,z,w,h,l,t,yaw=0){
  let X=w*cos(yaw)/2,Z=w*sin(yaw)/2,F=l*cos(yaw)/2,G=-l*sin(yaw)/2
  let a=[x-X-G,y-h/2,z-Z-F],b=[x+X-G,y-h/2,z+Z-F],c=[x+X+G,y-h/2,z+Z+F],d=[x-X+G,y-h/2,z-Z+F]
  const up=v=>[v[0],v[1]+h,v[2]],e=up(a),f=up(b),g=up(c),i=up(d)
  this.quad(a,e,f,b,t);this.quad(b,f,g,c,t);this.quad(c,g,i,d,t);this.quad(d,i,e,a,t);this.quad(e,i,g,f,t,1.08);this.quad(a,b,c,d,t,.78)
 }
 post(x,y,z,w,h,t){this.box(x,y+h*.5,z,w,h,w,t)}
 rod(a,b,w,t,l=w){
  let v=V(...b).sub(V(...a)).normalize(),u=V(-v.z,0,v.x)
  if(u.lengthSq()<.001)u.set(1,0,0)
  u.normalize();let f=v.clone().cross(u).normalize().multiplyScalar(l/2);u.multiplyScalar(w/2)
  const point=(o,m,n)=>[o[0]+u.x*m+f.x*n,o[1]+u.y*m+f.y*n,o[2]+u.z*m+f.z*n]
  let aa=[],bb=[]
  for(const [m,n] of [[1,1],[-1,1],[-1,-1],[1,-1]]){aa.push(point(a,m,n));bb.push(point(b,m,n))}
  for(let i=0;i<4;i++){let j=(i+1)%4;this.quad(aa[i],aa[j],bb[j],bb[i],t)}
  this.quad(...bb,t);this.quad(...aa.reverse(),t)
 }
 mesh(mat=detailMat){
  const g=this.geometry();let m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=true;m.userData.own=true;return m
 }
 geometry(){
  let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3));g.setAttribute('color',new T.Float32BufferAttribute(this.rgb,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));g.setIndex(this.ix);g.computeVertexNormals();return g
 }
}
export function foliage(kind,far=false){
 let g=new Geo(),r=rand(816+kind*95)
 const green=0xf8fff8
 function clump(x,y,z,w,h,d,t,detail,fac=1){
  let top=[x,y+h,z],bt=[x,y-h,z],pts=[]
  for(let i=0;i<detail;i++){let a=TAU*i/detail,m=.75+r()*.41;pts.push([x+w*m*sin(a),y+(r()-.5)*h*.82,z+d*m*cos(a)])}
  for(let i=0;i<detail;i++){
   let p=pts[i],q=pts[(i+1)%detail]
   g.tri(p,q,top,t,fac*(.8+.36*r()));g.tri(q,p,bt,t,fac*(.4+.25*r()))
  }
 }
 if(kind===3){
   for(let i=0;i<(far?5:17);i++){
    let x=r()-.5,z=r()-.5,h=r()*.72+.27,w=.018+r()*.056,j=g.pos.length/3
    g.add(x-w,0,z,0x8c8c75);g.add(x+w,0,z+w,0x959981);g.add(x+(r()-.1)*.38,h,z+(r()-.5)*.24,green)
    g.ix.push(j,j+1,j+2)
   }
 }else if(kind===4){
  // Worn stones, asymmetrical facets weathered in horizontal bands.
  const levels=[[-.18,.34],[.025,.56],[.24,.57],[.435,.49],[.59,.35],[.68,.16],[.69,.018]],n=11
  for(let [j,[y,size]] of levels.entries())for(let i=0;i<n;i++){
   const angle=i/n*TAU+j*.19,extent=size*(.87+r()*.26)
   const x=extent*sin(angle)+.23*y,z=extent*.79*cos(angle)-.097*y
   const k=g.add(x,y+x*.117+(r()-.5)*.097,z,0xe4ded5,0,0,(.55+.79*y)*(.74+r()*.46))
   if(j>0){let m=(i===n-1?k+1-n:k+1);g.face(k-n,m-n,m,k)}
  }
 }
 else if(kind===5){clump(0,.34,0,.63,.46,.53,green,9);clump(-.21,.27,.08,.43,.37,.39,0xc5c5bd,7)}
 else {
  g.box(0,.33,0,.021,.73,.021,0x916543)
  if(kind===0){
   let tiers=far?5:10
   for(let j=0;j<tiers;j++){
    let f=j/tiers,y=.16+f*.76,R=(.166-f*.123)*(.87+r()*.26),m=far?7:17,pts=[]
    for(let b=0;b<m;b++){let a=TAU*b/m+j*2,w=R*(.67+r()*.48)
      pts.push([sin(a)*w,y+r()*.065,cos(a)*w])}
    for(let b=0;b<m;b++){
     g.tri(pts[b],pts[(b+1)%m],[.004,y+.22-f*.08,.004],green,(.53+r()*.47)*(.7+f*.5))
     if(!far&&b%2===0){
      let p=pts[b],q=pts[(b+1)%m]
      g.tri(p,q,[p[0]*1.24,y-.025,p[2]*1.24],green,.53+r()*.34)
     }
    }
   }
  }else{
   let wide=kind===2?.31:.128
   clump(0,.65,0,wide,.378,wide,green,8)
   for(let i=0;i<(far?4:20);i++){
    let a=r()*TAU,t=r()*.56+.34,R=wide*sqrt1(t-.63)*(.46+r()*.41),x=R*cos(a),z=R*sin(a)
    if(i%6===0&&!far)g.rod([0,t-.20,0],[x,t,z],.01,0x99795a)
    clump(x,t,z,wide*.55,.12+r()*.058,wide*.58,green,far?4:7,.64+r()*.5)
   }
  }
 }
 return g.geometry()
}
const sqrt1=x=>Math.sqrt(Math.max(0,1-(x/.38)**2))
const treeMats=[0,1,2].map(k=>surface('canopy',{map:leafTex(k),alphaTest:.36})),flora=surface('plants'),geos=[]
export class Forest{
 data=Array.from({length:12},()=>[])
 plant(k,x,y,z,w,h,t,yaw,far=false){this.data[k+(far?6:0)].push([x,y,z,w,h,t,yaw])}
 fill(group){
  const temp=new T.Object3D()
  this.data.forEach((d,i)=>{
   if(!d.length)return
   let kind=i%6
   if(!geos[i])geos[i]=kind<3?treeMesh(kind,i>=6,Geo):foliage(kind,i>=6)
   let m=new T.InstancedMesh(geos[i],treeMats[kind]||flora,d.length)
   let trunks=kind<3?new Geo():null
   d.forEach(([x,y,z,w,h,t,yaw],j)=>{
    temp.position.set(x,y,z);temp.rotation.y=yaw;temp.scale.set(w,h,w);temp.updateMatrix()
    m.setMatrixAt(j,temp.matrix);m.setColorAt(j,clr(t))
    if(trunks){let thickness=.021*w;trunks.post(x,y-.69,z,thickness,h*.68+.69,0x564431)
     if(i<6&&kind===2)for(let d of [-1,1])trunks.rod([x,y+h*.235,z],[x+d*w*.145,y+h*.41,z+d*h*.08],thickness*.48,0x584538)
    }
   })
   if(trunks)group.add(trunks.mesh());m.castShadow=i<6&&i!==3;m.receiveShadow=i<6;m.userData.instance=true;group.add(m)
  })
 }
}
const images=new Map()
export function boardTexture(key,w,h,draw){
 if(!images.has(key)){
  let c=document.createElement('canvas');c.width=w;c.height=h;let ctx=c.getContext('2d');draw(ctx,w,h)
  let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
  const m=new T.MeshBasicMaterial({map:t,transparent:true,alphaTest:.25,side:T.DoubleSide});images.set(key,m)
 }
 return images.get(key)
}
const plane=new T.PlaneGeometry(1,1)
export function plaque(parent,m,x,y,z,w,h,yaw=0){
 let p=new T.Mesh(plane,m);p.position.set(x,y,z);p.scale.set(w,h,1);p.rotation.y=-yaw;parent.add(p);return p
}
