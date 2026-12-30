// Original diversions in the game's own coordinate system. Stations use a
// levelled terrace; all vehicles, maps, vegetation and physics share these rows.
const plans=[
 [1128,1752,-1,177,42,'竹海小院','竹编师','向晴','我把第一节竹筒留给了山上的风。顺着风铃往上走，回头还能看到蓉城的楼。','bamboo'],
 [2748,3372,1,157,41,'听雨茶寮','制茶人','陈伯','先在檐下歇歇。等云散开，沿坡的茶垄一直铺到公路旁。','tea'],
 [5232,5856,-1,205,44,'河谷邮亭','邮递员','陆行','有些信跟着大车，有些要推着自行车送。站到崖边就能看见河谷里的弯道。','post'],
 [8496,9120,-1,177,49,'风雪观测站','气象员','许珂','山口的风向变得快。抬头看看风向袋，它是这里最忙的家伙。','weather'],
 [10560,11324,1,192,38,'白杨暗房','摄影师','程远','我喜欢在太阳快落山时拍这片树。光从树干中穿过去，叶子会像在发亮。','photo'],
 [13152,14040,-1,292,74,'云上起飞场','飞行员','格桑','我每天第一件事是来这里看云。上面有整条山路的弧线，欢迎你也飞一圈。','flight'],
 [16128,16892,-1,217,40,'牧风驿站','牧场主','洛桑','清晨我常来这儿看风车。如果看见牦牛，把脚步放轻，别惊着它们。','ranch'],
 [18936,19560,1,157,32,'江岸果园','果农','林秋','赶路的人常把箱子留在树下。果子晒了一天的太阳，傍晚闻起来最甜。','fruit'],
 [21156,21920,1,251,48,'赤岩工坊','修车师','杜杭','这条小路弯多，骑车下坡别急着踩。旧零件我都收起来了，能拼成一辆新车。','cycle'],
 [24168,25056,-1,252,61,'回声营地','领队','白川','天黑了就点盏灯，等朋友们回来。这里的弯道，换个方向又是另一种景色。','camp'],
 [27096,28152,-1,265,98,'雪线星台','观星人','桑吉','白天这里的雪很亮。等到夜里，白雪反倒把天衬得更深了。','sky'],
 [29460,30084,-1,205,47,'湖光画室','画师','唐棠','湖水没有固定的颜色。早晨像灰蓝的纸，到了下午，整座山都能映进去。','art'],
 [32064,32688,-1,177,40,'林中木屋','护林员','阿松','雨停以后，脚印会留在泥里。我就是沿着一串脚印，找到这片林间空地的。','forest'],
 [34800,35564,-1,192,46,'花间蜂场','养蜂人','卓玛','你来得正好。桃花开过的那几天，从坡顶一路往下看，河两边全是粉色。','honey'],
 [38880,39644,-1,251,58,'日光书屋','书店主','江月','到拉萨了，还想再走一会儿吗？书架上留了一个空格，等你写自己的游记。','library']
]
const {min,max,sin,PI,abs,sqrt,floor,atan,hypot}=Math
const mix=(a,b,t)=>a+(b-a)*t
const ramp=(l,h,x)=>{let a=max(0,min(1,(x-l)/(h-l)));return a*a*(3-2*a)}
export const routes=[]
const cells=new Map()
export function planTrails(pf,stops){
 if(routes.length)return
 for(let [i,[start,end,side,span,rise,name,role,host,story,kind]] of plans.entries()){
  const a=pf(start),b=pf(end),len=end-start,mid=(start+end)/2,high=max(a.h,b.h)+rise
  const way={i,start,end,mid,high,name,role,host,story,kind,side,st:stops[i],nodes:[],len}
  function bend(t){
   const d=sin(PI*t)
   const wave=(i%2?-1:1)*(24*sin(4*PI*t+i*.75)+12*sin(6*PI*t))*d*d
   return mix(a.x,b.x,t)+side*(span*d+wave+1.72)
  }
  const X=way.x=bend(.5)
  let dist=0
  for(let s=start;s<=end;s+=4){
   const p=pf(s),delta=abs(s-mid),t=(s-start)/len
   const x=mix(X,bend(t),ramp(30,132,delta)),offset=(x-p.x)*side/p.g
   const k=ramp(22,len/2,delta),linear=ramp(26,52,delta)*max(0,min(1,(delta-32)/(len*.5-32)))
   const h0=mix(high,s<mid?a.h:b.h,k*.57+linear*.43)
   const age=min(s-start,end-s),h=mix(p.h,h0,ramp(8,56,age)*ramp(p.wd+1,p.wd+11,offset))
   const prev=way.nodes.at(-1)
   if(prev)dist+=hypot(x-prev.x,h-prev.h,4)
   const node={s,x,h,dist,way,plaza:1-ramp(26,52,delta)}
   cells.set(s,node);way.nodes.push(node)
  }
  way.dist=dist
  const rows=way.nodes
  for(let j=0;j<rows.length;j++){
   const p=rows[j],u=rows[max(0,j-1)],v=rows[min(rows.length-1,j+1)]
   const dx=p.dx=(v.x-u.x)/(v.s-u.s)
   p.yaw=atan(dx);p.g=sqrt(1+dx*dx)
   p.curve=!j||j===rows.length-1?0:(v.x+u.x-2*p.x)/(16*p.g**3)
  }
  way.station=branch(mid)
  routes.push(way)
 }
}
export const rowAt=s=>cells.get(s)
export function branch(s){
 const a=cells.get(floor(s*.25)*4)
 if(!a||s>a.way.end)return null
 const b=cells.get(a.s+4)||a,t=(s-a.s)*.25
 return {x:mix(a.x,b.x,t),s,h:mix(a.h,b.h,t),dx:mix(a.dx,b.dx,t),g:mix(a.g,b.g,t),yaw:mix(a.yaw,b.yaw,t),curve:mix(a.curve,b.curve,t),plaza:mix(a.plaza,b.plaza,t),dist:mix(a.dist,b.dist,t),way:a.way}
}
export function onPath(x,s,padding=0){
 const p=branch(s)
 return !!p&&abs(x-p.x)<(6.35+padding+23*p.plaza)*p.g
}
export function placeOn(way,fraction){
 const n=way.nodes,d=max(0,min(1,fraction))*way.dist
 let a=0,b=n.length-1
 while(b-a>1){let mid=(a+b)>>1;if(n[mid].dist<d)a=mid;else b=mid}
 return branch(mix(n[a].s,n[b].s,(d-n[a].dist)/(n[b].dist-n[a].dist)))
}
// Additional longitudinal edges keep the gravel surface stitched to the
// original terrain. The number of columns is constant, including on chunk seams.
export function grade(rows,p){
 const n=cells.get(p.s)
 for(const [i,dir] of [[0,-1],[1,1]]){
  const row=rows[i]
  const live=n&&n.way.side===dir
  const center=live?(n.x-p.x)*dir:0
  const apron=live?7*n.g+n.plaza*22:0
  const width=live?min(79,15+abs(n.h-p.h)*.47+apron):0
  if(live)for(const a of row){
   const d=abs(a.x-n.x)
   const u=(1-ramp(apron,apron+width,d))*ramp(p.wd-.13,p.wd+.34,a.r)*ramp(-1,5,min(p.s-n.way.start,n.way.end-p.s))
   a.h=mix(a.h,n.h-.076,u)
  }
  // Intermediate vertices on the flanks keep the road bed smooth even when
  // the native landscape has only one vertex every 40–80 metres.
  const old=row.slice()
  for(let k of [-1.34,-1,-.586,.586,1,1.34]){
   let d=live?center+k*apron:0
   if(!live||d<(p.wd+.7)*p.g||d>abs(old.at(-1).x-p.x)-2)d=(p.wd+1.05+(1.34+k)*.64)*p.g
   const x=p.x+dir*d
   let j=1
   while(j<old.length-1&&dir*(x-old[j].x)>0)j++
   const a=old[j-1],b=old[j]
   let f=(x-a.x)/(b.x-a.x),h=mix(a.h,b.h,f)
   if(live&&abs(x-n.x)<apron*1.4)h=mix(h,n.h-.076,(1-ramp(apron,apron+width,abs(x-n.x)))*ramp(-1,5,min(p.s-n.way.start,n.way.end-p.s)))
   row.push({x,h,r:mix(a.r,b.r,f)})
  }
  // Carve a short run-out below each windsock. The valley opens out towards
  // the highway before the natural grade resumes beyond the take-off path.
  if(live&&abs(p.s-n.way.mid-2)<81){
   const u=1-ramp(14,81,abs(p.s-n.way.mid-2))
   for(const v of row){
    const d=(n.x-v.x)*dir-29
    if(d<=0||v.r<p.wd+.86)continue
    const lip=mix(n.h-.076,p.h+1.9,ramp(0,max(31,center-35),d))
    v.h=mix(v.h,min(v.h,lip),u*ramp(p.wd+1,p.wd+9,v.r))
   }
  }
  row.sort((a,b)=>dir*(a.x-b.x))
 }
 return rows
}
