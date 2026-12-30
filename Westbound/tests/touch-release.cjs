// Emulated multi-touch on Chromium, no physical wheel or phone required.
const {chromium}=require('playwright'),path=require('path'),{pathToFileURL}=require('url'),assert=require('node:assert/strict')
async function run(product,exe){
 const b=await chromium.launch({executablePath:exe,headless:true,args:['--enable-unsafe-swiftshader','--disable-crash-reporter','--noerrdialogs']})
 try{
  const viewport={width:390,height:844}
  const p=await b.newPage({hasTouch:true,viewport,offline:true})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.goto(pathToFileURL(path.resolve(process.argv[3]||path.join(__dirname,'..','westbound.html'))).href)
  p.setDefaultTimeout(14000)
  await p.locator('#tryDrive').tap()
  await p.waitForSelector('#padTouch')
  const cdp=await p.context().newCDPSession(p)
  const point=async(code,id)=>{
    const a=await p.locator('#padTouch [data-hold='+code+']').boundingBox()
    const x=Math.round(a.x+a.width/2),y=Math.round(a.y+a.height/2)
    const hit=await p.evaluate(([x,y])=>document.elementFromPoint(x,y)?.closest('button')?.dataset.hold,[x,y])
    assert.equal(hit,code)
    return {x,y,id}
  }
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const wheel=()=>p.locator('#padWheel').textContent()
  const zero=()=>p.waitForFunction(()=>document.querySelector('#padWheel').textContent==='0°')
  for(const [width,height] of [[390,844],[844,390]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(350)
   const accel=await point('KeyW',1),right=await point('KeyD',2),brake=await point('KeyS',3),hand=await point('Space',4),left=await point('KeyA',5)
   await send('touchStart',right,accel)
   await p.waitForFunction(()=>+document.querySelector('#padSpeed').textContent>=7&&document.querySelector('#padWheel').textContent.includes('右'))
   const off=await wheel()
   await send('touchEnd')
   await zero()
   await send('touchStart',brake,left)
   await p.waitForFunction(()=>document.querySelector('#padWheel').textContent.includes('左')&&document.querySelector('#padSpeed').textContent==='0')
   await send('touchEnd')
   await zero()
   await send('touchStart',hand)
   await p.waitForFunction(()=>document.querySelector('#padGrip').textContent==='手刹')
   await send('touchCancel')
   await p.waitForFunction(()=>document.querySelector('#padGrip').textContent!=='手刹')
   const camera=p.locator('#padKeys [data-practice=KeyC]')
   await camera.tap();await camera.tap()
   await p.waitForSelector('#cockpit')
   const center={x:Math.round(.5*width),y:Math.round(.88*height),id:6}
   await send('touchStart',center)
   await send('touchMove',{...center,x:Math.round(.76*width)})
   await p.waitForFunction(()=>Number(document.querySelector('#padWheel').textContent.replace(/\D/g,''))>400)
   const lock=await wheel()
   await send('touchEnd')
   await zero()
   await camera.tap();await camera.tap()
   await p.waitForSelector('#cockpit',{state:'hidden'})
   console.log(product,'PASS',width,height,'multi-touch acceleration + steering',off,'brake + left, handbrake cancel, drag wheel',lock,'return',await wheel())
  }
  await p.locator('#benchReturn').tap()
  await p.locator('button[data-go=start]').first().tap()
  await p.waitForSelector('#hud')
  const change=p.locator('#touchBar [data-key=KeyC]')
  await change.tap();await change.tap()
  await p.waitForSelector('#cockpit')
  for(const [width,height] of [[844,390],[390,844]]){
   await p.setViewportSize({width,height})
   await p.waitForTimeout(330)
   const x=Math.round(.5*width),y=Math.round(.88*height)
   const blocked=await p.evaluate(([x,y])=>!!document.elementFromPoint(x,y)?.closest('button,[data-hold]'),[x,y])
   assert.equal(blocked,false)
   await send('touchStart',{x,y,id:7})
   await send('touchMove',{x:Math.round(.18*width),y,id:7})
   await p.waitForFunction(()=>/L\s+450°/.test(document.querySelector('#wheelDegrees').textContent))
   await send('touchEnd')
   await p.waitForFunction(()=>document.querySelector('#wheelDegrees').textContent==='0°')
   console.log(product,'PASS road cockpit full left lock -> centre',width,height)
  }
  assert.deepEqual(errors,[])
 }finally{await b.close()}
}
;(async()=>{for(const [product,exe] of [['chrome','C:/Program Files/Google/Chrome/Application/chrome.exe'],['edge','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe']])if(!process.argv[2]||process.argv[2]===product)await run(product,exe)})().catch(e=>{console.error(e);process.exitCode=1})
