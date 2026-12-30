import {validMapping} from './controller'
// Portable, user-initiated backups. Only these game keys can be imported.
import {stage} from './route'
import {initField} from './excursion'
import {initFleet} from './motorpool'
import {pantry} from './pantry'
import {readDamage} from './bodywork'

const tag='Westbound318',keys=['west318.v2','west318.prefs2','west318.fields.v1']
const pictures=Array.from({length:19},(_,i)=>i<15?'west318.photo.'+i:'west318.wild.'+(i-15))
const finite=(v,max=1e7)=>Number.isFinite(v)&&Math.abs(v)<max
const valid=p=>!!p&&finite(p.x)&&finite(p.s)
const point=p=>({x:p.x,s:p.s,yaw:finite(p.yaw)?p.yaw:0})
const waypoint=p=>({x:p.x,s:p.s,name:String(p.name||'收藏地点').replace(/[<>&"']/g,'').slice(0,72),mail:Number.isInteger(p.mail)&&p.mail>=0&&p.mail<15?p.mail:undefined})
const ensure=value=>{if(!value)throw Error('存档结构或数据异常，原进度未改动。')}
const tally=(v,n=1e9)=>finite(v,n)&&v>=0?v:0
function decode(v){
 if(!v||v.game!==tag||v.version!==1)throw Error('请选择本游戏导出的 .json 存档。')
 const {journey:j,settings:o,field:f,photos:imgs}=v
 ensure(valid(j)&&finite(j.hour,24.01)&&j.hour>=0&&o&&f&&imgs&&f.supplies)
 const trip={...point(j),hour:j.hour,arrived:!!j.arrived,damage:readDamage(j.damage)}
 for(const k of ['travel','photoTotal','biked','flown','walked','stamps','spots','sightings'])trip[k]=tally(j[k])
 if(j.camp){ensure(valid(j.camp));trip.camp=point(j.camp)}
 if(j.explorer){
  const e=j.explorer,r=e.ride;ensure(valid(e))
  trip.explorer={...point(e),look:finite(e.look)?e.look:0}
  if(r){
   ensure(['wing','bike'].includes(r.type)&&finite(r.y)&&finite(r.v,150)&&finite(r.vy,200))
   trip.explorer.ride={type:r.type,y:r.y,v:r.v,vy:r.vy,phase:finite(r.phase)?r.phase:0,landing:!!r.landing}
  }
 }
 const options={sportESC:!!o.sportESC,lock:[540,720,900,1080].includes(o.lock)?o.lock:900}
 for(const key of ['sensitivity','brakeFeel'])options[key]=[0,1,2].includes(o[key])?o[key]:1
 options.mapping=validMapping(o.mapping)?o.mapping:null
 options.driverHands=o.driverHands!==false
 options.vibration=[0,1,2].includes(o.vibration)?o.vibration:0
 for(const [k,max] of Object.entries({color:5,model:1,look:6,coat:2,outfit:7,quality:2,weather:4,mode:3})){
  ensure(Number.isInteger(o[k])&&o[k]>=0&&o[k]<=max)
  options[k]=o[k]
 }
 for(const k of ['enabled','pack','scarf','assist','autoClock','first'])options[k]=!!o[k]
 options.cruise=[55,82,104].includes(o.cruise)?o.cruise:82
 options.volume=Math.min(1,tally(o.volume,2))
 const field=initField(f),bag=f.supplies
 field.pins=field.pins.map(waypoint)
 if(field.nav)field.nav=waypoint(field.nav)
 field.fleet=initFleet(f.fleet)
 field.records=field.records.map(x=>tally(x))
 field.wallet=Math.floor(tally(f.wallet));field.finished=f.finished|0
 field.jobs=Array.from({length:45},(_,i)=>tally(f.jobs?.[i])|0)
 ensure(['bag','box','count'].every(k=>Array.isArray(bag[k])&&bag[k].length===18&&bag[k].every(x=>Number.isInteger(x)&&x>=0&&x<=10000)))
 ensure(Array.isArray(bag.drops)&&bag.drops.length<=5000)
 const p=pantry({field},bag)
 ensure(p.mass()<=p.capacity())
 const photos={}
 for(const k of pictures){
  const image=imgs[k]
  if(!image)continue
  ensure(typeof image==='string'&&image.length<1.5e6&&/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(image))
  photos[k]=image
 }
 return {journey:trip,settings:options,field,photos}
}
function commit(next){
 const values=[next.journey,next.settings,next.field].map(x=>JSON.stringify(x))
 const all=[...keys,...pictures],store=window.localStorage
 const before=all.map(k=>store.getItem(k))
 const clear=()=>all.forEach(k=>store.removeItem(k))
 try{
  clear()
  keys.forEach((k,i)=>store.setItem(k,values[i]))
  for(const k of pictures)if(next.photos[k])store.setItem(k,next.photos[k])
 }catch(e){
  clear()
  all.forEach((k,i)=>{if(before[i]!=null)store.setItem(k,before[i])})
  throw e
 }
}
const where=j=>stage(j.explorer?.s??j.s).name
export function backup(snapshot,restore){
 const $=id=>document.getElementById(id)
 const screen=$('saveManager'),picker=$('readBackup'),load=$('loadProgress'),notice=$('saveStatus')
 const summarize=({journey:j,field,photos})=>where(j)+'　·　已到访 '+((j.stamps>>>0).toString(2).split('1').length-1)+' 站　·　¥ '+field.wallet+'　·　'+Object.keys(photos).length+' 张缩略图'
 let current=null,pending=null
 const reset=()=>{
  load.hidden=true;pending=null;picker.value='';notice.className=''
  notice.textContent='可把导出的文件带到另一台电脑，在这里载入。'
 }
 $('openSaves').onclick=()=>{
  const data=snapshot(),photos={}
  for(const k of pictures)try{const img=localStorage.getItem(k);if(img)photos[k]=img}catch{}
  current={game:tag,version:1,...data,photos}
  reset()
  $('saveSummary').textContent=data.journey?summarize(current):'开始旅程后可导出存档，也可以直接载入已有存档。'
  $('writeBackup').disabled=!data.journey
  screen.showModal()
 }
 $('closeSaves').onclick=()=>screen.close()
 screen.onclose=()=>{pending=current=null;picker.value=''}
 $('writeBackup').onclick=()=>{
  if(!current?.journey)return
  const a=document.createElement('a'),day=new Date()
  const url=URL.createObjectURL(new Blob([JSON.stringify(current)],{type:'application/json'}))
  a.href=url;a.download='向西318-存档-'+where(current.journey)+'-'+day.getTime()+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)
  if(!pending)notice.textContent='存档已交给浏览器下载。请保留这个 JSON 文件。'
 }
 $('chooseBackup').onclick=()=>{reset();picker.click()}
 picker.onchange=async()=>{
  const file=picker.files[0]
  if(!file)return
  try{
   if(file.size>8388608)throw Error('文件过大，请检查是否选对存档。')
   const value=await file.text()
   if(!screen.open||picker.files[0]!==file)return
   pending=decode(JSON.parse(value))
   notice.textContent='即将载入　'+summarize(pending)+'。确认后会替换当前进度、设置和相册。可先导出当前存档。'
   notice.className='review';load.hidden=false
  }catch(e){
   load.hidden=true;pending=null
   notice.textContent=e instanceof SyntaxError?'无法读取 JSON，原进度未改动。':e.message
  }
 }
 load.onclick=()=>{
  if(!pending)return
  try{commit(pending)}catch{notice.textContent='浏览器没有足够的存储空间或已禁用存储，载入未完成。';return}
  restore()
 }
}
