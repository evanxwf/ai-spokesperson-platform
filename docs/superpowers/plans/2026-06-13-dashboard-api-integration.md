# Dashboard API 接入实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 将 Dashboard 页面从静态 mock 数据改造为通过 API 函数获取数据，保持现有布局和视觉不变。

**Architecture:** 在 `api.ts` 新增 `getDashboardStats()` 和 `getActivityTrend()` 两个函数（当前返回 mock 数据），Dashboard 页面 `useEffect` mount 时并行调用 4 个 API 获取数据，添加 loading/error 状态。

**Tech Stack:** React 19 + TypeScript, existing api.ts fetch patterns

---

### Task 1: 在 api.ts 新增 Dashboard 相关类型和 API 函数

**Files:**
- Modify: `src/lib/api.ts` — 文件末尾追加

- [ ] **Step 1: 追加类型定义和 API 函数**

在 `src/lib/api.ts` 末尾追加以下代码：

```typescript
// ---- Dashboard types ----

export interface DashboardStats {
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

export interface TrendItem {
    date: string;
    count: number;
}

// ---- Dashboard API functions ----

const MOCK_DASHBOARD_STATS: DashboardStats = {
    monthlyVideos: 47,
    monthlyTrend: 12,
    remainingQuota: 53,
    totalQuota: 100,
    activeTaskCount: 3,
    pendingTaskCount: 2,
    avatarCount: 8,
    assetCount: 24,
    templateCount: 6,
};

export async function getDashboardStats(): Promise<DashboardStats> {
    return { ...MOCK_DASHBOARD_STATS };
}

const MOCK_TREND_DATA: TrendItem[] = [
    { date: '06/07', count: 5 },
    { date: '06/08', count: 8 },
    { date: '06/09', count: 12 },
    { date: '06/10', count: 6 },
    { date: '06/11', count: 9 },
    { date: '06/12', count: 4 },
    { date: '06/13', count: 3 },
];

export async function getActivityTrend(_days?: number): Promise<TrendItem[]> {
    return [...MOCK_TREND_DATA];
}
```

- [ ] **Step 2: 验证 TypeScript 编译**

Run: `npx tsc --noEmit --pretty 2>&1 | head -20`
Expected: 无新增类型错误。

- [ ] **Step 3: Commit**

```bash
git add src/lib/api.ts
git commit -m "feat(dashboard): add getDashboardStats and getActivityTrend API functions

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 2: 重构 Dashboard.tsx 接入 API 数据

**Files:**
- Modify: `src/pages/Dashboard.tsx` — 替换数据来源，添加 loading/error 状态

- [ ] **Step 1: 更新 imports**

将文件顶部的 imports 从：
```typescript
import {
  currentUser,
  getGreeting,
  formatCurrentDate,
  statsData,
  activityChartData,
  recentProjectsDetailed,
  recentTasks,
  quickTips,
  upgradeData,
} from '@/lib/dashboardData'
```

改为：
```typescript
import {
  currentUser,
  getGreeting,
  formatCurrentDate,
  quickTips,
  upgradeData,
} from '@/lib/dashboardData'
import {
  getDashboardStats,
  getActivityTrend,
  listTasks,
  listBatchJobs,
  normalizeTaskStatus,
  taskStatusLabel,
} from '@/lib/api'
import type {
  DashboardStats,
  TrendItem,
  TaskItem,
  BatchJobItem,
} from '@/lib/api'
```

- [ ] **Step 2: 添加 loading/error 状态和数据 state**

在 `export default function Dashboard()` 函数体开头（`const greeting = getGreeting()` 之前）插入：

```typescript
const [loading, setLoading] = useState(true)
const [error, setError] = useState<string | null>(null)
const [stats, setStats] = useState<DashboardStats | null>(null)
const [trend, setTrend] = useState<TrendItem[]>([])
const [tasks, setTasks] = useState<TaskItem[]>([])
const [batches, setBatches] = useState<BatchJobItem[]>([])

useEffect(() => {
    let cancelled = false
    async function fetchData() {
        setLoading(true)
        setError(null)
        try {
            const [s, t, taskRes, batchRes] = await Promise.all([
                getDashboardStats(),
                getActivityTrend(7),
                listTasks(1, 5),
                listBatchJobs(1, 3),
            ])
            if (!cancelled) {
                setStats(s)
                setTrend(t)
                setTasks(taskRes.items)
                setBatches(batchRes.items)
            }
        } catch (e) {
            if (!cancelled) {
                setError(e instanceof Error ? e.message : '加载失败')
            }
        } finally {
            if (!cancelled) setLoading(false)
        }
    }
    fetchData()
    return () => { cancelled = true }
}, [])
```

- [ ] **Step 3: 替换 statCards 配置**

将现有的 `statCards` 数组替换为使用 `stats` state：

```typescript
const statCards = stats ? [
    {
        value: stats.monthlyVideos,
        label: '本月生成视频',
        subtext: '较上月',
        trend: stats.monthlyTrend,
        icon: <Video className="w-6 h-6 text-[#7CB8F5]" />,
        iconBg: 'bg-[#F0F5FF]',
        valueColor: 'gradient-text' as const,
    },
    {
        value: stats.remainingQuota,
        label: '本月剩余额度',
        subtext: `总额度 ${stats.totalQuota}条/月`,
        icon: <CreditCard className="w-6 h-6 text-[#9B8EC4]" />,
        iconBg: 'bg-[#9B8EC4]/10',
        valueColor: '#9B8EC4' as const,
        progress: { current: stats.totalQuota - stats.remainingQuota, total: stats.totalQuota },
    },
    {
        value: stats.activeTaskCount,
        label: '进行中的任务',
        subtext: `${stats.pendingTaskCount}个排队中`,
        icon: <Loader2 className="w-6 h-6 text-[#06b6d4] animate-spin" />,
        iconBg: 'bg-[#06b6d4]/10',
        valueColor: '#06b6d4' as const,
    },
    {
        value: stats.avatarCount,
        label: '可用数字人',
        subtext: `共${stats.templateCount}个模板 · ${stats.assetCount}个素材`,
        icon: <Users className="w-6 h-6 text-[#f59e0b]" />,
        iconBg: 'bg-[#f59e0b]/10',
        valueColor: '#f59e0b' as const,
    },
] : []
```

- [ ] **Step 4: 替换欢迎头部中的本月视频数**

将原文：
```typescript
<p className="text-base text-[#64748b] mt-1">
  今天是 {currentDate} · 本月已生成 {statsData.monthlyVideos.value} 条视频
</p>
```

改为：
```typescript
<p className="text-base text-[#64748b] mt-1">
  今天是 {currentDate} · 本月已生成 {stats?.monthlyVideos ?? '--'} 条视频
</p>
```

- [ ] **Step 5: 替换最近项目数据**

将 `recentProjectsDetailed.map(...)` 替换为从 `batches` 构建的数据：

```typescript
{batches.length > 0 ? (
    batches.map((batch, i) => {
        const progressPercent = batch.total_jobs > 0
            ? Math.round((batch.completed_jobs / batch.total_jobs) * 100)
            : 0
        const statusMap: Record<string, 'completed' | 'processing' | 'pending' | 'failed'> = {
            completed: 'completed',
            processing: 'processing',
            pending: 'pending',
            failed: 'failed',
            cancelled: 'failed',
        }
        const mappedStatus = statusMap[batch.status] || 'pending'
        return (
            <motion.div
                key={batch.id}
                custom={i}
                variants={fadeUp}
                initial="hidden"
                animate="visible"
            >
                <Card
                    className="overflow-hidden border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-1 transition-all duration-250 rounded-xl cursor-pointer"
                    onClick={() => navigate('/batch-jobs')}
                >
                    <div className="relative h-32 bg-gradient-to-br from-[#3D3A5C] to-[#5B5590] overflow-hidden">
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
                        <div className="absolute top-3 left-3">
                            <StatusBadge status={mappedStatus} />
                        </div>
                    </div>
                    <CardContent className="p-5">
                        <h5 className="text-lg font-semibold text-[#1E1E2E] mb-1">{batch.name}</h5>
                        <p className="text-xs text-[#64748b] mb-3">
                            {batch.total_jobs}条视频 · {new Date(batch.created_at).toLocaleDateString('zh-CN')}
                        </p>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-xs text-[#64748b]">
                                {batch.completed_jobs}/{batch.total_jobs} 已完成
                            </span>
                            <span className="text-xs font-medium text-[#334155]">{progressPercent}%</span>
                        </div>
                        <div className="w-full h-1 bg-[#e2e8f0] rounded-full overflow-hidden mb-4">
                            <motion.div
                                className="h-full rounded-full bg-gradient-to-r from-[#7CB8F5] via-[#9B8EC4] to-[#F0A0B0]"
                                initial={{ width: 0 }}
                                animate={{ width: `${progressPercent}%` }}
                                transition={{ duration: 1, delay: 0.5 }}
                            />
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        )
    })
) : (
    <div className="col-span-full text-center py-12 text-[#64748b]">
        {loading ? (
            <Loader2 className="w-6 h-6 mx-auto animate-spin" />
        ) : (
            <p>暂无项目，前往<button onClick={() => navigate('/batch-jobs')} className="text-[#7CB8F5] hover:underline mx-1">批量生成</button>创建第一个</p>
        )}
    </div>
)}
```

注意：这个替换需要删除原有的 `ProjectCard` 组件调用和其映射逻辑。`ProjectCard` 组件本身可以保留在文件中（如未被其他地方使用，删除它）。

- [ ] **Step 6: 删除 ProjectCard 组件**

删除 `ProjectCard` 函数定义（约第 233-297 行），因为它不再被使用。

- [ ] **Step 7: 替换最近任务表格数据**

将 `recentTasks.map(...)` 替换为从 `tasks` 构建的数据：

```typescript
{tasks.length > 0 ? (
    tasks.map((task, i) => {
        const normalizedStatus = normalizeTaskStatus(task.status)
        const timeLabel = task.completed_at
            ? new Date(task.completed_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
            : taskStatusLabel[task.status] || task.status
        const typeLabel = task.type === 'batch' ? (task.batch_name || '批量生成') : '单条生成'
        return (
            <motion.tr
                key={task.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 + i * 0.06, duration: 0.4 }}
                className="border-b border-[#f1f5f9] hover:bg-[#f8fafc] transition-colors"
            >
                <TableCell className="text-sm text-[#1E1E2E] font-medium">{task.name}</TableCell>
                <TableCell className="text-sm text-[#64748b]">{typeLabel}</TableCell>
                <TableCell>
                    <TaskStatusBadge status={normalizedStatus} />
                </TableCell>
                <TableCell className="text-sm text-[#64748b]">{timeLabel}</TableCell>
                <TableCell className="text-right">
                    {normalizedStatus === 'completed' && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[#7CB8F5] hover:bg-[#F0F5FF]"
                            onClick={() => handleTaskAction(task.id, 'download', task)}
                        >
                            <Download className="w-3.5 h-3.5 mr-1" />
                            下载
                        </Button>
                    )}
                    {normalizedStatus === 'processing' && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[#3b82f6] hover:bg-[#3b82f6]/10"
                            onClick={() => handleTaskAction(task.id, 'view', task)}
                        >
                            查看
                        </Button>
                    )}
                    {normalizedStatus === 'pending' && (
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[#ef4444] hover:bg-[#ef4444]/10"
                            onClick={() => handleTaskAction(task.id, 'cancel', task)}
                        >
                            <X className="w-3.5 h-3.5 mr-1" />
                            取消
                        </Button>
                    )}
                    {normalizedStatus === 'failed' && (
                        <Button
                            variant="outline"
                            size="sm"
                            className="h-7 border-[#ef4444] text-[#ef4444] hover:bg-[#ef4444]/10"
                            onClick={() => handleTaskAction(task.id, 'retry', task)}
                        >
                            <RefreshCw className="w-3.5 h-3.5 mr-1" />
                            重试
                        </Button>
                    )}
                </TableCell>
            </motion.tr>
        )
    })
) : (
    <tr>
        <TableCell colSpan={5} className="text-center py-8 text-[#64748b]">
            {loading ? (
                <Loader2 className="w-5 h-5 mx-auto animate-spin" />
            ) : (
                '暂无任务'
            )}
        </TableCell>
    </tr>
)}
```

- [ ] **Step 8: 更新 handleTaskAction 签名**

将 `handleTaskAction` 从：
```typescript
const handleTaskAction = (taskId: number, action: string) => {
    handleAction(`${action} task #${taskId}`)
}
```

改为：
```typescript
const handleTaskAction = (taskId: string, action: string, _task?: TaskItem) => {
    handleAction(`${action} task #${taskId}`)
}
```

- [ ] **Step 9: 替换趋势图数据**

在 `<BarChart data={activityChartData} ...>` 中，将 `activityChartData` 改为 `trend`，同时更新 `dataKey` 和 XAxis：

```typescript
<BarChart data={trend} barCategoryGap="20%">
    <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
    <XAxis
        dataKey="date"
        axisLine={false}
        tickLine={false}
        tick={{ fill: '#64748b', fontSize: 12 }}
    />
    <YAxis
        axisLine={false}
        tickLine={false}
        tick={{ fill: '#64748b', fontSize: 12 }}
        allowDecimals={false}
    />
    <Tooltip
        cursor={{ fill: 'rgba(124,184,245,0.05)' }}
        contentStyle={{
            borderRadius: 10,
            border: '1px solid #e2e8f0',
            boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
            fontSize: 13,
        }}
        formatter={(value: number) => [`${value} 条`, '视频数']}
    />
    <Bar
        dataKey="count"
        fill="url(#barGradient)"
        radius={[6, 6, 0, 0]}
        maxBarSize={48}
    />
    <defs>
        <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7CB8F5" />
            <stop offset="100%" stopColor="#9B8EC4" />
        </linearGradient>
    </defs>
</BarChart>
```

- [ ] **Step 10: 添加全局 loading 状态（页面级 spinner）**

在 return 语句的 `<div className="p-6 lg:p-8 max-w-[1200px] mx-auto">` 之后，最顶部插入 error/loading 提示（仅在全局 loading 时显示，数据区域各自处理空状态）：

```typescript
{error && (
    <motion.div
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 p-4 bg-[#ef4444]/10 border border-[#ef4444]/20 rounded-xl flex items-center justify-between"
    >
        <span className="text-sm text-[#ef4444]">数据加载失败：{error}</span>
        <Button
            variant="outline"
            size="sm"
            className="h-8 border-[#ef4444] text-[#ef4444] hover:bg-[#ef4444]/10"
            onClick={() => window.location.reload()}
        >
            <RefreshCw className="w-3.5 h-3.5 mr-1" />
            重试
        </Button>
    </motion.div>
)}
```

- [ ] **Step 11: 验证 TypeScript 编译**

Run: `npx tsc --noEmit --pretty 2>&1 | head -30`
Expected: 无类型错误。

- [ ] **Step 12: 验证 ESLint**

Run: `npm run lint -- --max-warnings 0 2>&1 | tail -20`
Expected: 无新增 lint 错误。

- [ ] **Step 13: Commit**

```bash
git add src/pages/Dashboard.tsx
git commit -m "refactor(dashboard): replace static mock data with API function calls

- Add loading/error state handling
- Replace stats cards with getDashboardStats()
- Replace project cards with listBatchJobs()
- Replace task table with listTasks()
- Replace trend chart with getActivityTrend()
- Keep layout and animations unchanged

Co-Authored-By: Claude Opus 4.6 <noreply@anthropic.com>"
```

---

### Task 3: 运行 dev server 手动验证

- [ ] **Step 1: 启动 dev server**

Run: `npm run dev`
Expected: 正常启动，无编译错误。

- [ ] **Step 2: 打开浏览器访问 `http://localhost:3000/#/dashboard`**

验证：
- 4 张统计卡片显示数字（带 CountUp 动画）
- 最近项目卡片显示（来自 API 的 batch jobs mock 数据）
- 最近任务表格显示（来自 API 的 tasks mock 数据）
- 7 天趋势图显示（柱状图）
- 快捷入口、使用技巧、升级 CTA 区域不变
