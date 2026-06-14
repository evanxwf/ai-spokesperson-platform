# 用户积分系统设计方案

> 日期: 2026-06-14
> 状态: 已确认
> 关联: PRD v0.1, TECH_SPEC v1.0

---

## 一、需求确认

| 决策项 | 结论 |
|--------|------|
| 积分定位 | 纯付费点数，1元 = 1积分 |
| 消耗标准 | 固定 5积分/条视频 |
| 用户体系 | 最小可用，手机号注册登录 |
| 充值方式 | 仅管理员后台手动充值，需填写原因备注 |
| 积分有效期 | 永久有效 |
| 失败退款 | 视频生成失败自动退回积分 |
| 管理员入口 | 同应用内角色区分（role字段），侧边栏增加管理入口 |
| 管理员免登 | `/#admin?token=<16位密钥>` 直接进入管理后台 |

---

## 二、整体架构

```
                       ┌─────────────────────┐
                       │      React 前端       │
                       │  /#login             │
                       │  /#dashboard          │
                       │  /#points (新增)       │
                       │  /#admin/points (新增) │
                       └──────────┬──────────┘
                                  │ HTTP
                       ┌──────────▼──────────┐
                       │   FastAPI 后端        │
                       │  /api/v1/auth/*      │
                       │  /api/v1/users/*     │
                       │  /api/v1/admin/*     │
                       └──────────┬──────────┘
                                  │
                       ┌──────────▼──────────┐
                       │     PostgreSQL       │
                       │  users,              │
                       │  point_transactions, │
                       │  admin_operation_logs│
                       └─────────────────────┘
```

---

## 三、数据库 Schema

```sql
-- 1. 用户表
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone VARCHAR(11) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    nickname VARCHAR(50),
    points_balance INTEGER NOT NULL DEFAULT 0,
    role VARCHAR(10) NOT NULL DEFAULT 'user',  -- 'user' | 'admin'
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. 积分流水表
CREATE TABLE point_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id),
    type VARCHAR(10) NOT NULL,          -- 'recharge' | 'consume' | 'refund'
    amount INTEGER NOT NULL,            -- 正数=入账, 负数=出账
    balance_after INTEGER NOT NULL,
    reference_type VARCHAR(20),         -- 'admin_recharge' | 'video_job'
    reference_id UUID,
    description VARCHAR(200),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pt_user_created ON point_transactions(user_id, created_at DESC);

-- 3. 管理员操作日志表
CREATE TABLE admin_operation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id UUID NOT NULL REFERENCES users(id),
    target_user_id UUID NOT NULL REFERENCES users(id),
    operation_type VARCHAR(20) NOT NULL,  -- 'recharge'
    amount INTEGER NOT NULL,
    reason VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_aol_admin ON admin_operation_logs(admin_id, created_at DESC);
```

**设计要点**:

- `points_balance` 冗余在 `users` 表，避免频繁 SUM，写入时事务保证一致性
- 积分操作统一写入 `point_transactions`，可追溯
- 退款时插入 `type='refund'` 的入账记录，`reference_id` 指向原 `video_job`
- 管理员充值同时在两表各写一条：`point_transactions` 服务用户明细，`admin_operation_logs` 服务审计

---

## 四、API 设计

### 4.1 认证

```
POST /api/v1/auth/register
  body: { phone, password, nickname? }
  → { token, user: { id, phone, nickname, points_balance, role } }

POST /api/v1/auth/login
  body: { phone, password }
  → { token, user: { id, phone, nickname, points_balance, role } }

GET /api/v1/auth/admin-login?token=<ADMIN_SECRET_KEY>
  → 校验环境变量 ADMIN_SECRET_TOKEN == token
  → { token: "jwt", user: { ..., role: "admin" } }
```

### 4.2 用户端

```
GET /api/v1/users/me
  → { id, phone, nickname, points_balance, role, created_at }

GET /api/v1/users/me/point-transactions?page=1&page_size=20
  → { items: [{ id, type, amount, balance_after, description, created_at }], total }
```

### 4.3 管理端（role=admin 中间件保护）

```
GET /api/v1/admin/users/search?q=138
  → [{ id, phone, nickname, points_balance }]

POST /api/v1/admin/points/recharge
  body: { user_id, amount, reason }
  → 事务: users.points_balance += amount
          point_transactions 插入 recharge 记录
          admin_operation_logs 插入记录
  → { user_id, new_balance }

GET /api/v1/admin/recharge-logs?page=1&page_size=20
  → { items: [{ id, admin_id, target_user_id, amount, reason, created_at }], total }
```

### 4.4 视频生成扣费

在视频任务创建接口内集成（不单独暴露）：

```
POST /api/v1/videos/generate (现有流程扩展)
  → 1. 校验余额 >= 5
  → 2. 事务扣费: balance -= 5, 写 consume 流水
  → 3. 任务入队
  → 若任务失败: 事务退款 balance += 5, 写 refund 流水
```

---

## 五、前端页面设计

### 5.1 登录页 `/login`

- 手机号 + 密码登录
- 注册入口（手机号 + 密码 + 昵称可选）
- 登录成功后跳转 `/dashboard`

### 5.2 积分明细页 `/points`

左侧展示当前积分余额和本月消费统计；右侧展示积分流水分页列表（类型/金额/余额/时间）。

### 5.3 管理员充值页 `/admin/points`

- 手机号搜索用户 → 展示用户信息和当前余额
- 输入充值数量和原因 → 确认充值
- 下方展示充值记录列表

### 5.4 侧边栏调整

- 普通用户：新增"我的积分"菜单项
- 管理员：额外显示"积分管理"入口

### 5.5 视频生成扣费提示

VideoCreation 最后一步展示："本次将消耗 5 积分，当前余额：XX"，余额不足禁用生成按钮。

### 5.6 管理员免登入口

访问 `/#admin?token=<16位密钥>` → 前端自动调 `/api/v1/auth/admin-login` → 获取 JWT 进入管理后台。

---

## 六、新增文件清单

### 后端

```
backend/app/
  api/
    auth.py           # 注册、登录、管理员免登
    users.py          # 用户信息、积分流水
    admin.py          # 用户搜索、充值、充值记录
  services/
    auth_service.py   # JWT 签发、密码哈希
    point_service.py  # 充值/扣费/退款事务
  middleware/
    auth_middleware.py # JWT 校验、role 校验
  models/
    user.py           # User, PointTransaction, AdminOperationLog
```

### 前端

```
src/
  pages/
    Login.tsx         # 登录注册页
    Points.tsx        # 积分明细页
    AdminPoints.tsx   # 管理员充值页
  components/
    AuthGuard.tsx     # 登录状态校验组件
  lib/
    auth.ts           # token 存储、axios 拦截器
    pointsData.ts     # 积分相关 mock 数据（过渡用）
```

---

## 七、技术要点

- 积分扣费和退款必须在数据库事务内完成，防止余额出现负值或重复扣款
- JWT 有效期建议 7 天，前端 localStorage 存储
- 管理员免登 token 通过环境变量 `ADMIN_SECRET_TOKEN` 配置，不写入数据库
- 前端 axios 拦截器：401 时跳转登录页
- 视频生成任务失败回调中执行退款逻辑
