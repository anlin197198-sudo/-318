import {clamp,min,max,hash} from './route'

// Weights are integral grams. Quantities stay integral across trades and save/load.
export const catalog=[
 ['鲜肉',520,34,'可炖煮配土豆。可在驿站购买，或带回草场猎物。'],
 ['鲜鱼',450,24,'刚出水的鱼。加上薄荷，在炉火上烤熟。'],
 ['野菌',160,12,'藏在落叶和树根之间，适合与青稞同煮。'],
 ['野莓',140,8,'林边灌木上的小红果。可直接吃，也能熬成果酱。',9,12],
 ['土豆',270,5,'炖菜的主料。驿站常年供应。'],
 ['青稞',300,8,'高原谷物。搭配酥油烙饼，或配野菌煮粥。'],
 ['饮用水',560,4,'可直接饮用，也可以烧茶、炖肉。沿岸可补给。',7,10],
 ['薄荷',45,6,'河谷草地里常见的香草，能给鱼和热茶添香。'],
 ['酥油',125,11,'驿站供应的奶制品，用来烙饼和煮茶。'],
 ['木柴',670,6,'营地外开火消耗一捆。也可以削成三支羽箭。'],
 ['厚皮',1300,64,'草场收获的厚皮。攒两张可以给背包加一对侧袋。'],
 ['羽箭',40,5,'装备猎弓后按 E 松弦。落空的箭可以在干地找回。'],
 ['土豆炖肉',890,69,'热腾腾的慢炖菜，适合出发前补充体力。',58,260],
 ['薄荷烤鱼',370,51,'外焦里嫩，一份就能支撑一段骑行。',41,180],
 ['野菌青稞粥',680,43,'菌香浓郁的厚粥，适合徒步前吃。',44,192],
 ['酥油青稞饼',360,34,'轻巧耐放，长途骑行时带上一份。',36,150],
 ['酥油茶',480,33,'加入薄荷的热茶，适合在雪线旁喝。',25,132],
 ['野莓果酱',235,31,'酸甜的果酱，少量就能补充能量。',23,110],
 ['猎弓',0,0,'徒步时按 1 装备。转向目标，等准星收紧后按 E 或单击放箭。'],
 ['钓竿',0,0,'站在岸边面向水面。按 2 装备，E 抛竿，咬钩时再按 E 收线。'],
 ['随身炉',0,0,'下车后按 3 选菜。搭好帐篷或靠近驿站做饭能节省木柴。'],
 ['双人帐篷',0,0,'在平整的陆地按 K 搭建或收起。附近按 E 可休息。'],
 ['旅行背包',0,0,'用两张厚皮缝制侧袋，扩充背包容量。'],
 ['车载储物箱',0,0,'在车内或距离车辆 6 米以内可以存取。']
].map(([name,g,buy,desc,food=0,bonus=0],id)=>({name,g,buy,desc,food,bonus,id}))

export const formulas=[
 [12,[[0,1],[4,1],[6,1]],6.3],
 [13,[[1,1],[7,1]],4.9],
 [14,[[2,1],[5,1],[6,1]],5.2],
 [15,[[5,1],[8,1]],4.8],
 [16,[[8,1],[6,1],[7,1]],4.1],
 [17,[[3,2]],4.5],
 [11,[[9,1]],0,3],
 [22,[[10,2]],0]
].map(([id,ingredients,duration,count=1],index)=>({id,ingredients,duration,count,index}))
const number=(x,a,b,def=0)=>typeof x==='number'&&Number.isFinite(x)?clamp(x,a,b):def
const total=a=>a.reduce((n,x,i)=>n+catalog[i].g*x,0)
const pack=(n,a)=>Array.from({length:18},(_,i)=>Math.floor(number(a?.[i]??n?.[i],0,10000)))
const fixedPoint=p=>p&&[p.s,p.x].every(v=>Number.isFinite(v)&&Math.abs(v)<1e7)
export const kg=g=>(g*.001).toFixed(2)
export function pantry(state,input){
 const field=state.field
 if(!input)field.wallet+=86
 const long=number(input?.clock,0,1e9)
 const entries=Object.entries(input?.taken||{}).filter(([k,v])=>typeof k==='string'&&k.length<=64&&Number.isFinite(v)&&v>long&&v<=long+2400)
 const d=field.supplies={
  bag:pack([1,0,1,3,2,2,4,2,1,2,0,9,0,0,0,0,0,0],input?.bag),
  box:pack([0,0,0,0,3,3,4,0,2,5,0,6],input?.box),
  clock:long,level:Math.floor(number(input?.level,0,3)),sat:number(input?.sat,0,100,68),
  taken:Object.fromEntries(entries),drops:[],station:null,
  count:pack([],input?.count),meal:number(input?.meal,0,600)
 }
 for(const q of input?.drops||[]){
  if(fixedPoint(q)&&q.expires>long&&Array.isArray(q.contents)){
   const contents=q.contents.filter(a=>Array.isArray(a)&&Number.isInteger(a[0])&&a[0]>=0&&a[0]<18&&Number.isInteger(a[1])&&a[1]>0&&a[1]<42)
   if(contents.length)d.drops.push({x:q.x,s:q.s,expires:q.expires,contents,type:q.type===0?0:1,bundle:!!q.bundle,yaw:Number(q.yaw)||0,scale:number(q.scale,.66,1.27,1),code:typeof q.code==='string'?q.code:''})
  }
 }
 let station=input?.station
 if(fixedPoint(station)&&Number.isInteger(station.index)&&station.index>=0&&station.index<6)d.station={x:station.x,s:station.s,index:station.index,done:number(station.done,0,long+8)}
 state.meal=d.meal
 const capacity=()=>26000+d.level*5000
 const mass=()=>total(d.bag)
 const can=(id,amount=1,bag=true)=>total(bag?d.bag:d.box)+catalog[id].g*amount<=(bag?capacity():90000)
 const sync=()=>{
  state.bagMass=mass()/1000;state.trunkMass=total(d.box)/1000;d.meal=state.meal
 }
 sync()
 function take(id,n=1){
  if(!can(id,n))return false
  d.bag[id]+=n;sync();return true
 }
 function shift(id,toBox,all=false){
  const from=toBox?d.bag:d.box,to=toBox?d.box:d.bag
  const amount=min(all?from[id]:1,Math.floor(((toBox?90000:capacity())-total(to))/catalog[id].g))
  if(amount<1||from[id]<amount)return toBox?'车载箱空间不足':'背包空间不足'
  from[id]-=amount;to[id]+=amount;sync()
  return (toBox?'存入车载箱　':'取回背包　')+catalog[id].name+' ×'+amount
 }
 function eat(id){
  const q=catalog[id]
  if(!q?.food||!d.bag[id])return '这件物品不能直接食用'
  if(d.sat>99&&state.meal>=q.bonus)return '已经吃饱了，留着下一段路再吃'
  d.sat=min(100,d.sat+q.food)
  state.meal=min(600,state.meal+q.bonus);d.bag[id]--;d.count[4]++
  sync();return q.name+'　·　体力加成还剩 '+Math.ceil(state.meal)+' 秒'
 }
 function price(id,region,sell){
  const base=catalog[id].buy
  return max(1,Math.round(base*(.82+hash(id+118,region+39)*.37)*(sell?.67:1)))
 }
 function trade(id,region,sell){
  if(!Number.isInteger(id)||id<0||id>=18)return ''
  const value=price(id,region,sell)
  if(sell){
   if(!d.bag[id])return '背包里没有这件物品'
   d.bag[id]--;field.wallet+=value;d.count[5]+=value
  }else{
   if(field.wallet<value)return '旅费不足，可以卖出物品或接公路委托'
   if(!take(id))return '背包空间不足'
   field.wallet-=value
  }
  sync()
  return (sell?'卖出 ':'购入 ')+catalog[id].name+'　'+(sell?'+':'−')+value+' 元'
 }
 function needs(f,free){
  return f.duration&&!free?[...f.ingredients,[9,1]]:f.ingredients
 }
 function reason(f,free){
  if(f.id===22&&d.level>=3)return '背包已满级'
  if(f.duration&&d.station)return d.station.done>d.clock?'炉上正在烹饪':'先取走上一份菜'
  let g=mass()
  for(const [id,amt] of needs(f,free)){
   if(d.bag[id]<amt)return '缺少'+catalog[id].name
   g-=catalog[id].g*amt
  }
  if(f.id!==22&&g+catalog[f.id].g*f.count>capacity())return '背包空间不足'
  return ''
 }
 function craft(index,free,site){
  const f=formulas[index],stop=reason(f,free)
  if(stop)return stop
  if(f.duration&&!fixedPoint(site))return '需要一块干燥空地'
  for(const [id,n] of needs(f,free))d.bag[id]-=n
  if(f.duration)d.station={x:site.x,s:site.s,index,done:d.clock+f.duration}
  else if(f.id===22)d.level++
  else d.bag[f.id]+=f.count
  sync()
  return ''
 }
 function serve(){
  if(!d.station||d.station.done>d.clock)return false
  const f=formulas[d.station.index]
  if(!take(f.id,f.count))return false
  d.station=null;d.count[3]++;return f.id
 }
 function tick(h,effort){
  const l=d.clock
  d.clock+=h
  d.sat=max(0,d.sat-h*(.021+.037*effort))
  if(Math.floor(l/4)!==Math.floor(d.clock/4)){
   for(const k of Object.keys(d.taken))if(d.taken[k]<=d.clock)delete d.taken[k]
   d.drops=d.drops.filter(q=>q.expires>d.clock||q.bundle)
  }
 }
 return {d,sync,can,take,shift,eat,price,trade,craft,serve,needs,reason,capacity,mass,box:()=>total(d.box),tick}
}
