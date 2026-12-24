# 更新日志

本文件记录 `dsh-ui-zoom` 的版本变更。

## [2.0.9] - 2026-12-24

### 适配版本

- 适配 DSH 版本：`0.4.0-alpha.1`
- 兼容范围：`>=0.3.0-rc.1 <0.5.0-0`

### 修复

- 发布校验强制要求每次更新注明精确 DSH 适配版本，缺失时阻止发布。
- 发布文档与 GitHub Release 说明同步该要求。

## [2.0.8] - 2026-12-24

### 修复

- 修复 GitHub Release 未随 tag 自动创建的问题；发布工作流新增 `contents: write` 与幂等的 GitHub Release 创建/更新步骤。
- GitHub Release 说明从 CHANGELOG 当前版本段落提取，保持中文。
- 保留 DSH 0.4 系列兼容性与既有缩放修复。

## [2.0.7] - 2026-12-24

### 修复

- 适配 DSH 0.4.0-alpha.1，扩展 `engines.dsh` 至 0.4 系列，解决升级后插件被 `incompatible-version` 拒绝、缩放控件消失的问题。
- 未修改 DSH 宿主或插件业务代码，仅扩展版本声明并同步文档。

## [2.0.6] - 2026-12-18

### 修复

- 修复 80% 等非 100% 缩放下侧栏会话列表因宿主 atEnd 量化误差无法继续滚动的问题。
- 仅通过插件侧 2px 容差与 at-end scoped CSS/wheel 接管修复，不修改宿主。

## [2.0.5] - 2026-12-15

### 修复

- 修复 scoped 包名在 YAML 中未转义导致插件无法加载的问题。

## [2.0.4] - 2026-12-15

### 修复

- CI 改用 codeload 源码归档，绕过 Git 对象格式不匹配并验证 OIDC 发布。

## [2.0.3] - 2026-12-15

### 修复

- 修正 GitHub Actions checkout ref，验证 OIDC 自动发布。

## [2.0.2] - 2026-12-15

### 发布

- 验证 GitHub Actions OIDC 自动发布。

## [2.0.1] - 2026-12-15

### 修复

- 修正 DSH 安装/更新命令与适配版本说明。

## [2.0.0] - 2026-12-15

### 新增

- 迁移为 scoped npm 包 `@tomcatnull/dsh-ui-zoom`，支持 npm 发布与 DSH 一键更新。
- 增加 CI、release 校验与 GitHub Actions OIDC 自动发布流程。

### 迁移

- 从旧版 `dsh-ui-zoom` 移除后安装 `@tomcatnull/dsh-ui-zoom`；`localStorage` 键名保持不变，已有缩放设置继续保留。
- 保留侧栏拖拽、插件页、Session Panel 探针、右键菜单、回退弹层与移动端修复。

## [1.1.2] - 2026-12-15

### 修复

- 修复 root zoom 下 Session Panel 停靠探针子像素化，导致空间充足却进入 overlay、点击外部自动隐藏的问题。
- 仅通过 scoped CSS 为隐藏探针增加 0/2px 边界约束，不修改宿主。

## [1.1.1] - 2026-12-14

### 修复

- 修复 root zoom 非 100% 时右键菜单锚点错位：在 capture 阶段将 `contextmenu` 事件的视觉 `clientX/clientY` 转换为布局 px。
- 修复 `ContextMenuButton` 的 `getBoundingClientRect()` 坐标空间混用，使按钮触发的右键菜单与触发器位置一致。
- 同步 README 技术实现说明。
- 保留侧栏拖拽、插件页、回退弹层与移动端修复。

## [1.1.0] - 2026-12-14

### 新增

- 新增移动端 `− / 百分比 / +` 三按钮缩放控件与 44px 触摸区。
- 首次移动端运行默认保持 100%。
- 新增中文 README 与 GitHub 仓库元数据。

### 修复

- 修复侧栏拖拽在 CSS zoom 下的坐标与速度问题。
- 修复插件页“添加插件”区域的裁切与测量问题。
- 修复 dsh-rewind 回退弹层在 CSS zoom 下的错位问题。
