import atlas from './bag.webp'
import {catalog,kg,formulas} from './pantry'
import {clamp,stops} from './route'
const $=id=>document.getElementById(id)
const art=id=>'<i class="sItem" style="clip-path:inset('+([12,13,14,15,16,17].includes(id)?'3% 2% 12% 2%':id>17?'8% 3% 0 2%':id>=6?'2% 3% 6% 3%':'1% 2% 4% 2%')+');background-position:'+id%6*20+'% '+Math.floor(id/6)*100/3+'%"></i>'
const button=(action,label,primary=false,disabled=false)=>'<button type="button" data-inv="'+action+'" class="'+(primary?'affirm':'')+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
const symbols={
 pine:'M12 2 6 10h3l-5 7h16l-5-7h3ZM12 17v5',
 water:'M2 10q3-3 5 0t5 0t5 0t5 0M2 16q3-3 5 0t5 0t5 0t5 0M14 5h6',
 shop:'M4 11v9h16v-9M2 10l3-6h14l3 6M2 10q2 4 5 0 2 4 5 0 3 4 5 0 2 4 5 0M10 20v-5h4v5',
 fire:'M9 21C-1 17 8 11 7 8c2 0 3 2 3 3 4-3 0-8 3-9 0 4 14 13 2 19 1-2-1-6-2-7-1 2-4 4-4 7Z'
}
const icon=k=>'<svg viewBox="0 0 24 24"><path d="'+symbols[k]+'"/></svg>'
const tag=(k,txt,title)=>'<button data-inv="go-'+k+'" title="'+title+'">'+icon(k)+txt+'　↗</button>'
export function packUI({state,f,p,available,market,fuel,save,journey,cook,equip,drop,close,discard,notify}){
 const d=p.d
 const bag=$('satchel')
 bag.style.setProperty('--sheet','url('+atlas+')')
 bag.innerHTML=`<main class="kitBox">
  <header><div><small class="eyebrow">G318　/　FIELD KIT</small><h2>随身行装</h2></div>
   <nav id="kitTabs">
    <button data-inv="tab0">背包</button><button data-inv="tab1">车载箱</button><button data-inv="tab2">烹饪与制作</button><button data-inv="tab3">驿站交易</button><button data-inv="tab4">装备</button>
   </nav>
   <div id="kitMoney"></div><button id="closeKit" data-inv="back" class="icon close" aria-label="关闭背包">×</button></header>
  <div class="kitBody"><article>
    <div id="kitNumbers"></div>
    <div id="kitGrid"></div>
    <div id="kitStatus"></div>
   </article>
   <aside id="kitDetail"></aside>
  </div>
  <footer><div><small>快速出发</small>
  `+tag('pine','理塘草场','徒步抵达牦牛出没的草场')+tag('water','然乌湖岸','抵达适合垂钓的水边')+tag('shop','前往驿站','抵达本段的驿站')+
  '<span id="potJump"></span></div><span id="kitMsg">Tab　收起背包</span></footer></main>'
 let mode=0,sel=0,note='',qty=0
 const tabs=$('kitTabs'),detail=$('kitDetail'),grid=$('kitGrid')
 function draw(message=''){
  note=message
  const near=available(),shop=market(),free=fuel(),box=mode===1,trading=mode===3,craft=mode===2,tool=mode===4
  const items=box?d.box:d.bag
  const weight=box?p.box():p.mass(),cap=box?90000:p.capacity()
  let ids=tool?[18,19,20,21,22,23]:craft?formulas.map(f=>f.id):Array.from({length:18},(_,i)=>i)
  if(!ids.includes(sel))sel=ids[0]
  const q=catalog[sel],n=items[sel]||0
  for(let i=0;i<tabs.children.length;i++)tabs.children[i].classList.toggle('selected',i===mode)
  $('kitMoney').innerHTML='<small>旅费</small> ¥ '+state.field.wallet.toLocaleString('zh-CN')
  const amount=(label,value,fraction,type='')=>'<div class="barSlot '+type+'"><div>'+label+'<b>'+value+'</b></div><div class="meterLine"><i style="width:'+clamp(fraction)*100+'%"></i></div></div>'
  $('kitNumbers').innerHTML=amount(box?'车载箱':'背包负重',kg(weight)+' / '+cap/1000+' kg',weight/cap)+amount('饱腹',Math.round(d.sat)+'%',d.sat/100,'fed')+'<div class="kitClock">加餐效果<b>'+(state.meal>0?Math.ceil(state.meal)+' 秒':'无')+'</b></div>'
  grid.className=tool?'six':craft?'eight':''
  grid.innerHTML=ids.map((id,index)=>{
   const o=catalog[id],a=items[id]||0,formula=craft&&formulas[index],ready=craft&&!p.reason(formula,free)
   const label=craft?(id===22?'背包扩容':o.name):o.name
   const status=trading?'¥ '+p.price(id,shop.index,false):tool?['1','2','3','K','Lv '+(d.level+1),'90 kg'][index]:craft?(ready?'可制作':'需准备'):'×'+a
   return '<button class="kitTile '+(sel===id?'chosen ':'')+(!a&&!trading&&!craft&&!tool?'unowned ':'')+(ready?'ready':'')+'" data-item="'+id+'" aria-label="'+o.name+' '+status+'">'+art(id)+'<span>'+label+'</span><b>'+status+'</b></button>'
  }).join('')
  const sub=craft?(free?'已接入营火，免耗木柴':'随身炉每次消耗一捆木柴'):trading?shop.near?shop.name+'　·　交易开放':'抵达'+shop.name+'后可以交易':box?(near?'点选物品可取回背包':'离车超过 6 米，仅可查看'):'采集 '+d.count[0]+'　·　狩猎 '+d.count[1]+'　·　钓鱼 '+d.count[2]+'　·　做饭 '+d.count[3]
  $('kitStatus').innerHTML='<span>'+sub+'</span><span>'+(craft?'炉上只做一份':tool?'随身工具不计负重':trading?'已售 ¥ '+d.count[5]:box?'上限 90 kg':'背包等级 '+(d.level+1))+'</span>'
  let name=craft&&sel===22?'背包扩容':q.name
  const category=tool?'随身装备':craft?sel<12||sel===22?'手工制作':'营地食谱':sel<9?'野外食材':sel<12?'工具与材料':'熟食'
  let desc=q.desc,meta='',actions=''
  if(craft){
   const recipe=formulas.find(j=>j.id===sel),reason=p.reason(recipe,free)
   const need=p.needs(recipe,free)
   desc=sel===22?'缝制侧袋，永久提高 5 kg 背包容量。':sel===11?'将木柴削成三支羽箭。':q.desc
   meta='<div class="needs">'+need.map(([id,num])=>'<div class="'+(d.bag[id]<num?'short':'')+'"><span>'+catalog[id].name+'</span><b>'+d.bag[id]+' / '+num+'</b></div>').join('')+'</div>'
   actions=button('make',reason||(recipe.duration?'生火烹饪　'+recipe.duration+' 秒':'制作　×'+recipe.count),true,!!reason)
   if(reason&&sel!==22)actions+=button('tab3','查看驿站货架')
  }else if(tool){
   const hot=sel-18
   actions=button('use',sel===22?'制作侧袋':sel===23?'查看车载箱':sel===20?'挑选食谱':sel===21?'搭建 / 收起':'装备'+name,true)
  }else{
   const info=(label,val)=>'<div>'+label+'<b>'+val+'</b></div>'
   meta='<div class="itemSpec">'+info('背包 / 车载箱',d.bag[sel]+' / '+d.box[sel])+info('单重 / 当前总重',kg(q.g)+' / '+kg(q.g*n)+' kg')+
   (q.food?info('饱腹 / 加成时长','+'+q.food+'% / '+q.bonus+' 秒'):info('驿站收购价','¥ '+p.price(sel,shop.index,true)))+'</div>'
   if(trading){
    actions=shop.near?button('buy','买入　¥ '+p.price(sel,shop.index,false),true)+button('sell','卖出　¥ '+p.price(sel,shop.index,true),false,!n):button('go-shop','前往'+shop.name+'　↗',true)
   }else if(box)actions=button('shift',near?'取出一件':'靠近车辆取出',true,!n||!near)+(n>1&&near?button('moveAll','尽量取出'):'')
   else{
    if(q.food&&n)actions+=button('eat',sel===6?'饮用':'食用',true)
    else actions+=button('recipe',sel===11||sel===10?'手工制作':'查看食谱',true)
    if(n)actions+=near?button('shift','存进车载箱')+(n>1?button('moveAll','尽量存入'):''):button('drop','放下一件',false,!f.on||f.swim||!!f.gear)
    else actions+=button('tab3','去货架看看')
   }
  }
  detail.innerHTML='<div class="showItem">'+art(sel)+'</div><div class="kitText"><small>'+category+(tool?'':craft?'':'　/　持有 '+n)+'</small><h3>'+name+'</h3><p>'+desc+'</p>'+meta+'</div><div class="kitActs">'+actions+'</div>'
  $('potJump').innerHTML=d.station?tag('fire',d.station.done>d.clock?'回到炉边':'取餐','回到炉边'):'' 
  $('kitMsg').textContent=message||'Tab　收起背包'
  $('kitMsg').classList.toggle('active',!!message)
 }
 function key(k){
  if(k==='Escape'||k==='Tab'){close();return}
  if(k==='Digit3'){mode=2;sel=12;draw();return}
  if(k==='KeyQ'||k==='KeyE'){
   mode=(mode+(k==='KeyQ'?4:1))%5;selectDefault();draw();return
  }
  const id=grid.querySelector('.chosen')
  let list=[...grid.children],idx=list.indexOf(id)
  if(k==='Enter'){detail.querySelector('button:not(:disabled)')?.click();return}
  let delta={ArrowLeft:-1,ArrowRight:1,ArrowUp:-(mode===2?4:mode===4?3:6),ArrowDown:mode===2?4:mode===4?3:6}[k]
  if(delta)list[(idx+list.length+delta)%list.length].click()
 }
 function selectDefault(){
  if(mode===2)sel=12
  if(mode===4)sel=18
  if(mode===1)sel=Math.max(0,d.box.findIndex(n=>n>0))
  if(mode!==2&&mode!==4&&sel>17)sel=0
 }
 bag.onclick=e=>{
  const el=e.target.closest('button')
  if(!el||el.disabled)return
  if(el.dataset.item!=null){sel=+el.dataset.item;draw();return}
  const cmd=el.dataset.inv||''
  if(cmd==='back'){close();return}
  if(cmd.startsWith('tab')){mode=+cmd.slice(3);selectDefault();draw();return}
  if(cmd.startsWith('go-')){const msg=journey(cmd.slice(3));if(msg)draw(msg);return}
  if(cmd==='recipe'){
   const recipe=formulas.find(r=>r.id===sel)||formulas.find(r=>r.ingredients.some(([i])=>i===sel))
   mode=2;sel=recipe?.id||12;draw();return
  }
  if(cmd==='use'){
   if(sel===20||sel===22){mode=2;sel=sel===20?12:22;draw();return}
   if(sel===23){mode=1;selectDefault();draw();return}
   close(true);equip(sel);return
  }
  let msg=''
  if(cmd==='make'){
   const r=formulas.find(o=>o.id===sel)
   msg=cook(r)
   if(!msg&&r.duration)return
   if(!msg)msg=sel===22?'已扩充至 '+p.capacity()/1000+' kg':'制作完成　'+catalog[sel].name+' ×'+r.count
  }
  if(cmd==='eat')msg=p.eat(sel)
  if((cmd==='shift'||cmd==='moveAll')&&available())msg=p.shift(sel,mode===0,cmd==='moveAll')
  if(cmd==='drop')msg=drop(sel)
  if(cmd==='buy'||cmd==='sell'){
   const m=market()
   if(m.near)msg=p.trade(sel,m.index,cmd==='sell')
  }
  save();draw(msg)
 }
 return {key,draw,open(tab=0,id){
  mode=tab;selectDefault()
  if(id!=null)sel=id
  draw()
 },peek:()=>({mode,sel,note})}
}
