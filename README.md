# dsh-ui-zoom

为 DeepSeek Harness 提供可记忆的整体界面缩放，并修补 CSS zoom 下宿主布局与浮层定位的坐标空间问题。

## 功能特性

- 60%–180% 整体 CSS zoom，按 10% 一档调整。
- 使用 `localStorage` 记忆缩放比例，刷新或重新打开后继续使用。
- 桌面端：
  - `Ctrl + 滚轮`：放大 / 缩小；
  - `Ctrl + 中键`：恢复到 100%；
  - `Ctrl + 0`：恢复到 100%。
- 移动端 / 窄屏：侧栏底部提供 `− / 当前百分比 / +` 三按钮组；百分比按钮用于恢复 100%。
- 触摸目标在 coarse pointer 或宽度小于 768px 时为 44px，桌面端为 32px。
- 首次运行策略：移动端或窄屏默认 100%，桌面端默认 110%；已有合法记录不会被覆盖。

## 适配版本

- `engines.dsh`：`>=0.3.0-rc.1 <0.5.0-0`。
- 适配 DSH 0.3.x 与 0.4.x；已验证 DSH **0.3.0-rc.1**，当前开发环境为 **0.4.0-alpha.1**。
- 每次发布须在 CHANGELOG 当前版本条目注明精确 DSH 适配版本，缺失时 `release:check` 会阻止发布。
- 适用于 DSH Web / Desktop 的浏览器客户端。
- 移动端行为针对 coarse pointer 与窄屏布局验证；真机触摸体验仍建议在目标设备上复核。
- 升级到新版本仍需回归验证。

## 安装与更新

### 方式一：DSH 插件管理器（推荐）

在 DSH 插件管理器中安装 `@tomcatnull/dsh-ui-zoom`，后续可直接在插件页更新。

### 方式二：DSH CLI

```bash
dsh plugin --profile web add @tomcatnull/dsh-ui-zoom
dsh plugin --profile web update @tomcatnull/dsh-ui-zoom@latest
```

### 方式三：profile 依赖（高级）

也可以把包加入目标 profile 的 `package.json`。下面示例使用 `link:` 指向本地 checkout；若使用复制安装，可改为 `file:` 依赖。请合并到现有 `dependencies` 与 `dsh.profile.bundles`，不要覆盖其它配置：

```json
{
  "dependencies": {
    "@tomcatnull/dsh-ui-zoom": "link:/absolute/path/to/dsh-ui-zoom"
  },
  "dsh": {
    "profile": {
      "bundles": ["@tomcatnull/dsh-ui-zoom"]
    }
  }
}
```

保存后按 DSH 的 profile 重载流程重新加载配置。日常使用推荐优先通过插件管理器安装，以免手工编辑 profile 时遗漏已有字段。

## 从旧版迁移

1. 在 DSH 插件管理器中移除旧版 `dsh-ui-zoom`。
2. 安装 scoped 包 `@tomcatnull/dsh-ui-zoom`。
3. 重新加载插件或会话。

`localStorage` 键名 `dsh-ui-zoom:v1` 保持不变，已有缩放比例会继续使用。

## 使用说明

- 侧栏底部中间显示当前缩放百分比。
- 点击 `+` 放大一档，点击 `−` 缩小一档，点击百分比恢复 100%。
- 到达 60% 或 180% 时，对应边界按钮会自动禁用。
- 桌面端仍可使用 `Ctrl + 滚轮`、`Ctrl + 中键` 和 `Ctrl + 0`。
- 缩放比例保存在当前浏览器的 `localStorage` 中；清理站点数据会同时清除记录。

## 技术实现

- 在 `document.documentElement` 上应用 CSS zoom，并通知订阅者更新控件与宿主测量。
- AppFrame 拖拽修复：仅对宿主 frame 的 `getBoundingClientRect()` 返回布局 px，并在右侧栏拖拽期间校正 pointer `clientX`。
- 侧栏滚动交接修复：在非 100% zoom 下，对侧栏滚动视口末尾的 1–2px 量化误差使用 2px 容差，并以 at-end scoped CSS/wheel 接管恢复会话列表滚动；其它区域仍由宿主处理。
- 插件页修复：仅对插件页 bar、header part 与 `[data-measuring]` 副本的 `getBoundingClientRect()` 做条件化布局 px 校正，避免工具栏二次放大。
- Session Panel 探针修复：通过 scoped CSS 为 `[data-session-panel-probe]` 增加 0/2px 边界约束，避免 root zoom 下 1px 探针被子像素化为 0.984375 而误判空间不足。
- 右键菜单修复：在 capture 阶段把 `contextmenu` 的视觉 `clientX/clientY` 除以 zoom，并对 `[data-context-menu-trigger]` 的 rect 做布局 px 校正，使菜单锚点与鼠标或按钮位置一致。
- dsh-rewind 弹层修复：观察 body 下 `.dsh-rewind-popover`，把视觉 anchor rect 转换回布局坐标，并只修正弹层的 `left/top`；style MutationObserver 在绘制前校正，ResizeObserver、resize、scroll 与 zoom 变化用于重新调度。
- 所有新增 listener、observer、rAF 与 prototype 补丁都在 `ctx.effect` 中清理；zoom=1 时几何补丁保持恒等。

## 已知限制

- 依赖宿主现有标记与结构，例如 `data-shell-overlay`、`data-side`、`data-plugin-*`，以及 dsh-rewind 的 `.dsh-rewind-popover` / `.dsh-rewind-action[aria-expanded="true"]`。宿主改版后可能需要同步调整。
- 宿主 FloatLayer 中同类的视觉坐标 / 布局坐标混用问题不在本插件修复范围内。
- 已验证 DSH 0.3.0-rc.1，当前开发环境为 0.4.0-alpha.1；升级到新版本后仍应重新检查插件页、侧栏拖拽和回退弹层。
- 已有合法缩放记录优先于首次运行策略，因此移动端老用户不会自动从 110% 降回 100%，可手动点击百分比复位。

## 开发验证

```bash
node --check client.js
```

本地开发使用 CDP harness 做数值与点击回归；证据目录不随插件仓库发布，运行时也不依赖它们。

## 更新日志

版本历史与变更说明请见 [CHANGELOG.md](./CHANGELOG.md)。

## GitHub

https://github.com/tomcatnull/dsh-ui-zoom.git

问题反馈：https://github.com/tomcatnull/dsh-ui-zoom/issues
