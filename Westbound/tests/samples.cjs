// Collect measurements via the production UI. The sampler reads downloads,
// never the debug object or the physics implementation.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url'),{chromium}=require('playwright')
const base=path.resolve(__dirname,'..'),out=path.join(base,'samples')
const release=path.resolve(process.argv[2]||path.join(base,'westbound.html'))
const cases=[
 ['dry',0,{speed:80,load:0,surface:0}],
 ['rain',0,{surface:1}],['snow',0,{surface:2}],
 ['wall',1,{obstacle:0}],['truck',1,{obstacle:2,offset:0}],['offset',1,{obstacle:1,offset:1.5}],
 ['arrow',2,{object:0,angle:5}],['jump',2,{object:2}],['drop',2,{object:3,height:8}],
 ['corner',3,{radius:65,surface:0}],['wetbend',3,{surface:1}],['icebend',3,{surface:2}],
 ['coast',4,{incline:19,surface:2,action:0}],['hand',4,{action:2}],['foot',4,{action:1}],
 ['early',5,{surface:0,load:0,gap:25,reaction:.5}],['timely',5,{reaction:1}],['late',5,{reaction:1.6}]
]
async function collect(){
 fs.mkdirSync(out,{recursive:true})
 const b=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--enable-unsafe-swiftshader','--disable-crashpad-for-testing','--disable-crash-reporter','--noerrdialogs']})
 try{
  const ctx=await b.newContext({viewport:{width:1366,height:768},offline:true,acceptDownloads:true})
  const p=await ctx.newPage(),errors=[]
  p.setDefaultTimeout(75000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
  p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await p.goto(pathToFileURL(release).href);await p.waitForSelector('#front')
  assert.equal(await p.evaluate(()=>typeof window.test),'undefined')
  await p.keyboard.press('F8');await p.waitForSelector('#labRun')
  const measurements=[]
  for(const [key,index,params] of cases){
   await p.locator('#labNav [data-mode="'+index+'"]').click()
   for(const [k,v] of Object.entries(params)){
    const el=p.locator('[data-val="'+k+'"]')
    if(await el.evaluate(n=>n.tagName)==='SELECT')await el.selectOption({index:v})
    else await el.fill(String(v))
   }
   await p.locator('#labRun').click()
   await p.waitForSelector('#benchAgain')
   const result=await p.locator('#benchNote').innerText()
   assert.ok(result&&!/未发生|NaN|Infinity/.test(result),result)
   await p.screenshot({path:path.join(out,key+'.jpg'),quality:88})
   const pending=p.waitForEvent('download')
   await p.locator('#benchCsv').click()
   const download=await pending
   const csv=fs.readFileSync(await download.path(),'utf8').replace(/^\uFEFF/,'')
   const rows=csv.trim().split(/\r?\n/).map(row=>row.split(','))
   assert.ok(rows.length>30&&rows.every(r=>r.length===(index===5?36:28)))
   assert.ok(!/NaN|Infinity|undefined/.test(csv))
   for(let i=2;i<rows.length;i++){
    const dt=Number(rows[i][7])-Number(rows[i-1][7])
    assert.ok(dt>0&&Math.abs(dt-Number(rows[i][8]))<=.000001&&dt<=.0111113)
   }
   if(index===1)assert.ok(rows.slice(1).some(r=>+r[23]>1000))
   const end=rows.at(-1)
   const read=await p.locator('#benchRead b span').allTextContents()
   const close=(i,n,eps=.06)=>assert.ok(Math.abs(Number(read[i])-n)<=eps,key+' '+i+' '+read[i]+' '+n)
   if(index===0){close(1,Number(end[21]),.006);close(2,Number(end[7]),.006)}
   if(index===1)close(2,Number(rows.find(r=>+r[23]>1000)[23])*.001,.006)
   if(index===2&&key!=='drop')close(0,Number(end[21]))
   if(index===3){close(1,Number(end[22]),.006);close(3,Number(end[16]),.001)}
   if(index===4){close(1,Number(end[21]),.006);close(0,3.6*Number(end[12]))}
    if(index===5){
     close(3,Number(end[31]),.006)
     close(0,Number(end[12])*3.6);close(1,Number(end[28])*3.6)
     const hit=rows.slice(1).find(r=>+r[23]>1)
     assert.equal(!!hit,key==='late')
     close(2,hit?0:Number(end[29]),.006)
     assert.ok(Math.abs(Number(end[33])-Number(end[31])*80/3.6)<.0001)
    }
   await download.saveAs(path.join(out,key+'.csv'))
   await p.keyboard.press('Escape');await p.waitForSelector('#labRun')
   measurements.push({key,index,result,read})
   console.log('PASS',key,rows.length-1,read.join(' / '))
   assert.deepEqual(errors,[])
  }
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(measurements))
 }finally{await b.close()}
}
collect().catch(e=>{console.error(e);process.exitCode=1})
