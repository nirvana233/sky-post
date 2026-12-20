# 云上邮差 · Sky Post

一款原创的单文件 HTML5 街机跳跃游戏。操控兔子邮差在浮空岛屿间自动弹跳，收集信件与星星，乘纸飞机完成加急投递，并在每天的 60 秒固定航线中挑战自己的最佳路线。

An original single-file HTML5 arcade jumping game. Guide a rabbit courier across floating islands, collect letters and stars, deliver express mail by paper plane, and race your own best route in a deterministic 60-second daily challenge.

**在线试玩 / Play online:** <https://nirvana233.github.io/sky-post/>

![Home](docs/screenshots/home.jpg)
![Gameplay](docs/screenshots/gameplay.jpg)
![Daily challenge](docs/screenshots/daily.jpg)

## 中文

### 玩法

- 自动向上弹跳，点按或左右滑动控制落点；桌面端使用方向键或 A / D。
- 精准落在平台中心可累计连击，连续 3 次触发纸飞机冲刺。
- 集齐 3 封信也会触发冲刺；途中接住金色加急信，投递奖励从 5 颗星提升到 10 颗。
- 弹簧、移动平台、碎裂石台、雷云、守护气泡和星星磁铁共同构成无尽航线。
- 穿越风车小镇、樱花云海、星月之城和极光雪境，解锁邮票、明信片与 5 套装扮。
- 「任务」中的 60 秒限时专递使用当天固定航线，并用纸飞机重放当日最佳路线。
- 支持滑动跟随、按住两侧和可选重力感应；进度自动保存在当前浏览器。

### 本地运行

```bash
npm ci
npm start
```

然后打开 <http://127.0.0.1:4173/>。首次启动会构建 `dist/index.html`；该文件也可以直接复制到手机或电脑上离线打开。

### 测试与构建

```bash
npm test
npm run build
```

构建产物是一个约 3.7 MiB 的自包含 HTML 文件，内嵌 JavaScript、CSS、WebP 贴图和字体，不依赖外部资源。

### 技术要点

- Canvas 2D 渲染与固定 120 Hz 游戏逻辑步进，弹跳手感不受刷新率影响。
- 确定性伪随机航线生成；可达性、移动平台摆幅、碎裂平台和接力云均有自动化覆盖。
- 响应式竖屏、横屏、平板和桌面布局，支持安全区、减少动态效果与高分辨率屏幕。
- Web Audio API 实时合成背景音乐与音效，无音频资源文件。
- `localStorage` 存档包含最高纪录、星星、装扮、每日任务与限时航线轨迹，并处理损坏或受限存储。

## English

### How to play

- The courier jumps automatically. Tap or slide on touch screens; use Arrow keys or A / D on desktop.
- Land near platform centers to build a precision streak. Three consecutive precise landings launch a paper-plane delivery.
- Collecting three letters also launches a delivery. Catch the golden express letter mid-flight to raise the reward from 5 to 10 stars.
- Springs, moving platforms, crumbling stones, storm clouds, rescue bubbles and star magnets shape the endless route.
- Travel through Windmill Town, Sakura Cloud Sea, Starlit City and Aurora Snowland to unlock stamps, postcards and five courier outfits.
- The 60-second Express in Missions uses the same route all day and replays your best daily route as a paper-plane pace ghost.
- Follow, hold-to-move, and optional tilt controls are supported. Progress is stored locally in the current browser.

### Run locally

```bash
npm ci
npm start
```

Open <http://127.0.0.1:4173/>. The first start builds `dist/index.html`; that single file can also be copied to a phone or computer and opened offline.

### Test and build

```bash
npm test
npm run build
```

The build is a self-contained HTML file of about 3.7 MiB with JavaScript, CSS, WebP textures and fonts embedded. It requires no external asset requests.

### Implementation notes

- Canvas 2D rendering with deterministic 120 Hz fixed-step simulation, independent of display refresh rate.
- Seeded route generation with automated checks for reachability, moving-platform swing, collapsing stones and recovery clouds.
- Responsive portrait, landscape, tablet and desktop layouts with safe-area, reduced-motion and high-DPI support.
- Music and sound effects are synthesized in real time with the Web Audio API; there are no audio files.
- The `localStorage` save records best distance, stars, outfits, daily missions and time-trial traces, with malformed or restricted-storage fallbacks.

## Project structure

```text
assets/   WebP sprites, backgrounds and subset fonts
src/      Game loop, course generation, rendering, UI, audio and persistence
tests/    Node test suite for physics, routes, controls and saves
tools/    Single-file build and local static server
docs/     README screenshots
```

## License

Code and original game artwork are released under the [MIT License](LICENSE). Fonts remain under their bundled SIL Open Font Licenses: see `assets/Nunito-OFL.txt` and `assets/NotoSansSC-OFL.txt`.
