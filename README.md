# 向西 318 · 山野公路

**[下载离线试玩包（19.5 MB）](https://github.com/anlin197198-sudo/-318/raw/refs/heads/main/play/Westbound-318.zip)**　·　[操作手册](Westbound/README.md)　·　[物理实测记录](reports/向西318-物理测试.md)　·　[源码](Westbound/src)

从成都出发，过大渡河，翻山到理塘，沿然乌湖一路向西开到拉萨。可以开越野车或后驱跑车，也可以随时停车，换上背包，步行、骑行、钓鱼、野炊或拍照。

![越野车行驶在雪山和湖泊之间的公路上](Westbound/tests/guide-art/cover.jpg)

## 开始旅程

1. 下载并完整解压 **Westbound-318.zip**，用桌面版 Chrome 或 Edge 打开里面的 **向西318.html**。如果下载或克隆了整个仓库，直接打开根目录的 **index.html**。
2. 按 **Enter** 出发，**WASD** 驾驶，**C** 切换视角。按 **X** 巡航，打方向或踩踏板即可重新接管。
3. 按 **F** 上下车，**M** 选站，**I** 看山野地图，**Tab** 查看背包和炊事。按 **H** 查看当前操作。

游戏可以断网运行，游玩无需安装 Node.js 或 Blender。进度保存在本机浏览器里，换浏览器、移动游戏文件或更新版本前，可按 **G** 打开「旅行存档」导出备份。

## 试试这几段

| 想体验的内容 | 操作 |
| --- | --- |
| 驾驶舱和换手 | 按 **C** 切到驾驶舱，停车时按住 **A** 或 **D**。默认方向盘总行程 900°，在 **G → 驾驶调校** 中可调节 |
| 漂移与反打 | 按 **F6** 进练车场，**2** 换后驱 GT，**H** 看示范，**J** 跟练。按 **Esc** 离开 |
| 比较刹车 | **S** 渐进刹车，**Shift + S** 急刹，**空格** 拉手刹。按 **F7** 看车辆数据，**F8** 进入试验场 |
| 湖边扎营 | 从 **Tab** 选择然乌湖岸，下车后可以钓鱼、扎营、做饭 |

| 驾驶舱 | 反打跟练 |
| --- | --- |
| ![驾驶舱中的方向盘和仪表](Westbound/tests/guide-art/wheel.jpg) | ![后驱跑车沿示范轨迹漂移](Westbound/tests/guide-art/drift.jpg) |

## 线路

成都 → 雅安 → 泸定 → 康定 → 新都桥 → 雅江 → 理塘 → 巴塘 → 芒康 → 左贡 → 八宿 → 然乌 → 波密 → 林芝 → 拉萨

这款原创 3D 公路游戏原型把 15 个站点之间的主路压缩到约 41.3 公里，另有 15 条支路。地形和车辆经过游戏化设计，模拟数据仅供游戏测试。

## 从源码构建

使用 Node.js 24 和 npm，在仓库根目录执行以下命令。

```sh
cd Westbound
npm ci
node build.cjs
```

打开生成的 `Westbound/westbound.html` 即可游玩。继续在 `Westbound` 目录中运行 `node tests/physics.cjs` 和 `node tests/handling.cjs` 可复测车辆物理。

- [play](play) 包含游戏、可搜索的玩家手册、交互实测报告和离线试玩包。三个 HTML 文件放在一起时可以互相跳转。
- [Westbound](Westbound) 包含游戏源码、模型数据、纹理、Blender 生成脚本、测试和演示渲染脚本。[开发说明](Westbound/README.md#源码和复现)列出了完整复现步骤。
- [reports](reports) 保存车辆与环境的[实测数据](reports/向西318-物理原始数据.json)。[下载文件校验值](play/SHA256SUMS)使用 SHA-256。
- 本项目使用 Three.js，相关许可见 [THREE-LICENSE.txt](Westbound/THREE-LICENSE.txt)。
