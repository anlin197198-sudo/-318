import {planTrails,grade,branch} from './backroads'
// Route stations are in compressed world metres. The road runs towards -Z.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), lerp=(a,b,t)=>a+(b-a)*t
export const smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt))
export const easeAngle=(a,b,k,dt)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*(1-Math.exp(-k*dt))
export const {sin,cos,sqrt,abs,min,max,PI,floor,pow}=Math, TAU=2*PI
export function rand(seed){return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}}
export function hash(x,z=0){let n=Math.imul(x,1597334677)^Math.imul(z,3812015801); n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b);return ((n^n>>>16)>>>0)/4294967296}
export function noise(x,z=0){
 const u=floor(x),v=floor(z),a=smooth(0,1,x-u),b=smooth(0,1,z-v)
 return lerp(lerp(hash(u,v),hash(u+1,v),a),lerp(hash(u,v+1),hash(u+1,v+1),a),b)
}
const data=[
 ['成都','CHENGDU', 0,'蓉城出发','锦城暮色','从高楼下出发，沿着路牌向西。后视镜里的城市会慢慢变成田野。',0x78904b,0x485f50,0.68,0.21,0.45,'晴',.57],
 ['雅安','YA’AN',2480,'雨城茶山','雨中茶坡','茶树沿坡铺开，雨点落上车窗。雾里还有很长的路，记得开灯。',0x60914b,0x344f39,1.0,.48,.79,'雨',.49],
 ['泸定','LUDING',4930,'大渡河谷','峡谷飞桥','循着水声靠近河谷。桥上的红色钢索把两侧山壁连在一起。',0x89854a,0x6f6551,.46,.88,.85,'薄雾',.46],
 ['康定','KANGDING',7370,'翻越折多山','折多山口','弯道接连抬升，树木逐渐变矮。在山口，停下来看一眼雪线。',0xa59b61,0x807c71,.20,1.0,1.0,'晴',.60],
 ['新都桥','XINDUQIAO',10320,'金色河谷','十里金秋','河谷的杨树染上金黄。把车停在路边，等光从山脊上慢慢滑下来。',0xb99b4d,0x786849,.58,.72,.66,'晴',.52],
 ['雅江','YAJIANG',12880,'天路弯道','山路回望','在连绵的弯道间切换视角。站到坡上回望，刚走过的路像一条飘带。',0x8d893f,0x76654c,.47,.78,1.05,'薄雾',.64],
 ['理塘','LITANG',15740,'高原牧场','毛垭草原','在草原上放慢车速，远处有成群的牦牛，身旁有掠过草尖的风。',0xa8a744,0x807452,.055,.82,.42,'晴',.52],
 ['巴塘','BATANG',18460,'金沙江畔','江边界桥','两岸的山色渐渐转红。跨过桥，下一程就要驶向西藏。',0xb79a5c,0x9b6c50,.18,.79,.77,'晴',.58],
 ['芒康','MARKAM',20900,'红土峡谷','赤色山脊','红褐色山壁一层叠过一层。黄昏的斜光让岩层有了清晰的纹路。',0xb48149,0x9f5e44,.12,.75,.96,'晴',.46],
 ['左贡','ZOGANG',23680,'怒江天路','怒江弯道','悬崖下是蜿蜒的水，前方是连续的弯。松开油门，沿着护栏慢慢走。',0xa49357,0x816e5a,.18,.93,1.12,'薄雾',.59],
 ['八宿','BAXOI',26730,'雪地山口','安久拉初雪','山间的天气变得很快。雪落在路肩上，远处的山口白得发亮。',0x9e9f7f,0x777672,.17,.99,.82,'雪',.54],
 ['然乌','RANWU',29180,'湖畔公路','然乌湖光','路绕着青蓝色的湖面展开。找一个开阔的地方，把湖和雪山留在同一张照片里。',0x7b9248,0x657663,.39,.97,.61,'晴',.48],
 ['波密','BOMI',31720,'云杉林海','林海深处','高大的云杉投下长影。打开车窗，听雨落在树梢上的声音。',0x48814a,0x3d654b,1.14,.9,.7,'雨',.54],
 ['林芝','NYINGCHI',34500,'桃林与河谷','桃花河岸','淡粉的树冠陪着河水向前。再往西，就是这趟旅程的终点。',0x95ab56,0x5f7856,.75,.79,.54,'晴',.44],
 ['拉萨','LHASA',37700,'日光之城','日光之城','长路在此刻化作身后的风。愿下一次，能亲自走过这条公路。',0xbda264,0x8c7258,.18,.6,.34,'晴',.5]
]
export const stops=data.map(([name,en,s,chapter,place,story,grass,rock,trees,peak,bend,weather,spot],i)=>({name,en,s,chapter,place,story,grass,rock,trees,peak,bend,weather,spot:Math.round(lerp(s,data[i+1]?.[2]??s,spot)),i}))
export const END=stops.at(-1).s
export function stage(s){let i=0;while(i<14&&s>=stops[i+1].s)i++;return stops[i]}
export const nextStop=s=>stops[Math.min(14,stage(s).i+1)]
export function mixAt(s,key){const q=stage(s+270),p=stops[max(0,q.i-1)];return lerp(p[key],q[key],smooth(q.s-270,q.s+250,s))}
export const city=s=>max((1-smooth(390,1100,s))*smooth(-1060,-460,s),smooth(END-1000,END-370,s)*(1-smooth(END+430,END+910,s)))
export const arch=s=>max(1-smooth(90,175,abs(s-stops[2].spot)),1-smooth(90,172,abs(s-stops[7].spot)))
export function lake(s){return max(smooth(28820,29320,s)*(1-smooth(30880,31460,s)),.63*smooth(34500,34880,s)*(1-smooth(36420,36760,s)))}
export function gorge(s){return max(smooth(4440,4940,s)*(1-smooth(6900,7620,s)),smooth(18050,18500,s)*(1-smooth(22200,23080,s)),smooth(23300,24000,s)*(1-smooth(25900,26600,s)))}
export const snowy=s=>max(smooth(8100,8950,s)*(1-smooth(9350,9990,s)),smooth(26700,27500,s)*(1-smooth(28250,29120,s)))
export const autumn=s=>smooth(9400,10040,s)*(1-smooth(12480,13000,s))
export const field=s=>smooth(15300,15900,s)*(1-smooth(17700,18600,s))
export const tunnels=[[3980,4292,'青山隧道'],[32760,33000,'云杉隧道']]
export const tube=s=>tunnels.some(t=>s>=t[0]&&s<=t[1])
export const hairpin=s=>max(smooth(7810,8050,s)*(1-smooth(8700,8900,s)),smooth(13120,13410,s)*(1-smooth(14500,14710,s)),smooth(24000,24300,s)*(1-smooth(25640,26000,s)))
// Inland water surfaces have a single elevation. Give the shore road a
// gentle grade without changing its horizontal route or its odometer.
export const lakeLevel=s=>s<33200?-16.25:1.57
const step=2,origin=3400
const profiles=[]
for(let s=-origin;s<=END+origin;s+=step){
 const i=stage(s).i,ct=city(s),gb=gorge(s),lk=lake(s),br=arch(s),snow=snowy(s)
 const k=mixAt(s,'bend')*(1-ct*.90)*(1-br*.88)
 const freq=.0027*s+sin(s*.0011)*1.15
 const turn=hairpin(s),tn=tube(s)
 const x=(1-.78*ct)*100*sin(freq)+k*(46*sin(s*.0097+.4)+12*sin(s*.0219+1.2)+3.55*cos(s*.034))*(1-turn*.77)+turn*(76*sin(s*.0205)+6*cos(s*.039))
 const rawHeight=(1-.95*ct)*(.48+mixAt(s,'peak')*.5)*(24*sin(s*.0031)+8*sin(s*.0076+1.8)+3.3*sin(s*.013+1.4)) + snow*51 + field(s)*19
 const shore=max(smooth(28550,29120,s)*(1-smooth(31120,31680,s)),smooth(34200,34760,s)*(1-smooth(36560,37095,s)))
 const h=lerp(rawHeight,lakeLevel(s)+4.669+clamp(rawHeight*.119,-1.21,2.38),shore)
 const p={s,i,x,h,ct,gb,lk,br,snow,turn,tn,wd:5.45+ct*3.4,grass:stage(s).grass,rock:stage(s).rock,trees:mixAt(s,'trees'),peak:mixAt(s,'peak'),fall:autumn(s),field:field(s),side:s<7400?1:s<23000?-1:1}
 profiles.push(p)
}
let dist=0
for(let j=0;j<profiles.length;j++){
 const a=profiles[max(0,j-1)],q=profiles[j],b=profiles[min(j+1,profiles.length-1)]
 q.dx=(b.x-a.x)/4;q.dh=(b.h-a.h)/4;q.g=sqrt(q.dx*q.dx+1)
 q.yaw=Math.atan(q.dx);q.curve=(b.x+a.x-2*q.x)*.25/(q.g**3)
 dist+=step*q.g;q.dist=dist
}
export function pf(s){
 const i=Math.round((s+origin)/step)
 if(i>=0&&i<profiles.length)return profiles[i]
 const p=profiles[i<0?0:profiles.length-1]
 return {...p,s:i*step-origin,dx:0,dh:0,g:1,yaw:0,curve:0,dist:p.dist+s-p.s}
}
export function road(s){
 if(s< -origin||s>END+origin)return {...pf(s),s}
 const id=clamp((s+origin)/step,0,profiles.length-1.001),ix=floor(id),t=id-ix,a=profiles[ix],b=profiles[ix+1]
 return {s,x:lerp(a.x,b.x,t),h:lerp(a.h,b.h,t),dx:lerp(a.dx,b.dx,t),dh:lerp(a.dh,b.dh,t),g:lerp(a.g,b.g,t),yaw:lerp(a.yaw,b.yaw,t),wd:lerp(a.wd,b.wd,t),curve:lerp(a.curve,b.curve,t),dist:lerp(a.dist,b.dist,t)}
}
planTrails(pf,stops)
export const startDist=pf(0).dist,km=s=>(road(s).dist-startDist)/1000
export const legLen=(a,b)=>Math.abs(km(a)-km(b))
export function rest(s){const d=stage(s);return d.i===14?0:1-smooth(22,60,abs(s-d.spot-12))}
export const restSide=s=>{let p=pf(s);return p.gb>.2?-p.side:p.lk>.2?-1:1}
export function edge(p,dir){return p.wd+.65+(dir===restSide(p.s)?rest(p.s)*11:0)}
export function ground(p,offset){
 let f=pf(p.s),d=abs(offset),side=offset<0?-1:1
 if(d<p.wd+.56)return p.h-.085
 let r=max(0,d-edge(p,side)),z=p.s,xx=p.x+offset*min(1.35,p.g)
 let t=smooth(0,6,r)
 if(f.ct>.98&&r<165)return p.h-.085
 let n=(noise(xx*.012,z*.013)-.46)*1.8
 let rock=(noise(xx*.044,z*.027)-.48)
 let base=(1-f.ct)*(1-.78*f.field)*(n*min(r*.54,34)+rock*min(r*.38,5.3)+.075*r)
 let cliff=f.gb*(f.side===side?-min(39,r*1.45):min(160,r*(1.15+n*.42)))
 let v=lerp(base,base*.34+cliff,f.gb)
 if(f.lk&&side===1)v=lerp(v,-min(17,r*.72),f.lk)
 if(f.br)v=lerp(v,-min(58,5+r*3.5),f.br)
 return p.h-.085+v*t+smooth(50,220,r)*max(0,r-50)*(.25+f.peak*.29+noise(z*.003,xx*.003)*.5)*(1-f.lk*(side>0?1:0))
}
// The terrain renderer and both physics controllers sample the same triangle mesh.
// Beyond the detailed road corridor the surface continues as streamed highland tiles.
export const outer=640
export function backcountry(x,s){
 return 28+(noise(x*.0023,s*.0026)-.45)*173+(noise(x*.0079,s*.007)-.5)*39+7*noise(x*.019,s*.019)
}
const cacheRows=new Map()
export function terrainRow(s){
 if(cacheRows.has(s))return cacheRows.get(s)
 const p=pf(s),w=p.wd,bands=[0,w-.5,w+.7,w+2,w+4,w+7,w+10,w+13,w+18,w+23,w+31,w+42,w+57,w+76,w+94,w+115,w+139,w+166,w+198,w+235,w+277,w+325,w+380,w+440,w+510,outer]
 const rows=[-1,1].map(dir=>{
  let prev=-1
  return bands.map(r=>{
   let xx=p.x+r*dir*p.g
   let v=ground(p,r*dir)
   if(r>31){
    const t=smooth(32,340,r)
    const u=smooth(32,229,r)
    let d=lerp(r*p.g,r+(p.g-1)*35,u)
    d=max(prev+1.7,lerp(d,r-p.x*dir,smooth(160,510,r)))
    if(r===outer)d=outer-p.x*dir
    prev=d;xx=p.x+d*dir
    const rugged=(noise(xx*.004,s*.005)-.54)*180+noise(xx*.015,s*.012)*52
    const plateau=lerp(55+rugged,6+rugged*.28,p.field)
    let target=p.h+plateau-(dir>0?p.lk*97:0)
    const flatter=1-.86*p.field
    v=lerp(p.h+(v-p.h)*lerp(1,flatter,u),target,t)
    v=lerp(v,p.h-.085,p.ct*(1-smooth(150,345,r)))
    v=lerp(v,backcountry(xx,s),smooth(328,outer,r))
   }
   if(dir>0&&p.lk>0&&r>p.wd+.55){
    const beach=p.s<33200?1:.63
    const inland=p.lk/beach,z=lakeLevel(p.s),k=xx-p.x
    const width=p.s<33200?264+38*sin(s*.0172):129+15*cos(s*.0312)
    const depth=lerp(2.84,14.6,smooth(20,91,k))*(.74+.359*noise(s*.042,xx*.039))
    const near=p.h-.087-min(5.6,r-p.wd)*.083
    const basin=lerp(near,z-depth,smooth(7.35,p.s<33200?18.4:20.61,r))
    const raised=z+3+noise(xx*.042,s*.037)*11
    const farBank=1-smooth(width,width+51,k)
    let channel=lerp(v,basin,farBank)
    const rim=smooth(32,5,waterRow(p).hi-xx)
    channel=lerp(channel,max(raised,channel),rim)
    v=lerp(v,channel,smooth(.09,.86,inland)*(1-smooth(545,639,xx)))
   }
   return {x:xx,h:v,r}
  })
 })
 grade(rows,p)
 if(cacheRows.size>=2200)cacheRows.delete(cacheRows.keys().next().value)
 cacheRows.set(s,rows)
 return rows
}
// Positive and negative halves use opposite mesh diagonals.
export function terrainAt(x,s){
 if(abs(x)>=outer){
  const x0=outer+floor((abs(x)-outer)/16)*16,dir=x<0?-1:1
  const s0=floor(s/4)*4,t=(s-s0)/4,u=(abs(x)-x0)/16
  const a=backcountry(x0*dir,s0),b=backcountry((x0+16)*dir,s0)
  const d=backcountry(x0*dir,s0+4),q=backcountry((x0+16)*dir,s0+4)
  return u+t<=1?a+(b-a)*u+(d-a)*t:q+(b-q)*(1-t)+(d-q)*(1-u)
 }
 const s0=floor(s/4)*4,t=(s-s0)*.25
 const rows=terrainRow(s0),next=terrainRow(s0+4)
 const dir=x>lerp(rows[0][0].x,next[0][0].x,t)?1:-1,i=dir>0?1:0
 const a=rows[i],b=next[i]
 let j=1,k=a.length-1
 while(j<k){
  let m=(j+k)>>1
  if(dir*(x-lerp(a[m].x,b[m].x,t))>0)j=m+1
  else k=m
 }
 const m=j-1,u=a[i?j:m],v=b[i?m:j],cross=lerp(u.x,v.x,t),h=lerp(u.h,v.h,t)
 const e=dir*(x-cross)>0?j:m,end=lerp(a[e].x,b[e].x,t)
 return abs(end-cross)<1e-7?h:lerp(h,lerp(a[e].h,b[e].h,t),clamp((x-cross)/(end-cross)))
}
export function altitude(x,s){
 const p=road(s),o=abs((x-p.x)/p.g)
 if(o<=p.wd)return p.h
 if(pf(s).ct>.8&&o>=p.wd+.45&&o<p.wd+5.6)return p.h+.093
 if(o<p.wd+.55)return p.h-.033
 const n=branch(s)
 if(n&&abs(x-n.x)<3.98*n.g)return n.h
 return terrainAt(x,s)
}
export function waterRow(p){
 const wide=p.lk>.14,dir=wide?1:p.side
 const z=p.lk?lakeLevel(p.s):p.h-(13+p.br*3)
 const u=p.x+dir*(p.br>0?lerp(14,-60,p.br):wide?8:14)*p.g
 const v=wide?min(542,p.x+430*p.g):p.x+dir*98*p.g
 return {lo:min(u,v),hi:max(u,v),y:z}
}
export function waterAt(x,s){
 const n=floor(s/4)*4,p=pf(n),q=pf(n+4)
 if(!(q.lk||q.gb||q.br))return -Infinity
 const a=waterRow(p),b=waterRow(q),t=(s-n)/4
 if(x<lerp(a.lo,b.lo,t)||x>lerp(a.hi,b.hi,t))return -Infinity
 return lerp(a.y,b.y,t)
}
export const inTunnel=(x,s)=>pf(s).tn&&abs(x-road(s).x)<7.3*pf(s).g
export function exposure(x,s){
 if(!inTunnel(x,s))return 1
 for(const [start,end] of tunnels)if(s>=start&&s<=end)return 1-smooth(0,14,min(s-start,end-s))
 return 1
}
export function viewpointRange(x,s,q=stage(s)){
 const p=road(q.spot),side=restSide(q.spot)
 const dx=max(0,abs((x-p.x)/p.g)-16)
 return Math.hypot(dx,s-q.spot)
}
export const bin=n=>String(n).padStart(2,'0')
export const paintNames=['日照橙','冰川白','松石蓝','旷野绿','陨石灰','霞光红']
export const paints=[0xf27727,0xeee9d7,0x2b839c,0x687459,0x323a44,0xb42b21]
