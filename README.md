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

1. Fork 本仓库
2. Vercel → **Add New → Project** → 导入这个仓库
3. 构建设置保持默认，只确认这几项：

| 设置项           | 值             |
| ---------------- | -------------- |
| Framework Preset | `Next.js`      |
| Root Directory   | `./`           |
| Install Command  | `pnpm install` |
| Build Command    | `pnpm build`   |
| Output Directory | `.next`        |
| Node.js Version  | `20.x`         |

4. **Environment Variables** 添加：

| 变量           | 值                   | 必填 |
| -------------- | -------------------- | ---- |
| `PASSWORD`     | 你的站点访问密码     | ✅   |
| `SITE_NAME`    | 站点名称，`LoomixTV` | 否   |
| `ANNOUNCEMENT` | 公告横幅文字         | 否   |

5. 点 **Deploy**，完成后访问 `https://<项目名>.vercel.app`，输入 `PASSWORD` 登录

> Vercel 没有 D1 绑定，存储固定为 `localstorage`：单用户、数据在浏览器里，换设备或清缓存即丢失。

---

### Cloudflare Pages（网页端部署，D1 多用户）

> **顺序很重要：先建 D1 库 → 建表 → 把库名和 ID 填进 `wrangler.toml` → 核对一致 → 最后才在 Pages 里连 Git 部署。**
> 反过来「先部署、后补绑定」，运行时会报 `no such table`、`D1 binding not found`，而且项目已经在跑，排查成本更高。

全程在 Cloudflare 网页控制台操作，不需要装 wrangler。

#### 1. 建 D1 库

**Storage & Databases → D1 SQL Database → Create**，名称填 `loomix`，创建后复制详情页的 **Database ID**。

#### 2. 建表

进入刚建的库 → **Console** → 把 [`docs/d1-schema.sql`](docs/d1-schema.sql) 全文复制进去 → **Execute**。

执行完左侧表列表应出现 `users`、`favorites`、`play_records`、`admin_config` 等表。

#### 3. 填进 `wrangler.toml`

在 GitHub 网页打开 `wrangler.toml` → 铅笔图标编辑，只改这两行后提交：

```toml
database_name = "loomix"               # ← 第 1 步的库名
database_id = "xxxxxxxx-xxxx-xxxx-..." # ← 第 1 步的 ID
```

> 仓库里的 `wrangler.toml` 带 `pages_build_output_dir`，网页端部署时它以**唯一配置来源**生效：D1 绑定、`[vars]` 都从文件读，网页里同名项是只读的。所以库名和 ID 必须写进文件，而不是在网页里点绑定。

#### 4. 连 Git 建 Pages 项目

**Workers & Pages → Create → Pages → Connect to Git**，选仓库和分支，构建设置：

| 设置项       | 值                                 |
| ------------ | ---------------------------------- |
| 框架预设     | `Next.js`                          |
| 构建命令     | `pnpm install && pnpm pages:build` |
| 构建输出目录 | `.vercel/output/static`            |
| 根目录       | 留空（仓库根）                     |

#### 5. 加环境变量与密钥

**Settings → Variables and Secrets**，Production 和 Preview 各加一遍：

| 变量                  | 类型 | 值                  |
| --------------------- | ---- | ------------------- |
| `NODE_VERSION`        | 明文 | `20`                |
| `PASSWORD`            | 加密 | 你的站点访问密码    |
| `AUTH_SIGNING_SECRET` | 加密 | 32 位以上随机字符串 |

`NEXT_PUBLIC_STORAGE_TYPE=d1` 和 `USERNAME` 已在 `wrangler.toml` 的 `[vars]` 里，不用重复添加。

#### 6. 部署

点 **Save and Deploy**，等首次构建完成（约 3–5 分钟），拿到 `https://<项目名>.pages.dev`。

#### 7. 验证

- 打开 `/api/server-config`，确认 `STORAGE_TYPE` 是 `d1`
- 在 `/login` 注册一个账号，再到 D1 Console 执行 `select * from users;`，有记录即成功

常见报错：`no such table` → 第 2 步没执行或执行到了别的库；`reading 'prepare'` → `database_id` 填错；登录立刻失败 → 第 5 步密钥没加。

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
