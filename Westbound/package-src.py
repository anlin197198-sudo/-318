"""Pack the offline source tree and verify the archive before test-building it."""
from pathlib import Path
import zipfile,tempfile
from shutil import copyfile
wd=Path(__file__).resolve().parent
out=wd.parent/'outputs'
out.mkdir(exist_ok=True)
files=['package-lock.json','package.json','build.cjs','README.md','assets.py','package-src.py','package-play.py']
unused={'cinema.json','cloth.js','coupe.fn','details.json','traveller.json','turn.webp','wardrobe.js'}
files+=['src/'+p.name for p in sorted((wd/'src').iterdir()) if p.suffix in ('.js','.html','.css','.webp','.json') and p.name not in unused]
files+=['atelier/'+p.name for p in sorted((wd/'atelier').iterdir()) if p.suffix in ('.py','.cjs')]
files+=['atelier/art/'+p.name for p in sorted((wd/'atelier'/'art').glob('*.png'))]
files+=[folder+'/'+p for folder in ['turntable','roadtest','handlingfilm'] for p in ['capture.cjs','render.sh','audio.py','scene.js']]
files+=['tests/'+p+'.js' for p in 'handling-road road-input baseline road-braking rig contact air courses patches queue follow sweep outdoors roam boarding sports cartrails roads fleet jobs drive'.split()]
files+=['tests/'+p+'.cjs' for p in 'physics handling dyno audit release backup field-release review-release wheel-release touch-release samples report report-release'.split()]
files+=['tests/before.json','tests/report.html','tests/verify_models.py','tests/guide.html','tests/guide.py']
files+=['tests/guide-art/'+f+'.jpg' for f in ('cover','pine','water','impact','wheel','drift')]
license=wd/'THREE-LICENSE.txt'
if not license.exists():license=wd/'node_modules'/'three'/'LICENSE'
archive=out/'向西318-项目源码.zip'
contents={file:wd/file for file in files}
contents['THREE-LICENSE.txt']=license
assert all(p.is_file() for p in contents.values())
with zipfile.ZipFile(archive,'w',zipfile.ZIP_DEFLATED,compresslevel=7) as z:
    for name,file in contents.items():z.write(file,'Westbound/'+name)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert len(z.infolist())==len(contents)
    print('PASS',len(z.infolist()),'files,',archive.stat().st_size,'bytes')
    for name,file in contents.items():
        assert z.read('Westbound/'+name)==file.read_bytes()
    # Separate directory for every extraction, so stale sources cannot mask missing dependencies.
    with tempfile.TemporaryDirectory(prefix='src-audit-') as check:
        z.extractall(check)
        assert (Path(check)/'Westbound'/'build.cjs').is_file()
copyfile(wd/'README.md',out/'向西318-操作与说明.md')
print('PASS source tree')
