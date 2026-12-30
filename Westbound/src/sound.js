// Vehicle and weather sound are synthesized from live simulation parameters.
import {pf,inTunnel,road as profile} from './route'
let ctx,master,motor,growl,road,air,rain,skid,bass,breath,enabled=true,rx=null,song
let phase=0,rub,noise,lastRattle=-1,bikeImpact=0
export function wake(){
 if(!enabled)return
 if(ctx){if(ctx.state==='suspended')ctx.resume();return}
 try{
  ctx=new AudioContext()
  let out=ctx.createDynamicsCompressor();out.connect(ctx.destination)
  master=ctx.createGain();master.gain.value=.0001;master.connect(out)
  let buf=noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
  let a=buf.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
  function layer(type,hz,filter,q=.7){
   let node
   if(type==='noise'){node=ctx.createBufferSource();node.buffer=buf;node.loop=true}
   else{node=ctx.createOscillator();node.type=type;node.frequency.value=hz}
   let eq=ctx.createBiquadFilter();eq.type=filter;eq.frequency.value=hz;eq.Q.value=q
   let gain=ctx.createGain();gain.gain.value=.0001;node.connect(eq);eq.connect(gain);gain.connect(master);node.start(ctx.currentTime)
   return {node,eq,gain}
  }
  motor=layer('sawtooth',118,'lowpass');bass=layer('triangle',122,'lowpass')
  growl=layer('noise',260,'bandpass',2.45);road=layer('noise',820,'lowpass')
  air=layer('noise',500,'bandpass',.7);rain=layer('noise',5900,'highpass')
  rub=layer('noise',2400,'bandpass',2.2);skid=layer('noise',1800,'bandpass',4);breath=layer('noise',132,'bandpass',2)
 }catch{ctx=null;enabled=false}
}

// Foley layers, all short filtered transients. No music or external files.
export function fieldSound(name){
 if(!enabled||!ctx||!master)return
 const t=ctx.currentTime
 function rustle(start,freq,decay,volume,quality=1,end=.72){
  const osc=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),n=t+start
  osc.buffer=noise;filter.type='bandpass';filter.frequency.setValueAtTime(freq,n)
  filter.frequency.exponentialRampToValueAtTime(freq*end,n+decay)
  filter.Q.value=quality
  gain.gain.setValueAtTime(.00001,n);gain.gain.exponentialRampToValueAtTime(volume,n+.008)
  gain.gain.exponentialRampToValueAtTime(.00001,n+decay)
  osc.connect(filter).connect(gain).connect(master);osc.start(n,Math.random());osc.stop(n+decay+.01)
 }
 if(name==='arrow'){rustle(0,290,.175,1,1.8);rustle(.013,2480,.36,.27,1.1,.38);rustle(.008,150,.43,.46,17)}
 if(name==='land'){rustle(0,141,.394,.91,1.58);rustle(.013,770,.18,.35)}
 if(name==='bite'||name==='splash'){
  for(let i=0;i<8;i++)rustle(i*.038,420+Math.random()*1440,.215,.24,3,1.9)
  if(name==='bite')for(let i=0;i<4;i++)rustle(.081*i,4120,.17,.31,17)
 }
 if(name==='pick'){rustle(0,1950,.34,.28);rustle(.12,556,.2,.22)}
 if(name==='throw')rustle(0,630,.47,.22,.87,3.52)
 if(name==='fire')rustle(0,210,.49,.38)
 if(name==='sizzle'||name==='fire')for(let i=0;i<9;i++)rustle(.091*i,800+Math.random()*4320,.15+i*.014,.063)
 if(name==='kettle'){rustle(0,880,.32,.52,13);rustle(.082,2160,.42,.47,21)}
}
export function enable(v){enabled=v;if(v)wake();if(!v&&master)master.gain.setTargetAtTime(.0001,ctx.currentTime,.05);if(song)song.muted=!v}
export function tap(hz=370,dur=.08,level=.035,type='sine'){
 if(!enabled||!ctx)return
 const o=ctx.createOscillator(),g=ctx.createGain(),n=ctx.currentTime
 o.type=type;o.frequency.value=hz;o.frequency.exponentialRampToValueAtTime(hz*.65,n+dur)
 g.gain.setValueAtTime(.0001,n);g.gain.linearRampToValueAtTime(level,n+.008);g.gain.exponentialRampToValueAtTime(.0001,n+dur)
 o.connect(g);g.connect(ctx.destination);o.start(n);o.stop(n+dur+.008)
}
let impact=null
function footfall(f,t){
 const p=profile(f.s),surface=pf(f.s),roadway=Math.abs(f.x-p.x)/p.g<p.wd+.5
 const volume=f.bend>.6?.34:Math.min(1,.39+f.speed*.11)
 function rustle(hz,delay,duration,volume,q){
  const node=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),g=ctx.createGain(),a=t+delay
  node.buffer=noise;eq.type='bandpass';eq.frequency.value=hz;eq.Q.value=q
  g.gain.setValueAtTime(.0001,a);g.gain.linearRampToValueAtTime(volume,a+.012)
  g.gain.exponentialRampToValueAtTime(.0001,a+duration)
  node.connect(eq);eq.connect(g);g.connect(master);node.start(a,Math.random()*1.45);node.stop(a+duration+.015)
 }
 if(f.depth>.06){
  rustle(640,0,.4,volume*.39,.7);rustle(2400,.026,.46,volume*.21,1.6)
 }else{
  rustle(148,0,.2,volume*(roadway?.77:.55),1)
  rustle(roadway?1100:surface.snow>.4?4800:2910,.013,roadway?.12:.27,volume*(roadway?.13:.21),1.2)
 }
}
function strike(hit,t){
 const p=hit.strength,metal=hit.kind==='steel'||hit.kind==='vehicle'
 const pan=ctx.createStereoPanner()
 pan.pan.value=-hit.side*.73;pan.connect(master)
 function burst(delay,freq,level,decay,q){
  let start=t+delay,g=ctx.createGain(),a
  if(q){
   a=ctx.createBufferSource();a.buffer=noise
   const eq=ctx.createBiquadFilter();eq.type='bandpass';eq.Q.value=q
   eq.frequency.setValueAtTime(freq,start);eq.frequency.exponentialRampToValueAtTime(freq*.42,start+decay)
   a.connect(eq);eq.connect(g)
   a.start(start,Math.random()*1.8)
  }else{
   a=ctx.createOscillator()
   a.frequency.setValueAtTime(freq,start);a.frequency.exponentialRampToValueAtTime(38,start+decay*.51)
   a.connect(g);a.start(start)
  }
  g.connect(pan)
  g.gain.setValueAtTime(.0001,start);g.gain.linearRampToValueAtTime(level*p,start+.002)
  g.gain.exponentialRampToValueAtTime(.0001,start+decay)
  a.stop(start+decay+.003)
 }
 burst(0,145,.61,.18+.37*p,0)
 burst(0,420,2.6,.23+.23*p,.77)
 burst(.003,metal?3720:1070,metal?1.33:.78,.12+.15*p,1.1)
 if(metal){
  burst(.022,hit.kind==='vehicle'?945:1320,1.2,.33+.22*p,6)
  if(p>.2)for(let i=0;i<4;i++)burst(.058+.04*i+Math.random()*.034,1300+Math.random()*3800,.55/(i+1),.08+.07*p,3.3)
 }
 if(p>.35)burst(.087,82,.17,.29*p,0)
}
export function transferStep(dest,inside){
 if(!ctx||!enabled||!noise)return
 footfall({...dest,bend:inside?1:0,depth:0,speed:inside?.63:1.16},ctx.currentTime)
}
export function sound(c,foot,state,raining,driving,gas,slide,vol){
 if(!ctx||!enabled)return
 const gear=foot.gear,fly=gear?.type==='wing',bike=gear?.type==='bike'
 const t=ctx.currentTime,k=gear?Math.abs(foot.speed):Math.hypot(c.speed,c.lateral),a=k*3.6
 let set=(param,v,s=.12)=>param.setTargetAtTime(v,t,s)
 set(master.gain,driving?vol*.68:.0001)
 const load=(c.throttle||0)*(c.shift>0?.56:1),overrun=!gas&&c.engineDrag>.32?Math.min(1,c.engineDrag):0
 const rev=fly?48+gear.power*83+1.64*Math.sin(gear.spin*.743):16+(c.rpm||840)*.0227+load*2.7+Math.sin(state.time*8)*.68
 const inCab=state.board?Math.min(1,Math.max(0,(state.board.time-1.97)/1.09)):foot.on?0:1
 const m=fly?.644:bike?.001:.056+.944*inCab
 set(motor.node.frequency,rev,.043);set(bass.node.frequency,rev*.5,.051)
 set(motor.eq.frequency,rev*2.1);set(bass.eq.frequency,rev*1.8)
 set(motor.gain.gain,(.032+.048*load+.010*overrun)*m,.048);set(bass.gain.gain,(.042+.00072*k+.025*load)*m,.065)
 set(growl.eq.frequency,rev*2);set(growl.gain.gain,(.063+.102*load+.037*overrun)*m,.045)
 set(road.gain.gain,fly?.0001:bike?(foot.grounded?.0111*k*(.94+.21*Math.sin(gear.spin*5)):.0001):foot.on&&foot.swim?.081:!foot.on&&!c.grounded?.0001:.0036*k+c.bump*.087)
 set(road.eq.frequency,(bike?749:380)+12*k)
 if(bike&&driving&&foot.grounded){
  if(!bikeImpact&&gear.bump>.28)strike({kind:'dirt',strength:gear.bump*.57,side:0},t)
  bikeImpact=gear.bump>.158
  if(k>.92&&t-lastRattle>Math.max(.034,.426/k)){
   const src=ctx.createBufferSource(),g=ctx.createGain(),eq=ctx.createBiquadFilter()
   eq.type='bandpass';eq.frequency.value=gear.power>.14?1460:3140;eq.Q.value=2.7
   src.buffer=noise;src.connect(eq);eq.connect(g);g.connect(master)
   g.gain.setValueAtTime((.048+.0011*k)*(gear.power>.24?.65:1),t)
   g.gain.exponentialRampToValueAtTime(.0001,t+.029)
   src.start(t,.12+(Math.abs(gear.spin)%1));src.stop(t+.033);lastRattle=t
  }
 }
 set(air.gain.gain,(.083-.049*inCab)+(fly?.0081:bike?.0043:.0017)*k+Math.sin(state.time*.85)*.022)
 set(air.eq.frequency,(fly?825:432)+Math.sin(state.time*.41)*143)
 set(rain.gain.gain,(foot.on?inTunnel(foot.x,foot.s):inTunnel(c.x,c.s))?.0001:raining*.044)
 const loss=foot.on||!c.grounded?0:Math.max(c.slip||0,c.absActive*.29,Math.min(.85,Math.abs(c.lateral||0)*.052))
 set(skid.gain.gain,loss>0&&k>2?loss*Math.min(.126,k*.011)*(1-(c.wet||0)*.35)*(c.mu<.35?.54:1):.0001,.047)
 set(skid.eq.frequency,Math.min(2260,739+k*27+Math.sin(state.time*19)*112+521*loss),.041)
 set(breath.gain.gain,.045+.042*c.bump)
 set(rub.gain.gain,.43*c.scrape*(.81+.18*Math.cos(state.time*81)),.024)
 set(rub.eq.frequency,1150+k*50+Math.sin(state.time*47)*310,.015)
 if(c.contact&&c.contact!==impact){
  impact=c.contact
  if(driving&&state.time-impact.time<.15)strike(impact,t)
 }
 const actor=state.board?state.board.enter&&state.board.elapsed<state.board.walk?state.board.preview:null:foot
 if(driving&&actor&&actor.on&&actor.grounded&&actor.amp>.23&&phase!==Math.floor(actor.step/Math.PI)){
  footfall(actor,t);phase=Math.floor(actor.step/Math.PI)
 }
}
// A two-reed car horn. Both fundamentals sound concurrently through a resonator.
export function horn(sport){
 if(!enabled||!ctx)return
 const t=ctx.currentTime
 for(const hz of sport?[417,501]:[355,442]){
  const o=ctx.createOscillator(),g=ctx.createGain(),eq=ctx.createBiquadFilter()
  o.type='sawtooth';o.frequency.setValueAtTime(hz*.95,t);o.frequency.linearRampToValueAtTime(hz,t+.028)
  o.frequency.linearRampToValueAtTime(hz*.98,t+.345)
  eq.type='lowpass';eq.Q.value=1.5;eq.frequency.value=hz*2.16
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.107,t+.014)
  g.gain.setValueAtTime(.089,t+.264);g.gain.exponentialRampToValueAtTime(.0001,t+.358)
  o.connect(eq);eq.connect(g);g.connect(master);o.start(t);o.stop(t+.366)
 }
}
export function selectTrack(file,notify){
 if(!file)return
 if(song)song.pause()
 if(rx)URL.revokeObjectURL(rx)
 rx=URL.createObjectURL(file);song=new Audio(rx);song.loop=true;song.volume=.32;song.muted=!enabled
 song.play().then(()=>notify('正在播放  ·  '+file.name)).catch(()=>notify('请更换为浏览器支持的音频文件'))
}
export function radio(notify){
 if(!song)return document.getElementById('audiofile').click()
 if(song.paused){song.play().catch(()=>{});notify('车载音乐播放中')}else{song.pause();notify('车载音乐已暂停')}
}
let pausedSong=false
export function silence(flag){
 if(!song)return
 if(flag&&!song.paused){pausedSong=true;song.pause()}
 else if(!flag&&pausedSong){pausedSong=false;song.play().catch(()=>{})}
}

// Latch click, seal compression, sheet-metal resonance and a short secondary detent.
export function doorSound(close,side,sport){
 if(!ctx||!enabled||!noise)return
 const now=ctx.currentTime,pan=ctx.createStereoPanner()
 pan.pan.value=side*.53;pan.connect(master)
 function noiseHit(delay,hz,q,amp,dur){
  const t=now+delay,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain()
  src.buffer=noise;filter.type='bandpass';filter.Q.value=q;filter.frequency.value=hz*(sport?1.14:1)
  g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(amp,t+.0025);g.gain.exponentialRampToValueAtTime(.0001,t+dur)
  src.connect(filter);filter.connect(g);g.connect(pan);src.onended=()=>{src.disconnect();filter.disconnect();g.disconnect()};src.start(t,1.05);src.stop(t+dur+.009)
 }
 if(close){
  noiseHit(0,156,.86,1.92,.317);noiseHit(.009,472,2.12,.86,.19)
  noiseHit(.026,2780,1.64,.35,.072);noiseHit(.057,783,4.1,.31,.093)
 }else{
  noiseHit(0,2950,2.3,.42,.076);noiseHit(.039,865,2.21,.82,.124)
  noiseHit(.062,236,.82,.68,.212);noiseHit(.155,368,1.5,.095,.38)
 }
}
