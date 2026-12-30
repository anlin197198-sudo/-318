async()=>{
 const t=test,{kit:k,foot:f,state,c,keys,telemetry}=t,d=k.p.d,p=k.p
 const issues=[],logs=[],ok=(v,x)=>{if(!v)issues.push(x)},n=id=>d.bag[id]
 const tick=(dur,simWild=true)=>{
  for(let j=0;j<Math.round(dur*90);j++){
   t.physics(1/90,0,0,()=>{})
   k.step(1/90)
   if(simWild&&j%3===0)t.wildlife(f.on?f:c,state,f.on,1/30,false)
  }
  t.pose(0,0,0,0);k.pose();k.refresh(true)
 }
 const button=t.button
 const click=cmd=>{let a=document.querySelector('[data-inv="'+cmd+'"]');if(!a||a.disabled){issues.push('missing or disabled button '+cmd);return}a.click()}
 const choose=id=>document.querySelector('[data-item="'+id+'"]').click()
 t.action('start');t.state.weather=1
 button('Tab');ok(t.screen()==='satchel','open bag')
 let start=n(0),box=d.box[0],m=p.mass()
 choose(0);click('shift');ok(n(0)===start-1&&d.box[0]===box+1&&p.mass()===m-520,'trunk in')
 click('tab1');choose(0);click('shift');ok(n(0)===start&&d.box[0]===box&&p.mass()===m,'trunk out')
 click('go-pine')
 t.wildlife(f,state,true,-1.92,false)
 ok(t.fauna.every(a=>a.pace>=0&&a.pace<=t.species[a.type].speed),'ignore stale frame after screen change')
 tick(1.9)
 ok(f.on&&k.tool===1&&k.current.tracking?.a.type===0&&!k.current.tracking.block,'aim yak')
 const before=n(11)
 button('KeyE');tick(1.56)
 const drop=d.drops.find(q=>q.code)
 ok(!!drop&&d.count[1]===1&&n(11)===before-1,'bow hit')
 logs.push(telemetry.shot)
 if(drop){
  const yaw=Math.atan2(drop.x-f.x,drop.s-f.s)
  state.walkView=yaw;keys.add('KeyW');keys.add('ShiftLeft')
  for(let i=0;i<41&&Math.hypot(f.x-drop.x,f.s-drop.s)>1.48;i++)tick(.111)
  keys.clear();tick(.36)
  ok(k.current.near?.kind==='loot','walk to loot')
  button('KeyE');tick(.31)
  ok(n(0)===start+4&&n(10)===1&&!d.drops.includes(drop),'collect once')
  ok(!t.fauna.some(a=>a.id===drop.code&&a.group.visible),'hide taken')
 }
 button('Digit3');choose(12)
 let raw=n(0),fuel=n(9),water=n(6),supper=n(12)
 click('make');tick(1)
 ok(d.station&&d.station.index===0&&n(0)===raw-1&&n(6)===water-1,'start pot')
 if(!d.station)logs.push(k.ui.peek())
 else{
  const wood=n(9)
  ok(wood===fuel||wood===fuel-1,'fuel cost')
  button('Tab');click('go-water');tick(6)
  ok(d.station&&n(12)===supper,'food waits')
  button('Tab');click('go-fire');tick(.25)
  ok(k.current.near?.kind==='pot','return pot')
  button('KeyE');tick(.4);ok(n(12)===supper+1&&!d.station,'receive one')
  button('Tab');click('tab0');choose(12);click('eat')
  ok(n(12)===supper&&state.meal>220&&d.sat>95,'meal')
  click('go-water')
 }
 if(k.tool!==2)k.journey('water')
 tick(.2)
 button('KeyE');tick(1.84)
 ok(k.current.cast?.water,'cast')
 logs.push(telemetry.shot)
 tick(3.19)
 let scan=0
 while(k.current.cast&&!k.current.cast.bite&&scan++<24)tick(.073)
 if(!k.current.cast?.bite){
  if(!k.current.cast){button('KeyE');tick(1.8)}
  while(!k.current.cast?.bite&&scan++<100)tick(.082)
 }
 ok(k.current.cast?.bite,'bite registered');button('KeyE');tick(.1)
 ok(n(1)===1&&d.count[2]===1,'one fish')
 state.walkView=-Math.PI/2;button('KeyE');tick(2.4)
 ok(!k.current.cast&&n(1)===1&&['落地','遮挡'].includes(telemetry.shot?.hit),'land no fish')
 k.release()
 let offsetBefore=d.box[5]
 ok(!k.available(),'remote trunk')
 button('Tab');click('tab1');choose(5)
 ok(document.querySelector('[data-inv="shift"]').disabled&&d.box[5]===offsetBefore,'remote read only')
 click('go-shop');tick(.03)
 ok(k.market().near&&t.screen()==='satchel'&&k.ui.peek().mode===3,'reach market')
 let wallet=state.field.wallet,region=k.market().index,meat=n(0);choose(0);click('sell')
 ok(n(0)===meat-1&&state.field.wallet===wallet+p.price(0,region,true),'sell')
 const buy=p.price(0,region,false);click('buy');ok(n(0)===meat&&state.field.wallet===wallet+p.price(0,region,true)-buy,'buy')
 click('tab2');choose(11);let v=n(11),w=n(9);click('make')
 ok(n(11)===v+3&&n(9)===w-1,'arrow craft')
 click('back');tick(.11);k.journey('pine');tick(.5);k.release()
 if(drop)ok(!t.fauna.some(a=>a.id===drop.code&&a.group.visible),'no duplicate animals')
 k.refresh(true)
 const fruit=k.current.local.find(o=>o.kind==='fruit')
 if(fruit){
  const a=fruit.q
  t.mountFoot(a.x-.32,a.s,0);tick(.21);const n0=n(a.id)
  button('KeyE');tick(.08)
  ok(n(a.id)>=n0+a.n&&d.taken[a.code]>d.clock,'forage')
 }else issues.push('forage spawn')
 k.save()
 const save=JSON.parse(localStorage['west318.fields.v1'])
 ok(save?.supplies?.bag?.[11]===n(11)&&save.wallet===state.field.wallet&&save.supplies.count[1]===1,'persistent')
 logs.push({meal:Math.round(state.meal),count:d.count.slice(0,6),kg:state.bagMass,box:state.trunkMass})
 return {issues,logs}
}
