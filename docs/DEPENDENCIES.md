# 依赖与制作工具清单

## 混合策略实验（2026-12-21）

[三次回望](../experiments/hybrid_strategies/README.md)复用下列固定 4B 权重及已有 MLX 隔离环境，未新增下载和安装。只在新分岔后仍有复盘时启动本机模型。原档重放只需要 Node。

## 跨日目标实验（2026-12-20）

复用上轮 MLX 与 Python 隔离环境。新增本地 [mlx-community/Qwen3-4B-Instruct-2507-4bit](https://huggingface.co/mlx-community/Qwen3-4B-Instruct-2507-4bit/tree/50d427756c6b1b2fe0c0a10f67fbda1fc8e82c1b)，模型元数据标注 Apache-2.0。[固定版本与校验值](../experiments/cross_day_goals/protocols/model.json) · [获取与复验](../experiments/cross_day_goals/README.md)。权重在本机忽略目录，占用约 2.28 GB。仅离线实验使用，回放和游戏不加载模型。

## 居民目标调研（2026-12-20）

[离线探针](../experiments/resident_goals/README.md) 复用 E1 的 Python、MLX-LM、Qwen3 0.6B 与 1.7B 4-bit 固定版本及现有 Node。没有新增安装。模型与缓存继续在忽略目录，Ollama、llama.cpp、4B 和 8B 仅作调研。游戏运行不依赖本实验。

## G1 四季岛屿（2026-12-19）

`game/` 沿用本地 Python 3 标准库 HTTP 服务、浏览器 Canvas、ES 模块和 Worker。地图、美术与图标均由代码绘制，无第三方图集、远端请求或新增包。Node 24.13.0 与已有 Playwright、Chromium 仅用于[本机验证](game/g1/PROGRESS.md)。

## G0 设计验证（2026-12-19）

离线草图仅用浏览器原生 Canvas、HTML、CSS 与 JS。复用本机 Node、Playwright 和 Chromium。只在仓库外的临时目录试用 simplex-noise 4.0.3、pathfinding 0.4.18（间接使用 heap 0.2.5）、rot-js 2.2.1，关闭安装脚本。未添加运行时包、外部图集或服务。详见[授权边界、来源与复验](game/g0/REUSE.md)。

## W1 实时小世界（2026-11-05）

`living_world/` 使用本机已有 Python 3.14.4 标准库（HTTP 服务、线程、JSON、文件存档）与浏览器原生 Canvas/HTML/CSS/JS。复用冻结的本仓库 `experiments/adaptive_agents/src/core.py`，不复制外部实现、不增加 pip/npm 包、模型、云 API 或素材。浏览器验收复用 Node 和 Playwright 1.62.1，通过官方安装器取得 Chromium Headless Shell 151.0.7922.34（build 1234）和 FFmpeg 1011，放在忽略的 `PrivateAssets/Tools/playwright-browsers/`。这些工具仅供开发验证。服务只监听 `127.0.0.1:4193`，个人存档在忽略的 `.runtime/living-world/`。UI 图形为抽象地图/标记，不是新人物模型。完整检查见 [W1 记录](sim/living-world/PROGRESS.md)。

## E3 主动复查实验（2026-11-01）

`experiments/reinspection_agents/` 只使用已有 Python 3.11.15 标准库，读用 E2 自有代码；Node 仅作 UI 逻辑核验。没有新增模型、包、素材或 API 依赖。Deep Agents / Harbor / PettingZoo 与近期论文仅作[研究参考](sim/experiments/e3/RESEARCH.md)，未安装、复制实现或宣称兼容。离线回放可直接打开，检查服务仅绑定 `127.0.0.1:4189`。

## E2 连续行为实验（2026-11-01）

- 复用本机 Python 3.11.15 标准库；没有新增包、权重、网络服务或模型调用。Node 24.13.0 仅运行页面逻辑测试替身，浏览器只需打开离线 HTML。
- 可复现配置、源码、原始摘要和抽样完整轨迹位于 `experiments/adaptive_agents/`，分类见该目录 README；用户查看用临时 HTTP 服务只绑定 `127.0.0.1:4188`。不进入 Godot/Swift App，也不改变 E1 的隔离 MLX 环境。


## E1 双角色本地实验（2026-10-31）

- 独立 Python 3.11.15 环境：`PrivateAssets/Tools/agent-lab-venv/`，不改系统 Python、不进入旧 App 或 Godot。安装 `mlx-lm==0.32.2`（MIT）、`mlx==0.32.4` / `mlx-metal==0.32.4`；完整依赖版本见 [requirements-lock](../experiments/two_agents/requirements-lock.txt)。恢复方法见 [实验 README](../experiments/two_agents/README.md)。
- `mlx-community/Qwen3-0.6B-4bit`，revision `73e3e38d981303bc594367cd910ea6eb48349da8`；`mlx-community/Qwen3-1.7B-4bit`，revision `3b1b1768f8f8cf8351c712464f906e86c2b8269e`。两者模型卡为 Apache-2.0，4-bit/group64；来源和固定版本见 [models-lock](../experiments/two_agents/models-lock.json)。
- 权重、下载缓存与环境全部在 `PrivateAssets/`，继续忽略；数据文件大小与 SHA-256 见 [model-files](../experiments/two_agents/results/e1-v2/model-files.json)。公开源码/结果仅含合成世界，不含私人角色素材。下载后使用 `HF_HUB_OFFLINE=1`；不上传数据，不调用付费云模型，不训练模型权重。
- 原先尝试 `uv venv` 在受限环境初始化失败，改用已有 Python 的 `venv` 建立隔离环境，再通过 uv 安装注册表包；未安装全局 MLX、未修改已有 Ollama 服务。实验进程结束后释放模型；回放服务仅绑定 `127.0.0.1:4187`。


## S1 已采用工具（2026-10-22）

- **Godot 4.7.2 stable**（`4.7.2.stable.official.ed1daf0bf`），macOS Universal 非 .NET，安装于 `/Applications/Godot.app`；[官方来源](https://godotengine.org/download/macos/)，[MIT 许可](https://github.com/godotengine/godot/blob/4.7.2-stable/LICENSE.txt)。用于独立 `sim/` 运行时，不加入旧 Swift App。
- 恢复：下载官方 `Godot_v4.7.2-stable_macos.universal.zip`，对照官方 SHA512 清单后解压；本轮已验证签名和公证。SHA256 `c58a24e31d720be9d62f60cb5627c4e695fb72f21b0cfe1bc9ccaa9a3b3ba63e`。详见 [验证回执](sim/S1_VERIFICATION.json)。
- 美术导出沿用已有 Blender 5.2.1 LTS / 内置 glTF；原人物/场景许可不因转换改变。派生 GLB、图像、Godot 缓存和截图继续忽略；`prepare-assets.command` 可从原私人工程恢复。
- 没有新增 VRM 插件、第三方动作包、模型服务或付费调用。下方 SIM 候选列表保留 S0 研究历史，Godot 的“未安装”状态已被本节取代；其余候选仍未采用。

## SIM 阶段候选（2026-10-21，未安装/未集成）

研究见 [SIM 计划](SIM_STAGE_PLAN.md)。推荐 Godot 4 稳定版（MIT；具体版本待 S1 固定），普通 GLB 优先；godot-vrm（MIT）仅为可选，Quaternius Universal Animation Library（CC0、免费包为部分内容）为动作候选。Generative Agents（Apache-2.0）和 Voyager（MIT）只借鉴架构，没有复制代码或素材。未新增依赖、素材下载、付费模型调用或账户连接。接入时逐项补版本、包内许可、SHA-256 和恢复方法。

## Tripo 候选服务研究（2026-09-13）

仅核对官方绑骨、预设动作、格式与价格文档，见 [研究记录](courtyard/TRIPO_RIGGING_RESEARCH.md)。尚未连接账户、安装插件、上传模型或执行付费任务，不属于已采用运行依赖。API 当前标价 Rig Check 免费、Auto Rig 25 credits、每动作 Retarget 10 credits，1 credit = 0.01 美元；实际账户计费与 Studio 网页套餐另核对。少女A脸与发型已获认可，用户文件身体绑定已通过，但缺失眨眼和独立视线数据；2026-09-14 用户接受该缺口，直接推进场景与身体动作，不默认重绑。

## 用户提供少女A文件（2026-09-13）

已接收并原样复制 `6309260419351179234.vrm.glb` 到 Git 忽略的 `PrivateAssets/Courtyard/Characters/GirlA/`。内嵌标题 GirlA、作者 Kutsushita；作者页面声明 CC0，内嵌许可为 VRoid Hub 的允许修改/再分发/商业使用条款链接，两者分别留存于 `SOURCE.json`，没有改写原文件许可。SHA256 `8ce09c753a14e2ad9d9a6ee46d00953637cead228bb27d9026765e94ec5533da`。用已有 Blender 内置 glTF 导入器检查，无新增插件、服务上传或费用；未进入庭院或 App。绑定结果见[实查](courtyard/GIRL_A_RIG_REVIEW.md)。

## 现成人物候选（2026-09-13）

用户随后否决 Rain 外观，下载文件仅留历史。当前短名单为「少女A」（くつした）和千駄ヶ谷渋（VRoid Project/pixiv）；作者/官方 CC0 页面已核对，完整来源见 [候选记录](courtyard/OPEN_CHARACTER_REVIEW.md)。前一轮只保存公开作者预览到 `PrivateAssets/Courtyard/Characters/ShortHairCandidates/`，当时未下载这两个模型，也未安装导入插件；不要把预览图当作实际集成证据。

- **Rain / Blender Studio**：从[官方 v3 页面](https://studio.blender.org/characters/rain/v3/)下载原始 `rain-v33.zip`，保存于 `PrivateAssets/Courtyard/Characters/Rain/`。页面和原下载文件名保留；包内为 `Rain v3.3/rain_v3.2.blend`，不自行改称内部版本。
- 许可：[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，署名 `Rain Rig (CC) Blender Foundation | studio.blender.org`。来源、SHA256 和署名文本随资产保存在 `SOURCE.json` / `ATTRIBUTION.txt`。官方宣传图也只作候选展示并保留出处。
- 已下载并解压，未修改作者网格，未引入主庭院。没有新增插件或付费依赖。官方自带脚本的 UI 和完整兼容性仍须实际检查；本轮基础打开检查关闭自动脚本运行。

## 当前 Blender 制作环境（2026-09-12）

- Blender **5.2.1 LTS / arm64** 已安装于 `/Applications/Blender.app`；本机核实为 Apple M4、16 GiB 内存、macOS 26.6.2。
- 官方安装包：[blender-5.2.1-macos-arm64.dmg](https://download.blender.org/release/Blender5.2/blender-5.2.1-macos-arm64.dmg)。SHA-256：`6409e21de80994db5f4c4a34486b6fd43cea21085b912f7491c53e923acb65a3`，已与同目录官方 `.sha256` 文件匹配。
- [Blender GPL 许可](https://www.blender.org/about/license/)，无购买费用。本轮使用内置 glTF 导入器和 Cycles；未安装 VRM Add-on、VRoid 或收费插件。
- 迁移复用下列既有 Three.js、Playwright、VRM 示例和 CC0 贴图，未新增 npm 包或外部美术素材。GLB 与 `.blend` 含人物，均在 `PrivateAssets/` 保持 Git 忽略。源模型许可不因转换而改变。
- 以下“未安装 Blender”等描述属于历史记录，以本节为当前状态。
- B1 单帧美术沿用现有 Blender/Cycles；石块、冠层和水体由本地网格及原生节点制作，没有下载第三方美术资产或新增依赖。艺术家一手拆解仅作为方法参考，来源和采用范围见 [B1 美术记录](courtyard/B1_ART_PASS.md)。

## 庭院原型状态（2026-09-07）

当前主线为 `courtyard-prototype`。概念板由环境内置 imagegen 生成；C2 在独立 `courtyard/` 目录采用 Three.js + three-vrm。尚未集成 AIRI 或 TalkingHead 的应用运行时。Blender、VRoid 本轮未安装；庭院几何为项目代码生成，人物使用官方示例。以下新增依赖仅进入浏览器原型，不进入旧 Swift App。

| 名称 | 锁定版本 | 用途 / 恢复 | 许可证与来源 |
| --- | --- | --- | --- |
| Three.js | 0.185.1 | WebGL 渲染、场景、点击命中；`cd courtyard && npm ci` | MIT；npm / https://github.com/mrdoob/three.js |
| @pixiv/three-vrm | 3.5.5 | VRM 加载、归一化骨骼、表情和眼神；同上 | MIT；npm / https://github.com/pixiv/three-vrm |
| Vite | 8.2.2 | 本机开发服务与构建；同上；不进入运行时 | MIT；npm / https://github.com/vitejs/vite |
| Node.js / npm | 已有 24.13.0 / 11.6.2 | 开发与依赖管理；本轮未重装 | Node.js MIT 及组件许可；npm Artistic-2.0 |
| VRM1_Constraint_Twist_Sample | v1.0.1，three-vrm v3.5.3 标签中的固定文件 | 临时坐姿人物；`npm run assets` 校验并恢复到忽略的 `courtyard/public/models/` | pixiv Inc.；[VRM Public License 1.0](https://vrm.dev/licenses/1.0/)；内嵌元数据允许再分发和修改后再分发，credit unnecessary，禁止反社会/仇恨使用 |

人物来源：https://github.com/pixiv/three-vrm/blob/v3.5.3/packages/three-vrm/examples/models/VRM1_Constraint_Twist_Sample.vrm 。SHA-256：`12c2b97e95e700783a6a550dc0eee2d7880aeedccef9ae67bc4c5a2f0f2631a2`。二进制原件在 `PrivateAssets/Courtyard/` 保留；运行时副本仍 Git 忽略，下载脚本与许可说明可公开。未修改源模型文件；坐姿和材质色调在原型运行时调整。浏览器构建会带入已暂存的模型；最终发布资源和平台尚未决定。

传递依赖以 `courtyard/package-lock.json` 固定（含 pixiv VRM 子模块、Vite/Rolldown 平台构建组件）；使用 `npm ci` 复现。安装结束 npm audit 报告 0 vulnerabilities，此结果只代表当时检查。

2026-09-06 浏览器实际检查使用 Codex 内置浏览器。2026-09-07 续作时内置浏览器控制工具不再提供，已有 Edge 可执行文件无执行权限；没有修改用户浏览器权限，改用官方 Playwright 无界面浏览器完成最终检查。

| QA 工具 | 版本 | 用途 / 恢复 | 许可证 / 范围 |
| --- | --- | --- | --- |
| Playwright | 环境已有 1.62.1 | `scripts/browser-check.cjs` 浏览器检查；通过 `PLAYWRIGHT_MODULE_PATH` 指向已有模块 | Apache-2.0；不进入运行时 |
| Chrome Headless Shell | 151.0.7922.34 / Playwright build 1234 | 官方 `playwright install chromium --only-shell`；`PLAYWRIGHT_BROWSERS_PATH` 指向项目 `.runtime/courtyard/browsers`；下载约 94.7 MiB | Chromium BSD 及第三方组件许可；仅 QA |
| Playwright FFmpeg | build 1011 | 上述安装自动下载约 1 MiB；仅 QA 工具支持文件 | FFmpeg LGPL/GPL 及构建组件许可，以分发包为准 |

已有系统 FFmpeg 用于录屏转码，不进入原型。所有浏览器 QA 下载和产物均在 Git 忽略的 `.runtime/courtyard/`，不写入应用安装目录。


## 2026-09-09 画面改进新增

- **Stone Wall 05 / 1K diffuse**：Charlotte Baglioni / Poly Haven，CC0 1.0。原始素材来源与许可为 https://polyhaven.com/a/stone_wall_05 和 https://polyhaven.com/license 。用于浏览器庭院墙脚/台阶基础，约 818 KiB，会随浏览器构建进入资源包；可公开保留。
- 路径：`courtyard/public/textures/stone_wall_05_diff_1k.jpg`。SHA-256：`0dbdc815a88f3f4365254fa5a927dfcac46031a28a9b6bdc01654b34a1d4ac7a`。精确恢复链接见同目录 `NOTICE.md`；没有下载网页预览图代替素材。
- `surfaces.js` 的灰泥、石面、细叶和接触阴影纹理为项目内 Canvas 生成；使用已锁定 Three.js 的 RoundedBoxGeometry 与离屏反射目标，没有新增 npm 依赖。
- Blender、ambientCG、Meshy 仅为研究候选，未安装、未下载候选资产或订阅服务。论证见 [画面评审](courtyard/ART_DIRECTION_REVIEW.md)。

2026-09-11：人物支撑求解为项目代码，仅使用已锁定 Three.js；本轮无新增软件、npm 包或外部素材。源 VRM 不变，Blender 未安装。

## 约定

项目允许新增或下载依赖，但必须在同一次变更中记录：

- 名称与锁定版本
- 用途和使用范围
- 安装或恢复方式
- 许可证
- 是否进入最终 App 包

新增依赖后未更新本文件，视为变更未完成。

## 旧 Swift App 运行时

旧 Swift App 没有第三方运行时依赖，也没有 Swift Package Manager、CocoaPods 或 Carthage 包。

本地构建会执行读取被 Git 忽略的私人资源的 Xcode Build Phase；项目 Debug/Release 配置已将 `ENABLE_USER_SCRIPT_SANDBOXING` 设为 `NO`，因此在 Xcode 中可直接运行。预览、回归脚本仍显式传入 `ENABLE_USER_SCRIPT_SANDBOXING=NO`，保证 CI/命令行环境不依赖用户默认设置。脚本只读取项目内被 Git 忽略的私人资源目录。

| 名称 | 版本 | 用途 | 进入 App | 许可证/来源 |
| --- | --- | --- | --- | --- |
| SwiftUI | 随 Xcode 26.2 SDK | 跨平台界面和手势 | 是 | Apple SDK |
| Combine | 随 Xcode 26.2 SDK | `ObservableObject` 状态发布 | 是 | Apple SDK |
| Foundation | 随 Xcode 26.2 SDK | 日期、偏好和 Bundle 资源 | 是 | Apple SDK |
| AVFoundation | 随 Xcode 26.2 SDK | 本地私人短语音播放；iOS 首次播放时准备 `.ambient` 音频会话 | 是 | Apple SDK |
| SpriteKit | 随 Xcode 26.2 SDK | 当前 iOS/macOS 正式动画主线 | 仅 iOS/macOS | Apple SDK |
| libc++ | 随 Xcode 26.2 SDK | Native R5 bootstrap 的 `model3.json` 资源解析（`std::string`/文件流） | 仅 iOS/macOS 私人构建 | Apple SDK；通过私有 `Live2D.private.xcconfig` 的 `-lc++` 链接 |
| UIKit | 随 iOS SDK | iOS 触觉反馈 | 仅 iOS | Apple SDK |
| WatchKit | 随 watchOS SDK | Apple Watch 触觉反馈 | 仅 watchOS | Apple SDK |

## 构建与制作工具

| 名称 | 版本 | 用途 | 安装/恢复 | 进入 App | 许可证/来源 |
| --- | --- | --- | --- | --- | --- |
| Xcode | 26.2 | 构建 iOS、macOS、watchOS targets | Mac App Store / Apple Developer | 否 | Apple |
| Xcode Metal Toolchain | 17C7003j | 编译 Cubism Native R5 的 Metal shader | `xcodebuild -downloadComponent MetalToolchain`；约 704.6 MB | 否 | Apple |
| CMake | 4.3.4 | 生成 Cubism 官方 Metal iOS 示例工程 | Homebrew `brew install cmake` | 否 | BSD-3-Clause；Kitware/Homebrew |
| ios-cmake | 4.5.0 | 为官方 Metal 示例生成 iOS / Simulator Xcode 工程 | SDK 内 `Samples/Metal/thirdParty/scripts/setup_ios_cmake` 从 GitHub 下载 | 否 | BSD-3-Clause；leetal/ios-cmake |
| Live2D Cubism Editor | 5.3.03 PRO；当前试用结束后续费 | PSD 导入、网格、Deformer、参数、物理和 `.moc3` 导出 | Live2D 官网 Apple Silicon 安装包 | 否 | Live2D Proprietary Software License |
| Live2D Cubism Editor Alpha | 5.4.00 alpha1（Apple Silicon）；评估已停止 | 保留隔离 checkpoint；当前版本不再用于 External App Integration、MCP 或 UI 自动化 | Live2D 官方创作者论坛安装包；安装于 `/Applications/Live2D Cubism 5.4 alpha/` | 否 | Live2D Proprietary Software License；限时 Alpha，2026-09-14 后不可用 |
| Live2D Cubism SDK for Native | 5 R5 (`5-r.5`) | iOS/macOS Metal 实时模型、物理和动作播放 | 官网取得完整包，私人副本位于 `PrivateAssets/SDK/CubismSdkForNative-5-r.5/` | 私人 iOS/macOS 构建已链接 Core bootstrap；公开构建不含 | Live2D 官方 Native Framework 与专有 Core |
| Codex 内置 ImageGen | 当前会话提供 | 从确认的 v3 概念板生成待机图、Live2D 中立源图和三张关键姿势 | Codex 环境提供 | 否 | OpenAI 工具 |
| Pillow | 12.2.0（Codex runtime `26.731.11130`） | 去除立绘和关键姿势绿幕并生成透明 PNG | 使用 Codex 工作区 Python；未写入项目 | 否 | Pillow 许可证 |
| psd-tools | 1.17.4 | 从中立 PNG 生成可重复构建、带透明像素图层的 Cubism 导入 PSD | `python3 -m pip install --target PrivateAssets/Tools/python-packages psd-tools==1.17.4` | 否 | MIT；PyPI/GitHub |
| NumPy / Pillow（psd-tools 私人工具环境） | 2.5.1 / 12.3.0 | 面部底图拟合、透明图层和像素差异 QA；由 psd-tools 1.17.4 安装解析得到 | 与上一行同一条固定版本安装命令恢复 | 否 | BSD-3-Clause / Pillow 许可证 |
| PyYAML | 6.0.2 | 运行 Codex `skill-creator` 的 `quick_validate.py`，校验项目内 Live2D Skill 的 YAML frontmatter 和目录命名 | `python3 -m pip install --target PrivateAssets/Tools/skill-validator PyYAML==6.0.2` | 否 | MIT；PyPI |
| `remove_chroma_key.py` | 随 Codex imagegen skill | 软边缘抠图与去绿边 | Codex imagegen skill 内置 | 否 | OpenAI 工具 |
| `scripts/run_ios_preview.sh` | 随项目 | 选择或启动 iOS 模拟器，构建、安装、启动并截屏当前 App | 无需安装；依赖 Xcode `xcodebuild`、`simctl` 与系统 Python 3 | 否 | 项目脚本 |
| `scripts/run_watch_preview.sh` | 随项目 | 选择或启动 watchOS 模拟器，构建、安装、启动并截屏当前 Watch App | 无需安装；依赖 Xcode `xcodebuild`、`simctl` 与系统 Python 3 | 否 | 项目脚本 |
| `scripts/verify_watch_motion.sh` | 随项目 | 在 40/42/44/46mm Watch 模拟器连续截取角色区域，验证 SwiftUI 轻量运动持续变化 | 无需安装；依赖 Xcode `xcodebuild`、`simctl`、系统 Python 3 与 macOS `sips` | 否 | 项目脚本 |
| `scripts/run_macos_preview.sh` | 随项目 | 构建、启动并截屏 macOS 当前 App | 无需安装；依赖 Xcode `xcodebuild`、macOS `open`、`screencapture` | 否 | 项目脚本 |
| `scripts/check_physical_acceptance.sh` | 随项目 | 只读检查 iPhone/Watch 真机 destination、iPhone/Watch Developer Mode/DDI/tunnel 与 Mac 显示器状态 | 无需安装；依赖 Xcode `xcodebuild`、`devicectl`、`rg` 与 `system_profiler` | 否 | 项目脚本 |
| `scripts/run_physical_preview.sh` | 随项目 | 在显式 CoreDevice ID 通过 Developer Mode/DDI/tunnel 门禁后，构建、安装并启动 iOS 或 watchOS 真机 App | 无需安装；依赖 Xcode `xcodebuild`、`devicectl`；需要项目签名资格 | 否 | 项目脚本 |
| `scripts/stage_private_artwork_resources.sh` | 随项目 | 将本地忽略的四张 PNG 姿势图复制为明确 Bundle 资源，避免 SpriteKit 冷启动名称缓存问题 | 无需安装；由 Xcode Build Phase 调用 `bash`；缺失私有图时保留公开占位后备 | 否 | 项目脚本 |
| `scripts/stage_private_audio_resources.sh` | 随项目 | 将本地忽略的三条 Q 版音频复制到 iOS/macOS/watchOS Bundle 的 `PrivateAudio/` 目录 | 无需安装；由各 App target 的 Xcode Build Phase 调用 `bash`；缺失私有音频时运行时保持静默 | 否 | 项目脚本 |
| `scripts/verify_private_audio_bundle.sh` | 随项目 | 构建后检查各 App Bundle 的三条私有音频是否存在且为 44.1 kHz AAC | 无需安装；依赖 macOS 内置 `afinfo` | 否 | 项目脚本 |
| `scripts/verify_public_tree.sh` | 随项目 | 发布前检查 Git index 不含私人素材或已清理的旧文档，并检查工作树空白错误 | 无需安装；依赖 Git 与系统 `rg` | 否 | 项目脚本 |
| `scripts/verify_public_build.sh` | 随项目 | 从当前 `HEAD` 生成无私人素材公开副本并依次构建 iOS Simulator、macOS arm64 与 generic watchOS | 无需安装；依赖 Git、Xcode `xcodebuild` 与 `tar` | 否 | 项目脚本 |
| `scripts/verify_public_regression.sh` | 随项目 | 从当前 `HEAD` 生成无私人素材公开副本，验证 macOS Swift Testing 真实计数与 iPhone 17 Simulator UI 回归；拒绝 0-test 假阳性 | 无需安装；依赖 Git、Xcode `xcodebuild`、`tar` 与 `rg` | 否 | 项目脚本 |
| `scripts/play_audio_ab.sh` | 随项目 | 顺序或单独播放三条私有 A/B 连续试听候选；不修改 App 资源 | 无需安装；依赖 macOS 内置 `/usr/bin/afplay` | 否 | 项目脚本 |
| `legacy/apple/docs/PHYSICAL_ACCEPTANCE.md` | 随项目 | 记录 iPhone、iPad、Apple Watch 与 Mac 的真机验收动作和证据格式 | 无需安装 | 否 | 项目文档 |
| yt-dlp | 2026.07.04 | 下载项目所有者指定的公开视频独立音轨，供本地私人候选裁剪 | `brew install yt-dlp` | 否 | Unlicense；Homebrew |
| FFmpeg | 8.1.1 | 从公开视频独立音轨裁剪、单声道化、淡入淡出和响度统一 | `brew install ffmpeg` | 否 | GPL-3.0-or-later；Homebrew |
| whisper.cpp | 1.9.1 | 对候选音轨做本地中文转写并输出时间戳 | `brew install whisper-cpp` | 否 | MIT |
| Whisper `ggml-base.bin` | multilingual base；SHA-256 `60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe` | 48 秒和 10 秒候选音频的离线语音识别 | 从 `ggerganov/whisper.cpp` Hugging Face 仓库下载到 `PrivateAssets/Models/` | 否 | MIT；模型卡许可随上游 |

Pillow、psd-tools、NumPy、PyYAML、yt-dlp、FFmpeg、whisper.cpp 和 Whisper 模型都只用于制作或工作流校验，不是复现 App 构建所需依赖。`psd-tools` 及其 Python 依赖安装在被 Git 忽略的 `PrivateAssets/Tools/python-packages/`；PyYAML 安装在被 Git 忽略的 `PrivateAssets/Tools/skill-validator/`；`whisper-cpp` 通过 Homebrew 安装时同时安装或升级其 `libomp`、`ggml`、`sdl3`、`sdl2-compat` 依赖；模型与转写产物均位于被 Git 忽略的 `PrivateAssets/`。

2026-08-18 从 Live2D 官方创作者论坛下载并并行安装 Cubism Editor 5.4.00 alpha1 Apple Silicon 版。安装包 SHA-256 为 `2c7471109f76762727046647a5a7e60fa842e8b15bab79aa3c9aac119cf7525a`；两次独立下载字节完全一致，但 macOS `pkgutil`、`codesign` 与 Gatekeeper 均报告签名无效。项目所有者在获知风险后明确授权使用 `sudo installer` 完成安装。评估期间 5.4 只允许打开 `PrivateAssets/Live2D/Models/PhoebeRigLiteV1/phoebe-rig-lite-v1-5.4-alpha-test.cmo3` 等隔离副本，不得覆盖 5.3 原始工作文件。

2026-08-28 结束 5.4 Alpha External Application Integration 与 Cubism 自动化评估：当前 API 不提供完成真实 keyform 所需的 ArtMesh 顶点坐标写入，自研 MCP/GUI/画布自动化对单角色项目不经济。当前版本不新增相关依赖；只有稳定 API 补齐几何写入能力，或出现可摊销成本的多模型生产需求并经用户重新批准，才重开评估。

2026-08-02 安装 yt-dlp 2026.07.04 时，Homebrew 同步安装或升级了以下制作环境传递依赖；它们均不链接或复制进 App：`certifi` 2026.7.22、`giflib` 6.1.3、`webp` 1.6.0、`libtiff` 4.7.2、`little-cms2` 2.19、`sqlite` 3.53.4、`deno` 2.9.4、`python@3.14` 3.14.6。各自许可证和恢复来源以对应 Homebrew Core formula 为准。

最终本机 App 包含 `phoebe-chirubi-angry-private.m4a`、`phoebe-chirubi-soft-private.m4a`、`phoebe-chirubi-mildly-angry-private.m4a`，但所在的 `SharedAssets/PrivateAudio/` 被 Git 忽略。公开仓库没有合成提示音，也不包含视频来源音频；语音缺失时保持静默。

## Cubism SDK 固定与验证

`cubism-info.yml` 记录 SDK `version: 5-r.5`、创建时间 `20260401T135000+0900`。本地校验值如下；可运行 `scripts/verify_live2d_sdk.sh` 复核：

| 文件 | SHA-256 |
| --- | --- |
| `cubism-info.yml` | `0a7b16f8a3d9d536b86fda65e25b090099c1f78340195e4df5c475d60f372fb4` |
| `Core/include/Live2DCubismCore.h` | `6f1802780d1eb36ff39705e0764f9eeed9b41c313a13ac155270c6f4ad51d53f` |
| `Core/lib/macos/arm64/libLive2DCubismCore.a` | `318da4dcfb4ced7221f7ec1487541152dee8c5275059b74156768d66499f0238` |
| `Core/lib/ios/Release-iphoneos/libLive2DCubismCore.a` | `544ef4945c19d43919b861567328da6bfd95b99c2474114db403d24ed8292fcc` |
| `Core/lib/ios/Release-iphonesimulator-arm64/libLive2DCubismCore.a` | `315c224a1fb2d968822549070698e19081919f548f9120c279363735321f4632` |
| `ios-cmake/ios.toolchain.cmake` | `72b5d9470dad5b2cfe72d43583888afce0779fd557a425bc487b02a7c33ba855` |

2026-08-02 验证环境为 Xcode 26.2、AppleClang 17.0.0、CMake 4.3.4、ios-cmake 4.5.0 和 Metal Toolchain 17C7003j。官方 iOS Simulator arm64 Demo 使用 `CODE_SIGNING_ALLOWED=NO` 完整构建成功，生成 App 约 29 MB；首次构建生成 954 个 `.metallib`。

R5 Core 的二进制最低系统标记为 iOS 26.2、macOS 15.7。项目所有者已接受同步提高私人测试版的最低系统；watchOS 仍维持 10，并且不链接 Cubism Core。

`legacy/apple/Live2DRuntime/scripts/build_xcframework.sh` 会把三套 Core 静态库与轻量 bootstrap 合并为被忽略的 `PrivateAssets/Build/PhoebeLive2DRuntime.xcframework`；脚本使用 Unix Makefiles，避免 CMake/Xcode 临时 DerivedData 写入受限用户目录。公开的 `legacy/apple/Config/VirtualPet.xcconfig` 使用可选 include：没有私人配置和 Core 时不增加链接参数，App 自动保持 SpriteKit 后备。

2026-08-24 Native R5 bootstrap 增加了无第三方依赖的 `model3.json` 相对引用解析器；由于该解析器使用 C++ 标准库，私有配置为 iOS、Simulator 和 macOS 三个 slice 补充 `-lc++`。该库随 Apple SDK 提供，不另行下载，也不复制到 App 包中。

R5 的 iOS 模拟器 Core 只提供 arm64，因此私人配置排除 `x86_64` 模拟器架构。Apple Silicon 模拟器、iPhone/iPad 真机和 arm64 macOS 均不受影响。

不能只克隆公开的 `CubismNativeFramework`：它不包含加载模型所需的 Cubism Core。SDK、Core、官方示例构建产物和私人角色模型都由 `/PrivateAssets/` 规则排除，不会进入公开 Git。若将 App 分发或改变私人非商业用途，必须重新按官方 SDK Release License 流程判断发布许可。详细步骤见 `docs/LIVE2D_PIPELINE.md`。

## 2026-09-14 果蝇行为研究与少女A入景

研究 Google/Janelia 连接图、Eon 具身说明、NeuroMechFly/flybody 和作者公开稿，仅用于方法比较，见[研究文档](courtyard/FLY_BRAIN_BEHAVIOR_RESEARCH.md)。未下载连接组数据、未安装 MuJoCo/神经模拟器、未接入 exploreBrain 或 Tripo。少女A入景只复用用户已有文件、贴图和原骨架，未新增人物网格、外部资产或费用。

## B2 原生短片制作（2026-09-14）

复用 Blender 5.2.1 LTS 的 Cycles、Metal GPU 与原生关键帧；未安装额外动画插件或下载外部人物/贴图。系统已有 `/opt/homebrew/bin/ffmpeg` 与 `ffprobe`，本轮读取版本为 8.1.1，用于 PNG 序列封装成 H.264 MP4 和检查时长/帧数；仅为本地制作工具，不进入 App。无付费服务、模型上传、聊天或学习依赖。制作与验收见[八秒小样记录](courtyard/B2_LIGHT_MOTION_STUDY.md)。

## S2 现成动作（2026-10-22）

- **Quaternius Universal Animation Library Standard v3.0**：[作者页面](https://quaternius.itch.io/universal-animation-library)，2026-06-16 更新；免费包内 `License.txt` 明确 CC0 1.0。实际 43 clips，使用 Idle_Loop、Walk_Loop；未购买 Pro/Source。
- 下载 `standard.zip` SHA-256：`cc73fc4e495b82958207316596317a3f40b9fa38065bde1027937452da537724`。原包、解压数据和重定向 GirlA GLB 均在忽略目录；不改变 GirlA 自身来源与许可记录。
- Blender 内置 glTF 导入/导出与 Python mathutils 用于离线重定向，Godot 原生 AnimationTree/TimeScale 与 CharacterBody3D 用于运行时。没有新增运行时插件或 Python 包。
- `npx skills find godot animation` 用于公开工作流检索，没有安装全局 skill；选择与限制见 [S2 调研](sim/S2_RESEARCH_NOTES.md)。
- 已有 ffmpeg 用于 Godot Movie Maker AVI 转 MP4，无新音频、纹理、云服务或付费模型调用。

## S2 转身/停步与接触（2026-10-23）

- 新增 CMU mocap 69_16 / 69_18 / 16_33 bones-only FBX；16_34 仅作比较未集成。CMU → cgspeed BVH → RancidMilk FBX → gbionics 镜像，**非 CC0**；允许使用/修改/再分发、用于商业产品，但不得直接转售动作数据，分发时传递条款。来源、裁剪、SHA-256 和恢复步骤见 [S2_CONTACT_PASS](sim/S2_CONTACT_PASS.md) / [验证 JSON](sim/S2_CONTACT_VERIFICATION.json)。
- 素材、GirlA 衍生 GLB 和视频继续本地忽略；原 GirlA 模型许可单独保留。没有安装 Auto-Rig Pro，没有使用作者转换脚本，没有新增运行时包/付费调用。
- 自有 Blender 重定向脚本与 Godot 原生 SkeletonModifier3D 实现有限脚部 IK；沿用现有 ffmpeg。原 Blender 美术工程未写入。

## E4 有预算的混合复查（2026-11-01）

复用本机 Python 3.11.15 标准库及只读的 E2/E3 原语；既有 Node 用于回放逻辑测试。回放为无外部资源的 HTML/CSS/JavaScript，`http.server` 仅绑定 127.0.0.1:4190。没有 pip/npm 安装、新素材、框架、权重下载或模型调用。见 [E4 记录](sim/experiments/e4/PROGRESS.md)。

## E5 自适应复查频率（2026-11-02）

复用 Python 3.11.15 标准库、既有 Node 验证工具、只读 E2–E4 原语。回放无外部资源；本地 HTTP 只绑定 127.0.0.1:4191。没有安装包、框架、权重、素材或模型调用。见 [E5 记录](sim/experiments/e5/PROGRESS.md)。

## E6 未解决异常实验（2026-11-04 收束）

复用 Python 3.11.15 标准库、既有 Node 与只读 E2–E5 原语。离线回放无外部资源，HTTP 只绑定 127.0.0.1:4192；未安装依赖、下载权重或资产、调用模型。见 [E6 记录](sim/experiments/e6/PROGRESS.md)。
