// Dashboard-specific mock data

export const currentUser = {
  name: '张明',
  plan: 'free' as const, // 'free' | 'pro' | 'business'
  avatar: '',
}

export function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return '早上好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

export function formatCurrentDate(): string {
  const now = new Date()
  const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六']
  const year = now.getFullYear()
  const month = now.getMonth() + 1
  const date = now.getDate()
  const day = weekdays[now.getDay()]
  return `${year}年${month}月${date}日 ${day}`
}

// Stats data
export const statsData = {
  monthlyVideos: { value: 47, trend: 12, label: '本月生成视频', subtext: '较上月' },
  remainingQuota: { value: 53, total: 100, label: '本月剩余额度', subtext: '总额度 100条/月' },
  activeTasks: { value: 3, label: '进行中的任务', subtext: '2个排队中' },
  availableAvatars: { value: 8, label: '可用数字人', subtext: '专业版可解锁20+' },
}

// Activity chart data - past 7 days
export const activityChartData = [
  { day: '周一', videos: 5 },
  { day: '周二', videos: 8 },
  { day: '周三', videos: 12 },
  { day: '周四', videos: 6 },
  { day: '周五', videos: 9 },
  { day: '周六', videos: 4 },
  { day: '周日', videos: 3 },
]

// Recent projects with detailed info
export const recentProjectsDetailed = [
  {
    id: 1,
    title: '冬季火锅套餐推广',
    meta: '12条视频 · 昨天更新',
    progress: { current: 10, total: 12 },
    status: 'processing' as const,
    collaborators: ['张', '李', '王'],
    thumbnail: '/template-restaurant.jpg',
  },
  {
    id: 2,
    title: '元旦房产促销',
    meta: '8条视频 · 2天前',
    progress: { current: 8, total: 8 },
    status: 'completed' as const,
    collaborators: ['张', '李'],
    thumbnail: '/template-realestate.jpg',
  },
  {
    id: 3,
    title: '新年美妆上新',
    meta: '15条视频 · 3天前',
    progress: { current: 5, total: 15 },
    status: 'processing' as const,
    collaborators: ['王', '陈'],
    thumbnail: '/template-ecommerce.jpg',
  },
]

// Recent tasks
export const recentTasks = [
  {
    id: 1,
    name: '火锅双人套餐.mp4',
    type: '单条生成',
    status: 'completed' as const,
    time: '10分钟前',
  },
  {
    id: 2,
    name: '精品房源推荐.mp4',
    type: '批量#3',
    status: 'completed' as const,
    time: '25分钟前',
  },
  {
    id: 3,
    name: '新年口红试色.mp4',
    type: '单条生成',
    status: 'processing' as const,
    time: '进行中',
  },
  {
    id: 4,
    name: '门店周年庆.mp4',
    type: '批量#7',
    status: 'pending' as const,
    time: '预计5分钟',
  },
  {
    id: 5,
    name: '保险产品介绍.mp4',
    type: '单条生成',
    status: 'failed' as const,
    time: '1小时前',
  },
]

// Quick tips
export const quickTips = [
  '上传高清商品图可以让视频效果更好',
  '批量生成时，Excel第一列建议放商品名称',
  '选择匹配行业的数字人，口播更有说服力',
]

// Quick action buttons
export const quickActions = [
  { id: 1, label: '新建脚本', icon: 'FileText' as const, to: '/script-studio', variant: 'primary' as const },
  { id: 2, label: '批量生成', icon: 'Upload' as const, to: '/batch-jobs', variant: 'secondary' as const },
  { id: 3, label: '上传素材', icon: 'Image' as const, to: '/assets', variant: 'ghost' as const },
  { id: 4, label: '查看模板', icon: 'LayoutTemplate' as const, to: '/video-creation', variant: 'ghost' as const },
]

// Upgrade CTA data
export const upgradeData = {
  title: '升级到专业版，解锁更多能力',
  subtext: '每月100条视频 · 20+数字人 · 1080P高清 · 批量生成',
  price: '¥299/月',
  progress: { used: 15, total: 30, label: '已用 15/30 天免费额度' },
}
