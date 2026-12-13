# 发布与商店收录

这份文档只覆盖 `dsh-islands-ui-next` 自身的发布流程。

## 0. 整条链路

推送 `v*` tag 之后，`.github/workflows/publish.yml` 依次做三件事：

1. 跑 `npm run check`（构建产物是否过期、CSS / 部件门禁、单测、打包检查）；
2. 用 npm Trusted Publishing（OIDC）发布到 npm，不存任何长期 token，产物带 provenance；
3. 创建同名 GitHub Release，正文直接取自 `CHANGELOG.md` 里该版本的那一节。

只有一个例外：**npm 不允许给还不存在的包登记可信发布方**，所以第一个版本必须手动发布一次；之后每次发版都只推 tag。

## 1. 一次性准备

### 1.1 启用 GitHub Actions

fork 默认关闭 Actions。打开 <https://github.com/duhu110/dsh-islands-ui/actions>，点 **I understand my workflows, go ahead and enable them**。

启用后 `.github/workflows/ci.yml` 会在每次推 `main` 和每个 PR 上用 Node 20 / 22 / 24 跑 `npm run check` 和 `npm pack --dry-run`。

### 1.2 npm 账号

- 注册或登录 <https://www.npmjs.com>。
- 给账号开启 2FA。npm 现在要求发布时使用 2FA（或带 bypass 2FA 的细粒度 token），修改包设置同样需要。

### 1.3 首次手动发布

在仓库根目录执行，工作区必须干净并且位于 `main` 的最新提交上：

```powershell
npm login --registry=https://registry.npmjs.org/
npm publish
```

- `npm publish` 会先跑 `prepublishOnly`（`npm run build && npm run check`），所以发布出去的就是通过检查的产物。
- 包内 `publishConfig.registry` 固定为 `https://registry.npmjs.org/`，本机默认的 npmmirror 镜像不会影响发布。
- 手动发布的这一版没有 provenance（provenance 需要 CI 的 OIDC 身份），从第二版起自动带上。
- 发布后确认：

```powershell
npm view dsh-islands-ui-next version
```

### 1.4 登记可信发布方

在 npm 包页面（<https://www.npmjs.com/package/dsh-islands-ui-next>）进入 **Settings → Publishing access → Trusted publishers → Add trusted publisher**，填：

| 字段 | 值 |
| --- | --- |
| Provider | GitHub Actions |
| Repository owner | `duhu110` |
| Repository name | `dsh-islands-ui` |
| Workflow | `publish.yml` |
| Environment | 留空（workflow 没有使用 environment） |

包页面的文字可能随 npm 改版略有不同；workflow 文件名必须和仓库里的完全一致。也可以用 `npm trust` 命令（需要 npm 11.15.0 以上，语法见 <https://docs.npmjs.com/cli/v12/commands/npm-trust>）。

### 1.5 仓库信息

- 仓库首页右上角 **About** 填一句描述，并加上 topic `dsh-plugin`（商店收录要求）；`deepseek-harness`、`dsh`、`theme` 可选。
- 可选：**Settings → Branches** 给 `main` 加保护规则；**Settings → Security → Private vulnerability reporting** 打开后，[SECURITY.md](../SECURITY.md) 里的私密报告链接才可用。

## 2. 日常发版

1. 改 `package.json` 的 `version`，在 `CHANGELOG.md` 顶部加一节 `## <version> — <日期>`。
2. `npm run check`（或 `node build.mjs`）让 `client.js` 跟上源码，提交并推送 `main`，等 CI 通过。
3. 打 tag 并推送：

   ```powershell
   git tag v1.4.1
   git push origin v1.4.1
   ```

4. Actions 的 **Publish** 跑完后：npm 上出现新版本，GitHub Releases 出现同名 Release。

想在打 tag 之前先试跑整条流水线，可以在 Actions 里手动触发 **Publish**：没有 tag 时它只跑 `npm run check`，不会发布也不会建 Release。

workflow 会拒绝三种情况：tag 名不等于 `v` + `package.json` 的 `version`；tag 指向的提交不在 `main` 上；该版本已经在 npm 上（这时跳过 npm 发布，只刷新 Release 说明）。npm 不允许覆盖同版本，发布错了只能发更高的版本。

## 3. 本地安装验证

不发布也可以先用 `npm pack` 的产物做一次真实安装：

```powershell
npm pack                         # 生成 dsh-islands-ui-next-1.4.0.tgz
dsh plugin --profile desktop add /绝对路径/dsh-islands-ui-next-1.4.0.tgz
```

安装后刷新页面，确认：

- 左侧栏、浮岛布局、置顶聚合、设置页和模型弹层都正常；
- **设置 → Islands UI** 的开关、强调色和折叠状态可用；
- 刷新或重启后仍然生效。

需要回到本地 link 开发时：

```powershell
dsh plugin --profile desktop remove dsh-islands-ui-next
dsh plugin --profile desktop add /绝对路径/仓库目录
```

## 4. 商店收录

### 4.1 DSHHub

DSHHub（<https://dshpluginhub.ai>）会自动发现 npm 上带合法 `dsh.bundle` manifest 的包，不需要额外提交。发布后：

1. 等下一次同步，或在 Hub 里搜索 `dsh-islands-ui-next`；
2. 用 GitHub App 认领条目，之后可以在 dashboard 修改展示文案；
3. 如果长时间没有被发现，检查 `dsh.bundle.patch` 是否存在、`cordis.patch.yml` 的 row name 是否等于包名。

### 4.2 awesome-dsh-plugin / dsh-market

dsh-market 的插件目录和「主题」Tab 都读取 <https://awesome-dsh-plugin.com> 的目录。收录方式是向 [awesome-dsh-plugin](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin) 提一个只新增一个文件的 PR：

```text
data/plugins/duhu110__dsh-islands-ui.yml
```

内容直接复制仓库里的 [awesome-dsh-plugin.yml](awesome-dsh-plugin.yml)。注意：

- 文件名必须是 `<owner>__<repo>.yml`；
- `url` 必须和 GitHub 仓库完全一致；
- 分类用 `theme`（主题 / 皮肤类必须放这里，才会进 dsh-market 的「主题」Tab）；
- `description.en` 必填，描述里如果有英文冒号加空格要用引号；
- 不要在 yml 里写 `npm:` 字段，目录会从 registry 自动关联；
- 仓库需要加 GitHub topic `dsh-plugin`，且仓库创建满 1 天；
- 截图已经在仓库根的 `screenshots.json` 里声明，不需要再往 awesome 仓库提交截图。

合并后网站会自动重建，dsh-market 下一次拉取目录时即可看到。

## 5. 发布检查清单

- [ ] `npm run check` 通过
- [ ] `npm pack --dry-run` 的 `files` 包含 `client.js`、`cordis.patch.yml`、`skin.json`、`screenshots.json`、`assets/`、`locale/`
- [ ] `package.json` 的 `repository` 指向 `github.com/duhu110/dsh-islands-ui`
- [ ] `cordis.patch.yml` 的 row name 是 `dsh-islands-ui-next`
- [ ] `client.js` 已重新构建并提交
- [ ] `skin.json` 的 `package` / `wiring.id` 与包名、row id 一致
- [ ] 本地 tarball 安装、刷新、重启均正常
- [ ] npm 发布后 `npm view dsh-islands-ui-next version` 正确
- [ ] CI（`.github/workflows/ci.yml`）在 Node 20 / 22 / 24 上通过
- [ ] awesome-dsh-plugin PR 只新增 `data/plugins/duhu110__dsh-islands-ui.yml`
- [ ] 提交 awesome-dsh-plugin 前确认仓库已创建满 1 天、已加 `dsh-plugin` topic

## 6. 版本与回滚

后续发版只改 `package.json` 的 `version`、在 `CHANGELOG.md` 记录改动，然后重复第 2 节。

如果新版本在本地验证时出问题：

```powershell
npm pack --dry-run                 # 先看包内容
dsh plugin --profile desktop remove dsh-islands-ui-next
dsh plugin --profile desktop add /绝对路径/仓库目录
```

这样会回到仓库目录的 link 安装，继续改代码即可；确认修复后再重新发版。
