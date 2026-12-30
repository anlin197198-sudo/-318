// Exercise a production build with real input events and network disabled. No game internals.
const {chromium}=require('playwright'),path=require('node:path'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url')
const product=process.argv[2]||'chrome'
const exe={chrome:'C:/Program Files/Google/Chrome/Application/chrome.exe',edge:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'}[product]
const base=path.resolve(__dirname,'..')
const url=pathToFileURL(path.resolve(process.argv[3]||path.join(base,'westbound.html'))).href
async function check(){
 const browser=await chromium.launch({executablePath:exe,headless:true,args:['--enable-unsafe-swiftshader','--disable-crashpad-for-testing','--disable-crash-reporter','--noerrdialogs']})
 const ctx=await browser.newContext({viewport:{width:1366,height:768},offline:true})
 const p=await ctx.newPage(),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,190))})
 p.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())})
 p.setDefaultTimeout(30000)
 const press=k=>p.keyboard.press(k),visible=s=>p.locator(s).first().waitFor({state:'visible'})
 const click=s=>p.locator(s).first().click(),inv=i=>click('[data-inv="'+i+'"]'),select=id=>click('#kitGrid [data-item="'+id+'"]')
 const text=s=>p.locator(s).first().textContent()
 const ledger=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('west318.fields.v1')).supplies)
 const count=(i,n=1)=>p.waitForFunction(([i,n])=>JSON.parse(localStorage.getItem('west318.fields.v1'))?.supplies?.count[i]===n,[i,n])
 const canUse=async s=>assert.ok(await p.locator(s).first().evaluate(el=>{
  const {left,top,width,height}=el.getBoundingClientRect()
  return width>0&&height>0&&left>=-1&&top>=-1&&left+width<=innerWidth+1&&top+height<=innerHeight+1&&el.contains(document.elementFromPoint(left+width*.5,top+height*.5))
 }),s+' outside viewport or obstructed')
 try{
  await p.goto(url);await visible('#front')
  assert.equal(await p.evaluate(()=>typeof window.test),'undefined')
  await press('g');await p.locator('#quality').selectOption({index:0});await press('Escape')
  await press('F8');await visible('#labNav')
  await click('#labNav [data-mode="1"]')
  await p.locator('[data-val="obstacle"]').selectOption({index:2})
  await canUse('#labRun');await click('#labRun');await visible('#benchAgain')
  await press('Escape');await visible('#labRun')
  let result=await text('#lastBench')
  assert.ok(!/未发生|游戏内模拟/.test(result),result)
  console.log(product,'F8',result)
  const csv=async(s,expected)=>{
   const download=p.waitForEvent('download')
   await click(s);const d=await download
   assert.match(d.suggestedFilename(),/\.csv$/)
   const rows=require('node:fs').readFileSync(await d.path(),'utf8').trim().split(/\r?\n/).map(row=>row.split(','))
   assert.match(rows[0].join(','),/法向冲量/)
   assert.ok(rows.length>90&&rows.every(r=>r.length===rows[0].length))
   assert.match(rows[1][0],expected)
   for(let i=2;i<rows.length;i++){
    assert.ok(+rows[i][7]>+rows[i-1][7]&&+rows[i][8]<=.0111112&&Math.abs(+rows[i][7]-rows[i-1][7]-rows[i][8])<.000001)
    assert.ok(!rows[i].some(q=>q==='NaN'||q==='Infinity'))
   }
   return rows
  }
  const impact=await csv('#labCsv',/对向货车/)
  assert.ok(impact.filter(r=>+r[23]>1000).length>=1)
  for(const variant of [3,4]){
   await click('#labNav [data-mode="'+variant+'"]')
   if(variant===4){
    await p.locator('[data-val="surface"]').selectOption({index:2})
    await p.locator('[data-val="action"]').selectOption({index:2})
    await p.locator('[data-val="incline"]').fill('19')
    for(const [width,height] of [[1920,1080],[1280,720],[1024,640],[852,480],[1366,768]]){
     await p.setViewportSize({width,height})
     await canUse('#liveOn');await canUse('#labRun')
    }
   }else await p.locator('[data-val="surface"]').selectOption({index:1})
   await click('#labRun');await visible('#benchAgain')
   await press('Escape');await visible('#labRun')
   result=await text('#lastBench')
   assert.match(result,variant===3?/外轮越线/:/后溜/)
   console.log(product,'F8',result)
  }
  await click('#labManual');await press('p');await visible('#benchNext')
  await p.keyboard.down('s');await press('.')
  await p.waitForFunction(()=>document.querySelector('#benchPhase').textContent.includes('0.011'))
  await press('p');await p.keyboard.down('s');await visible('#benchAgain');await p.keyboard.up('s')
  const hill=await csv('#benchCsv',/雪地坡道/)
  assert.equal(hill.at(-1)[1],'手动')
  assert.equal(+hill.at(-1)[7],4)
  assert.ok(Math.abs(+hill.at(-1)[21])<.03)
  console.log(product,'recorded',impact.length-1,'impact samples and',hill.length-1,'manual hill samples')
  await press('Escape');await visible('#labRun')
  await press('Escape');await visible('#front')
  await press('Tab');await visible('#kitGrid')
  for(const [width,height] of [[1920,1080],[1280,720],[1024,640],[1366,768]]){
   await p.setViewportSize({width,height})
   for(const s of ['#closeKit','#kitTabs [data-inv=tab4]','[data-inv=go-pine]','[data-inv=go-water]'])await canUse(s)
  }
  await inv('go-pine');await visible('#fieldDot.locked')
  await p.waitForFunction(()=>document.querySelector('#fieldTip i')?.style.width==='100%')
  await press('e');await count(1);assert.equal((await ledger()).bag[11],8)
  await p.keyboard.down('Shift');await p.keyboard.down('w')
  await p.waitForFunction(()=>document.querySelector('#fieldTip').textContent.includes('战利品'))
  await p.keyboard.up('w');await p.keyboard.up('Shift')
  await press('e')
  assert.equal((await ledger()).bag[0],5)
  assert.equal((await ledger()).bag[10],1)
  console.log(product,'hunted and retrieved yak loot')
  await press('Tab');await inv('go-water');await visible('#fieldTip')
  await press('e');await visible('#fieldDot.catching');await press('e');await count(2)
  assert.equal((await ledger()).bag[1],1)
  await press('Tab');await inv('go-shop');await visible('#kitGrid');await select(4)
  const potato=(await ledger()).bag[4]
  await inv('buy');assert.equal((await ledger()).bag[4],potato+1)
  await inv('sell');assert.equal((await ledger()).bag[4],potato)
  await inv('tab2');await select(13);await inv('make')
  await visible('#hud');await count(3) // Stay by the pot for automatic pickup.
  assert.equal((await ledger()).bag[13],1)
  await press('Tab');await select(13);await inv('eat');await count(4)
  const bag=(await ledger()).bag
  assert.equal(bag[13],0);assert.equal(bag[1],0);assert.equal(bag[7],1)
  await p.reload();await visible('#front');await press('Tab');await visible('#kitGrid')
  assert.deepEqual((await ledger()).bag,bag)
  assert.deepEqual((await ledger()).count.slice(1,5),[1,1,1,1])
  await select(10);assert.match(await text('#kitDetail'),/厚皮/)
  assert.deepEqual(errors,[])
  console.log(product,'PASS offline F8, backpack, hunting, pickup, fishing, purchase, sale, cooking, eating, persistence')
 }catch(e){
  console.error(await p.evaluate(()=>[...document.querySelectorAll('#kitMsg,#fieldTip,#notice,#benchNote,#lastBench,#senseTags')].filter(n=>n.offsetWidth).map(n=>n.textContent.slice(0,108))),errors)
  await p.screenshot({path:path.join(base,'field-check-'+product+'.jpg'),quality:88});throw e
 }finally{await browser.close()}
}
check().catch(e=>{console.error(e);process.exitCode=1})
