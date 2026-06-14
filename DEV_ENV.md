# 开发环境配置指南

## 环境要求

| 依赖 | 版本要求 | 说明 |
|------|----------|------|
| Node.js | **v22.x** (推荐 v22.14+) | v18+ 理论兼容，但未测试。TypeScript 5.9 / Vite 7 强依赖新版 Node |
| npm | v10.x | 随 Node.js 22 自带，不要使用 cnpm 或 yarn |
| Git | 2.30+ |  |

## 快速开始

```bash
# 1. 确认 Node 版本
node -v   # 应输出 v22.x.x

# 2. 克隆项目
git clone <repo-url>
cd ai-spokesperson-platform

# 3. 安装依赖
npm install

# 4. 启动开发服务器
npm run dev
```

## 常见问题与解决

### 1. Node.js 版本过低/过高

**症状**：`npm install` 报 `EBADENGINE` 或 TypeScript/Vite 启动报语法错误。

**解决**：使用 nvm（推荐）或直接安装 Node.js v22。

```bash
# nvm 方式（macOS/Linux）
nvm install 22
nvm use 22

# nvm-windows 方式（Windows）
nvm install 22.14.0
nvm use 22.14.0
```

安装完重新 `npm install`。

### 2. npm install 失败（Windows 常见）

**症状**：`node-gyp` 报错、native 模块编译失败、can't find Python 等。

**解决**：

```bash
# Windows: 以管理员身份运行 PowerShell，安装构建工具
npm install --global windows-build-tools
# 或者安装 Visual Studio Build Tools（勾选 "Desktop development with C++"）

# macOS: 安装 Xcode Command Line Tools
xcode-select --install
```

本项目直接依赖均为纯 JS，但如果依赖的子包（如 esbuild）需要编译，需要上述工具。

### 3. npm install 失败（node_modules 缓存损坏）

**症状**：启动后 import 找不到某个包、莫名其妙的模块解析错误。

**解决**：彻底清理后重装。

```bash
rm -rf node_modules package-lock.json
npm install
```

Windows 下 `rm -rf` 替换为手动删除文件夹，或使用 Git Bash。

### 4. 启动端口冲突

**症状**：`npm run dev` 报 `Port 18888 is already in use`。

**原因**：项目默认使用 **18888** 端口（非标准 Vite 默认 5173）。

**解决**：

```bash
# Windows 查看 18888 端口占用
netstat -ano | findstr :18888

# macOS/Linux
lsof -i :18888
```

终止占用进程或修改 `vite.config.ts` 中的 `server.port`。

### 5. 页面打开白屏 / 路由不工作

**症状**：`http://localhost:18888` 白屏，或刷新后 404。

**原因**：确认访问路径。项目使用 **HashRouter**，入口在 `/#`。

**正确访问**：`http://localhost:18888/#/dashboard`

### 6. 接口请求 502 / 代理错误

**症状**：页面加载，但 `/api/*` 请求返回 502 或 CORS 错误。

**原因**：Vite 配置了 `/api` 代理到 `http://127.0.0.1:18889`，但后端未启动。

**解决**：如果只需要前端开发，暂时忽略；如果需要后端，参考 `backend/.env.example` 配置后端服务。

### 7. TypeScript 类型检查失败

**症状**：`npm run build` 或 IDE 中大量红色报错。

**注意**：项目使用 `strict: true` + `noUnusedLocals: true` + `noUnusedParameters: true`。未使用的变量或参数会导致编译失败。确保使用 VS Code 的 TypeScript 工作区版本（不要用 VS Code 自带的旧版 TS）。

```bash
# 在 VS Code 中：Ctrl+Shift+P → TypeScript: Select TypeScript Version → Use Workspace Version
```

### 8. 页面样式错乱 / Tailwind 不生效

**症状**：组件无样式，按钮、卡片等是纯文字。

**解决**：

```bash
# 确认 tailwindcss 插件安装完整
npm install

# 检查 tailwind.config.js 的 content 路径配置是否与实际目录匹配
# 如果新文件不在 src/ 下，需要在 tailwind.config.js 的 content 中添加
```

注意：Google Fonts（Inter、JetBrains Mono）需要能访问 `fonts.googleapis.com`。如果不能翻墙，字体会回退到系统默认字体，不影响功能。

### 9. @/ 路径别名 IDE 报错找不到

**症状**：VS Code 中 `import ... from '@/components/xxx'` 显示红色波浪线。

**解决**：确认项目根目录有 `tsconfig.json`（已配置 `baseUrl` + `paths`）。如果仍然报错，重启 VS Code 的 TypeScript Server（`Ctrl+Shift+P` → `TypeScript: Restart TS Server`）。

### 10. npm run build 失败

**症状**：构建报错，但 `npm run dev` 正常。

**注意**：`build` 命令是 `tsc -b && vite build`，即先做完整 TypeScript 类型检查，再打包。`dev` 模式下 Vite 不做类型检查，所以 dev 能跑不代表 build 能过。增量修复：

```bash
# 先单独跑类型检查，看具体有哪些错误
npx tsc -b --noEmit
```

### 11. Mac/Linux vs Windows 差异

| 问题 | 解决方案 |
|------|----------|
| 路径分隔符 `\` vs `/` | Vite 已处理，`@/` 别名无需关心。手动拼接路径用 `path.join()` 而非字符串 |
| 文件名大小写 | macOS 默认大小写不敏感，Linux 敏感。`import X from './MyComponent'` 如果文件是 `myComponent.tsx`，Linux 会炸 |
| 换行符 CRLF/LF | 项目使用 `.gitattributes` 未配置时，ESLint 可能报换行符错误。统一用 LF：`git config core.autocrlf input`（Mac/Linux）或 `true`（Windows） |
| `rm -rf` 命令 | Windows CMD 不支持，使用 Git Bash 或手动删除 |

## 后端环境配置

### 额外依赖

| 依赖 | 版本要求 | 说明 |
|------|----------|------|
| Python | **3.12+** | 建议 3.12，asyncpg 需要较新版本 |
| PostgreSQL | 15+ | 数据库 |
| Redis | 7+ | 缓存 + Celery 消息队列 |
| Docker | 24+ | 可选，用于快速启动 PG/Redis |
| ffmpeg | 6+ | 视频解析抽帧/转码，`brew install ffmpeg`（macOS）或 Docker 镜像内 `apt-get install -y ffmpeg` |

### 后端快速开始

```bash
# 1. 进入后端目录
cd backend

# 2. 配置环境变量
cp .env.example .env
# 编辑 .env，至少确认 DATABASE_URL 正确

# 3. 创建 Python 虚拟环境
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate

# 4. 安装 Python 依赖
pip install -r requirements.txt

# 5. 启动 PostgreSQL 和 Redis（如果没有的话）
npm run up   # 需要 Docker，会启动 docker-compose.yml 中的服务

# 6. 运行数据库迁移（关键！）
npm run migrate

# 7. 启动后端
npm run dev   # 等价于 uvicorn app.main:app --reload --host 0.0.0.0 --port 18889
```

### 12. 数据库表数量不对 / 比同事少表

**症状**：同事的 PostgreSQL 里表比你少，比如缺少 `download_cache` 表，或者已有的表缺少索引/约束。

**根因**：项目有两套建表机制，容易混淆：

1. **自动建表**：`main.py` 启动时执行 `Base.metadata.create_all`，会创建 ORM 模型中定义但尚不存在的表。它**不会修改已有表**（不添加列、不更新约束）。
2. **Alembic 迁移**：位于 `alembic/versions/`，记录增量变更（索引、约束、新表）。**需要手动执行 `npm run migrate`**，启动流程不会自动运行。

你的同事很可能是拉代码后只重启了后端（触发了 `create_all`），但没有手动跑迁移，导致：
- 迁移中新增的表（如 `download_cache`）不存在
- 迁移中添加的索引和 CHECK 约束丢失

**解决**：

```bash
cd backend
npm run migrate
```

**验证**：连接 PostgreSQL 检查表列表：

```bash
psql -U postgres -d ai_video -c "\dt"
```

应该看到以下 12 张表：`users`, `point_transactions`, `admin_operation_logs`, `workspaces`, `scripts`, `video_jobs`, `batch_jobs`, `avatars`, `video_templates`, `assets`, `download_cache`, `alembic_version`。

### 13. 后端启动报 database connection failed

**症状**：后端日志输出 `Database connection failed`。

**检查清单**：

```bash
# 1. PostgreSQL 是否在运行
pg_isready

# 2. 连接字符串是否正确
cat backend/.env | grep DATABASE_URL
# 默认: postgresql+asyncpg://postgres:1qaz2wsx@localhost:5432/ai_video

# 3. 数据库是否已创建
psql -U postgres -c "SELECT 1 FROM pg_database WHERE datname='ai_video'"
# 如果不存在，创建：
psql -U postgres -c "CREATE DATABASE ai_video"
```

### 14. 每次拉代码后必须执行的步骤

异地协作时，拉完最新代码务必执行：

```bash
# 前端（根目录）
npm install            # 可能有新依赖

# 后端（backend/ 目录）
pip install -r requirements.txt   # 可能有新 Python 包
npm run migrate                   # 可能有新迁移（最重要！）
```

然后重启两个开发服务器。

### 15. 免密管理员登录

任意受保护页面带上 `?token=dev-admin-token-16ch` 即可自动以管理员身份登录，无需经过登录页：

```
http://localhost:18888/#/dashboard?token=dev-admin-token-16ch
http://localhost:18888/#/script-studio?token=dev-admin-token-16ch
http://localhost:18888/#/admin/points?token=dev-admin-token-16ch
```

支持所有需要登录的页面：`/dashboard`、`/script-studio`、`/video-creation`、`/batch-jobs`、`/assets`、`/task-center`、`/points`、`/admin/points`。

管理员密钥默认值 `dev-admin-token-16ch`，定义在 `backend/app/config.py` 的 `ADMIN_SECRET_TOKEN`。

## 核心配置文件速查

| 文件 | 作用 | 是否需要改 |
|------|------|------------|
| `package.json` | 依赖 + 脚本 | **不改** |
| `vite.config.ts` | 端口、代理、别名、allowedHosts | 端口冲突改 port；域名不同改 allowedHosts |
| `tsconfig.json` | 路径别名 baseUrl | **不改** |
| `tsconfig.app.json` | 源码编译选项 | **不改** |
| `tailwind.config.js` | Tailwind 主题配置 | **不改** |
| `postcss.config.js` | PostCSS 插件 | **不改** |
| `eslint.config.js` | ESLint 规则 | **不改** |
| `index.html` | 入口 HTML + Google Fonts | **不改** |
| `backend/.env.example` | 后端环境变量模板 | 复制为 `backend/.env` 并填写真实值 |
| `backend/requirements.txt` | Python 依赖清单 | **不改** |
| `backend/alembic/versions/` | 数据库迁移文件 | **不改**（每次拉代码后执行 `npm run migrate`） |
| `backend/docker-compose.yml` | PostgreSQL + Redis 容器 | 端口冲突时修改 |

## 项目架构要点

- **路由模式**：HashRouter，所有页面路径加 `/#` 前缀
- **路径别名**：`@/` → `src/`
- **样式方案**：Tailwind CSS 3.4 + shadcn/ui（new-york style）+ CSS 变量主题
- **当前数据**：全部为 mock 数据（`src/lib/*Data.ts`），无后端 API 调用
- **开发端口**：18888（前端），18889（后端代理目标）
