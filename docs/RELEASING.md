# 发布流程

本仓库发布 npm 包 `@tomcatnull/dsh-ui-zoom`。首次发布由维护者手动完成；配置 Trusted Publisher 后，后续版本通过 GitHub Actions 使用 OIDC 发布。

## 首次手动发布

1. 确认 npm 组织 `tomcatnull` 已创建，且当前账号具有发布权限。
2. 使用 Node.js 24 和 npm 执行：
   ```bash
   npm login
   npm run check
   npm pack --dry-run
   npm publish --access public
   ```
3. 发布后确认 npm 包页面存在，且版本与 `package.json` 一致。

## 配置 OIDC Trusted Publisher

首次发布完成后，打开 npm 包页面：

`Settings` → `Publishing access` → `GitHub Actions trusted publisher`

填写：

- Owner：`tomcatnull`
- Repository：`dsh-ui-zoom`
- Workflow filename：`release.yml`

工作流已声明 `id-token: write`，并使用 `npm publish --provenance --access public`。无需创建或保存 `NPM_TOKEN`。

## 后续发版

1. 更新 `package.json` 版本号。
2. 在 `CHANGELOG.md` 顶部新增对应版本条目，必须包含 `适配 DSH 版本：<精确版本>` 与兼容范围；`release:check` 会校验，缺失时阻止发布。
3. 更新 README 和发布说明。
4. 执行：
   ```bash
   npm install --package-lock-only --ignore-scripts
   npm run check
   RELEASE_TAG=vX.Y.Z npm run release:check
   npm pack --dry-run
   ```
5. 提交并推送 `master`。
6. 创建并推送标签：
   ```bash
   git tag vX.Y.Z
   git push origin vX.Y.Z
   ```
7. GitHub Actions 会再次校验版本、标签、CHANGELOG 与精确 DSH 适配版本。若该 npm 版本已存在则跳过发布，否则通过 OIDC 发布。
8. npm 发布完成后，工作流使用 `contents: write` 权限和 `GH_TOKEN` 调用 GitHub CLI：Release 不存在时创建，已存在时更新，并设为 Latest。说明从 CHANGELOG 当前版本段落提取，确保内容为中文。

## 安全说明

- 不要在仓库、日志、Issue、PR 或工作流中保存 npm 密码、token 或 `.npmrc` 密钥。
- 不要设置 `NPM_TOKEN`；后续发布只使用 GitHub Actions OIDC。
- 首次手动登录仅由维护者在本地终端完成。
- 发布前确认 `package.json` 包名为 `@tomcatnull/dsh-ui-zoom`，且 `private` 未设置为 `true`。
