# 项目整理与运行核对

2026-12-20 · [计划](PLAN.md) · [计划提交](https://github.com/jjdak/VirtualPet/commit/a4953837f9aa6781af6308da831c3502f1450ce5) · [目录迁移](https://github.com/jjdak/VirtualPet/commit/b056b44bbfe4ecb22f0b8e0a7bbb4999cf779b12) · [G3 草稿 PR #41](https://github.com/jjdak/VirtualPet/pull/41)

用户认可继续探索岛屿方向。本次集中整理 G3 交接，未改游戏行为、平衡、存档或素材，未启动 G4。

## 以后从哪里开始

[首页](../../../README.md)直接试玩，[开发入口](../../../game/README.md)查运行与存档，[架构说明](../../ARCHITECTURE.md)解释居民的选择，[项目目录](../../README.md)查历史实验和资产边界。新进展放回对应阶段，停止在庭院、Godot 和旧世界说明里重复粘贴。旧计划与架构分别保留在 [PROTOTYPE_ROADMAP](../PROTOTYPE_ROADMAP.md) 和 [PROTOTYPE_ARCHITECTURE](../PROTOTYPE_ARCHITECTURE.md)。

| 原位置 | 当前位置 |
| --- | --- |
| 根目录下的 `Config`、`Live2DRuntime`、`Shared`、`VirtualPet`、`VirtualPetWatch`、`VirtualPetTests`、`VirtualPetUITests` | [legacy/apple/](../../../legacy/apple/README.md) 下同名目录 |
| `docs/` 的产品简报、音频来源、真机验收 | [legacy/apple/docs/](../../../legacy/apple/docs/) 下同名文件 |
| 首页的旧版构建说明 | [Apple 运行与构建](../../../legacy/apple/README.md) |

Git 管理的一级目录从 18 个减至 12 个。迁移的 28 个文件逐一核对，25 个内容不变，其余三个只调整了路径。Xcode 工程和探针同步改引用。工程、共享资源、私有素材、各历史运行目录和游戏网址留在原处。本机外部脚本如果直接引用迁移的文件，需要改用新路径。

## 本机复核

- `node --test game/tests/*.test.mjs` 通过 28 项。重新运行 `audit.mjs`、`study.mjs`、`winter-study.mjs`，G1 地图及 G2、G3 独立样本 JSON 与仓库记录逐字节一致。
- Chromium 运行 `browser.mjs`、`island-browser.mjs`、`winter-browser.mjs`，三份 JSON 均与原记录一致。另用临时 Playwright 请求拦截，仅允许同源静态 HTML、CSS、MJS 的 GET。G3 回归含 G2 隔离检查，共访问 16 个不同路径，观察到居民 Worker，未发现推理请求。主线程回退、引光对照与读档通过。测试使用隔离的浏览器上下文。
- `plutil -lint VirtualPet.xcodeproj/project.pbxproj`、脚本语法、私有配置引用和探针源文件路径通过。对迁移提交运行 `./scripts/verify_public_build.sh`，从公开归档构建 iOS 模拟器、macOS、watchOS 均成功。没有重建私人 SDK、展开真机验收或重新运行历史原型。
- 公开树与空白检查通过。整理前后忽略项清单一致。检查 Markdown 本地文件链接，原有 91 处指向忽略目录的引用保持不变，没有新增缺失目标。

以上为本机验证。没有把方向认可记成 G3 全部体验验收。
