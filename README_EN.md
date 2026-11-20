<div align="center">
  <img src="public/logo.png" alt="LoomixTV Logo" width="128" />

  <h1>LoomixTV</h1>
  <p><strong>Self-hosted streaming aggregator &mdash; cross-platform, multi-source search, play-and-go</strong></p>
  <p>Built with <code>Next.js 14</code> &middot; <code>TypeScript</code> &middot; <code>Tailwind CSS</code> &middot; ArtPlayer + HLS.js</p>
  <p>Continuation of MoonTV &middot; actively maintained</p>

  <p>
    <a href="README.md">中文</a> |
    <strong>English</strong> |
    <a href="#deployment">Deploy</a> &middot;
    <a href="#features">Features</a> &middot;
    <a href="#docker">Docker</a> &middot;
    <a href="#environment-variables">Config</a>
  </p>
</div>

## Project Source

This project evolved from MoonTV as a community continuation. Original authors and contributors are acknowledged. Goals: easier deployment, better UX, stable maintenance.

> **Notice:** Built-in video sources have been removed for long-term stability and compliance. Users configure their own source APIs. See the [config file format](#config-file) and recommended config links throughout this README.

## Features

### Playback

- **Multi-source aggregated search** &mdash; query all configured sources at once
- **HD playback** &mdash; ArtPlayer + HLS.js, multi-format support
- **Skip intro/outro** &mdash; auto-detect or manually set skip segments
- **Resume playback** &mdash; cross-device progress sync (with non-localstorage backends)
- **Responsive design** &mdash; mobile, tablet, desktop

### Data

- **Favorites** &mdash; cross-device sync
- **Watch history** &mdash; automatic recording
- **Multi-user** &mdash; independent per-user data
- **Multiple storage backends** &mdash; LocalStorage, Redis, Kvrocks, D1, Upstash

### Security

- **Turnstile verification** &mdash; Cloudflare Turnstile anti-bot protection for registration
- **Secure sessions** &mdash; httpOnly cookies signed with HMAC-SHA256
- **Password hashing** &mdash; PBKDF2-SHA256 with 100,000 iterations

### Quality of Life

- **HLS ad filtering** &mdash; known ad segment patterns filtered from HLS streams
- **Source ranking** &mdash; automated source health scoring and availability probing
- **One-click source import** &mdash; import public CMS source lists, then validate every source with a real API probe

### Deployment & Integration

- **Docker** &mdash; one-command deployment, multi-arch images
- **Multi-platform** &mdash; Vercel, Cloudflare Pages, traditional servers
- **PWA** &mdash; installable as desktop/mobile app
- **TVBox compatible** &mdash; standard JSON config endpoint (see [spec](specs/features/2026-05-01-tvbox-integration.md))
- **OrionTV** &mdash; Android TV backend support
- **Dark mode** &mdash; light/dark theme toggle
- **Admin panel** &mdash; source management, user management, site config

## Tech Stack

| Category   | Dependencies                                               |
| ---------- | ---------------------------------------------------------- |
| Framework  | Next.js 14 &middot; App Router                             |
| UI & Style | Tailwind CSS 3 &middot; Framer Motion &middot; Headless UI |
| Language   | TypeScript 4.9                                             |
| Player     | ArtPlayer &middot; HLS.js                                  |
| State      | React Hooks &middot; Context API                           |
| Validation | Zod                                                        |
| Auth       | PBKDF2-SHA256 &middot; HMAC-SHA256 &middot; Turnstile      |
| Quality    | ESLint &middot; Prettier &middot; Jest &middot; Husky      |
| PWA        | next-pwa                                                   |
| Deploy     | Docker &middot; Vercel &middot; Cloudflare Pages           |

## Deployment

### Deployment Comparison

| Method           | Difficulty | Multi-User | Data Reliability | Best For                        |
| ---------------- | ---------- | ---------- | ---------------- | ------------------------------- |
| Docker (single)  | Easy       | No         | Medium           | Personal, quickest              |
| Docker + Redis   | Medium     | Yes        | High             | Home/team                       |
| Docker + Kvrocks | Medium     | Yes        | Very High        | Production, zero data loss risk |
| Vercel           | Easy       | No         | Low              | Quick trial, no server          |
| Cloudflare Pages | Advanced   | Yes (D1)   | High             | Tech enthusiasts                |

---

### Docker (recommended)

#### Single container

```bash
docker pull ghcr.io/looomix/loomix:latest

docker run -d \
  --name loomix \
  -p 3000:3000 \
  --env PASSWORD=your_password \
  --restart unless-stopped \
  ghcr.io/looomix/loomix:latest
```

With custom config:

```bash
docker run -d \
  --name loomix \
  -p 3000:3000 \
  --env PASSWORD=your_password \
  -v /path/to/config.json:/app/config.json:ro \
  --restart unless-stopped \
  ghcr.io/looomix/loomix:latest
```

**Windows:** use PowerShell. **Access:** `http://localhost:3000` or `http://your-server-ip:3000`.

#### Docker Compose (Redis)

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
# Start
docker compose up -d

# Check
docker compose ps
docker compose logs -f
```

#### Docker Compose (Kvrocks)

For production environments requiring high data reliability (RocksDB-based persistent storage):

```bash
# Download config
curl -O https://raw.githubusercontent.com/looomix/LoomixTV/main/docker-compose.kvrocks.yml

# Configure env
cp .env.kvrocks.example .env
# Edit .env: set KVROCKS_PASSWORD, PASSWORD, AUTH_SIGNING_SECRET

# Start
docker compose -f docker-compose.kvrocks.yml up -d
```

See `docker-compose.kvrocks.local.yml` for local build variant.

#### Docker management commands

```bash
docker ps                          # status
docker logs loomix              # logs
docker restart loomix           # restart
docker stop loomix && docker rm loomix  # stop & remove

# Upgrade
docker pull ghcr.io/looomix/loomix:latest
# then re-run the docker run command

# Compose upgrade
docker compose pull && docker compose up -d
```

---

### Vercel

1. Fork this repo
2. Vercel → **Add New → Project** → import the repo
3. Keep the build settings at their defaults, just confirm these:

| Setting          | Value          |
| ---------------- | -------------- |
| Framework Preset | `Next.js`      |
| Root Directory   | `./`           |
| Install Command  | `pnpm install` |
| Build Command    | `pnpm build`   |
| Output Directory | `.next`        |
| Node.js Version  | `20.x`         |

4. Under **Environment Variables**, add:

| Variable       | Value                     | Required |
| -------------- | ------------------------- | -------- |
| `PASSWORD`     | Your site access password | Yes      |
| `SITE_NAME`    | Site name, `LoomixTV`     | No       |
| `ANNOUNCEMENT` | Announcement banner text  | No       |

5. Click **Deploy**, then open `https://<project>.vercel.app` and sign in with `PASSWORD`

> Vercel has no D1 binding, so storage is always `localstorage`: single user, data lives in the browser, and it is lost when you switch devices or clear the cache.

---

### Cloudflare Pages (deploy from the dashboard, D1, multi-user)

> **Order matters: create the D1 database → create the tables → put its name and ID into `wrangler.toml` → verify they match → only then connect the repo in Pages.**
> Deploying first and binding later leads to `no such table` or `D1 binding not found` errors on a project that is already live.

Everything below happens in the Cloudflare dashboard; wrangler does not need to be installed.

#### 1. Create the D1 database

**Storage & Databases → D1 SQL Database → Create**, name it `loomix`, then copy the **Database ID** from its detail page.

#### 2. Create the tables

Open the new database → **Console** → paste the entire [`docs/d1-schema.sql`](docs/d1-schema.sql) → **Execute**.

Afterwards the table list should include `users`, `favorites`, `play_records`, `admin_config`.

#### 3. Fill in `wrangler.toml`

Edit `wrangler.toml` on GitHub (pencil icon) and change only these two lines:

```toml
database_name = "loomix"               # ← name from step 1
database_id = "xxxxxxxx-xxxx-xxxx-..." # ← ID from step 1
```

> `wrangler.toml` contains `pages_build_output_dir`, so a dashboard deploy treats it as the **single source of truth**: the D1 binding and `[vars]` are read from the file, and the matching dashboard fields become read-only. That is why the name and ID go in the file instead of a dashboard binding.

#### 4. Create the Pages project from Git

**Workers & Pages → Create → Pages → Connect to Git**, pick the repo and branch, then set:

| Setting                | Value                              |
| ---------------------- | ---------------------------------- |
| Framework preset       | `Next.js`                          |
| Build command          | `pnpm install && pnpm pages:build` |
| Build output directory | `.vercel/output/static`            |
| Root directory         | leave empty (repo root)            |

#### 5. Add variables and secrets

**Settings → Variables and Secrets**, add to both Production and Preview:

| Variable              | Type   | Value                    |
| --------------------- | ------ | ------------------------ |
| `NODE_VERSION`        | Plain  | `20`                     |
| `PASSWORD`            | Secret | your site password       |
| `AUTH_SIGNING_SECRET` | Secret | random string, 32+ chars |

`NEXT_PUBLIC_STORAGE_TYPE=d1` and `USERNAME` already live in `[vars]` inside `wrangler.toml`; do not add them again.

#### 6. Deploy

Click **Save and Deploy** and wait for the first build (about 3–5 minutes), then open `https://<project>.pages.dev`.

#### 7. Verify

- Open `/api/server-config` and confirm `STORAGE_TYPE` is `d1`
- Register an account at `/login`, then run `select * from users;` in the D1 Console — a row means success

Common errors: `no such table` → step 2 skipped or run against another database; `reading 'prepare'` → wrong `database_id`; login fails instantly → secrets from step 5 are missing.

---

## Source Configuration

LoomixTV uses standard Apple CMS V10 API format. Create a `config.json` at the project root:

```json
{
  "cache_time": 7200,
  "api_site": {
    "example": {
      "api": "https://example.com/api.php/provide/vod",
      "name": "Example Source",
      "detail": "https://example.com"
    }
  }
}
```

- `cache_time`: API cache duration in seconds
- `api_site`: source definitions
  - `key`: unique lowercase identifier
  - `api`: VOD JSON API root URL (Apple CMS V10 format)
  - `name`: display name
  - `detail`: (optional) HTML detail page URL for sources that need scraping

For recommended config files, see the download links in the deployment sections above.

**Admin panel** (non-localstorage modes only): import/export configs, drag-to-reorder sources, enable/disable per source. Changes persist in the database without restart.

> **Note on config loading:** In Docker deployments (`DOCKER_ENV=true`), `config.json` is read from the filesystem at runtime. In Vercel/Cloudflare Pages deployments, the config is compiled into `src/lib/runtime.ts` at build time via `scripts/convert-config.js`. In non-localstorage modes, database-stored admin config overrides the file-based config.

## Environment Variables

### Core

| Variable              | Description                                                                   | Default           |
| --------------------- | ----------------------------------------------------------------------------- | ----------------- |
| `PASSWORD`            | Site access password (required)                                               | (empty)           |
| `AUTH_SIGNING_SECRET` | HMAC-SHA256 secret for session cookie signing (required for non-localstorage) | (empty)           |
| `USERNAME`            | Admin username (non-localstorage modes)                                       | (empty)           |
| `SITE_NAME`           | Site display name                                                             | `LoomixTV`        |
| `ANNOUNCEMENT`        | Site-wide announcement banner text                                            | (disclaimer text) |
| `DOCKER_ENV`          | Set to `true` in Docker to read config.json at runtime                        | (empty)           |

### Storage

| Variable                      | Description                                     | Values                                              | Default        |
| ----------------------------- | ----------------------------------------------- | --------------------------------------------------- | -------------- |
| `NEXT_PUBLIC_STORAGE_TYPE`    | Storage backend                                 | `localstorage`, `redis`, `kvrocks`, `d1`, `upstash` | `localstorage` |
| `REDIS_URL`                   | Redis connection URL                            | connection URL                                      | (empty)        |
| `KVROCKS_URL`                 | Kvrocks connection URL                          | connection URL                                      | (empty)        |
| `KVROCKS_PASSWORD`            | Kvrocks password                                | string                                              | (empty)        |
| `KVROCKS_DATABASE`            | Kvrocks database number                         | `0`-`15`                                            | `0`            |
| `UPSTASH_URL`                 | Upstash Redis URL                               | connection URL                                      | (empty)        |
| `UPSTASH_TOKEN`               | Upstash Redis token                             | token string                                        | (empty)        |
| `NEXT_PUBLIC_ENABLE_REGISTER` | Allow user registration (non-localstorage only) | `true` / `false`                                    | `false`        |

### Search & Proxies

| Variable                      | Description                              | Default |
| ----------------------------- | ---------------------------------------- | ------- |
| `NEXT_PUBLIC_SEARCH_MAX_PAGE` | Max search pages to fetch                | `5`     |
| `NEXT_PUBLIC_IMAGE_PROXY`     | Browser-side image proxy URL prefix      | (empty) |
| `NEXT_PUBLIC_DOUBAN_PROXY`    | Browser-side Douban API proxy URL prefix | (empty) |
| `NEXT_PUBLIC_SOURCE_PROBE`    | Browser-side source probe proxy          | (empty) |
| `NEXT_PUBLIC_HLS_PROXY`       | Browser-side HLS stream proxy            | (empty) |

### Turnstile & Registration Security

| Variable                         | Description                          | Default                  |
| -------------------------------- | ------------------------------------ | ------------------------ |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile site key        | (empty)                  |
| `TURNSTILE_SECRET_KEY`           | Cloudflare Turnstile secret key      | (empty)                  |
| `REGISTER_TURNSTILE_REQUIRED`    | Require Turnstile on registration    | `false`                  |
| `REGISTER_PASSWORD_MIN_LENGTH`   | Minimum password length              | `6`                      |
| `REGISTER_IP_WINDOW_SECONDS`     | IP rate-limit window (seconds)       | `3600`                   |
| `REGISTER_IP_WINDOW_LIMIT`       | Max registrations per IP per window  | `3`                      |
| `LOGIN_TURNSTILE_REQUIRED`       | Require Turnstile before login       | `false`                  |
| `LOGIN_RATE_WINDOW_SECONDS`      | Failed-login rate-limit window       | `900`                    |
| `LOGIN_RATE_WINDOW_LIMIT`        | Failed-login limit per IP + username | `0` (off; use `5` on D1) |

Before setting a nonzero `LOGIN_RATE_WINDOW_LIMIT`, deploy
`migrations/2026-07-23_login_security_events.sql` to the D1 binding, confirm
the table and index exist, then deploy the application and enable the limit.
Login throttling fails closed with HTTP 500 when enabled without D1.

### Cloudflare Source Ranking

| Variable                             | Description                                              | Default |
| ------------------------------------ | -------------------------------------------------------- | ------- |
| `SOURCE_RANKING_ENABLED`             | Enable source ranking                                    | `false` |
| `NEXT_PUBLIC_SOURCE_RANKING_ENABLED` | Expose status to frontend                                | `false` |
| `SOURCE_RANKING_FALLBACK_TO_LIVE`    | Fall back to live probe                                  | `true`  |
| `SOURCE_RANKING_CRON_ENABLED`        | Enable cron health checks                                | `false` |
| `SOURCE_RANKING_HAS_D1`              | Override D1 availability (test only)                     | `false` |
| `CRON_API_TOKEN`                     | Required auth token for `/api/cron` when cron is enabled | (empty) |

### Verification

After deployment, check `http://your-domain/api/server-config` for effective config, or view the admin panel at `/admin` (non-localstorage modes).

## Admin Panel

Available for non-localstorage deployments. Set `USERNAME` and `PASSWORD` to create the owner account. Owners can promote users to admin.

Visit `/admin` to:

- Manage video sources (add, edit, delete, reorder, enable/disable)
- Import/export source configs
- Manage users
- Configure site settings

## TVBox Compatibility

LoomixTV exposes standard TVBox JSON config endpoints:

- `GET /api/tvbox?format=json` &mdash; JSON format
- `GET /api/tvbox?format=base64` &mdash; Base64-encoded format
- `GET /api/parse?url=<video_url>` &mdash; Video URL parsing

See [TVBox integration spec](specs/features/2026-05-01-tvbox-integration.md) for details.

## Android TV (OrionTV)

Use with [OrionTV](https://github.com/zimplexing/OrionTV) on Android TV. Configure OrionTV with your deployment URL and password. CORS headers are enabled on all API routes.

## Documentation

Detailed specs, notes, and design docs are in the [`specs/`](specs/) directory:

```
specs/
  features/    Feature documentation (yyyy-mm-dd prefixed)
  notes/       Migration guides, troubleshooting, security reviews
  research/    Design specs and architectural decisions
```

Key docs:

- [Cloudflare Source Ranking](specs/features/2026-05-09-cloudflare-source-ranking.md)
- [TVBox Integration](specs/features/2026-05-01-tvbox-integration.md)
- [D1 Migration Guide](specs/notes/2026-05-09-d1-migration.md)
- [D1 Initialization SQL](specs/notes/2026-01-01-d1-initialization.md)
- [Security Review (2026-05-11)](specs/notes/2026-05-11-security-review.md)
- [Auth Security Design](specs/research/2026-05-11-auth-security-hardening-design.md)
- [Deployment Compatibility](specs/notes/2026-01-01-deployment-compatibility.md)
- [Docker Troubleshooting](specs/notes/2025-09-03-docker-troubleshooting.md)

## Security

- **Set a password.** Instances without `PASSWORD` are publicly accessible.
- Use `AUTH_SIGNING_SECRET` for session signing in non-localstorage modes.
- Session cookies are `httpOnly`, signed with HMAC-SHA256.
- Passwords are stored as PBKDF2-SHA256 hashes (100,000 iterations).
- Keep your instance private. Do not share the URL publicly.

This project is for learning and personal use. Users are responsible for complying with local laws. The project developers assume no legal liability for users' actions.

## License

[MIT](LICENSE) &copy; 2025 LoomixTV & Contributors

## Acknowledgments

- [ts-nextjs-tailwind-starter](https://github.com/theodorusclarence/ts-nextjs-tailwind-starter) &mdash; original scaffold
- [LibreTV](https://github.com/LibreSpark/LibreTV) &mdash; inspiration
- [LunaTV (MoonTV)](https://github.com/MoonTechLab/LunaTV) &mdash; original project and community
- [KatelyaTVLocal](https://github.com/xiqiuqiu/KatelyaTVLocal) &mdash; learning reference
- [ArtPlayer](https://github.com/zhw2590582/ArtPlayer) &mdash; web video player
- [HLS.js](https://github.com/video-dev/hls.js) &mdash; HLS playback in browsers
- All providers of free video APIs
