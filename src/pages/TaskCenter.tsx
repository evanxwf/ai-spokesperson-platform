import { useEffect, useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import CountUp from 'react-countup'
import {
    ClipboardList,
    Search,
    Download,
    RefreshCw,
    X,
    Play,
    Loader2,
    CheckCircle2,
    XCircle,
    Clock,
    Eye,
    ChevronLeft,
    ChevronRight,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select'
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table'
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog'
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip'
import {
    Pagination,
    PaginationContent,
    PaginationItem,
} from '@/components/ui/pagination'
import { toast } from 'sonner'
import {
    listTasks,
    retryTask,
    cancelTask,
    normalizeTaskStatus,
    taskStatusLabel,
} from '@/lib/api'
import type { TaskItem, TaskListResult } from '@/lib/api'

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
/*  Status helpers                                                     */
/* ------------------------------------------------------------------ */

const statusFilterTabs = [
    { key: '', label: '全部' },
    { key: 'pending', label: '待处理' },
    { key: 'processing', label: '进行中' },
    { key: 'completed', label: '已完成' },
    { key: 'failed', label: '失败' },
] as const

const typeFilters = [
    { key: '', label: '全部类型' },
    { key: 'single', label: '单条生成' },
    { key: 'batch', label: '批量生成' },
] as const

function StatusBadge({ status }: { status: string }) {
    const normalized = normalizeTaskStatus(status)
    const label = taskStatusLabel[status] || status
    const variants: Record<string, string> = {
        pending: 'bg-yellow-50 text-yellow-700 border-yellow-200 hover:bg-yellow-50',
        processing: 'bg-blue-50 text-blue-700 border-blue-200 hover:bg-blue-50',
        completed: 'bg-green-50 text-green-700 border-green-200 hover:bg-green-50',
        failed: 'bg-red-50 text-red-700 border-red-200 hover:bg-red-50',
    }
    const icons: Record<string, React.ReactNode> = {
        pending: <Clock className="w-3 h-3 mr-1" />,
        processing: <Loader2 className="w-3 h-3 mr-1 animate-spin" />,
        completed: <CheckCircle2 className="w-3 h-3 mr-1" />,
        failed: <XCircle className="w-3 h-3 mr-1" />,
    }
    return (
        <Badge variant="outline" className={`gap-1 text-xs ${variants[normalized] || ''}`}>
            {icons[normalized]}
            {label}
        </Badge>
    )
}

function formatRelativeTime(dateStr: string | null): string {
    if (!dateStr) return '-'
    const now = Date.now()
    const dt = new Date(dateStr).getTime()
    const diff = now - dt
    if (diff < 60000) return '刚刚'
    const minutes = Math.floor(diff / 60000)
    if (minutes < 60) return `${minutes}分钟前`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}小时前`
    const days = Math.floor(hours / 24)
    if (days < 30) return `${days}天前`
    return new Date(dateStr).toLocaleDateString('zh-CN')
}

function formatDuration(ms: number | null): string {
    if (!ms) return '-'
    const seconds = Math.floor(ms / 1000)
    if (seconds < 60) return `${seconds}s`
    const minutes = Math.floor(seconds / 60)
    const secs = seconds % 60
    return `${minutes}m${secs}s`
}

/* ------------------------------------------------------------------ */
/*  Preview Dialog                                                     */
/* ------------------------------------------------------------------ */

function PreviewDialog({
    open,
    onClose,
    task,
}: {
    open: boolean
    onClose: () => void
    task: TaskItem | null
}) {
    if (!task) return null
    return (
        <Dialog open={open} onOpenChange={onClose}>
            <DialogContent className="max-w-3xl">
                <DialogHeader>
                    <DialogTitle className="text-lg font-semibold">{task.name}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                    <div className="aspect-video bg-black rounded-lg flex items-center justify-center overflow-hidden">
                        {task.final_video_url ? (
                            <video
                                src={task.final_video_url}
                                controls
                                className="w-full h-full"
                                poster={task.cover_image_url || undefined}
                            >
                                您的浏览器不支持视频播放
                            </video>
                        ) : (
                            <div className="text-neutral-400 text-sm flex flex-col items-center gap-2">
                                <Play className="w-10 h-10" />
                                <span>视频暂未生成</span>
                            </div>
                        )}
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                            <span className="text-neutral-500">状态</span>
                            <p><StatusBadge status={task.status} /></p>
                        </div>
                        <div>
                            <span className="text-neutral-500">类型</span>
                            <p className="text-neutral-900">{task.type === 'batch' ? '批量生成' : '单条生成'}</p>
                        </div>
                        <div>
                            <span className="text-neutral-500">创建时间</span>
                            <p className="text-neutral-900">{task.created_at ? new Date(task.created_at).toLocaleString('zh-CN') : '-'}</p>
                        </div>
                        <div>
                            <span className="text-neutral-500">耗时</span>
                            <p className="text-neutral-900">{formatDuration(task.latency_ms)}</p>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    )
}

/* ------------------------------------------------------------------ */
/*  Main Page                                                          */
/* ------------------------------------------------------------------ */

export default function TaskCenter() {
    const [data, setData] = useState<TaskListResult | null>(null)
    const [loading, setLoading] = useState(true)
    const [page, setPage] = useState(1)
    const [statusFilter, setStatusFilter] = useState('')
    const [typeFilter, setTypeFilter] = useState('')
    const [search, setSearch] = useState('')
    const [searchInput, setSearchInput] = useState('')
    const [previewTask, setPreviewTask] = useState<TaskItem | null>(null)
    const [previewOpen, setPreviewOpen] = useState(false)

    const fetchTasks = useCallback(async () => {
        setLoading(true)
        try {
            const result = await listTasks(page, 20, statusFilter, typeFilter, search)
            setData(result)
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : '加载任务列表失败'
            toast.error(message)
        } finally {
            setLoading(false)
        }
    }, [page, statusFilter, typeFilter, search])

    useEffect(() => {
        fetchTasks()
    }, [fetchTasks])

    // Auto-refresh every 10s when there are processing tasks
    useEffect(() => {
        const hasProcessing = data?.items.some(
            (t) => normalizeTaskStatus(t.status) === 'processing'
        )
        if (!hasProcessing) return
        const timer = setInterval(fetchTasks, 10000)
        return () => clearInterval(timer)
    }, [data, fetchTasks])

    const handleRetry = async (taskId: string) => {
        try {
            await retryTask(taskId)
            toast.success('已重新提交任务')
            fetchTasks()
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : '重试失败'
            toast.error(message)
        }
    }

    const handleCancel = async (taskId: string) => {
        try {
            await cancelTask(taskId)
            toast.success('已取消任务')
            fetchTasks()
        } catch (err: unknown) {
            const message = err instanceof Error ? err.message : '取消失败'
            toast.error(message)
        }
    }

    const handleSearch = () => {
        setPage(1)
        setSearch(searchInput)
    }

    const handleSearchKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleSearch()
    }

    // Compute stats
    const stats = {
        all: data?.total || 0,
        processing: data?.items.filter((t) => normalizeTaskStatus(t.status) === 'processing').length || 0,
        completed: data?.items.filter((t) => normalizeTaskStatus(t.status) === 'completed').length || 0,
        failed: data?.items.filter((t) => normalizeTaskStatus(t.status) === 'failed').length || 0,
    }

    const totalPages = Math.max(1, Math.ceil((data?.total || 0) / 20))

    return (
        <div className="space-y-6 max-w-7xl mx-auto">
            {/* Page header */}
            <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={0}
                className="flex items-center gap-3"
            >
                <div className="p-2 bg-purple-50 rounded-lg">
                    <ClipboardList className="w-6 h-6 text-accent-purple" />
                </div>
                <div>
                    <h1 className="text-2xl font-semibold text-neutral-900">任务中心</h1>
                    <p className="text-sm text-neutral-500 mt-0.5">
                        统一管理和查看所有视频生成任务的进度、结果
                    </p>
                </div>
            </motion.div>

            {/* Stats cards */}
            <motion.div
                variants={staggerContainer}
                initial="hidden"
                animate="visible"
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            >
                {[
                    { label: '全部任务', value: stats.all, color: 'text-neutral-900', bg: 'bg-white' },
                    { label: '进行中', value: stats.processing, color: 'text-blue-600', bg: 'bg-blue-50' },
                    { label: '已完成', value: stats.completed, color: 'text-green-600', bg: 'bg-green-50' },
                    { label: '失败', value: stats.failed, color: 'text-red-600', bg: 'bg-red-50' },
                ].map((item, i) => (
                    <motion.div key={item.label} variants={fadeUp} custom={i + 1}>
                        <Card className="border-0 shadow-sm">
                            <CardContent className="p-5">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-sm text-neutral-500">{item.label}</p>
                                        <p className={`text-3xl font-bold mt-1 ${item.color}`}>
                                            <CountUp end={item.value} duration={1} separator="," />
                                        </p>
                                    </div>
                                    <div className={`w-10 h-10 rounded-full ${item.bg} flex items-center justify-center`}>
                                        {item.label === '全部任务' && <ClipboardList className={`w-5 h-5 ${item.color}`} />}
                                        {item.label === '进行中' && <Loader2 className={`w-5 h-5 ${item.color} animate-spin`} />}
                                        {item.label === '已完成' && <CheckCircle2 className={`w-5 h-5 ${item.color}`} />}
                                        {item.label === '失败' && <XCircle className={`w-5 h-5 ${item.color}`} />}
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                ))}
            </motion.div>

            {/* Filters */}
            <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={2}
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
                {/* Status tabs */}
                <div className="flex gap-1 bg-neutral-100 rounded-lg p-1">
                    {statusFilterTabs.map((tab) => (
                        <button
                            key={tab.key}
                            onClick={() => {
                                setStatusFilter(tab.key)
                                setPage(1)
                            }}
                            className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                                statusFilter === tab.key
                                    ? 'bg-white text-neutral-900 shadow-sm font-medium'
                                    : 'text-neutral-500 hover:text-neutral-700'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Search + type filter */}
                <div className="flex items-center gap-2 w-full sm:w-auto">
                    <div className="relative flex-1 sm:w-64">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                        <Input
                            placeholder="搜索任务名称..."
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            onKeyDown={handleSearchKeyDown}
                            className="pl-9 pr-8 h-9 text-sm"
                        />
                        {searchInput && (
                            <button
                                onClick={() => { setSearchInput(''); setSearch(''); setPage(1) }}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                            >
                                <X className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                    <Select
                        value={typeFilter}
                        onValueChange={(v) => { setTypeFilter(v); setPage(1) }}
                    >
                        <SelectTrigger className="w-28 h-9 text-sm">
                            <SelectValue placeholder="类型" />
                        </SelectTrigger>
                        <SelectContent>
                            {typeFilters.map((f) => (
                                <SelectItem key={f.key} value={f.key}>
                                    {f.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                    <Button
                        variant="outline"
                        size="sm"
                        onClick={fetchTasks}
                        disabled={loading}
                        className="h-9"
                    >
                        <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                    </Button>
                </div>
            </motion.div>

            {/* Task table */}
            <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="visible"
                custom={3}
            >
                <Card className="border-0 shadow-sm">
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow className="bg-neutral-50 hover:bg-neutral-50">
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">
                                        任务名称
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-24">
                                        类型
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-40">
                                        状态
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-32">
                                        创建时间
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-20">
                                        耗时
                                    </TableHead>
                                    <TableHead className="text-xs font-semibold text-neutral-500 uppercase tracking-wider w-32">
                                        操作
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {loading && !data ? (
                                    Array.from({ length: 5 }).map((_, i) => (
                                        <TableRow key={i}>
                                            {Array.from({ length: 6 }).map((_, j) => (
                                                <TableCell key={j}>
                                                    <div className="h-4 bg-neutral-100 rounded animate-pulse" />
                                                </TableCell>
                                            ))}
                                        </TableRow>
                                    ))
                                ) : data?.items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="text-center py-12">
                                            <div className="flex flex-col items-center gap-2 text-neutral-400">
                                                <ClipboardList className="w-10 h-10" />
                                                <p className="text-sm">暂无任务数据</p>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    data?.items.map((task) => {
                                        const normalized = normalizeTaskStatus(task.status)
                                        return (
                                            <TableRow key={task.id} className="group">
                                                <TableCell>
                                                    <div className="flex flex-col">
                                                        <span className="font-medium text-neutral-900 text-sm">
                                                            {task.name}
                                                        </span>
                                                        {task.batch_name && (
                                                            <span className="text-xs text-neutral-400">
                                                                {task.batch_name}
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="secondary" className="text-xs font-normal">
                                                        {task.type === 'batch' ? '批量' : '单条'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex flex-col gap-1 min-w-0">
                                                        <StatusBadge status={task.status} />
                                                        {normalized === 'processing' && (
                                                            <Progress
                                                                value={task.progress}
                                                                className="h-1.5 w-full max-w-32"
                                                            />
                                                        )}
                                                        {normalized === 'failed' && task.error_message && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <span className="text-xs text-red-500 truncate cursor-help">
                                                                        {task.error_message}
                                                                    </span>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    <p className="max-w-xs text-xs">{task.error_message}</p>
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="text-sm text-neutral-500">
                                                    {formatRelativeTime(task.created_at)}
                                                </TableCell>
                                                <TableCell className="text-sm text-neutral-500">
                                                    {formatDuration(task.latency_ms)}
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1">
                                                        {(normalized === 'completed' || normalized === 'processing') && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8"
                                                                        onClick={() => {
                                                                            setPreviewTask(task)
                                                                            setPreviewOpen(true)
                                                                        }}
                                                                    >
                                                                        <Eye className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>预览</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                        {normalized === 'completed' && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8"
                                                                        onClick={() =>
                                                                            toast.info('下载功能：视频文件暂为mock数据')
                                                                        }
                                                                    >
                                                                        <Download className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>下载</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                        {normalized === 'failed' && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-amber-600"
                                                                        onClick={() => handleRetry(task.id)}
                                                                    >
                                                                        <RefreshCw className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>重试</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                        {(normalized === 'pending' || normalized === 'processing') && (
                                                            <Tooltip>
                                                                <TooltipTrigger asChild>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="icon"
                                                                        className="h-8 w-8 text-red-500"
                                                                        onClick={() => handleCancel(task.id)}
                                                                    >
                                                                        <X className="w-4 h-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>取消</TooltipContent>
                                                            </Tooltip>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        )
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="flex items-center justify-between px-6 py-4 border-t border-neutral-100">
                            <p className="text-sm text-neutral-500">
                                共 {data?.total || 0} 条任务
                            </p>
                            <Pagination>
                                <PaginationContent>
                                    <PaginationItem>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(Math.max(1, page - 1))}
                                            disabled={page <= 1}
                                        >
                                            <ChevronLeft className="w-4 h-4 mr-1" />
                                            上一页
                                        </Button>
                                    </PaginationItem>
                                    <span className="px-4 text-sm text-neutral-500">
                                        {page} / {totalPages}
                                    </span>
                                    <PaginationItem>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setPage(Math.min(totalPages, page + 1))}
                                            disabled={page >= totalPages}
                                        >
                                            下一页
                                            <ChevronRight className="w-4 h-4 ml-1" />
                                        </Button>
                                    </PaginationItem>
                                </PaginationContent>
                            </Pagination>
                        </div>
                    )}
                </Card>
            </motion.div>

            {/* Preview dialog */}
            <PreviewDialog
                open={previewOpen}
                onClose={() => setPreviewOpen(false)}
                task={previewTask}
            />
        </div>
    )
}
