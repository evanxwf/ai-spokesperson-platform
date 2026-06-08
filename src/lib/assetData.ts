// Asset Library — extended mock data and types

export type AssetCategory = '全部' | '背景' | '商品图' | '头像' | 'BGM' | '贴纸' | '视频'
export type AssetType = 'image' | 'video' | 'audio'
export type ViewMode = 'grid' | 'list'
export type SortOption = '最新上传' | '最旧上传' | '名称A-Z' | '名称Z-A' | '文件大小'

export interface Asset {
  id: number
  name: string
  type: AssetType
  category: AssetCategory
  thumbnail: string
  size: string
  sizeBytes: number
  uploadedAt: string
  dimensions?: string
  duration?: string
  usageCount: number
  tags: string[]
}

export interface UploadFile {
  id: string
  name: string
  size: string
  progress: number
  status: 'uploading' | 'completed' | 'failed'
  category: AssetCategory
}

const now = new Date()
const dayAgo = new Date(now); dayAgo.setDate(now.getDate() - 1)
const twoDaysAgo = new Date(now); twoDaysAgo.setDate(now.getDate() - 2)
const threeDaysAgo = new Date(now); threeDaysAgo.setDate(now.getDate() - 3)
const fiveDaysAgo = new Date(now); fiveDaysAgo.setDate(now.getDate() - 5)
const weekAgo = new Date(now); weekAgo.setDate(now.getDate() - 7)
const twoWeeksAgo = new Date(now); twoWeeksAgo.setDate(now.getDate() - 14)

export const assets: Asset[] = [
  {
    id: 1,
    name: 'bg-restaurant.jpg',
    type: 'image',
    category: '背景',
    thumbnail: '/assets/bg-restaurant.jpg',
    size: '3.2 MB',
    sizeBytes: 3358720,
    uploadedAt: dayAgo.toISOString().slice(0, 10),
    dimensions: '1080 x 1920',
    usageCount: 12,
    tags: ['餐厅', '暖色', '竖屏'],
  },
  {
    id: 2,
    name: 'bg-office.jpg',
    type: 'image',
    category: '背景',
    thumbnail: '/assets/bg-office.jpg',
    size: '2.8 MB',
    sizeBytes: 2936016,
    uploadedAt: twoDaysAgo.toISOString().slice(0, 10),
    dimensions: '1080 x 1920',
    usageCount: 8,
    tags: ['办公室', '商务', '竖屏'],
  },
  {
    id: 3,
    name: 'bg-nature.jpg',
    type: 'image',
    category: '背景',
    thumbnail: '/assets/bg-nature.jpg',
    size: '4.1 MB',
    sizeBytes: 4299161,
    uploadedAt: threeDaysAgo.toISOString().slice(0, 10),
    dimensions: '1080 x 1920',
    usageCount: 5,
    tags: ['自然', '风景', '竖屏'],
  },
  {
    id: 4,
    name: 'bg-abstract-tech.jpg',
    type: 'image',
    category: '背景',
    thumbnail: '/assets/bg-abstract-tech.jpg',
    size: '1.9 MB',
    sizeBytes: 1992294,
    uploadedAt: fiveDaysAgo.toISOString().slice(0, 10),
    dimensions: '1080 x 1920',
    usageCount: 15,
    tags: ['科技', '抽象', '竖屏'],
  },
  {
    id: 5,
    name: 'product-coffee.jpg',
    type: 'image',
    category: '商品图',
    thumbnail: '/assets/bg-restaurant.jpg',
    size: '1.5 MB',
    sizeBytes: 1572864,
    uploadedAt: dayAgo.toISOString().slice(0, 10),
    dimensions: '800 x 800',
    usageCount: 7,
    tags: ['咖啡', '产品'],
  },
  {
    id: 6,
    name: 'product-phone.jpg',
    type: 'image',
    category: '商品图',
    thumbnail: '/assets/bg-abstract-tech.jpg',
    size: '2.1 MB',
    sizeBytes: 2202009,
    uploadedAt: twoDaysAgo.toISOString().slice(0, 10),
    dimensions: '800 x 800',
    usageCount: 4,
    tags: ['手机', '产品'],
  },
  {
    id: 7,
    name: 'sticker-sale.png',
    type: 'image',
    category: '贴纸',
    thumbnail: '/assets/bg-abstract-tech.jpg',
    size: '0.3 MB',
    sizeBytes: 314572,
    uploadedAt: threeDaysAgo.toISOString().slice(0, 10),
    dimensions: '300 x 300',
    usageCount: 23,
    tags: ['促销', '标签'],
  },
  {
    id: 8,
    name: 'sticker-hot.png',
    type: 'image',
    category: '贴纸',
    thumbnail: '/assets/bg-restaurant.jpg',
    size: '0.2 MB',
    sizeBytes: 209715,
    uploadedAt: fiveDaysAgo.toISOString().slice(0, 10),
    dimensions: '300 x 300',
    usageCount: 18,
    tags: ['热门', '标签'],
  },
  {
    id: 9,
    name: 'bgm-happy.mp3',
    type: 'audio',
    category: 'BGM',
    thumbnail: '',
    size: '5.6 MB',
    sizeBytes: 5872025,
    uploadedAt: weekAgo.toISOString().slice(0, 10),
    duration: '2:30',
    usageCount: 9,
    tags: ['轻快', '欢乐'],
  },
  {
    id: 10,
    name: 'bgm-calm.mp3',
    type: 'audio',
    category: 'BGM',
    thumbnail: '',
    size: '4.8 MB',
    sizeBytes: 5033164,
    uploadedAt: twoWeeksAgo.toISOString().slice(0, 10),
    duration: '3:15',
    usageCount: 6,
    tags: ['舒缓', '平静'],
  },
  {
    id: 11,
    name: 'avatar-female-professional.png',
    type: 'image',
    category: '头像',
    thumbnail: '/assets/avatar-female-professional.jpg',
    size: '1.2 MB',
    sizeBytes: 1258291,
    uploadedAt: dayAgo.toISOString().slice(0, 10),
    dimensions: '512 x 512',
    usageCount: 31,
    tags: ['女性', '商务'],
  },
  {
    id: 12,
    name: 'avatar-male-professional.png',
    type: 'image',
    category: '头像',
    thumbnail: '/assets/avatar-male-professional.jpg',
    size: '1.1 MB',
    sizeBytes: 1153433,
    uploadedAt: twoDaysAgo.toISOString().slice(0, 10),
    dimensions: '512 x 512',
    usageCount: 28,
    tags: ['男性', '商务'],
  },
  {
    id: 13,
    name: 'avatar-female-casual.png',
    type: 'image',
    category: '头像',
    thumbnail: '/assets/avatar-female-casual.jpg',
    size: '1.0 MB',
    sizeBytes: 1048576,
    uploadedAt: threeDaysAgo.toISOString().slice(0, 10),
    dimensions: '512 x 512',
    usageCount: 19,
    tags: ['女性', '休闲'],
  },
  {
    id: 14,
    name: 'avatar-male-casual.png',
    type: 'image',
    category: '头像',
    thumbnail: '/assets/avatar-male-casual.jpg',
    size: '1.1 MB',
    sizeBytes: 1153433,
    uploadedAt: fiveDaysAgo.toISOString().slice(0, 10),
    dimensions: '512 x 512',
    usageCount: 14,
    tags: ['男性', '休闲'],
  },
  {
    id: 15,
    name: 'promo-video-1.mp4',
    type: 'video',
    category: '视频',
    thumbnail: '/assets/template-restaurant.jpg',
    size: '18.5 MB',
    sizeBytes: 19398656,
    uploadedAt: dayAgo.toISOString().slice(0, 10),
    dimensions: '1080 x 1920',
    duration: '0:15',
    usageCount: 42,
    tags: ['促销', '餐厅'],
  },
  {
    id: 16,
    name: 'promo-video-2.mp4',
    type: 'video',
    category: '视频',
    thumbnail: '/assets/template-ecommerce.jpg',
    size: '22.1 MB',
    sizeBytes: 23173632,
    uploadedAt: twoDaysAgo.toISOString().slice(0, 10),
    dimensions: '1080 x 1920',
    duration: '0:20',
    usageCount: 35,
    tags: ['电商', '种草'],
  },
]

export const categoryLabels: Record<AssetCategory, { color: string; bg: string }> = {
  '全部': { color: 'text-neutral-700', bg: 'bg-neutral-100' },
  '背景': { color: 'text-primary-600', bg: 'bg-primary-100' },
  '商品图': { color: 'text-accent-cyan', bg: 'bg-cyan-50' },
  '头像': { color: 'text-accent-purple', bg: 'bg-purple-50' },
  'BGM': { color: 'text-accent-pink', bg: 'bg-pink-50' },
  '贴纸': { color: 'text-accent-orange', bg: 'bg-orange-50' },
  '视频': { color: 'text-success', bg: 'bg-emerald-50' },
}

export const categoryOrder: AssetCategory[] = ['全部', '背景', '商品图', '头像', 'BGM', '贴纸', '视频']

export const storageUsed = 1.2 // GB
export const storageTotal = 5 // GB
export const storagePercent = Math.round((storageUsed / storageTotal) * 100)
