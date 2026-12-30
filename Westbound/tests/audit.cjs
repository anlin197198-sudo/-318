const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright')
const verify=require('./physics.cjs')
const work=path.resolve(__dirname,'..')
const read=n=>fs.readFileSync(path.join(__dirname,n+'.js'),'utf8')
const local=pathToFileURL(path.join(work,'westbound.html')).href
const exe=process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'
const round=x=>Number(x.toFixed(3))
async function audit(){
 const data={unit:verify(),handling:require('./handling.cjs')(),before:require('./before.json')},errors=[]
 const b=await chromium.launch({executablePath:exe,headless:true,args:['--enable-unsafe-swiftshader','--disable-crashpad-for-testing','--disable-crash-reporter','--noerrdialogs']})
 try{
  const p=await b.newPage({viewport:{width:1280,height:720},offline:true})
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,500))})
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
  await p.goto(local)
  assert.equal(await p.evaluate(()=>!!window.test),true,'Run node build.cjs --debug first')
  const cmp=await p.evaluate('('+read('baseline')+')()')
  data.compare={tap:cmp.tapS.series[0][1],coast:cmp.coast.end[1],lock:round(cmp.lock.wheel),service:round(cmp.S.dist),emergency:round(cmp.ShiftS.dist)}
  assert.equal(data.compare.lock,450)
  assert.ok(data.compare.tap>data.before.afterBrake200ms&&data.compare.coast<data.before.afterCoast5s)
  for(let n of ['handling-road','patches','queue','road-braking','rig','contact','sweep','air','courses','follow','outdoors']){
   const result=data[n]=await p.evaluate('('+read(n)+')()')
   if(result.issues)assert.deepEqual(result.issues,[],n)
   console.log(n,'PASS')
  }
  const ledger=await p.evaluate(()=>{const p=test.kit.p;p.sync();test.setSave();return [p.d.bag,p.d.box,p.d.count,test.state.field.wallet]})
  await p.reload();await p.evaluate(()=>test.action('start'))
  assert.deepEqual(await p.evaluate(()=>{const p=test.kit.p;return [p.d.bag,p.d.box,p.d.count,test.state.field.wallet]}),ledger)
  data.resume=true
  data.damage=await p.evaluate(()=>{
   const t=test,{c,traffic,state,keys}=t
   t.car.switchType(0);t.enter(29900)
   const p=t.road(c.s);state.assist=false;c.speed=20;c.yaw=p.yaw+1.44;c.x=p.x+3.94*p.g
   for(let v of traffic)v.s=c.s+260+v.i*12
   for(let i=0;i<180;i++)t.physics(1/90,0,0,()=>{})
   t.pose(0,0,0,0);t.show('pause');t.setSave()
   return c.bodyDamage?.front||0
  })
  assert.ok(data.damage>.05,'collision damage must be visible')
  await p.reload()
  const repair=await p.evaluate(()=>{
   test.action('start');const before=test.c.bodyDamage?.front||0
   test.button('KeyR');test.pose(0,0,0,0);test.setSave()
   return [before,test.c.bodyDamage,JSON.parse(localStorage.getItem('west318.v2')).damage]
  })
  assert.deepEqual(repair,[data.damage,null,null])
  data.repair=true
  console.log('save / reload / body repair PASS')
  for(let n of ['roam','boarding','sports','cartrails','roads','fleet','jobs']){
   const r=data[n]=await p.evaluate('('+read(n)+')()')
   if(n==='sports')assert.deepEqual(r.filter(o=>!Array.isArray(o.bike)||o.bike[0]!==100||!(o.wing>10)||o.land||o.stop),[],'all bike and wing starts')
   else assert.deepEqual(r.issues||r.bad||r.fail,[],n)
   if(n==='jobs')assert.equal(r.complete,45)
   console.log(n,'PASS')
  }
  const run=data.drive=await p.evaluate('('+read('drive')+')({step:1/90,full:true})')
  assert.deepEqual(run.issues,[],'end-to-end drive')
  assert.equal(run.coverage.length,15)
  console.log('main route PASS',run.coverage.length,'stops')
  await p.reload()
  const play=data['road-input']=await p.evaluate('('+read('road-input')+')()')
  assert.deepEqual(play.issues,[],'manual steering and braking on the route')
  assert.equal(play.rows.length,15)
  console.log('route manual controls PASS')
  assert.deepEqual(errors,[])
 }finally{await b.close()}
 const out=path.resolve(process.argv[2]||path.join(work,'lab-report'))
 fs.mkdirSync(out,{recursive:true})
 fs.writeFileSync(path.join(out,'向西318-物理原始数据.json'),JSON.stringify(data,null,2))
 fs.writeFileSync(path.join(out,'向西318-物理测试.md'),report(data))
 console.log('PASS audit',out)
}
function report(d){
 const markdown=(cols,rows)=>['| '+cols.join(' | ')+' |','|'+cols.map(()=>':---').join('|')+'|',...rows.map(r=>'| '+r.join(' | ')+' |')].join('\n')
 const car=['越野车','双门车'],ground=['干地','雨天','雪地']
 const hits=d.unit.hits.reduce((s,[,n])=>s+n,0),checks=d.air.check
 const spread=Math.max(...checks.map(x=>x[1]))-Math.min(...checks.map(x=>x[1]))
 const hitLabels=['斜擦钢栏','高速撞栏','低速撞栏','同向追尾','迎面对撞','偏置追尾']
 const rise=d.air.jump
 const road=d['road-braking'].rows
 const coverage=d.drive.coverage.map(q=>q[0]).join(' → ')
 const rows=d.rig.rows.filter(a=>a[1]===80)
 const game=d.outdoors.logs
 return `# 向西 318 · 物理试验记录

本次数据来自本地 Chrome 离线执行的调试版，自动运行通过。所有米、秒、千克均按游戏世界单位计。路线经过压缩，车辆为虚构车型。下列数值用于检验游戏内部的一致性，不能作为真实道路制动距离、车辆性能或出行安全依据。

**在游戏里复测**　按 F8 选择试验，右侧调节参数，再点击橙色实测按钮。按 Enter 可重测，Esc 返回试验场，旅途中的位置和携带物不变。实测时 P 暂停，英文句号逐步前进 1/90 秒，右上角导出 CSV。弯道、坡道和跟车场地可手动驾驶。在正常驾驶中按 F7 展开实时数据，S 渐进制动，Shift＋S 急刹，停稳松开再按 S 倒车，空格为手刹，5 切换静止驻车，R 复位并修复车身。

## 驾驶操控　/　F6 练车场

### 键盘减速与紧急制动

下面的直道试验以 80 km/h 开始，水平柏油、空载、自动挡、标准刹车响应。从输入开始计距。轻点列在 0.20 秒读速度，普通制动按住 S，急刹按住 Shift＋S。F6 走与旅程相同的驾驶逻辑。F8 的自动制动台与跟车反应试验从触发时刻直接给足制动压力，排除了按键渐进过程。

${markdown(['车型','路面','轻点后 km/h','按住 S 停车 m','Shift＋S 停车 m'],d['handling-road'].brakes.filter(q=>q[2]==='S').map(([v,k,z,a,b])=>[car[v],ground[k],a.toFixed(2),b.toFixed(2),d['handling-road'].brakes.find(q=>q[0]===v&&q[1]===k&&q[2]==='FS')[4].toFixed(2)]))}

### 起步与升挡

车辆从静止出发，干燥水平柏油、空载、公路辅助、自动挡。按 90 Hz 读取车速，列出达到目标速度的首个时刻，单位为秒。深踩的效果来自动力请求和自动换挡时机，轮胎依然限制起步牵引力。

${markdown(['车型','油门','30 km/h','60 km/h','80 km/h','100 km/h','120 km/h'],d.handling.launch.map(([v,k,...ts])=>[car[v],k==='W'?'W':'Shift＋W',...ts.map(n=>n.toFixed(2))]))}

### 同一条件下旧版与本版的差别

使用越野车、干燥水平路面、无附加载荷。松油门一项从 80 km/h 开始，整个 5 秒不踩踏板。方向盘一项在静止状态下持续右转 1.6 秒，记录单侧角度。旧数据来自改动前保存的游戏版本，文件校验值在 before.version。两版对照时关闭转向辅助，轮胎和车身试验均采用 90 Hz 输入。旧版驾驶舱以当时实际绘制的旋转量计。

${markdown(['测项','旧版','本版'],[
 ['轻点 0.2 秒时的速度 km/h',d.before.afterBrake200ms,d.compare.tap],
 ['松油门 5 秒后 km/h',d.before.afterCoast5s,d.compare.coast],
 ['驾驶舱右转到头 °',round(d.before.lockAt1_6s),d.compare.lock],
 ['按住 S 刹停 m',round(d.before.serviceStop),d.compare.service],
 ['Shift＋S 刹停 m',round(d.before.emergencyStop),d.compare.emergency]])}

### 反打是否改变车辆轨迹

F6 以 65 km/h 起步，公路辅助、空载、900° 方向盘。两次都按住 D 到 0.78 秒，在 0.29 至 0.71 秒间拉手刹，在 0.71 至 1.70 秒间补油。反打组在松开 D 后按 A 到 1.21 秒，对照组不再打方向。数字取 4 秒时的车头朝向和地速，峰值角为全程车身中心速度方向与车头的最大偏差。没有按得分或固定角度修改车身朝向。

${markdown(['车型','路面','反打峰值侧滑 °','反打后朝向 °','不反打朝向 °','反打后 km/h','不反打 km/h'],d['handling-road'].rows.filter(q=>q[2]).map(([v,k,r,peak,angle,len,speed,yaw])=>{
 const b=d['handling-road'].rows.find(q=>q[0]===v&&q[1]===k&&!q[2])
 return [car[v],ground[k],...[peak,yaw,b[7],speed,b[6]].map(x=>x.toFixed(1))]
}))}

### 主线手动控制

在 15 个实际游戏站点分别让越野车从 60 km/h 开始制动，干地、初始朝向沿路、保持直行，距离为水平投影的累计路程。表中的坡度为游戏里起点的近似纵坡，路段坡度和轮下路面可继续改变。两种制动均检查了是否停稳及沿途有无碰撞。这批数据不代表真实川藏线。

${markdown(['站点','起点坡度 %','按住 S 刹停 m','Shift＋S 刹停 m'],d['road-input'].rows.map(([name,k,a,b])=>[name,k.toFixed(1),a.toFixed(2),b.toFixed(2)]))}

用前文的漂移按键序列，在成都起点前方 32 米处从 65 km/h 开始右转，取 1.4 秒时的车头朝向变化量，两组在该时刻都尚未撞物。

${markdown(['车型','反打时车头偏转 °','不反打时车头偏转 °','反打时方向盘向左最大转角 °'],d['road-input'].runs.filter(x=>x[1]).map(x=>[car[x[0]],x[8].toFixed(1),d['road-input'].runs.find(y=>y[0]===x[0]&&!y[1])[8].toFixed(1),(-x[7]).toFixed(1)]))}

### 漂移示范和跟练

F6 中的 H 示范采用固定的转向、手刹和油门输入。J 跟练时，另一辆模拟车单独计算青色轨迹。在两辆车、三种路面上用相同的键盘输入跟练，每组核对 360 个物理步，最大位置误差为 ${Math.max(...d['handling-road'].lessons.map(a=>a[4])).toFixed(6)} m。干地另测了中途踩刹车接管示范，以及完全不按键时与参考车拉开 12 米以上的距离。

在 F8 手动坡道试验中另测了预踩制动。越野车在 19% 雪坡从静止开始，预先踩住脚刹时 4 秒位移为 ${d.courses.preload[0][1]} m。先松开 ${d.courses.preload[1][0]} 秒再按住 S 时，后溜 ${Math.abs(d.courses.preload[1][1]).toFixed(3)} m。两次最终车速均为零。

### 转向与轮胎

${markdown(['车型','总行程 °','单侧方向盘 °','内前轮 °','外前轮 °'],d['handling-road'].controls.filter(q=>q[2]>0).map(([v,range,hand,left,right])=>[car[v],range,hand,right,left]))}

键盘按压随车速逐步建立转角，外接方向盘取校准后的轴读数。车内方向盘与驾驶舱方向盘使用同一角度。前轮按阿克曼几何分别计算内外轮角度。每个 1/90 秒物理步分成 3 个轮胎积分子步，求前后轴侧偏、载荷转移、驱动和制动合力，并在车身坐标系内积分侧向速度和横摆角速度。手刹对后轮施力，松开后约 0.22 秒完全解除锁止。前后轴分别采用等效接地点。差速制动、ABS、牵引力控制和自动变速均为游戏近似。

将同一批带时间戳的短按输入按 ${d.handling.taps.length} 档显示帧率送入控制器，覆盖 10 到 240 帧/秒，逐帧率核对了 90 个物理步的键位。50 毫秒的刹车和右打被采样为 5 步，峰值方向盘转角 ${d.handling.taps[0][1]}°。这里改变的是输入送达频率，未测速显卡帧率。

独立求解器通过 ${d.handling.checks} 项检查，覆盖连续踏板、双向转角、倒车互锁、挡位保护、载荷和 ${d.handling.cornerStops.length} 组转向制动。无油门、水平路面的 ${d.handling.energy.samples} 次采样中，平动与横摆总动能的最大正增量为 ${d.handling.energy.worst}（单位质量、两倍动能）。浏览器试验核对了控制器状态、三维转角、训练回放标记、记录列及退出时的进度恢复。没有测量实体外设的输入延迟或力反馈。

## 01　成都路段制动

沿成都起始路段，以给定初速直接施加最大制动压力。自动驾驶、转向辅助和其他车流关闭。每个物理步累加三维位移，直至停车。额外载荷包括测试设置的行李，不计玩家反应时间。等坡复算使用同一轮胎和阻力函数，独立按平均坡度积分，供检查接线和步进误差。没有真实车辆标定数据。

${markdown(['车型','初速 km/h','增重 kg','路况','实测 m','时长 s','峰值 g','等坡复算 m','平均纵坡 %'],road.map(([v,k,l,r,...a])=>[car[v],k,l,ground[r],...a]))}

### 计算模型

采用重力加速度 9.80665 m/s²。按车身朝向取坡度，发动机驱动力受功率和总质量限制。轮胎的纵向力与转向横向力共用抓地上限。滚阻随地面变化，风阻随速度平方变化。平路制动中质量同时影响惯性和正压力，所以载重对紧急制动的直接影响较小。正纵坡为上坡。

${markdown(['车型','初速 km/h','平路干地 m','雨天 m','积雪 m','土路 m','上坡 8% m','下坡 8% m'],d.unit.rows.map(([v,...rest])=>[car[v],...rest]))}

## 02　接触、回弹和车损

以下为 80 km/h 初速的实车慢放记录，制动松开后滑行至撞击点。碰前与碰后均为速度大小，固定壁会反弹。迎面货车的起始速率为 30 km/h。车头形变指外壳和前端碰撞体的压缩参数。

${markdown(['车型','目标','横向错位 m','碰前 km/h','碰后 km/h','法向冲量 kN·s','角速度 rad/s','车头压缩 cm'],rows.map(([v,k,obj,off,...rest])=>[car[v],['固定壁','轿车','货车'][obj],off,...rest]))}

共跑过 ${d.rig.rows.length} 组碰撞试验，涵盖两种车型、30 / 80 / 120 km/h 以及正对、偏置、固定壁和迎面接触。理想一维对撞另算 ${d.unit.collisions.length} 组，校验动量守恒、恢复系数和碰后动能不增加。固定壁按外力冲量处理。试验退出时检查车、人和物品均恢复，另测正常驾驶的撞击、读档与 R 修复。

${markdown(['路况实测','初速 m/s','首次接触后纵速 m/s','冲击强度 0–1','角速度峰值 rad/s','姿态摆幅 rad'],d.contact.map(([k,a,v,first,force,spin,wobble],i)=>[hitLabels[i],v,first[1],force,spin,wobble]))}

车身采用平面刚体、多圆接触轮廓、法向冲量和切向摩擦近似，外加车身俯仰与侧倾阻尼。外壳顶点按撞击点和冲量局部收缩，具有上限。没有求解金属材料应力、结构断裂、轮胎温度或乘员伤害。

### 偏撞的时间步检查

车体与交通车之间通过连续检测求轮廓首次接触时刻，碰撞前后的速度分别作用于该步的剩余区间。正式驾驶和试验场均采用 1/90 秒固定物理步。下表使用不同显示帧间隔，给越野车相同的初速 80 km/h，目标为横向错位 1.5 米的静止轿车。另测了反向错位、1.25 米错位和无错位，合计 28 次。

${markdown(['设定帧率','法向冲量 kN·s','碰后 km/h','角速度 rad/s','车头形变 cm','记录时长 s'],d.sweep.rows)}

## 03　悬挂、离地与落地

用四轮位置采样地形，悬空时保留水平动量，重力改变垂直速度。落地按相对速度激发简化弹簧和阻尼。下表采用 1/180 秒的独立检验步长，从静止放下整车。时间解析值取 √(2h/g)，速度取 √(2gh)。悬挂有机械行程上限。

${markdown(['高度 m','实测时间 s','解析时间 s','实测落速 m/s','解析落速 m/s','压缩峰值 m'],d.air.falls.map(([h,t,v,y])=>[h,t,round(Math.sqrt(2*h/9.80665)),v,round(Math.sqrt(2*h*9.80665)),y]))}

另在游戏内的七段实际地形上，以同一初速沿坡面行驶。零值表示该段没有满足离地或回落条件。位置在游戏坐标系中标记，未对应真实公路桩号。

${markdown(['起始位置 s 坐标','最大间隙 m','最长离地 s','着地相对速度峰值 m/s'],d.air.slope)}

## 04　步行、弹道和水面

- 原地起跳相对地面最高 ${rise[0]} m，滞空 ${rise[1]} s。翻越低护栏时可借助手臂额外发力。
- 本次草场射箭命中距离 ${round(game[0].d)} m，飞行 ${round(game[0].t)} s。命中依赖实际飞行路径与移动目标体积相交。提供近准星辅助瞄准，未模拟风、箭杆振动和空气阻力。
- 在 15、24、30、60、90、144 帧时间步下，让一根直径 12 cm 的细栏处在不同子步位置。${hits} 次全部拦截。卸载栏杆后沿同一轨迹复测，全部畅通。
- 然乌岸边抛竿水平距离 ${round(game[1].d)} m，浮漂 ${round(game[1].t)} s 入水。反向抛到陆地没有钓获。鱼的咬钩按时间窗口判定，水面使用高度与水深检测。
- 实机连续完成取放行李、狩猎、徒步拾取、生火、中途离开、返回取餐、进食、抛竿收鱼、向陆地抛竿、驿站买卖、制作羽箭、采集和读档。库存、账目和统计回读一致。

## 05　弯道抓地与坡道起步

在独立场地测试 ${d.courses.turns.length} 组定圆转向与 ${d.courses.hills.length} 组坡道操作。独立场地使用规则的平面或斜面，隔离主路交通和障碍物，复用驾驶、轮胎和悬挂代码。以下分别列出半径 65 米、初速 80 km/h 的对照，以及越野车 19% 纵坡的对照。其余组合在原始数据中。

### 同速过弯

自动对照试验给定恒定车速和转向半径，按路面附着限制转弯速度。弧线终点按行驶距离计算，最多 80 米。车身中心的外偏取到圆心距离减去目标半径，越线由外侧前后轮轮心是否越过 3.28 米边线判定。自动对照和估算使用等速单轨模型，仅用于检验几何与附着上限。手动弯道和 F6 练车场使用完整的前后轴模型。

${markdown(['车型','路面','横向峰值 g','估算外偏 m','最大外偏 m','外轮越线'],d.courses.turns.filter(q=>q[1]===80).map(([v,,,s,g,a,b,k])=>[car[v],ground[s],g,a,b,k?'是':'否']))}

### 从静止开始的 4 秒坡道测试

正位移指向车头。松开制动会受坡度和滚阻影响，手刹按后轴附着上限估算，脚刹使用前后轴。越野车空载静态后轴载荷占比 45.5%，行驶中动态变化。驻车保持在测试中关闭。

${markdown(['纵坡 %','路面','驾驶操作','位移 m','末速 km/h','峰值纵向 g'],d.courses.hills.filter(q=>q[1]===19).map(([,k,s,,i,...a])=>[k,ground[s],['松开制动','脚刹','手刹','油门'][i],...a]))}

### 时间步对照

${markdown(['设定帧率','湿地 65 m 弯外偏 m','雪坡 19% 手刹位移 m'],d.courses.stepCheck)}

### 表面与高度检查

- 两辆车沿相同平面路径运动。在车底仍比路面高 ${d.patches.records.overRoof.height.toFixed(2)} m 的腾空样例中，主车已越过轿车，没有空中车损或轮胎印。同样路径贴地行驶时命中轿车，接触求解器的能量损失约 ${(d.patches.records.road.energyLoss/1000).toFixed(1)} kJ。
- 在游戏雪天取入口外、洞口内 7 米及洞内三个位置，主车附着系数依次为 ${d.patches.records.tunnel.join('、')}。洞口按 14 米渐变过渡。
- 普通驾驶在实际纵坡 ${d.patches.records.slope[1].toFixed(2)}% 上松开驻车，1.14 秒后的速度为 ${d.patches.records.slope[2].toFixed(2)} m/s。验证了自然溜坡、脚刹接住车辆、重新驻车及起步。
- 另做 261 组斜向刚体求解检查，验证摩擦锥、碰撞恢复关系、能量与两体线动量。车身刚性外壳内使用约化质量和转动惯量。实车运动额外限制极端角速度，用于游戏稳定性。

## 06　前车急刹

在独立平地将两车加到相同初速，净距以碰撞轮廓之间的距离计算。前车为质量 1,570 kg 的轿车，使用双门车轮胎和制动参数。前车刹车灯亮起时开始制动，后车保持初速至反应延迟结束。发生碰撞时使用普通驾驶的连续接触求解器，原始记录另保留约 0.45 秒的碰后运动。

对每辆车分别计算刹停理论值。减速度大小为 a + kv²，其中 a 是平路轮胎与滚阻合力除以质量，k 是空气阻力系数除以质量。独立积分得到停车距离 ln(1 + kv² / a) / (2k)。用初始净距加上前车停车距离，减掉后车反应距离和停车距离得到理论余量。负数表示轨迹会相交。表内追尾时最小净距取零，实际车辆没有按负净距穿过彼此。

${markdown(['路面','初速 km/h','初始净距 m','反应时间 s','反应距离 m','理论余量 m','最小净距 m','接触速差 km/h','法向冲量 kN·s'],d.follow.rows.filter(x=>x[0]===0&&x[2]===80).map(x=>[['干地','雨天','雪地'][x[1]],x[2],x[3],x[4],round(x[11]),round(x[6]),round(x[7]),x[8]?round(x[8]):'—',x[9]?round(x[9]):'—']))}

本次共测 ${d.follow.rows.length} 个工况，包含两款后车、三种附着条件与 0–230 kg 额外载荷。结果与两车独立停车距离推算的接触判断一致。未碰撞项目的理论停车余量和实测停车净距之差小于 4 cm。路面抓地力同时影响前车和后车，湿滑路面未必让两车间的距离变化更大。

### 湿地、80 km/h、初始净距 25 m、后车反应延迟 1 秒

${markdown(['设定帧率','接触速差 km/h','法向冲量 kN·s','总仿真时间 s'],d.follow.fpsRows)}

- 手动试驾时，前车会在随机时刻制动。亮灯时按住 S，直至本车停稳。按键检查覆盖了提前制动、亮灯后第 27 和 105 个物理步制动、不制动四个案例。
- 反应时间使用游戏内的仿真时钟。暂停、单步、画面更新速度和输入延迟都会影响记录，不能作为真实驾驶反应测验。
- 结果页按 R 回看三维记录，点击“前车亮灯”“后车制动”“首次接触”等标记可以查看各自时间点。黄色箭头表示主车受到的接触法线方向，长度不表示冲量大小。回放中位置、速度、车身压缩取自求解时保存的样本。火花、雨滴及声音等表现效果不回放。

### 主路排队制动

在成都路段让三辆同向轿车以 18 m/s 接近停在车道上的玩家车辆。临近队尾时逐步收油或制动。23 秒的停车测试结束后，玩家再次起步，记录 6 秒后的车队速度。距离是沿道路中心线估计的前后车壳间距。前车制动、车辆重新起步和车灯检查均用普通驾驶逻辑，未使用跟车试验的预设制动时刻。

${markdown(['路面','排队顺序','亮灯时净距 m','峰值减速度 m/s²','最小净距 m','停稳时刻 s','起步 6 秒后 km/h'],d.queue.rows.map(x=>[['干地','雨天','雪地'][x[0]],...x.slice(1)]))}

另测行人站在前方车道内，交通车停在距离行人碰撞体约 ${d.queue.spare} 米处。行人离开后车流恢复。车流使用简化的车道规划，对突然出现在车前的行人保留保护距离，不模拟伤害。普通道路上的车流会对驾驶动作做出反应，具体间距会随地形、车种和时机变化。

## 07　时间步与回归检查

另对底层车辆积分函数进行独立压力测试。以 80 km/h 干地制动为基准，将不同渲染帧间隔人为拆成不超过 1/90 秒的可变物理步。本次距离极差 ${spread.toFixed(4)} m。这里检验时间步敏感性，未测量显卡实际帧率。

${markdown(['设定帧率','刹停 m','时间 s','峰值 g'],checks)}

- 主路巡航抵达全部 ${d.drive.coverage.length} 站，路径为 ${coverage}。
- ${d.roads.count.toLocaleString('en-US')} 个支路采样位置、${d.cartrails.ran} 个正反方向车测、${d.sports.length} 组山地车和动力伞出发、${d.fleet.count} 个停车位均通过脚本检查。
- 上下车检查 ${d.boarding.transitions} 次转换、${d.boarding.samples} 个姿态样本。走到道路外、越过低护栏、往返湖水与岸上、扎营、叫车和 15 站上下车已复测。
- ${d.jobs.complete} 个委托均通过分段脚本测试。送货及接人直接设置到上下车和交付点，跟车按照距离自动调节油门与制动。测试覆盖状态切换和目标判定。
- 纯计算与资源逻辑共 ${d.unit.n} 条断言。所有原始测量可由源码中的 tests/audit.cjs 重建。脚本检查范围有限，无法证明开放世界任何坐标和任意操控都没有碰撞误差。
`
}
audit().catch(e=>{console.error(e);process.exitCode=1})
