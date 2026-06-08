// Batch job types and mock data for the Batch Generation page

import type { BatchJob } from './mockData'

export interface BatchTask {
  id: number
  rowIndex: number
  name: string
  description: string
  status: 'queued' | 'processing' | 'completed' | 'failed'
  progress: number
  duration: string | null
  createdAt: string
  completedAt: string | null
  errorMessage?: string
}

export interface BatchJobDetail extends BatchJob {
  tasks: BatchTask[]
  config: {
    avatarId: number
    voiceId: number
    templateId: number
    scriptStyle: string
    speed: number
    background: string
    bgm: string
  }
}

export interface ParsedRow {
  rowIndex: number
  商品名称: string
  商品描述: string
  商品图片: string
  促销信息: string
  门店地址: string
  联系方式: string
  _valid: boolean
  _missingFields: string[]
}

export interface FieldMapping {
  videoField: string
  required: boolean
  selectedColumn: string
}

// Mock batch tasks for job #2 (processing)
const job2Tasks: BatchTask[] = [
  { id: 1, rowIndex: 1, name: '老王火锅双人套餐', description: '秘制牛油锅底，招牌毛肚', status: 'completed', progress: 100, duration: '2m30s', createdAt: '14:00', completedAt: '14:03' },
  { id: 2, rowIndex: 2, name: '精品毛肚单人餐', description: '新鲜毛肚七上八下', status: 'completed', progress: 100, duration: '2m15s', createdAt: '14:03', completedAt: '14:05' },
  { id: 3, rowIndex: 3, name: '招牌鸭血粉丝', description: '鸭血嫩滑，粉丝Q弹', status: 'processing', progress: 65, duration: '1m30s', createdAt: '14:05', completedAt: null },
  { id: 4, rowIndex: 4, name: '麻辣香锅大份', description: '十种配菜任选', status: 'failed', progress: 0, duration: null, createdAt: '14:05', completedAt: null, errorMessage: '配音合成超时' },
  { id: 5, rowIndex: 5, name: '酸辣粉套餐', description: '正宗重庆口味', status: 'queued', progress: 0, duration: null, createdAt: '14:06', completedAt: null },
  { id: 6, rowIndex: 6, name: '酸菜鱼双人餐', description: '无刺鲈鱼，酸爽开胃', status: 'queued', progress: 0, duration: null, createdAt: '14:06', completedAt: null },
  { id: 7, rowIndex: 7, name: '小龙虾三斤装', description: '麻辣鲜香，配啤酒绝佳', status: 'queued', progress: 0, duration: null, createdAt: '14:06', completedAt: null },
  { id: 8, rowIndex: 8, name: '烤鱼套餐', description: '外焦里嫩，配菜丰富', status: 'queued', progress: 0, duration: null, createdAt: '14:06', completedAt: null },
]

// Mock batch tasks for job #1 (completed)
const job1Tasks: BatchTask[] = Array.from({ length: 6 }, (_, i) => ({
  id: i + 1,
  rowIndex: i + 1,
  name: ['奶茶店夏季新品', '咖啡拿铁特调', '鲜榨果汁系列', '奶盖茶全家福', '冰沙饮品套餐', '限定特饮组合'][i],
  description: ['清凉解暑', '醇香浓郁', '维C满满', '层次丰富', '冰爽一夏', '限时供应'][i],
  status: 'completed' as const,
  progress: 100,
  duration: ['2m10s', '1m55s', '2m05s', '2m20s', '1m50s', '2m00s'][i],
  createdAt: `09:${String(i * 5).padStart(2, '0')}`,
  completedAt: `09:${String(i * 5 + 3).padStart(2, '0')}`,
}))

// Mock batch tasks for job #4 (failed)
const job4Tasks: BatchTask[] = Array.from({ length: 6 }, (_, i) => {
  const statuses: 'completed' | 'failed' = i < 3 ? 'completed' : 'failed'
  return {
    id: i + 1,
    rowIndex: i + 1,
    name: ['保险产品A款', '保险产品B款', '保险产品C款', '保险产品D款', '保险产品E款', '保险产品F款'][i],
    description: ['保障全面', '价格优惠', '理赔快速', '适合家庭', '老年专享', '少儿首选'][i],
    status: statuses,
    progress: statuses === 'completed' ? 100 : 0,
    duration: statuses === 'completed' ? `${2 + i}m00s` : null,
    createdAt: `10:${String(i * 3).padStart(2, '0')}`,
    completedAt: statuses === 'completed' ? `10:${String(i * 3 + 2).padStart(2, '0')}` : null,
    errorMessage: statuses === 'failed' ? '视频渲染失败' : undefined,
  }
})

export const batchJobDetails: BatchJobDetail[] = [
  {
    ...{ id: 1, name: '春季促销100条', status: 'completed' as const, progress: 100, total: 100, completed: 100, failed: 0, createdAt: '2024-01-15 09:00', estimatedEnd: '2024-01-15 10:00' },
    tasks: job1Tasks,
    config: { avatarId: 1, voiceId: 1, templateId: 1, scriptStyle: '种草推荐型', speed: 1.0, background: '使用商品图片', bgm: '轻快活泼' },
  },
  {
    ...{ id: 2, name: '门店推广50条', status: 'processing' as const, progress: 64, total: 50, completed: 32, failed: 2, createdAt: '2024-01-15 14:00', estimatedEnd: '2024-01-15 15:30' },
    tasks: job2Tasks,
    config: { avatarId: 3, voiceId: 2, templateId: 2, scriptStyle: '门店推广型', speed: 1.2, background: '使用商品图片', bgm: '轻快活泼' },
  },
  {
    ...{ id: 3, name: '新品发布30条', status: 'pending' as const, progress: 0, total: 30, completed: 0, failed: 0, createdAt: '2024-01-15 16:00', estimatedEnd: '2024-01-15 17:00' },
    tasks: [],
    config: { avatarId: 2, voiceId: 4, templateId: 3, scriptStyle: '获客引流型', speed: 1.0, background: '选择通用背景', bgm: '科技感' },
  },
  {
    ...{ id: 4, name: '节日活动80条', status: 'failed' as const, progress: 45, total: 80, completed: 36, failed: 44, createdAt: '2024-01-14 10:00', estimatedEnd: '2024-01-14 12:00' },
    tasks: job4Tasks,
    config: { avatarId: 4, voiceId: 5, templateId: 4, scriptStyle: '成交转化型', speed: 1.0, background: '上传自定义', bgm: '紧张激烈' },
  },
]

// Mock parsed Excel data
export const mockParsedData: ParsedRow[] = [
  { rowIndex: 1, 商品名称: '老王火锅双人套餐', 商品描述: '秘制牛油锅底，招牌毛肚', 商品图片: 'https://example.com/img1.jpg', 促销信息: '原价198，现价128', 门店地址: '朝阳区三里屯', 联系方式: '138-0000-0001', _valid: true, _missingFields: [] },
  { rowIndex: 2, 商品名称: '精品毛肚单人餐', 商品描述: '新鲜毛肚七上八下', 商品图片: 'https://example.com/img2.jpg', 促销信息: '限时8折', 门店地址: '海淀区中关村', 联系方式: '138-0000-0002', _valid: true, _missingFields: [] },
  { rowIndex: 3, 商品名称: '招牌鸭血粉丝', 商品描述: '鸭血嫩滑，粉丝Q弹', 商品图片: '', 促销信息: '买一送一', 门店地址: '东城区王府井', 联系方式: '138-0000-0003', _valid: true, _missingFields: [] },
  { rowIndex: 4, 商品名称: '麻辣香锅大份', 商品描述: '十种配菜任选', 商品图片: 'https://example.com/img4.jpg', 促销信息: '满100减30', 门店地址: '', 联系方式: '138-0000-0004', _valid: false, _missingFields: ['门店地址'] },
  { rowIndex: 5, 商品名称: '', 商品描述: '正宗重庆口味', 商品图片: 'https://example.com/img5.jpg', 促销信息: '套餐价59', 门店地址: '西城区西单', 联系方式: '138-0000-0005', _valid: false, _missingFields: ['商品名称'] },
]

// Excel column headers
export const excelColumns = ['商品名', '描述', '价格', '地址', '电话', '图片链接', '促销']

// Video field definitions
export const videoFields = [
  { field: '商品名称', required: true },
  { field: '商品描述', required: true },
  { field: '商品图片', required: false },
  { field: '促销信息', required: false },
  { field: '门店地址', required: false },
  { field: '联系方式', required: false },
]

// Script style options
export const scriptStyles = [
  '种草推荐型',
  '获客引流型',
  '成交转化型',
  '知识科普型',
  '门店推广型',
  '房产介绍型',
  '课程推广型',
  '活动预告型',
]

// Speed options
export const speedOptions = [
  { label: '0.8x', value: 0.8 },
  { label: '1.0x', value: 1.0 },
  { label: '1.2x', value: 1.2 },
  { label: '1.5x', value: 1.5 },
]

// Background options
export const backgroundOptions = [
  '使用商品图片',
  '选择通用背景',
  '上传自定义',
]

// BGM options
export const bgmOptions = [
  '轻快活泼',
  '科技感',
  '紧张激烈',
  '温馨舒缓',
  '无背景音乐',
]

// Status filter options
export const statusFilters = [
  { key: 'all', label: '全部' },
  { key: 'processing', label: '进行中' },
  { key: 'completed', label: '已完成' },
  { key: 'failed', label: '失败' },
] as const

export type StatusFilterKey = typeof statusFilters[number]['key']
