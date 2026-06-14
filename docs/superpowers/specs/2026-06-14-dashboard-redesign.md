# Dashboard 工作台页面重设计

> 精简 Dashboard 为 5 个区块，全部对接真实数据，删除静态 mock 内容。

**目标**：去掉 Dashboard 中所有静态假数据（stats mock、quick tips、upgrade banner），重新设计布局，
以真实 API 数据驱动页面展示。

**原则**：页面上的每个数字都来自后端——积分来自登录态、统计来自 API、任务来自数据库。

---

## 布局结构

自上而下 5 个区块：

### 1. Welcome Header

问候语 + 用户真实信息 + 快捷操作按钮。

- 用户名称：`getUser().nickname || getUser().phone`
- 日期：保持 `formatCurrentDate()`
- 本月视频数：来自 stats API，加载中显示 `--`
- 3 个快捷按钮：新建项目 → `/script-studio`、批量生成 → `/batch-jobs`、AI 写脚本 → `/script-studio`

### 2. Stats Cards（4 列）

| 指标 | 数据来源 | 颜色 |
|------|---------|------|
| 当前积分 | `getUser().points_balance` | 渐变紫蓝 |
| 本月视频 | `GET /api/v1/dashboard/stats` → `monthlyVideos` | 黑色 |
| 进行中任务 | `GET /api/v1/tasks?status=processing` 取 `total` | 青色 |
| 可用数字人 | `GET /api/v1/avatars` 取数组长度 | 琥珀色 |

每个卡片下方显示副文本：积分显示"本月消耗 X"、视频显示趋势百分比、任务显示排队数、数字人显示模板数。

### 3. Quick Actions

保持现有 4 个快捷入口：新建脚本、批量生成、上传素材、查看模板（不变）。

### 4. 批量项目 + 最近任务（1:1 并排）

- 左侧：批量项目卡片列表（`GET /api/v1/batches?limit=3`），每项显示名称、状态标签、进度条
- 右侧：最近任务表格（`GET /api/v1/tasks?limit=5`），列：视频名称、类型、状态、时间、操作
- 去掉原来的"使用技巧"侧栏

### 5. 生成趋势图

7 天视频生成量的 Recharts 柱状图，数据来自 `GET /api/v1/dashboard/trend`。

---

## 删除内容

- `src/lib/dashboardData.ts` 中的 `quickTips`、`upgradeData`、`currentUser`（static name）
- Dashboard 页面的 Quick Tips 侧栏卡片（Section 5 右半部分）
- Dashboard 页面的 Upgrade CTA Banner（Section 7）
- `currentUser.name` 改为从 `getUser()` 读取
- `currentUser.plan` 判断的升级横幅逻辑

---

## 新增后端 API

### `GET /api/v1/dashboard/stats`

返回当前用户的 Dashboard 统计数据：

```json
{
  "monthlyVideos": 47,
  "monthlyTrend": 12,
  "activeTaskCount": 3,
  "pendingTaskCount": 2,
  "avatarCount": 8,
  "assetCount": 24,
  "templateCount": 6
}
```

实现逻辑：
- `monthlyVideos`：本月 completed 状态的 task 数量
- `monthlyTrend`：与上月的百分比变化
- `activeTaskCount`：processing/pending 状态的 task 数量
- `pendingTaskCount`：pending 状态的 task 数量
- `avatarCount`：active avatars 总数
- `assetCount`：用户资产总数
- `templateCount`：active templates 总数

需要认证（Bearer token），数据限定当前用户。

### `GET /api/v1/dashboard/trend?days=7`

返回过去 N 天的视频生成趋势：

```json
[
  { "date": "06/07", "count": 5 },
  { "date": "06/08", "count": 8 }
]
```

实现逻辑：按天统计 completed 状态的 task 数量，限定当前用户。

需要认证（Bearer token）。

---

## 文件变更清单

| 文件 | 动作 | 说明 |
|------|------|------|
| `src/pages/Dashboard.tsx` | 修改 | 重写布局和数据处理逻辑 |
| `src/lib/dashboardData.ts` | 修改 | 删除 quickTips/upgradeData/currentUser，保留 getGreeting/formatCurrentDate |
| `src/lib/api.ts` | 修改 | 删除 MOCK_DASHBOARD_STATS/MOCK_TREND_DATA，接入真实 API |
| `backend/app/api/dashboard.py` | 新建 | stats + trend 两个 API 端点 |
| `backend/app/services/dashboard_service.py` | 新建 | 统计查询逻辑 |
| `backend/app/main.py` | 修改 | 注册 dashboard 路由 |

---

## 数据流

```
Dashboard mount
  ├── getUser() → 欢迎区名称 + 积分卡片（同步，localStorage）
  ├── GET /api/v1/dashboard/stats → 视频数/任务/数字人卡片
  ├── GET /api/v1/dashboard/trend?days=7 → 趋势图
  ├── GET /api/v1/batches?limit=3 → 批量项目卡片
  └── GET /api/v1/tasks?status=&limit=5 → 最近任务表格
```

所有 API 调用通过 `getToken()` 携带 Bearer token 认证。
