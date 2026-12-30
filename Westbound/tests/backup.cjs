const {chromium}=require('playwright'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const product=process.argv[2]||'chrome',dir=path.resolve(__dirname,'..')
const url=pathToFileURL(path.resolve(process.argv[3]||path.join(dir,'westbound.html'))).href
const exe={chrome:'C:/Program Files/Google/Chrome/Application/chrome.exe',edge:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}[product]
async function check(){
 const b=await chromium.launch({executablePath:exe,headless:true,args:['--enable-unsafe-swiftshader','--disable-crashpad-for-testing','--disable-crash-reporter','--noerrdialogs']})
 const errors=[]
 async function make(){
  const ctx=await b.newContext({viewport:{width:1280,height:720},offline:true,acceptDownloads:true})
  const p=await ctx.newPage();p.setDefaultTimeout(21000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
  p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
  await p.goto(url);await p.waitForSelector('#front')
  assert.equal(await p.evaluate(()=>typeof window.test),'undefined')
  return p
 }
 try{
  let p=await make()
  const press=k=>p.keyboard.press(k),click=s=>p.locator(s).first().click()
  const open=async()=>{await press('g');await click('#openSaves');await p.waitForSelector('#saveManager')}
  const put=async data=>p.locator('#readBackup').setInputFiles({name:'journey.json',mimeType:'application/json',buffer:Buffer.from(data)})
  const exportFile=async()=>{
   const event=p.waitForEvent('download')
   await click('#writeBackup')
   const file=await event
   return fs.readFileSync(await file.path(),'utf8')
  }
  await press('g')
  await p.locator('#quality').selectOption({index:0});await click('[data-model="1"]')
  await p.locator('#look').selectOption({index:5})
  await p.locator('#coat').selectOption({index:2})
  await p.locator('#swatches button').nth(2).click()
  await press('Escape');await press('Enter')
  await press('m');await p.locator('.stop').nth(11).click()
  await click('#viewpoint');await p.waitForSelector('#viewQuest')
  await press('p')
  const event=p.waitForEvent('download')
  await click('[data-go=shutter]');await event;await press('Escape')
  await press('Tab');await click('#kitGrid [data-item="0"]');await click('[data-inv="shift"]')
  await click('[data-inv="go-water"]');await p.waitForSelector('#fieldTip')
  await open()
  if(product==='chrome')await p.screenshot({path:path.join(dir,'save-modal.jpg'),quality:89})
  const raw=await exportFile(),a=JSON.parse(raw)
  assert.ok(a.journey.explorer&&a.field.supplies.box[0]===1)
  assert.equal(a.settings.model,1);assert.equal(a.settings.look,5);assert.equal(a.settings.coat,2)
  assert.equal(Object.keys(a.photos).length,1)
  await p.context().close();p=await make();await open()
  assert.ok(await p.locator('#writeBackup').isDisabled())
  await put('{bad file');await p.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('原进度未改动'))
  assert.ok(await p.locator('#loadProgress').isHidden())
  const copy=JSON.parse(raw);copy.settings.look=888
  await put(JSON.stringify(copy))
  await p.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('存档结构'))
  assert.ok(await p.locator('#loadProgress').isHidden())
  await put(raw);await p.waitForSelector('#loadProgress')
  assert.equal(await p.evaluate(()=>localStorage.getItem('west318.v2')),null)
  await press('Escape');await p.waitForSelector('#saveManager',{state:'hidden'})
  assert.ok(await p.locator('#config').isVisible())
  await click('#openSaves');await put(raw);await p.waitForSelector('#loadProgress')
  const navigation=p.waitForEvent('load')
  await click('#loadProgress');await navigation;await p.waitForSelector('#front')
  assert.equal(await p.locator('#startName').textContent(),'继续旅程')
  await press('Enter');await p.waitForSelector('#walkHint')
  await open();const after=JSON.parse(await exportFile())
  assert.deepEqual(after.photos,a.photos)
  assert.deepEqual(after.field.supplies.bag,a.field.supplies.bag)
  assert.deepEqual(after.field.supplies.box,a.field.supplies.box)
  assert.equal(after.journey.stamps,a.journey.stamps)
  assert.equal(after.journey.explorer.s,a.journey.explorer.s)
  assert.equal(after.settings.color,a.settings.color)
  assert.equal(after.settings.coat,a.settings.coat)
  assert.equal(after.settings.look,a.settings.look)
  assert.deepEqual(errors,[])
  console.log(product,'PASS portable save round trip, settings, walking, inventory, trunk, photo, rejected malformed data and cancellation')
 }finally{await b.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
