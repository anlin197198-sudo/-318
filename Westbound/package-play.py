"""Distribute a small offline play kit. Keep editable models and films separate."""
from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
import sys,hashlib
root=Path(__file__).resolve().parent
out=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'lab-report'
archive=out/'向西318-试玩包.zip'
prefix='向西318/'
files=['向西318.html','向西318-玩家手册.html','向西318-实测报告.html']
note="""向西 318  ·  山野公路

1. 先把整个文件夹解压到电脑上。
2. 用 Chrome 或 Edge 打开「向西318.html」。无需网络，建议开启浏览器图形加速。
3. 按 Enter 出发。按 X 巡航，停稳后按 F 下车。H 查看按键。按 G 调整画质、天气、服装与存档。
4. 按 F6 进练车场，按 2 换后驱 GT。H 观看漂移示范，J 跟练，R 以 65 km/h 自由起步，Esc 退出。
5. 短按 S 轻减速，按住 S 刹停，Shift + S 急刹。空格拉手刹，松开后反打回正。按 6 选择稳定辅助。
6. 按 C 切驾驶舱，G → 驾驶调校选择方向盘行程、键盘灵敏度、刹车响应和双手显示。F7 看实时数据。
7. F8 进入物理试验场。选「前车急刹」试试手动驾驶。试验完成按 R 逐帧回看。
8. 按 Tab 打开背包，可以去理塘草场、然乌湖岸，步行时按 3 做饭。按 I 查看野外地图。
9. 「向西318-玩家手册.html」能查找按键和玩法，「向西318-实测报告.html」可以看曲线和下载 CSV。

存档在本机浏览器里。换目录、换浏览器或更新游戏前请先按 G，进入旅行存档，导出备份。
这是原创的电脑端游戏原型。线路与城镇经过压缩，游戏物理未作实车标定。
"""
with ZipFile(archive,'w',ZIP_DEFLATED,compresslevel=8) as z:
    for name in files:z.write(out/name,prefix+name)
    z.writestr(prefix+'开始前请读.txt',note.replace('\n','\r\n').encode('utf-8-sig'))
with ZipFile(archive) as z:
    assert z.testzip() is None
    assert len(z.infolist())==4
    for name in files:
        assert z.read(prefix+name)==(out/name).read_bytes()
    print('PASS play kit',len(z.infolist()),'items',archive.stat().st_size,'bytes')
for file in [archive]+[out/n for n in files]:
    print(hashlib.sha256(file.read_bytes()).hexdigest(),file.name)
