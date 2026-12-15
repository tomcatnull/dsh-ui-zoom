## Install / Update

在 DSH 插件管理器中选择 `@tomcatnull/dsh-ui-zoom` 安装或更新；也可使用 DSH CLI：

```bash
dsh plugin --profile web add @tomcatnull/dsh-ui-zoom
dsh plugin --profile web update @tomcatnull/dsh-ui-zoom@latest
```

从旧版 `dsh-ui-zoom` 迁移时，请先在插件管理器中移除旧包，再安装 `@tomcatnull/dsh-ui-zoom`。已有 `localStorage` 缩放设置会保留。

## What's New

- 迁移为 scoped npm 包 `@tomcatnull/dsh-ui-zoom`。
- 增加 npm 发布、DSH 一键更新、CI 与 OIDC 自动发布流程。
- 保留侧栏拖拽、插件页、Session Panel 探针、右键菜单、回退弹层和移动端修复。
- 保留原有 `localStorage` 缩放记忆。

## Compatibility

- Node.js `>=22.19.0`。
- DSH `>=0.3.0-rc.1 <0.4.0-0`，实测 `0.3.0-rc.1`，当前开发环境为 `0.3.0-rc.2`。
- 桌面与移动端均可用；移动端提供 `− / 百分比 / +` 触摸按钮。

## Commits / Compare

- [README](https://github.com/tomcatnull/dsh-ui-zoom#readme)
- [CHANGELOG](https://github.com/tomcatnull/dsh-ui-zoom/blob/master/CHANGELOG.md)
- [v1.1.2...v2.0.1](https://github.com/tomcatnull/dsh-ui-zoom/compare/v1.1.2...v2.0.1)
