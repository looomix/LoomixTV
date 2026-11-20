<div align="center">
  <img src="public/logo.png" alt="LoomixTV Logo" width="128" />

  <h1>LoomixTV</h1>
  <p><strong>自托管的流媒体聚合平台 &mdash; 跨平台、多源搜索、即开即播</strong></p>
  <p>基于 <code>Next.js 14</code> &middot; <code>TypeScript 4.9</code> &middot; <code>Tailwind CSS 3</code> &middot; ArtPlayer + HLS.js 构建</p>
  <p>MoonTV 社区延续项目 &middot; 持续维护中</p>

  <p>
    <strong>中文</strong> |
    <a href="README_EN.md">English</a> |
    <a href="#部署">部署</a> &middot;
    <a href="#功能特性">功能特性</a> &middot;
    <a href="#docker">Docker</a> &middot;
    <a href="#环境变量">环境变量</a>
  </p>
</div>

## 项目来源

本项目来源于 MoonTV，作为社区延续版本进行维护。感谢原作者和贡献者们。目标：更简单的部署、更好的用户体验、持续稳定的维护。

> **注意：** 为了长期稳定性和合规性，内置视频源已被移除。用户需要自行配置源 API。详见[配置文件格式](#源配置)及本文档中的配置链接推荐。

## 功能特性

### 播放体验

- **多源聚合搜索** &mdash; 一次查询搜索所有配置的源
- **高清播放** &mdash; ArtPlayer + HLS.js，支持多格式播放
- **跳过片头/片尾** &mdash; 自动检测或手动设置跳过片段
- **断点续播** &mdash; 跨设备进度同步（需非本地存储后端）
- **响应式设计** &mdash; 适配手机、平板、桌面端

### 数据管理

- **收藏夹** &mdash; 跨设备同步
- **观看历史** &mdash; 自动记录
- **多用户** &mdash; 独立用户数据
- **多存储后端** &mdash; LocalStorage、Redis、Kvrocks、D1、Upstash

### 安全防护

- **Turnstile 验证** &mdash; Cloudflare Turnstile 人机验证，保护注册
- **安全会话** &mdash; httpOnly Cookie + HMAC-SHA256 签名
- **密码哈希** &mdash; PBKDF2-SHA256（100,000 次迭代）

### 体验优化

- **HLS 广告过滤** &mdash; 过滤 HLS 流中的已知广告片段
- **源站评分** &mdash; 自动检测源站健康状态与可用性
- **一键导入源** &mdash; 可导入公开 CMS 源清单，并通过真实接口请求逐条检测源有效性

### 部署与集成

- **Docker** &mdash; 一键部署，多架构镜像
- **多平台** &mdash; Vercel、Cloudflare Pages、传统服务器
- **PWA** &mdash; 可安装为桌面/移动端应用
- **TVBox 兼容** &mdash; 标准 JSON 配置端点（详见[设计文档](specs/features/2026-05-01-tvbox-integration.md)）
- **OrionTV** &mdash; Android TV 后端支持
- **深色模式** &mdash; 明暗主题切换
- **管理面板** &mdash; 源管理、用户管理、站点配置

## 技术栈

| 分类      | 技术依赖                                                   |
| --------- | ---------------------------------------------------------- |
| 框架      | Next.js 14 &middot; App Router                             |
| UI 与样式 | Tailwind CSS 3 &middot; Framer Motion &middot; Headless UI |
| 语言      | TypeScript 4.9                                             |
| 播放器    | ArtPlayer &middot; HLS.js                                  |
| 状态管理  | React Hooks &middot; Context API                           |
| 数据校验  | Zod                                                        |
| 认证      | PBKDF2-SHA256 &middot; HMAC-SHA256 &middot; Turnstile      |
| 代码质量  | ESLint &middot; Prettier &middot; Jest &middot; Husky      |
| PWA       | next-pwa                                                   |
| 部署      | Docker &middot; Vercel &middot; Cloudflare Pages           |

## 部署

### 部署方案对比

| 方案             | 难度 | 多用户      | 数据可靠性 | 适用场景             |
| ---------------- | ---- | ----------- | ---------- | -------------------- |
| Docker（单容器） | 简单 | 否          | 中等       | 个人使用，最快速     |
| Docker + Redis   | 中等 | 是          | 高         | 家庭/团队使用        |
| Docker + Kvrocks | 中等 | 是          | 极高       | 生产环境，零数据丢失 |
| Vercel           | 简单 | 否          | 低         | 快速试用，无需服务器 |
| Cloudflare Pages | 高级 | 是（需 D1） | 高         | 技术爱好者           |

---

### Docker（推荐）

#### 单容器部署

```bash
docker pull ghcr.io/looomix/loomix:latest

docker run -d \
  --name loomix \
  -p 3000:3000 \
  --env PASSWORD=your_password \
  --restart unless-stopped \
  ghcr.io/looomix/loomix:latest
```

挂载自定义配置：

```bash
docker run -d \
  --name loomix \
  -p 3000:3000 \
  --env PASSWORD=your_password \
  -v /path/to/config.json:/app/config.json:ro \
  --restart unless-stopped \
  ghcr.io/looomix/loomix:latest
```

**Windows：** 使用 PowerShell。**访问地址：** `http://localhost:3000` 或 `http://your-server-ip:3000`。

#### Docker Compose（Redis）

```yaml
version: '3.8'

services:
  loomix:
    image: ghcr.io/looomix/loomix:latest
    container_name: loomix
    ports:
      - '3000:3000'
    environment:
      - USERNAME=admin
      - PASSWORD=your_strong_password
      - NEXT_PUBLIC_STORAGE_TYPE=redis
      - REDIS_URL=redis://loomix-redis:6379
      - NEXT_PUBLIC_ENABLE_REGISTER=true
      - AUTH_SIGNING_SECRET=your_random_secret
    depends_on:
      loomix-redis:
        condition: service_healthy
    restart: unless-stopped

  loomix-redis:
    image: redis:7-alpine
    container_name: loomix-redis
    command: redis-server --appendonly yes --maxmemory 256mb --maxmemory-policy allkeys-lru
    volumes:
      - loomix-redis-data:/data
    healthcheck:
      test: ['CMD', 'redis-cli', 'ping']
      interval: 10s
      timeout: 3s
      retries: 3
    restart: unless-stopped

volumes:
  loomix-redis-data:
```

```bash
# 启动
docker compose up -d

# 检查状态
docker compose ps
docker compose logs -f
```

#### Docker Compose（Kvrocks）

适用于需要高数据可靠性的生产环境（基于 RocksDB 持久化存储）：

```bash
# 下载配置
curl -O https://raw.githubusercontent.com/looomix/LoomixTV/main/docker-compose.kvrocks.yml

# 配置环境变量
cp .env.kvrocks.example .env
# 编辑 .env：设置 KVROCKS_PASSWORD、PASSWORD、AUTH_SIGNING_SECRET

# 启动
docker compose -f docker-compose.kvrocks.yml up -d
```

本地构建版本见 `docker-compose.kvrocks.local.yml`。

#### Docker 管理命令

```bash
docker ps                          # 状态查看
docker logs loomix              # 日志查看
docker restart loomix           # 重启
docker stop loomix && docker rm loomix  # 停止并删除

# 升级
docker pull ghcr.io/looomix/loomix:latest
# 然后重新执行 docker run 命令

# Compose 升级
docker compose pull && docker compose up -d
```

---

### Vercel

1. Fork 本仓库到 GitHub
2. 在 Vercel 中导入 Fork 的仓库
3. 添加环境变量：`PASSWORD` = 你的密码
4. 部署

> Vercel 部署不支持多用户。数据存储在浏览器 localStorage 中。

---

### Cloudflare Pages（D1 多用户）

> **顺序很重要：先建 D1 库 → 把库名和 ID 写进 `wrangler.toml` → 核对一致 → 最后才部署。**
> 反过来「先部署、后补绑定」，运行时会报 `no such table`、`D1 binding not found` 之类的错误，而且此时项目已经在跑，排查成本更高。

**前置条件**

- Cloudflare 账号（已开通 Workers & Pages）
- Node.js 18+（仓库 `.nvmrc` 为 20）
- pnpm（`npm i -g pnpm`）
- 已登录 wrangler：`npx wrangler login`

#### 第 1 步：创建 D1 数据库

```bash
npx wrangler d1 create loomix
```

输出里这一段就是后面要用的两个值，先记下来：

```toml
[[d1_databases]]
binding = "DB"
database_name = "loomix"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

也可以走控制台：**Storage & Databases → D1 SQL Database → Create**，库名自己起（例如 `loomix`），创建后在详情页复制 **Database ID**。

#### 第 2 步：把库名和 ID 写进 `wrangler.toml`

编辑仓库根目录的 `wrangler.toml`，让 `database_name`、`database_id` 与第 1 步创建的库**完全一致**：

```toml
name = "loomix-b3u"                       # Pages 项目名，必须与实际项目一致
compatibility_date = "2026-05-11"
compatibility_flags = ["nodejs_compat"]
pages_build_output_dir = ".vercel/output/static"

[[d1_databases]]
binding = "DB"                            # 代码里固定使用 DB，不要改
database_name = "loomix"                  # ← 第 1 步的 database_name
database_id = "xxxxxxxx-xxxx-xxxx-..."    # ← 第 1 步的 database_id
migrations_dir = "migrations"

[vars]
NEXT_PUBLIC_STORAGE_TYPE = "d1"           # 不改会退回 localStorage 单用户模式
USERNAME = "admin"
```

#### 第 3 步：核对一致，再动手部署

```bash
npx wrangler d1 list        # 看真实存在的库名与 UUID
npx wrangler whoami         # 确认登录的是目标账号
```

逐项核对，有一项对不上就先改文件，不要部署：

| 检查项                | 必须一致的地方                                 |
| --------------------- | ---------------------------------------------- |
| `database_name`       | 与 `wrangler d1 list` 里同一行的 Name 完全相同 |
| `database_id`         | 与同一个库的 UUID 完全相同（不要混用两个库）   |
| `binding`             | 固定 `DB`，与代码中的 `env.DB` 对应            |
| `name`                | 与 Cloudflare Pages 项目名一致                 |
| `compatibility_flags` | 必须包含 `nodejs_compat`                       |

#### 第 4 步：初始化表结构

```bash
npx wrangler d1 migrations apply loomix --remote
```

- 全新库也可以直接在 D1 控制台的 Console 里粘贴 [D1 初始化 SQL](specs/notes/2026-01-01-d1-initialization.md) 后执行。
- 已有库只跑增量迁移，清单见 [D1 迁移指南](specs/notes/2026-05-09-d1-migration.md)。
- `--local` 只作用于本地模拟库，线上必须带 `--remote`。

#### 第 5 步：配置密钥与变量

`NEXT_PUBLIC_STORAGE_TYPE`、`USERNAME` 写在 `wrangler.toml` 的 `[vars]`；密码和签名密钥用 secret，不要提交进仓库：

```bash
npx wrangler pages secret put PASSWORD --project-name loomix-b3u
npx wrangler pages secret put AUTH_SIGNING_SECRET --project-name loomix-b3u
```

`AUTH_SIGNING_SECRET` 可用 `openssl rand -base64 32` 生成。`--project-name` 要与第 2 步的 `name` 保持一致。

#### 第 6 步：构建并部署

```bash
pnpm install
pnpm pages:build            # 产物在 .vercel/output/static
pnpm cf:pages:deploy        # 等价于 npx wrangler pages deploy .vercel/output/static
```

`cf:pages:deploy` 以 `wrangler.toml` 里的 `name` 作为项目名，首次部署会自动创建 Pages 项目。

> 如果你更习惯控制台的 Git 集成（Workers & Pages → Create → Pages → 连接 Git）：
> 构建命令填 `pnpm install && pnpm pages:build`，输出目录 `.vercel/output/static`，Node 版本选 20，
> 并且**必须**在 Settings → Bindings 里手工添加 D1 绑定（变量名 `DB`、选中第 1 步创建的库）。
> 这是与 `wrangler.toml` 相互独立的另一套配置，任何一边改动，另一边都要同步。

#### 第 7 步：部署后验证

```bash
npx wrangler pages deployment list
npx wrangler d1 execute loomix --remote --command "select name from sqlite_master where type='table'"
```

- 访问 `https://<项目名>.pages.dev/api/server-config`，确认 `STORAGE_TYPE` 为 `d1`
- 打开 `/login` 注册一个账号，再查 `users` 表确认数据写入成功
- 页面打不开或 500：先看 `npx wrangler pages deployment tail` 的输出

#### 常见错误对照

| 现象                                                      | 原因                                           | 处理                          |
| --------------------------------------------------------- | ---------------------------------------------- | ----------------------------- |
| `D1_ERROR: no such table: users`                          | 迁移没执行，或执行到了另一个库                 | 第 4 步，并复核第 3 步        |
| `Cannot read properties of undefined (reading 'prepare')` | `binding` 不是 `DB`，或 Git 集成部署时漏加绑定 | 第 2、3 步与第 6 步绑定说明   |
| 部署提示 `database_id` 无效 / 找不到库                    | 库名与 ID 不匹配，或跨账号引用                 | 重新 `wrangler d1 list` 取值  |
| 构建成功但页面 500，日志提示 `nodejs_compat`              | 兼容性标志缺失                                 | 在 `compatibility_flags` 补回 |
| 页面能开，但登录立刻失败                                  | 未设置 `PASSWORD` / `AUTH_SIGNING_SECRET`      | 第 5 步                       |
| 注册后数据不进 D1                                         | `NEXT_PUBLIC_STORAGE_TYPE` 不是 `d1`           | 改 `[vars]` 后重新构建部署    |

---

## 源配置

LoomixTV 使用标准 Apple CMS V10 API 格式。在项目根目录创建 `config.json`：

```json
{
  "cache_time": 7200,
  "api_site": {
    "example": {
      "api": "https://example.com/api.php/provide/vod",
      "name": "示例源",
      "detail": "https://example.com"
    }
  }
}
```

- `cache_time`：API 缓存时间（秒）
- `api_site`：源定义
  - `key`：唯一小写标识符
  - `api`：VOD JSON API 根地址（Apple CMS V10 格式）
  - `name`：显示名称
  - `detail`：（可选）需要抓取 HTML 的源的详情页地址

推荐配置文件请参见上方部署章节的下载链接。

**管理面板**（仅非 localstorage 模式）：可导入/导出配置、拖拽排序源、按源启用/禁用。修改直接持久化到数据库，无需重启。

> **配置加载说明：** Docker 部署时（`DOCKER_ENV=true`），`config.json` 在运行时从文件系统读取。Vercel/Cloudflare Pages 部署时，配置通过 `scripts/convert-config.js` 在构建时编译为 `src/lib/runtime.ts`。非 localstorage 模式下，数据库中存储的管理配置会覆盖文件配置。

## 环境变量

### 核心配置

| 变量                  | 描述                                                        | 默认值       |
| --------------------- | ----------------------------------------------------------- | ------------ |
| `PASSWORD`            | 站点访问密码（必填）                                        | （空）       |
| `AUTH_SIGNING_SECRET` | 会话 Cookie 的 HMAC-SHA256 签名密钥（非 localstorage 必填） | （空）       |
| `USERNAME`            | 管理员用户名（非 localstorage 模式）                        | （空）       |
| `SITE_NAME`           | 站点显示名称                                                | `LoomixTV`   |
| `ANNOUNCEMENT`        | 站点公告横幅文字                                            | （免责声明） |
| `DOCKER_ENV`          | Docker 中设为 `true`，在运行时读取 config.json              | （空）       |

### 存储配置

| 变量                          | 描述                              | 可选值                                              | 默认值         |
| ----------------------------- | --------------------------------- | --------------------------------------------------- | -------------- |
| `NEXT_PUBLIC_STORAGE_TYPE`    | 存储后端                          | `localstorage`、`redis`、`kvrocks`、`d1`、`upstash` | `localstorage` |
| `REDIS_URL`                   | Redis 连接地址                    | 连接 URL                                            | （空）         |
| `KVROCKS_URL`                 | Kvrocks 连接地址                  | 连接 URL                                            | （空）         |
| `KVROCKS_PASSWORD`            | Kvrocks 密码                      | 字符串                                              | （空）         |
| `KVROCKS_DATABASE`            | Kvrocks 数据库编号                | `0`-`15`                                            | `0`            |
| `UPSTASH_URL`                 | Upstash Redis URL                 | 连接 URL                                            | （空）         |
| `UPSTASH_TOKEN`               | Upstash Redis Token               | Token 字符串                                        | （空）         |
| `NEXT_PUBLIC_ENABLE_REGISTER` | 允许用户注册（仅非 localstorage） | `true` / `false`                                    | `false`        |

### 搜索与代理

| 变量                          | 描述                      | 默认值 |
| ----------------------------- | ------------------------- | ------ |
| `NEXT_PUBLIC_SEARCH_MAX_PAGE` | 最大搜索页数              | `5`    |
| `NEXT_PUBLIC_IMAGE_PROXY`     | 浏览器端图片代理 URL 前缀 | （空） |
| `NEXT_PUBLIC_DOUBAN_PROXY`    | 浏览器端豆瓣 API 代理 URL | （空） |
| `NEXT_PUBLIC_SOURCE_PROBE`    | 浏览器端源站探测代理      | （空） |
| `NEXT_PUBLIC_HLS_PROXY`       | 浏览器端 HLS 流代理       | （空） |

### Turnstile 与注册安全

| 变量                             | 描述                          | 默认值                   |
| -------------------------------- | ----------------------------- | ------------------------ |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile 站点密钥 | （空）                   |
| `TURNSTILE_SECRET_KEY`           | Cloudflare Turnstile 密钥     | （空）                   |
| `REGISTER_TURNSTILE_REQUIRED`    | 注册时要求 Turnstile 验证     | `false`                  |
| `REGISTER_PASSWORD_MIN_LENGTH`   | 密码最小长度                  | `6`                      |
| `REGISTER_IP_WINDOW_SECONDS`     | IP 速率限制时间窗口（秒）     | `3600`                   |
| `REGISTER_IP_WINDOW_LIMIT`       | 每 IP 每窗口最大注册次数      | `3`                      |
| `LOGIN_TURNSTILE_REQUIRED`       | 登录前要求 Turnstile 验证     | `false`                  |
| `LOGIN_RATE_WINDOW_SECONDS`      | 登录失败限流时间窗口（秒）    | `900`                    |
| `LOGIN_RATE_WINDOW_LIMIT`        | 每 IP + 用户名组合的失败上限  | `0`（关闭；D1 建议 `5`） |

启用非零 `LOGIN_RATE_WINDOW_LIMIT` 前，必须先将
`migrations/2026-07-23_login_security_events.sql` 部署到 D1 绑定，确认表和
索引已创建，再部署应用并开启限流。限流启用但 D1 不可用时，登录会以 HTTP 500
失败关闭。

### Cloudflare 源站评分

| 变量                                 | 描述                                      | 默认值  |
| ------------------------------------ | ----------------------------------------- | ------- |
| `SOURCE_RANKING_ENABLED`             | 启用源站评分                              | `false` |
| `NEXT_PUBLIC_SOURCE_RANKING_ENABLED` | 向前端公开评分状态                        | `false` |
| `SOURCE_RANKING_FALLBACK_TO_LIVE`    | 降级到实时探测                            | `true`  |
| `SOURCE_RANKING_CRON_ENABLED`        | 启用定时健康检查                          | `false` |
| `SOURCE_RANKING_HAS_D1`              | 覆盖 D1 可用性（仅测试用）                | `false` |
| `CRON_API_TOKEN`                     | 启用 cron 时 `/api/cron` 必需的认证 Token | （空）  |

### 验证部署

部署后，访问 `http://your-domain/api/server-config` 查看生效配置，或在 `/admin` 查看管理面板（非 localstorage 模式）。

## 管理面板

适用于非 localstorage 部署。设置 `USERNAME` 和 `PASSWORD` 以创建站长账户。站长可将其他用户提升为管理员。

访问 `/admin` 可以：

- 管理视频源（添加、编辑、删除、排序、启用/禁用）
- 导入/导出源配置
- 管理用户
- 配置站点设置

## TVBox 兼容性

LoomixTV 提供标准 TVBox JSON 配置端点：

- `GET /api/tvbox?format=json` &mdash; JSON 格式
- `GET /api/tvbox?format=base64` &mdash; Base64 编码格式
- `GET /api/parse?url=<video_url>` &mdash; 视频 URL 解析

详见 [TVBox 集成设计文档](specs/features/2026-05-01-tvbox-integration.md)。

## Android TV（OrionTV）

可在 Android TV 上配合 [OrionTV](https://github.com/zimplexing/OrionTV) 使用。在 OrionTV 中配置你的 LoomixTV 部署地址和密码。所有 API 路由已启用 CORS 头。

## 文档

更多详细设计文档、说明和笔记见 [`specs/`](specs/) 目录：

```
specs/
  features/    功能设计文档（按 yyyy-mm-dd 命名）
  notes/       迁移指南、故障排查、安全审查
  research/    架构设计与技术决策
```

核心文档：

- [Cloudflare 源站评分](specs/features/2026-05-09-cloudflare-source-ranking.md)
- [TVBox 集成](specs/features/2026-05-01-tvbox-integration.md)
- [D1 迁移指南](specs/notes/2026-05-09-d1-migration.md)
- [D1 初始化 SQL](specs/notes/2026-01-01-d1-initialization.md)
- [安全审查（2026-05-11）](specs/notes/2026-05-11-security-review.md)
- [认证安全设计](specs/research/2026-05-11-auth-security-hardening-design.md)
- [部署兼容性](specs/notes/2026-01-01-deployment-compatibility.md)
- [Docker 故障排查](specs/notes/2025-09-03-docker-troubleshooting.md)

## 安全

- **务必设置密码。** 未设置 `PASSWORD` 的实例将公开可访问。
- 非 localstorage 模式下使用 `AUTH_SIGNING_SECRET` 进行会话签名。
- 会话 Cookie 设置为 `httpOnly`，使用 HMAC-SHA256 签名。
- 密码使用 PBKDF2-SHA256（100,000 次迭代）哈希存储。
- 请保持实例私有，不要在公开场合分享 URL。

本项目仅供学习和个人使用。用户需自行遵守当地法律法规。项目开发者不对用户的行为承担任何法律责任。

## 许可证

[MIT](LICENSE) &copy; 2025 LoomixTV & Contributors

## 致谢

- [ts-nextjs-tailwind-starter](https://github.com/theodorusclarence/ts-nextjs-tailwind-starter) &mdash; 初始脚手架
- [LibreTV](https://github.com/LibreSpark/LibreTV) &mdash; 灵感来源
- [LunaTV (MoonTV)](https://github.com/MoonTechLab/LunaTV) &mdash; 原始项目与社区
- [KatelyaTVLocal](https://github.com/xiqiuqiu/KatelyaTVLocal) &mdash; 学习来源
- [ArtPlayer](https://github.com/zhw2590582/ArtPlayer) &mdash; Web 视频播放器
- [HLS.js](https://github.com/video-dev/hls.js) &mdash; 浏览器端 HLS 播放
- 所有提供免费视频 API 的贡献者
