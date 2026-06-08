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
  Bell,
  TrendingUp,
  Download,
  RefreshCw,
  X,
  ChevronRight,
  FileText,
  Image,
  Layers,
  Lightbulb,
  Crown,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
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
                className="h-1.5 bg-[#e2e8f0] [&>div]:bg-gradient-to-r [&>div]:from-[#3a7bd5] [&>div]:via-[#7c3aed] [&>div]:to-[#ec4899]"
              />
            </div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/*  ProjectCard component                                             */
/* ------------------------------------------------------------------ */

function ProjectCard({ project, index }: { project: typeof recentProjectsDetailed[0]; index: number }) {
  const navigate = useNavigate()
  const progressPercent = Math.round((project.progress.current / project.progress.total) * 100)

  return (
    <motion.div
      custom={index}
      variants={fadeUp}
      initial="hidden"
      animate="visible"
    >
      <Card
        className="overflow-hidden border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] hover:shadow-[0_12px_40px_rgba(0,0,0,0.12)] hover:-translate-y-1 transition-all duration-250 rounded-xl cursor-pointer"
        onClick={() => navigate('/video-creation')}
      >
        {/* Thumbnail */}
        <div className="relative h-32 bg-gradient-to-br from-[#1a1a2e] to-[#16213e] overflow-hidden">
          <div className="absolute inset-0 opacity-30 bg-[url('/template-ecommerce.jpg')] bg-cover bg-center" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute top-3 left-3">
            <StatusBadge status={project.status} />
          </div>
        </div>

        {/* Content */}
        <CardContent className="p-5">
          <h5 className="text-lg font-semibold text-[#0f172a] mb-1">{project.title}</h5>
          <p className="text-xs text-[#64748b] mb-3">{project.meta}</p>

          {/* Progress */}
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs text-[#64748b]">
              {project.progress.current}/{project.progress.total} 已完成
            </span>
            <span className="text-xs font-medium text-[#334155]">{progressPercent}%</span>
          </div>
          <div className="w-full h-1 bg-[#e2e8f0] rounded-full overflow-hidden mb-4">
            <motion.div
              className="h-full rounded-full bg-gradient-to-r from-[#3a7bd5] via-[#7c3aed] to-[#ec4899]"
              initial={{ width: 0 }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 1, delay: 0.5 }}
            />
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between">
            <div className="flex -space-x-2">
              {project.collaborators.map((name, i) => (
                <div
                  key={i}
                  className="w-7 h-7 rounded-full bg-gradient-brand flex items-center justify-center text-white text-xs font-medium border-2 border-white"
                  style={{ background: 'linear-gradient(135deg, #3a7bd5, #7c3aed)' }}
                >
                  {name}
                </div>
              ))}
            </div>
            <span className="text-sm text-[#3a7bd5] font-medium hover:underline">编辑</span>
          </div>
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
  const greeting = getGreeting()
  const currentDate = formatCurrentDate()

  const handleAction = (action: string) => {
    // eslint-disable-next-line no-console
    console.log(`[Dashboard] Action: ${action}`)
  }

  /* ---- Stats configuration ---- */
  const statCards = [
    {
      value: statsData.monthlyVideos.value,
      label: statsData.monthlyVideos.label,
      subtext: statsData.monthlyVideos.subtext,
      trend: statsData.monthlyVideos.trend,
      icon: <Video className="w-6 h-6 text-[#3a7bd5]" />,
      iconBg: 'bg-[#e8f1fc]',
      valueColor: 'gradient-text',
    },
    {
      value: statsData.remainingQuota.value,
      label: statsData.remainingQuota.label,
      subtext: statsData.remainingQuota.subtext,
      icon: <CreditCard className="w-6 h-6 text-[#7c3aed]" />,
      iconBg: 'bg-[#7c3aed]/10',
      valueColor: '#7c3aed',
      progress: { current: 47, total: 100 },
    },
    {
      value: statsData.activeTasks.value,
      label: statsData.activeTasks.label,
      subtext: statsData.activeTasks.subtext,
      icon: <Loader2 className="w-6 h-6 text-[#06b6d4] animate-spin" />,
      iconBg: 'bg-[#06b6d4]/10',
      valueColor: '#06b6d4',
    },
    {
      value: statsData.availableAvatars.value,
      label: statsData.availableAvatars.label,
      subtext: statsData.availableAvatars.subtext,
      icon: <Users className="w-6 h-6 text-[#f59e0b]" />,
      iconBg: 'bg-[#f59e0b]/10',
      valueColor: '#f59e0b',
    },
  ]

  /* ---- Task action handler ---- */
  const handleTaskAction = (taskId: number, action: string) => {
    handleAction(`${action} task #${taskId}`)
  }

  return (
    <div className="p-6 lg:p-8 max-w-[1200px] mx-auto">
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
            <h2 className="text-[40px] font-bold text-[#0f172a] leading-tight">
              {greeting}，{currentUser.name}
            </h2>
            <p className="text-base text-[#64748b] mt-1">
              今天是 {currentDate} · 本月已生成 {statsData.monthlyVideos.value} 条视频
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
              className="h-10 px-5 border-[#3a7bd5] text-[#3a7bd5] hover:bg-[#e8f1fc] rounded-lg"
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
            { label: '新建脚本', icon: FileText, to: '/script-studio', color: 'from-[#3a7bd5] to-[#5a9be5]' },
            { label: '批量生成', icon: Layers, to: '/batch-jobs', color: 'from-[#7c3aed] to-[#9c5afd]' },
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
              <span className="text-sm font-semibold text-[#0f172a]">{action.label}</span>
            </motion.button>
          ))}
        </div>
      </motion.div>

      {/* ============================================================ */}
      {/* SECTION 4: Recent Projects                                   */}
      {/* ============================================================ */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="mb-8"
      >
        {/* Section Header */}
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-[28px] font-semibold text-[#0f172a]">最近项目</h3>
          <button
            onClick={() => navigate('/video-creation')}
            className="text-sm text-[#3a7bd5] hover:underline flex items-center gap-1"
          >
            查看全部
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Project Grid */}
        <motion.div
          variants={staggerContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5"
        >
          {recentProjectsDetailed.map((project, i) => (
            <ProjectCard key={project.id} project={project} index={i} />
          ))}
        </motion.div>
      </motion.div>

      {/* ============================================================ */}
      {/* SECTION 5: Recent Tasks + Quick Tips (2-column)              */}
      {/* ============================================================ */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-8">
        {/* Recent Tasks Table (2/3) */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.45 }}
          className="lg:col-span-2"
        >
          <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl overflow-hidden">
            <CardContent className="p-0">
              {/* Section Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-[#f1f5f9]">
                <h3 className="text-[22px] font-semibold text-[#0f172a]">最近任务</h3>
                <button
                  onClick={() => navigate('/batch-jobs')}
                  className="text-sm text-[#3a7bd5] hover:underline flex items-center gap-1"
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
                  {recentTasks.map((task, i) => (
                    <motion.tr
                      key={task.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.5 + i * 0.06, duration: 0.4 }}
                      className="border-b border-[#f1f5f9] hover:bg-[#f8fafc] transition-colors"
                    >
                      <TableCell className="text-sm text-[#0f172a] font-medium">{task.name}</TableCell>
                      <TableCell className="text-sm text-[#64748b]">{task.type}</TableCell>
                      <TableCell>
                        <TaskStatusBadge status={task.status} />
                      </TableCell>
                      <TableCell className="text-sm text-[#64748b]">{task.time}</TableCell>
                      <TableCell className="text-right">
                        {task.status === 'completed' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[#3a7bd5] hover:bg-[#e8f1fc]"
                            onClick={() => handleTaskAction(task.id, 'download')}
                          >
                            <Download className="w-3.5 h-3.5 mr-1" />
                            下载
                          </Button>
                        )}
                        {task.status === 'processing' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-7 text-[#3b82f6] hover:bg-[#3b82f6]/10"
                            onClick={() => handleTaskAction(task.id, 'view')}
                          >
                            查看
                          </Button>
                        )}
                        {task.status === 'pending' && (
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
                        {task.status === 'failed' && (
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
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </motion.div>

        {/* Quick Tips (1/3) */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.55 }}
        >
          <Card className="border border-[#e2e8f0] shadow-[0_1px_3px_rgba(0,0,0,0.08)] rounded-xl h-full">
            <CardContent className="p-6">
              {/* Tips */}
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb className="w-5 h-5 text-[#f59e0b]" />
                <h5 className="text-lg font-semibold text-[#0f172a]">使用技巧</h5>
              </div>
              <ul className="space-y-3 mb-6">
                {quickTips.map((tip, i) => (
                  <li key={i} className="flex gap-2.5 text-sm text-[#334155]">
                    <span className="w-5 h-5 rounded-full bg-[#3a7bd5]/10 text-[#3a7bd5] text-xs font-semibold flex items-center justify-center flex-shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>

              {/* Divider */}
              <div className="border-t border-[#f1f5f9] my-4" />

              {/* Announcement */}
              <div className="bg-[#f8fafc] rounded-lg p-4">
                <Badge className="bg-[#7c3aed]/15 text-[#7c3aed] hover:bg-[#7c3aed]/15 mb-2">
                  <Sparkles className="w-3 h-3 mr-1" />
                  新功能
                </Badge>
                <p className="text-sm text-[#334155] mb-2">
                  照片数字人功能即将上线，敬请期待
                </p>
                <button className="text-sm text-[#3a7bd5] hover:underline flex items-center gap-1">
                  了解更多
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* ============================================================ */}
      {/* SECTION 6: Activity Chart (7-day bar chart)                  */}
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
                <h3 className="text-[22px] font-semibold text-[#0f172a]">生成趋势</h3>
                <p className="text-sm text-[#64748b] mt-0.5">过去7天视频生成量</p>
              </div>
              <div className="flex items-center gap-2 text-sm text-[#64748b]">
                <span className="w-3 h-3 rounded-sm bg-gradient-to-r from-[#3a7bd5] to-[#7c3aed] inline-block" />
                视频生成数
              </div>
            </div>

            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={activityChartData} barCategoryGap="20%">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis
                    dataKey="day"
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
                    cursor={{ fill: 'rgba(58,123,213,0.05)' }}
                    contentStyle={{
                      borderRadius: 10,
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.08)',
                      fontSize: 13,
                    }}
                    formatter={(value: number) => [`${value} 条`, '视频数']}
                  />
                  <Bar
                    dataKey="videos"
                    fill="url(#barGradient)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                  <defs>
                    <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3a7bd5" />
                      <stop offset="100%" stopColor="#7c3aed" />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* ============================================================ */}
      {/* SECTION 7: Upgrade CTA Banner                                */}
      {/* ============================================================ */}
      {currentUser.plan === 'free' && (
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          <Card
            className="relative overflow-hidden rounded-2xl border border-[rgba(124,58,237,0.2)]"
            style={{
              background: 'linear-gradient(180deg, rgba(26,26,46,0.95) 0%, rgba(22,33,62,0.98) 100%)',
            }}
          >
            {/* Glow overlay */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: 'radial-gradient(circle at 50% 0%, rgba(124,58,237,0.15) 0%, transparent 60%)',
              }}
            />
            <CardContent className="relative p-8">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div className="flex-1">
                  <h4 className="text-[22px] font-semibold text-white mb-2">
                    {upgradeData.title}
                  </h4>
                  <p className="text-sm text-[#cbd5e1] mb-4">
                    {upgradeData.subtext}
                  </p>
                  {/* Progress */}
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[#94a3b8]">{upgradeData.progress.label}</span>
                    <div className="flex-1 max-w-[200px] h-1.5 bg-white/10 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full rounded-full bg-gradient-to-r from-[#3a7bd5] via-[#7c3aed] to-[#ec4899]"
                        initial={{ width: 0 }}
                        animate={{ width: `${(upgradeData.progress.used / upgradeData.progress.total) * 100}%` }}
                        transition={{ duration: 1, delay: 0.8 }}
                      />
                    </div>
                  </div>
                </div>

                <Button
                  className="h-12 px-8 bg-gradient-brand hover:brightness-110 text-white text-base font-semibold rounded-xl btn-ai-magic transition-all hover:scale-[1.02] active:scale-[0.97] flex-shrink-0"
                  onClick={() => handleAction('upgrade to pro')}
                >
                  <Crown className="w-5 h-5 mr-2" />
                  {upgradeData.price} 立即升级
                </Button>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}
    </div>
  )
}
