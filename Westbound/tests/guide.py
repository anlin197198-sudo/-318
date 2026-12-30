"""Build a self-contained player guide from the project manual and game screenshots."""
import base64,re,html
from pathlib import Path
import sys
here=Path(__file__).resolve().parent
root=here.parent
out=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'lab-report'
out.mkdir(exist_ok=True,parents=True)
intro=(root/'README.md').read_text('utf8').split('## 源码和复现')[0].strip()
guide=(here/'guide.html').read_text('utf8')
def img(key):
    return 'data:image/jpeg;base64,'+base64.b64encode((here/'guide-art'/(key+'.jpg')).read_bytes()).decode()
def safe(s):
    s=html.escape(s.strip())
    return re.sub(r'\*\*(.+?)\*\*',r'<b>\1</b>',s)
def row(line):
    return [safe(x) for x in line.strip('|').split('|')]
pieces=re.split('^## (.*)$',intro,flags=re.M)[1:]
nav=[];sections=[]
for i in range(5):
    name,body=pieces[2*i:2*i+2]
    anchor='unit'+str(i)
    nav.append(f'<a href="#{anchor}"><em>0{i+1}</em>{name}</a>')
    content=[f'<section id="{anchor}"><h2><em>0{i+1}</em>{name}</h2>']
    if i==1:
        content.append('<figure><img alt="驾驶舱中向右打满 450°" src="'+img('wheel')+'"><img alt="练车场中后驱车沿参考线反打" src="'+img('drift')+'"></figure>')
        content.append('<p data-find><a class="labJump" href="向西318-实测报告.html#driving">拖动时间轴，对比反打与不反打的两条轨迹　↗</a></p>')
    if i==2:
        content.append('<figure><img alt="理塘草场，走近牦牛" src="'+img('pine')+'"><img alt="然乌湖边垂钓" src="'+img('water')+'"></figure>')
    if i==3:
        content.append('<div class="demo"><img alt="碰撞试验中车辆首次接触" src="'+img('impact')+'"><div><small>G318　/　TEST TRACK</small><h3>同速跟车，晚刹一秒</h3><p>换一个反应时间，对照停车净距、接触时的速差和车辆形变。</p><a href="向西318-实测报告.html">对照六项试验　↗</a></div></div>')
    for block in re.split(r'\n\s*\n',body.strip()):
        lines=block.splitlines()
        if block.startswith('|'):
            heads=row(lines[0])
            content.append('<table><thead><tr>'+''.join('<th>'+h+'</th>' for h in heads)+'</tr></thead><tbody>')
            for line in lines[2:]:
                cols=row(line)
                content.append('<tr data-find>'+''.join('<td>'+x+'</td>' for x in cols)+'</tr>')
            content.append('</tbody></table>')
        elif block.startswith('1. '):
            content.append('<ol>'+''.join('<li data-find>'+safe(s[3:])+'</li>' for s in lines)+'</ol>')
        elif block.startswith('第一次可以'):
            continue
        else:
            content.append('<p data-find>'+safe(block)+'</p>')
    sections.append(''.join(content)+'</section>')
assert len(pieces)==10 and sum(x.count('data-find') for x in sections)>=45
text=guide.replace('@@COVER@@',img('cover')).replace('@@NAV@@',''.join(nav)).replace('@@BODY@@',''.join(sections))
assert '@@' not in text
file=out/'向西318-玩家手册.html'
file.write_text(text,encoding='utf8')
print('PASS',text.count('data-find')-1,'indexed entries,',file.stat().st_size,'bytes')
