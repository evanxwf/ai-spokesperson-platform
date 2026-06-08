// Dashboard mock data
export const dashboardStats = {
  totalVideos: 1248,
  monthlyQuota: { used: 67, total: 100 },
  activeJobs: 3,
  recentActivity: [
    { id: 1, action: '生成视频', target: '夏季促销系列', time: '2分钟前', type: 'success' as const },
    { id: 2, action: '上传脚本', target: '新品发布脚本v3', time: '15分钟前', type: 'info' as const },
    { id: 3, action: '批量任务', target: '门店推广100条', time: '1小时前', type: 'success' as const },
    { id: 4, action: '生成失败', target: '配音合成任务', time: '2小时前', type: 'error' as const },
  ],
}

export const recentProjects = [
  { id: 1, name: '夏季促销活动', status: 'completed' as const, thumbnail: '/template-ecommerce.jpg', createdAt: '2024-01-15', videoCount: 12 },
  { id: 2, name: '新菜品推广', status: 'processing' as const, thumbnail: '/template-restaurant.jpg', createdAt: '2024-01-14', videoCount: 5 },
  { id: 3, name: '房产项目介绍', status: 'completed' as const, thumbnail: '/template-realestate.jpg', createdAt: '2024-01-13', videoCount: 8 },
  { id: 4, name: '春节活动预热', status: 'draft' as const, thumbnail: '/bg-restaurant.jpg', createdAt: '2024-01-12', videoCount: 0 },
]

export const quickTasks = [
  { id: 1, label: '新建脚本', icon: 'FileText', to: '/script-studio' },
  { id: 2, label: '制作视频', icon: 'Video', to: '/video-creation' },
  { id: 3, label: '批量生成', icon: 'Layers', to: '/batch-jobs' },
  { id: 4, label: '上传素材', icon: 'Upload', to: '/assets' },
]

// Script templates
export interface ScriptTemplate {
  id: number
  name: string
  category: string
  description: string
  sampleText: string
  tags: string[]
}

export const scriptTemplates: ScriptTemplate[] = [
  { id: 1, name: '种草推荐型', category: '种草', description: '适合产品推荐和测评', sampleText: '亲测这款真的超好用！质地清爽不黏腻，用了两周效果肉眼可见...', tags: ['美妆', '日用'] },
  { id: 2, name: '获客引流型', category: '获客', description: '吸引用户关注和留资', sampleText: '限时福利！新用户注册立享50元优惠券，名额有限先到先得...', tags: ['促销', '拉新'] },
  { id: 3, name: '成交转化型', category: '成交', description: '促进下单和转化', sampleText: '最后3个名额！现在下单赠价值299元礼包，手慢无...', tags: ['秒杀', '限时'] },
  { id: 4, name: '知识科普型', category: '知识', description: '分享专业知识和技巧', sampleText: '你知道吗？每天8杯水的正确喝法是这样的...', tags: ['健康', '教育'] },
  { id: 5, name: '门店推广型', category: '本地生活', description: '适合餐饮门店推广', sampleText: '就在市中心！这家宝藏小店人均只要30块...', tags: ['餐饮', '探店'] },
  { id: 6, name: '房产介绍型', category: '房产', description: '房产项目介绍和带看', sampleText: '黄金地段精装交付，三室两厅南北通透，配套成熟...', tags: ['新房', '二手房'] },
  { id: 7, name: '课程推广型', category: '教育', description: '在线教育课程推广', sampleText: '零基础也能学会！名师一对一辅导，限时特价只要99...', tags: ['K12', '成人'] },
  { id: 8, name: '活动预告型', category: '活动', description: '线下活动和直播预告', sampleText: '本周六晚8点，直播间不见不散！超多福利等你来抢...', tags: ['直播', '活动'] },
]

// Digital avatars
export interface Avatar {
  id: number
  name: string
  gender: 'male' | 'female'
  style: 'professional' | 'casual'
  preview: string
  description: string
  tags: string[]
}

export const avatars: Avatar[] = [
  { id: 1, name: '小雅-商务', gender: 'female', style: 'professional', preview: '/avatar-female-professional.jpg', description: '专业干练，适合商务场景', tags: ['女性', '商务'] },
  { id: 2, name: '小杰-商务', gender: 'male', style: 'professional', preview: '/avatar-male-professional.jpg', description: '稳重自信，适合企业宣传', tags: ['男性', '商务'] },
  { id: 3, name: '小暖-休闲', gender: 'female', style: 'casual', preview: '/avatar-female-casual.jpg', description: '亲和温暖，适合种草分享', tags: ['女性', '休闲'] },
  { id: 4, name: '小晨-休闲', gender: 'male', style: 'casual', preview: '/avatar-male-casual.jpg', description: '阳光活力，适合年轻品牌', tags: ['男性', '休闲'] },
]

// Voice options
export interface VoiceOption {
  id: number
  name: string
  gender: 'male' | 'female'
  style: string
  sample: string
  language: string
}

export const voiceOptions: VoiceOption[] = [
  { id: 1, name: '女声-温柔', gender: 'female', style: '温柔', sample: '温柔甜美，适合美妆和生活方式', language: '中文' },
  { id: 2, name: '女声-活力', gender: 'female', style: '活力', sample: '充满能量，适合促销和种草', language: '中文' },
  { id: 3, name: '女声-专业', gender: 'female', style: '专业', sample: '沉稳大气，适合商务和知识', language: '中文' },
  { id: 4, name: '男声-磁性', gender: 'male', style: '磁性', sample: '低沉有磁性，适合高端产品', language: '中文' },
  { id: 5, name: '男声-阳光', gender: 'male', style: '阳光', sample: '年轻有朝气，适合运动和科技', language: '中文' },
  { id: 6, name: '男声-沉稳', gender: 'male', style: '沉稳', sample: '成熟稳重，适合财经和房产', language: '中文' },
]

// Video templates
export interface VideoTemplate {
  id: number
  name: string
  category: string
  thumbnail: string
  duration: string
  aspectRatio: string
  tags: string[]
}

export const videoTemplates: VideoTemplate[] = [
  { id: 1, name: '餐饮门店推广', category: '本地生活', thumbnail: '/template-restaurant.jpg', duration: '15s', aspectRatio: '9:16', tags: ['餐饮', '促销'] },
  { id: 2, name: '房产项目介绍', category: '销售获客', thumbnail: '/template-realestate.jpg', duration: '20s', aspectRatio: '9:16', tags: ['房产', '介绍'] },
  { id: 3, name: '电商商品种草', category: '电商运营', thumbnail: '/template-ecommerce.jpg', duration: '15s', aspectRatio: '9:16', tags: ['电商', '种草'] },
  { id: 4, name: '知识科普分享', category: '教育', thumbnail: '/bg-office.jpg', duration: '30s', aspectRatio: '9:16', tags: ['知识', '教育'] },
  { id: 5, name: '产品测评推荐', category: '电商运营', thumbnail: '/bg-abstract-tech.jpg', duration: '25s', aspectRatio: '9:16', tags: ['测评', '科技'] },
  { id: 6, name: '活动促销宣传', category: '通用', thumbnail: '/bg-nature.jpg', duration: '15s', aspectRatio: '9:16', tags: ['促销', '活动'] },
]

// Batch jobs
export interface BatchJob {
  id: number
  name: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  progress: number
  total: number
  completed: number
  failed: number
  createdAt: string
  estimatedEnd: string
}

export const batchJobs: BatchJob[] = [
  { id: 1, name: '春季促销100条', status: 'completed', progress: 100, total: 100, completed: 100, failed: 0, createdAt: '2024-01-15 09:00', estimatedEnd: '2024-01-15 10:00' },
  { id: 2, name: '门店推广50条', status: 'processing', progress: 64, total: 50, completed: 32, failed: 2, createdAt: '2024-01-15 14:00', estimatedEnd: '2024-01-15 15:30' },
  { id: 3, name: '新品发布30条', status: 'pending', progress: 0, total: 30, completed: 0, failed: 0, createdAt: '2024-01-15 16:00', estimatedEnd: '2024-01-15 17:00' },
  { id: 4, name: '节日活动80条', status: 'failed', progress: 45, total: 80, completed: 36, failed: 44, createdAt: '2024-01-14 10:00', estimatedEnd: '2024-01-14 12:00' },
]

// Asset library
export interface AssetItem {
  id: number
  name: string
  type: 'image' | 'video' | 'audio'
  thumbnail: string
  size: string
  uploadedAt: string
  tags: string[]
}

export const assetItems: AssetItem[] = [
  { id: 1, name: '餐厅背景.mp4', type: 'video', thumbnail: '/bg-restaurant.jpg', size: '24.5 MB', uploadedAt: '2024-01-15', tags: ['背景', '餐饮'] },
  { id: 2, name: '办公室背景.mp4', type: 'video', thumbnail: '/bg-office.jpg', size: '18.2 MB', uploadedAt: '2024-01-14', tags: ['背景', '商务'] },
  { id: 3, name: '自然背景.mp4', type: 'video', thumbnail: '/bg-nature.jpg', size: '32.1 MB', uploadedAt: '2024-01-13', tags: ['背景', '自然'] },
  { id: 4, name: '科技背景.mp4', type: 'video', thumbnail: '/bg-abstract-tech.jpg', size: '15.8 MB', uploadedAt: '2024-01-12', tags: ['背景', '科技'] },
  { id: 5, name: '代言人小雅.png', type: 'image', thumbnail: '/avatar-female-professional.jpg', size: '1.2 MB', uploadedAt: '2024-01-11', tags: ['头像', '女性'] },
  { id: 6, name: '代言人小杰.png', type: 'image', thumbnail: '/avatar-male-professional.jpg', size: '1.1 MB', uploadedAt: '2024-01-10', tags: ['头像', '男性'] },
]

// Stats for landing page
export const landingStats = [
  { value: 10000, suffix: '+', label: '已生成视频' },
  { value: 500, suffix: '+', label: '活跃商家' },
  { value: 50, suffix: '+', label: 'AI数字人' },
  { value: 3, suffix: 'min', label: '平均生成时间' },
]

// Testimonials
export const testimonials = [
  {
    id: 1,
    name: '张经理',
    role: '某餐饮连锁品牌运营',
    quote: '以前一天最多做5条视频，现在用AI口播一天能出100条，效率提升太明显了！',
    avatar: '/avatar-male-professional.jpg',
  },
  {
    id: 2,
    name: '李总监',
    role: '房产中介公司市场总监',
    quote: '数字人形象很专业，口型和声音同步效果超出预期，客户反馈很好。',
    avatar: '/avatar-female-professional.jpg',
  },
  {
    id: 3,
    name: '王运营',
    role: '电商公司内容运营',
    quote: '批量生成功能太实用了，Excel导入后直接出片，省了大量人力成本。',
    avatar: '/avatar-female-casual.jpg',
  },
]

// FAQ items
export const faqItems = [
  {
    question: '生成的视频可以商用吗？',
    answer: '可以。通过专业版和企业版生成的视频拥有完整商用授权，可用于抖音、小红书、视频号等平台的商业推广。',
  },
  {
    question: '数字人看起来真实吗？',
    answer: '我们的数字人基于先进的AI技术生成，口型与语音高度同步，动作自然流畅。支持多种形象和风格选择。',
  },
  {
    question: '批量生成支持什么格式的数据？',
    answer: '目前支持Excel (.xlsx) 和 CSV 格式。每行数据对应一条视频，系统会自动校验字段并提示错误。',
  },
  {
    question: '生成一条视频需要多长时间？',
    answer: '通常情况下，单条视频生成时间为2-5分钟。批量任务会并行处理，100条视频大约需要30-60分钟。',
  },
  {
    question: '可以克隆自己的声音和形象吗？',
    answer: '企业版支持声音克隆功能。照片数字人和专属数字人定制功能即将上线，敬请期待。',
  },
  {
    question: '视频生成失败怎么办？',
    answer: '系统会自动记录失败原因并支持一键重试。专业版及以上用户享有优先处理队列。',
  },
]

// Pricing plans
export const pricingPlans = [
  {
    id: 'starter',
    name: '体验版',
    priceMonthly: 0,
    priceYearly: 0,
    period: '永久免费',
    description: '适合个人用户体验',
    features: [
      '每天免费生成3条视频',
      '5个基础数字人',
      '3种配音音色',
      '基础视频模板',
      '720P视频导出',
    ],
    cta: '免费开始',
    popular: false,
  },
  {
    id: 'pro',
    name: '专业版',
    priceMonthly: 299,
    priceYearly: 239,
    period: '月',
    description: '适合内容创作者和小团队',
    features: [
      '每月100条视频',
      '20+数字人任选',
      '15种配音音色',
      '全部视频模板',
      '1080P高清导出',
      '字幕样式自定义',
      'Excel批量生成',
      '优先处理队列',
    ],
    cta: '立即订阅',
    popular: true,
  },
  {
    id: 'business',
    name: '企业版',
    priceMonthly: 999,
    priceYearly: 799,
    period: '月',
    description: '适合企业级用户',
    features: [
      '每月500条视频',
      '全部数字人 + 优先新增',
      '全部配音音色',
      '自定义视频模板',
      '1080P高清导出',
      '声音克隆功能',
      '团队协作（5人）',
      'API接口接入',
      '专属客户成功经理',
    ],
    cta: '联系销售',
    popular: false,
  },
]

// Workflow steps
export const workflowSteps = [
  { number: 1, title: '输入信息', description: '商品、门店、活动或Excel数据' },
  { number: 2, title: 'AI写脚本', description: '自动生成多版本口播文案' },
  { number: 3, title: '选择配置', description: '数字人、声音、模板、BGM' },
  { number: 4, title: '一键生成', description: 'AI自动合成完整视频' },
  { number: 5, title: '下载发布', description: 'MP4下载，直接发布到平台' },
]
