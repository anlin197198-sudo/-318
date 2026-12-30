const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const work=path.resolve(__dirname,'..'),base=path.join(work,'samples')
const report=path.resolve(process.argv[2]||path.join(work,'lab-report')),output=path.resolve(process.argv[3]||report)
const read=f=>fs.readFileSync(f,'utf8')
const json=f=>JSON.parse(read(f))
const rows=json(path.join(base,'results.json')).map(sample=>({
 ...sample,img:fs.readFileSync(path.join(base,sample.key+'.jpg')).toString('base64'),csv:read(path.join(base,sample.key+'.csv')).replace(/^\uFEFF/,'')
}))
const data=json(path.join(report,'向西318-物理原始数据.json'))
assert.equal(rows.length,18)
let matches=0
function same(i,k,num,eps=.006){
 const q=Number(rows[i].read[k])
 assert.ok(Number.isFinite(q)&&Math.abs(q-num)<eps,rows[i].key+' display '+q+' differs from batch '+num)
 matches++
}
for(let i=0;i<3;i++){
 const stop=data['road-braking'].rows.find(([sport,s,l,k])=>sport===0&&s===80&&l===0&&k===i)
 same(i,1,stop[4]);same(i,2,stop[5]);same(i,3,stop[6])
 const hit=data.rig.rows.find(([sport,s,o,x])=>sport===0&&s===80&&o===[0,2,1][i]&&x===[0,0,1.5][i])
 same(i+3,0,hit[4],.052);same(i+3,1,hit[5],.052);same(i+3,2,hit[6]);same(i+3,3,Math.abs(hit[7]))
 const turn=data.courses.turns.find(([sport,s,r,k])=>sport===0&&s===80&&r===65&&k===i)
 same(i+9,1,turn[6]);same(i+9,2,turn[4])
 const slope=data.courses.hills.find(([sport,s,surface,l,k])=>sport===0&&s===19&&surface===2&&k===[0,2,1][i])
 same(i+12,1,slope[5]);same(i+12,0,slope[6],.052)
 const following=data.follow.rows.find(q=>q[0]===0&&q[1]===0&&q[2]===80&&q[4]===[.5,1,1.6][i])
 same(i+15,2,following[7]);same(i+15,3,following[4])
 const csv=rows[i+15].csv.trim().split(/\r?\n/).slice(1).map(line=>line.split(','))
 assert.ok(Math.abs(Number(csv.at(-1)[33])-following[11])<.0001)
 if(i===2){
  const hit=csv.find(r=>+r[23]>0)
  assert.ok(Math.abs(+hit[34]*3.6-following[8])<.001)
  assert.ok(Math.abs(+hit[23]*.001-following[9])<.001)
 }
}
for(let [i,kind,h] of [[6,0,1],[7,2,1],[8,3,8]]){
 const a=data.rig.air.find(q=>q[0]===kind&&q[1]===h)
 same(i,2,a[2]);same(i,0,a[3],.011);same(i,1,kind===3?a[4]:a[5],.016)
}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
let long='',table=false
for(const line of read(path.join(report,'向西318-物理测试.md')).split(/\r?\n/)){
 if(line.startsWith('|')){
  if(line.startsWith('|:'))continue
  const tag=table?'td':'th'
  if(!table)long+='<div class="scroll"><table>'
  table=true
  long+='<tr>'+line.slice(1,-1).split('|').map(t=>'<'+tag+'>'+esc(t.trim())+'</'+tag+'>').join('')+'</tr>'
  continue
 }
 if(table){long+='</table></div>';table=false}
 if(!line||line.startsWith('# '))continue
 const tag=line.startsWith('### ')?'h3':line.startsWith('## ')?'h2':'p'
 long+='<'+tag+'>'+esc(line.replace(/^#+ /,'').replace(/^- /,'• ')).replace(/\*\*(.*?)\*\*/g,'<strong>$1</strong>')+'</'+tag+'>'
}
const {traces,brakes}=data['handling-road']
assert.equal(traces.length,12)
for(const [car,surface,counter,path] of traces){
 assert.equal(path.length,121)
 assert.ok(path.every((p,i)=>p.length===13&&p.every(Number.isFinite)&&Math.abs(p[0]-i/30)<.0001))
 const run=data['handling-road'].rows.find(q=>q[0]===car&&q[1]===surface&&q[2]===counter)
 assert.ok(Math.abs(path.at(-1)[4]-run[6])<.001&&Math.abs(path.at(-1)[3]-run[7])<.001)
}
const html=read(path.join(__dirname,'report.html')).replace('/*TRACES*/',()=>JSON.stringify({traces,brakes})).replace('<!--REPORT-->',()=>long).replace('/*SAMPLES*/',()=>JSON.stringify(rows).replaceAll('<','\\u003c'))
fs.mkdirSync(output,{recursive:true})
const outfile=path.join(output,'向西318-实测报告.html')
fs.writeFileSync(outfile,html)
console.log('PASS',matches,'release metrics agree with the batch checks,',rows.reduce((n,q)=>n+q.csv.trim().split('\n').length-1,0),'samples,',Buffer.byteLength(html),'bytes')
