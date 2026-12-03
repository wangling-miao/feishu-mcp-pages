# 飞书 MCP · Pages

飞书连接和 MCP Key 的管理界面。后台服务见 [feishu-mcp-worker](https://github.com/wangling-miao/feishu-mcp-worker)。

## 部署

[![部署 Pages](https://img.shields.io/badge/Cloudflare%20Pages-%E9%83%A8%E7%BD%B2-F38020?logo=cloudflare&logoColor=white)](https://dash.cloudflare.com/?to=/:account/workers-and-pages)
[![部署 Worker](https://img.shields.io/badge/Cloudflare%20Worker-%E9%83%A8%E7%BD%B2-F38020?logo=cloudflare&logoColor=white)](https://deploy.workers.cloudflare.com/?url=https%3A%2F%2Fgithub.com%2Fwangling-miao%2Ffeishu-mcp-worker)

1. 点击「部署 Worker」，在 Cloudflare 向导中按 [Worker 部署说明](https://github.com/wangling-miao/feishu-mcp-worker#部署) 配置后台服务。
2. Fork 本仓库，点击「部署 Pages」。在 Cloudflare 的 **Workers & Pages** 中选择 **Create application → Pages → Import an existing Git repository**，选择你的 `feishu-mcp-pages` 仓库并填写下表。

| 配置 | 值 |
| --- | --- |
| 生产分支 | `main` |
| 构建命令 | `npm run build` |
| 输出目录 | `dist` |
| `NODE_VERSION` | `22` |
| `PUBLIC_ORIGIN` | Worker 地址，例如 `https://feishu-worker.example.com` |

3. 选择 **Save and Deploy**。在 Pages 的 **Custom domains** 中绑定管理界面的子域名，例如 `feishu.example.com`。Worker 的 `WEB_ORIGIN` 填同一地址。

用 `wangling` 和部署时设置的密码登录，连接飞书应用，然后创建 MCP Key。

## 命令行部署

使用 Node.js 22。在环境中配置 `CLOUDFLARE_ACCOUNT_ID`、`CLOUDFLARE_API_TOKEN`、`PAGES_PROJECT_NAME` 和 `PUBLIC_ORIGIN`，然后运行 `npm run deploy`。令牌使用目标账户的 Pages 编辑权限。

## 本地构建

```sh
PUBLIC_ORIGIN=https://feishu-worker.example.com npm run build
```

入口为 `public/index.html`，脚本和样式位于 `public/`，构建产物位于 `dist/`。

## 许可

[MIT](LICENSE)
