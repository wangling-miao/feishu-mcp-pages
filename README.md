# 飞书 MCP · Pages

飞书连接和 MCP Key 的管理界面。后台服务见 [feishu-mcp-worker](https://github.com/wangling-miao/feishu-mcp-worker)。

## 部署

[![部署到 Cloudflare Pages](https://img.shields.io/badge/Cloudflare%20Pages-%E9%83%A8%E7%BD%B2-F38020?logo=cloudflare&logoColor=white)](../../actions/workflows/deploy-pages.yml)

1. Fork 本仓库，在 Fork 的 **Settings → Secrets and variables → Actions** 设置变量 `CLOUDFLARE_ACCOUNT_ID` 和密钥 `CLOUDFLARE_API_TOKEN`。令牌使用目标账户的 Pages 编辑权限。
2. 在 Fork 的 **Actions** 启用工作流，打开 **Deploy to Cloudflare Pages**，点击 **Run workflow**。`worker_origin` 填 Worker 地址，例如 `https://feishu-worker.example.com`，`project_name` 填 Pages 项目名。
3. 部署完成后，在 Cloudflare Pages 的 **Custom domains** 中绑定管理界面的子域名，例如 `feishu.example.com`。让 Worker 的 `WEB_ORIGIN` 与这个地址一致。

用 `wangling` 和 Worker 首次部署生成的密码登录，连接飞书应用。然后在「MCP Keys」创建连接，按页面给出的配置接入 Cursor 或 ChatGPT。

## 命令行部署

使用 Node.js 22。在环境中配置 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN`、`PAGES_PROJECT_NAME` 和 `PUBLIC_ORIGIN`，其中 `PUBLIC_ORIGIN` 为 Worker HTTPS 地址：

```sh
npm run deploy
```

脚本会创建或复用 Pages 项目并发布生产部署。后续改动可重新运行同一个工作流或命令。

## 连接 Cloudflare Pages Git 构建

也可以在 Cloudflare 创建 Pages 项目时选择 **Import an existing Git repository**，并填写下列配置。此方式由 Cloudflare 在推送生产分支时自动部署。

| 配置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| `NODE_VERSION` | `22` |
| `PUBLIC_ORIGIN` | Worker 地址，例如 `https://feishu-worker.example.com` |

## 本地构建

```sh
PUBLIC_ORIGIN=https://feishu-worker.example.com npm run build
```

入口为 `public/index.html`，脚本和样式位于 `public/`，构建产物位于 `dist/`。

## 许可

[MIT](LICENSE)
