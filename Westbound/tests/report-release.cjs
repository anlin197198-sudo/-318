const {chromium}=require('playwright'),path=require('path'),assert=require('node:assert/strict'),fs=require('fs'),url=require('url')
const base=path.resolve(__dirname,'..'),root=path.resolve(process.argv[2]||path.join(base,'lab-report')),samples=path.join(base,'samples')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true})
try{
 const p=await b.newPage({viewport:{width:1366,height:824},offline:true,acceptDownloads:true})
 p.setDefaultTimeout(12000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await p.goto(url.pathToFileURL(path.join(root,'向西318-实测报告.html')).href)
 const check=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
 const save=async sel=>{
  const event=p.waitForEvent('download')
  await p.locator(sel).click()
  const f=await event
  return fs.readFileSync(await f.path())
 }
 const actual=JSON.parse(fs.readFileSync(path.join(samples,'results.json')))
 const main=p.locator('#tabs button')
 assert.equal(await main.count(),6)
 for(let i=0;i<6;i++){
  await main.nth(i).click()
  await p.locator('#chart').press('ArrowRight')
  await p.locator('#chart').press('End')
  for(let j=0;j<3;j++){
   await p.locator('.card').nth(j).click()
   await p.locator('#frame').evaluate(q=>q.decode())
   assert.equal(await p.locator('#frame').evaluate(q=>q.naturalWidth),1366)
   const key=actual[i*3+j].key
   assert.ok((await save('#download')).equals(fs.readFileSync(path.join(samples,key+'.csv'))))
  }
 }
 await p.locator('.shot').click();assert.ok(await p.locator('#zoom').isVisible());await p.keyboard.press('Escape')
 await p.locator('summary').click()
 const tables=await p.locator('table').count()
 assert.ok(tables>=12);await p.locator('summary').click()
 await p.locator('#driveGo').click()
 for(const k of [0,1])for(const s of [0,1,2]){
  await p.selectOption('#vcar',{index:k});await p.selectOption('#vsurface',{index:s})
  await p.click('[data-mark="0"]')
  assert.equal(await p.locator('#fTime').textContent(),'0.00 s')
  assert.ok((await p.locator('#vstat b').first().textContent()).startsWith('65.0'))
  await p.click('[data-mark="peak"]')
  const slip=await p.locator('#vstat b').nth(4).textContent()
  assert.ok(parseFloat(slip)>9)
  await p.click('[data-mark="120"]')
  assert.equal(await p.locator('#fTime').textContent(),'4.00 s')
  const data=(await save('#traceExport')).toString().trim().split(/\r?\n/).map(s=>s.split(','))
  assert.equal(data.length,243);assert.ok(data.every(r=>r.length===14))
  assert.equal(data[1][0],'反打');assert.equal(data.at(-1)[0],'不反打')
  assert.ok(+data[121][4]<+data.at(-1)[4]&&+data[121][5]>+data.at(-1)[5])
  if(k===1&&s===0)assert.ok(Math.abs(+data[121][5]-32.324)<.05)
 }
 await p.click('#runDrift');await p.waitForFunction(()=>{let v=+document.querySelector('#dtime').value;return v>3&&v<120})
 await p.click('#runDrift');await p.locator('#dtime').press('End')
 assert.equal(await p.locator('#fTime').textContent(),'4.00 s')
 await check()
 for(const width of [820,390,320]){
  await p.setViewportSize({width,height:852})
  await check()
 }
 assert.deepEqual(errors,[])
 console.log('PASS offline report, 18 exact F8 CSVs, 6 F6 pairs, play, scrub, events, zoom,',tables,'tables & mobile widths')
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
