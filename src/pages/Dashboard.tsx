import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import CountUp from 'react-countup'
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
} from 'recharts'
import {
    Video,
    CreditCard,
    Loader2,
    Users,
    Plus,
    Upload,
    Sparkles,
    LayoutTemplate,
    TrendingUp,
    Download,
    RefreshCw,
    X,
    ChevronRight,
    FileText,
    Image,
    Layers,
    CheckCircle2,
    XCircle,
    Clock,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Button } from '@/components/ui/button'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import { getGreeting, formatCurrentDate } from '@/lib/dashboardData'
import { getUser } from '@/lib/auth'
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

/* ------------------------------------------------------------------ */
/*  Animation variants                                                */
/* ------------------------------------------------------------------ */

const fadeUp = {
    hidden: { opacity: 0, y: 30 },
    visible: (i: number) => ({
        opacity: 1,
        y: 0,
        transition: { delay: i * 0.08, duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] },
    }),
}

const staggerContainer = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.08 } },
}

/* ------------------------------------------------------------------ */
/*  Status badge helpers                                              */
/* ------------------------------------------------------------------ */

function StatusBadge({ status }: { status: 'completed' | 'processing' | 'pending' | 'failed' }) {
    const config = {
        completed: {
            label: '已完成',
            className: 'bg-[#10b981]/15 text-[#10b981] hover:bg-[#10b981]/15',
            icon: CheckCircle2,
        },
        processing: {
            label: '进行中',
            className: 'bg-[#3b82f6]/15 text-[#3b82f6] hover:bg-[#3b82f6]/15',
            icon: Loader2,
        },
        pending: {
            label: '排队中',
            className: 'bg-[#f59e0b]/15 text-[#f59e0b] hover:bg-[#f59e0b]/15',
            icon: Clock,
        },
        failed: {
            label: '失败',
            className: 'bg-[#ef4444]/15 text-[#ef4444] hover:bg-[#ef4444]/15',
            icon: XCircle,
        },
    }
    const c = config[status]
    const Icon = c.icon
    return (
        <Badge variant="secondary" className={`${c.className} gap-1 font-medium`}>
            <Icon className={`w-3 h-3 ${status === 'processing' ? 'animate-spin' : ''}`} />
            {c.label}
        </Badge>
    )
}

function TaskStatusBadge({ status }: { status: 'completed' | 'processing' | 'pending' | 'failed' }) {
    const dotColor = {
        completed: 'bg-[#10b981]',
        processing: 'bg-[#3b82f6]',
        pending: 'bg-[#f59e0b]',
        failed: 'bg-[#ef4444]',
    }
    const label = {
        completed: '已完成',
        processing: '处理中',
        pending: '排队中',
        failed: '失败',
    }
    return (
        <div className="flex items-center gap-1.5">
            <span className={`w-2 h-2 rounded-full ${dotColor[status]} ${status === 'processing' ? 'animate-pulse' : ''}`} />
            <span className="text-sm text-[#334155]">{label[status]}</span>
        </div>
    )
}

/* ------------------------------------------------------------------ */
/*  StatCard component                                                */
/* ------------------------------------------------------------------ */

interface StatCardProps {
    index: number
    value: number
    label: string
    subtext: string
    trend?: number
    icon: React.ReactNode
    iconBg: string
    valueColor?: string
    progress?: { current: number; total: number }
}

function StatCard({
    index,
    value,
    label,
    subtext,
    trend,
    icon,
    iconBg,
    valueColor = 'gradient-text',
    progress,
}: StatCardProps) {
    const [inView, setInView] = useState(false)
    const ref = useRef<HTMLDivElement>(null)

    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => { if (entry.isIntersecting) setInView(true) },
            { threshold: 0.15 },
        )
        if (ref.current) observer.observe(ref.current)
        return () => observer.disconnect()
    }, [])

    const isGradient = valueColor === 'gradient-text'

    return (
        <motion.div
            ref={ref}
            custom={index}
            variants={fadeUp}
            initial="hidden"
            animate="visible"
        >
            <Card className="relative overflow-hidden border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-1 transition-all duration-250 rounded-xl">
                <CardContent className="p-6">
                    {/* Icon */}
                    <div className={`absolute top-4 right-4 w-12 h-12 rounded-full flex items-center justify-center ${iconBg}`}>
                        {icon}
                    </div>

                    {/* Value */}
                    <div className="mt-2">
                        <p className={`text-[40px] font-extrabold leading-tight ${isGradient ? 'gradient-text' : ''}`} style={!isGradient ? { color: valueColor } : undefined}>
                            {inView ? <CountUp end={value} duration={1.5} /> : '0'}
                        </p>
                    </div>

                    {/* Label */}
                    <p className="text-sm text-[#64748b] mt-1">{label}</p>

                    {/* Subtext / Trend */}
                    {trend !== undefined ? (
                        <div className="flex items-center gap-1 mt-2">
                            <TrendingUp className="w-3 h-3 text-[#10b981]" />
                            <span className="text-xs font-medium text-[#10b981]">↑ {trend}%</span>
                            <span className="text-xs text-[#64748b]">{subtext}</span>
                        </div>
                    ) : (
                        <p className="text-xs text-[#64748b] mt-2">{subtext}</p>
                    )}

                    {/* Optional progress bar */}
                    {progress && (
                        <div className="mt-3">
                            <Progress
                                value={inView ? (progress.current / progress.total) * 100 : 0}
                                className="h-1.5 bg-[#e2e8f0] [&>div]:bg-gradient-to-r [&>div]:from-[#7CB8F5] [&>div]:via-[#9B8EC4] [&>div]:to-[#F0A0B0]"
                            />
                        </div>
                    )}
                </CardContent>
            </Card>
        </motion.div>
    )
}



/* ------------------------------------------------------------------ */
/*  Main Dashboard Page                                               */
/* ------------------------------------------------------------------ */

export default function Dashboard() {
    const navigate = useNavigate()
    const user = getUser()
    const greeting = getGreeting()
    const currentDate = formatCurrentDate()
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

    const handleAction = (action: string) => {
        // eslint-disable-next-line no-console
        console.log(`[Dashboard] Action: ${action}`)
    }

    /* ---- User display name ---- */
    const userName = user?.nickname || user?.phone || '用户'

    /* ---- Stats configuration ---- */
    const statCards = stats ? [
        {
            value: user?.points_balance ?? 0,
            label: '当前积分',
            subtext: `本月消耗 ${stats.monthlyVideos * 5} 积分`,
            icon: <CreditCard className="w-6 h-6 text-[#7CB8F5]" />,
            iconBg: 'bg-[#F0F5FF]',
            valueColor: 'gradient-text' as const,
        },
        {
            value: stats.monthlyVideos,
            label: '本月生成视频',
            subtext: '较上月',
            trend: stats.monthlyTrend,
            icon: <Video className="w-6 h-6 text-[#7CB8F5]" />,
            iconBg: 'bg-[#F0F5FF]',
            valueColor: '#1E1E2E' as const,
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

    /* ---- Task action handler ---- */
    const handleTaskAction = (taskId: string, action: string) => {
        handleAction(`${action} task #${taskId}`)
    }

    return (
        <div className="p-6 lg:p-8 max-w-[1200px] mx-auto">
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

            {/* ============================================================ */}
            {/* SECTION 1: Welcome Header                                    */}
            {/* ============================================================ */}
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] }}
                className="mb-8"
            >
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                    <div>
                        <h2 className="text-[40px] font-bold text-[#1E1E2E] leading-tight">
                            {greeting}，{userName}
                        </h2>
                        <p className="text-base text-[#64748b] mt-1">
                            今天是 {currentDate} · 本月已生成 {stats?.monthlyVideos ?? '--'} 条视频
                        </p>
                    </div>

                    {/* Quick Action Buttons */}
                    <div className="flex items-center gap-3 flex-wrap">
                        <Button
                            className="h-10 px-5 bg-gradient-brand hover:brightness-110 text-white rounded-lg transition-all hover:scale-[1.02] active:scale-[0.97]"
                            onClick={() => navigate('/script-studio')}
                        >
                            <Plus className="w-4 h-4 mr-1.5" />
                            新建项目
                        </Button>
                        <Button
                            variant="outline"
                            className="h-10 px-5 border-[#7CB8F5] text-[#7CB8F5] hover:bg-[#F0F5FF] rounded-lg"
                            onClick={() => navigate('/batch-jobs')}
                        >
                            <Upload className="w-4 h-4 mr-1.5" />
                            批量生成
                        </Button>
                        <Button
                            variant="ghost"
                            className="h-10 px-5 text-[#334155] hover:bg-[#f1f5f9] rounded-lg"
                            onClick={() => navigate('/script-studio')}
                        >
                            <Sparkles className="w-4 h-4 mr-1.5" />
                            AI写脚本
                        </Button>
                    </div>
                </div>
            </motion.div>

            {/* ============================================================ */}
            {/* SECTION 2: Stats Cards                                       */}
            {/* ============================================================ */}
            {statCards.length > 0 ? (
                <motion.div
                    variants={staggerContainer}
                    initial="hidden"
                    animate="visible"
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8"
                >
                    {statCards.map((stat, i) => (
                        <StatCard key={i} index={i} {...stat} />
                    ))}
                </motion.div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
                    {[1, 2, 3, 4].map((i) => (
                        <Card key={i} className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl h-[140px] animate-pulse" />
                    ))}
                </div>
            )}

            {/* ============================================================ */}
            {/* SECTION 3: Quick Actions                                     */}
            {/* ============================================================ */}
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.35 }}
                className="mb-8"
            >
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                        { label: '新建脚本', icon: FileText, to: '/script-studio', color: 'from-[#7CB8F5] to-[#A0CFF8]' },
                        { label: '批量生成', icon: Layers, to: '/batch-jobs', color: 'from-[#9B8EC4] to-[#B8AED8]' },
                        { label: '上传素材', icon: Image, to: '/assets', color: 'from-[#06b6d4] to-[#26d6f4]' },
                        { label: '查看模板', icon: LayoutTemplate, to: '/video-creation', color: 'from-[#f59e0b] to-[#fbbf4b]' },
                    ].map((action, i) => (
                        <motion.button
                            key={action.label}
                            custom={i}
                            variants={fadeUp}
                            initial="hidden"
                            animate="visible"
                            onClick={() => navigate(action.to)}
                            className="flex items-center gap-3 p-4 bg-white border border-[#e2e8f0] rounded-xl shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.1)] hover:-translate-y-1 transition-all duration-250 text-left group"
                        >
                            <div className={`w-10 h-10 rounded-lg bg-gradient-to-br ${action.color} flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform`}>
                                <action.icon className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-sm font-semibold text-[#1E1E2E]">{action.label}</span>
                        </motion.button>
                    ))}
                </div>
            </motion.div>

            {/* ============================================================ */}
            {/* SECTION 4: Batch Projects + Recent Tasks (1:1)               */}
            {/* ============================================================ */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-8">
                {/* Left: Batch Projects */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                >
                    <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl overflow-hidden h-full">
                        <CardContent className="p-0">
                            {/* Section Header */}
                            <div className="flex items-center justify-between px-6 py-4 border-b border-[#f1f5f9]">
                                <h3 className="text-[22px] font-semibold text-[#1E1E2E]">批量项目</h3>
                                <button
                                    onClick={() => navigate('/batch-jobs')}
                                    className="text-sm text-[#7CB8F5] hover:underline flex items-center gap-1"
                                >
                                    全部项目
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Batch Items */}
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
                                        <div
                                            key={batch.id}
                                            className="p-5 border-b border-[#f1f5f9] last:border-b-0 hover:bg-[#f8fafc] transition-colors cursor-pointer"
                                            onClick={() => navigate('/batch-jobs')}
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <h5 className="text-sm font-semibold text-[#1E1E2E]">{batch.name}</h5>
                                                <StatusBadge status={mappedStatus} />
                                            </div>
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-xs text-[#64748b]">
                                                    {batch.total_jobs}条视频 · {new Date(batch.created_at).toLocaleDateString('zh-CN')}
                                                </span>
                                                <span className="text-xs font-medium text-[#334155]">
                                                    {batch.completed_jobs}/{batch.total_jobs} 已完成
                                                </span>
                                            </div>
                                            <div className="w-full h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
                                                <motion.div
                                                    className="h-full rounded-full bg-gradient-to-r from-[#7CB8F5] via-[#9B8EC4] to-[#F0A0B0]"
                                                    initial={{ width: 0 }}
                                                    animate={{ width: `${progressPercent}%` }}
                                                    transition={{ duration: 1, delay: 0.3 + i * 0.15 }}
                                                />
                                            </div>
                                        </div>
                                    )
                                })
                            ) : (
                                <div className="text-center py-12 text-[#64748b]">
                                    {loading ? (
                                        <Loader2 className="w-5 h-5 mx-auto animate-spin" />
                                    ) : (
                                        '暂无项目'
                                    )}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </motion.div>

                {/* Right: Recent Tasks */}
                <motion.div
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.45 }}
                >
                    <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl overflow-hidden h-full">
                        <CardContent className="p-0">
                            {/* Section Header */}
                            <div className="flex items-center justify-between px-6 py-4 border-b border-[#f1f5f9]">
                                <h3 className="text-[22px] font-semibold text-[#1E1E2E]">最近任务</h3>
                                <button
                                    onClick={() => navigate('/batch-jobs')}
                                    className="text-sm text-[#7CB8F5] hover:underline flex items-center gap-1"
                                >
                                    全部任务
                                    <ChevronRight className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Table */}
                            <Table>
                                <TableHeader>
                                    <TableRow className="border-b border-[#f1f5f9] hover:bg-transparent">
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">视频名称</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">类型</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">状态</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider">时间</TableHead>
                                        <TableHead className="text-xs text-[#64748b] font-medium uppercase tracking-wider text-right">操作</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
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
                                                                onClick={() => handleTaskAction(task.id, 'download')}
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
                                                                onClick={() => handleTaskAction(task.id, 'view')}
                                                            >
                                                                查看
                                                            </Button>
                                                        )}
                                                        {normalizedStatus === 'pending' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                className="h-7 text-[#ef4444] hover:bg-[#ef4444]/10"
                                                                onClick={() => handleTaskAction(task.id, 'cancel')}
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
                                                                onClick={() => handleTaskAction(task.id, 'retry')}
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
                                </TableBody>
                            </Table>
                        </CardContent>
                    </Card>
                </motion.div>
            </div>

            {/* ============================================================ */}
            {/* SECTION 5: Activity Chart (7-day bar chart)                  */}
            {/* ============================================================ */}
            <motion.div
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.5 }}
                className="mb-8"
            >
                <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl overflow-hidden">
                    <CardContent className="p-6">
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h3 className="text-[22px] font-semibold text-[#1E1E2E]">生成趋势</h3>
                                <p className="text-sm text-[#64748b] mt-0.5">过去7天视频生成量</p>
                            </div>
                            <div className="flex items-center gap-2 text-sm text-[#64748b]">
                                <span className="w-3 h-3 rounded-sm bg-gradient-to-r from-[#7CB8F5] to-[#9B8EC4] inline-block" />
                                视频生成数
                            </div>
                        </div>

                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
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
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>
            </motion.div>
        </div>
    )
}
