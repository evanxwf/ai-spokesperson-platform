# Dashboard API 接入设计

> 日期: 2026-06-13
> 状态: 已确认

## 目标

将 Dashboard 页面从纯静态 mock 数据改造为通过 API 层获取数据，保持现有布局和视觉不变。

## API 层新增

在 `src/lib/api.ts` 新增 2 个函数，当前返回 mock 数据，接口签名稳定：

```typescript
// Dashboard 统计
interface DashboardStats {
  monthlyVideos: number;
  monthlyTrend: number;
  remainingQuota: number;
  totalQuota: number;
  activeTaskCount: number;
  pendingTaskCount: number;
  avatarCount: number;
  assetCount: number;
  templateCount: number;
}
getDashboardStats(): Promise<DashboardStats>

// 7天趋势
interface TrendItem {
  date: string;
  count: number;
}
getActivityTrend(days?: number): Promise<TrendItem[]>
```

## Dashboard 数据流

```
mount → 并行请求 4 个 API →
  getDashboardStats()     → 4 张统计卡片
  getActivityTrend(7)     → 7 天趋势图
  listTasks(limit=5)      → 最近任务表格
  listBatchJobs(limit=3)  → 最近项目卡片
```

## 区域改动

| 区域 | 原数据源 | 新数据源 | 改动 |
|---|---|---|---|
| 欢迎头部 | hardcoded `statsData` | `getDashboardStats().monthlyVideos` | 取真实值 |
| 统计卡片 x4 | hardcoded `statsData` | `getDashboardStats()` | 全部替换 |
| 快捷入口 | 静态 | 静态 | 不变 |
| 最近项目 | `recentProjectsDetailed[]` | `listBatchJobs()` | 映射为 ProjectCard |
| 最近任务 | `recentTasks[]` | `listTasks(limit=5)` | 映射为表格行 |
| 趋势图 | `activityChartData[]` | `getActivityTrend(7)` | 替换数据 |
| 使用技巧 | 静态 | 静态 | 不变 |
| 升级CTA | 静态 | 静态 | 不变 |

## 新增状态

- `loading` — 数据加载中显示骨架屏
- `error` — 加载失败显示重试按钮

## 不改变

- 页面布局、动画、样式
- 快捷入口、使用技巧、升级CTA 区域
- 路由结构
