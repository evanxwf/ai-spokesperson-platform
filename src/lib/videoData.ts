// Video Creation Wizard — additional mock data

export interface SavedScript {
  id: number
  title: string
  content: string
  createdAt: string
  style: string
}

export const savedScripts: SavedScript[] = [
  {
    id: 1,
    title: '春季新品发布',
    content: '春季新款上市啦！本次我们带来了三款全新配色，每一款都经过精心设计，满足你的不同需求...',
    createdAt: '2024-01-15',
    style: '种草',
  },
  {
    id: 2,
    title: '门店促销宣传',
    content: '限时特惠！全场商品5折起，还有更多惊喜等着你。快来门店选购吧，活动时间有限...',
    createdAt: '2024-01-14',
    style: '促销',
  },
  {
    id: 3,
    title: '房产项目介绍',
    content: '黄金地段，精装交付。三室两厅南北通透，周边配套齐全，名校环绕，交通便利...',
    createdAt: '2024-01-13',
    style: '获客',
  },
]

export interface VoicePreset {
  id: number
  name: string
  gender: string
  description: string
  style: string
}

export const voicePresets: VoicePreset[] = [
  { id: 1, name: '女声-温柔', gender: '女', description: '温柔甜美，适合美妆和生活方式', style: '温柔' },
  { id: 2, name: '女声-活力', gender: '女', description: '充满能量，适合促销和种草', style: '热情' },
  { id: 3, name: '女声-专业', gender: '女', description: '沉稳大气，适合商务和知识', style: '平稳' },
  { id: 4, name: '男声-磁性', gender: '男', description: '低沉有磁性，适合高端产品', style: '平稳' },
  { id: 5, name: '男声-阳光', gender: '男', description: '年轻有朝气，适合运动和科技', style: '热情' },
  { id: 6, name: '男声-沉稳', gender: '男', description: '成熟稳重，适合财经和房产', style: '严肃' },
]

export interface EmotionStyle {
  value: string
  label: string
}

export const emotionStyles: EmotionStyle[] = [
  { value: '平稳', label: '平稳' },
  { value: '热情', label: '热情' },
  { value: '温柔', label: '温柔' },
  { value: '严肃', label: '严肃' },
]

export interface BgmOption {
  id: number
  name: string
  duration: string
  category: string
}

export const bgmOptions: BgmOption[] = [
  { id: 1, name: '轻快活泼', duration: '00:30', category: '通用' },
  { id: 2, name: '商务大气', duration: '00:45', category: '商务' },
  { id: 3, name: '温馨舒缓', duration: '00:35', category: '亲和' },
  { id: 4, name: '紧张刺激', duration: '00:25', category: '促销' },
  { id: 5, name: '无背景音乐', duration: '', category: '' },
]

export interface BackgroundOption {
  id: number
  name: string
  src: string
  type: 'image' | 'video'
}

export const backgroundOptions: BackgroundOption[] = [
  { id: 1, name: '餐厅暖色', src: '/bg-restaurant.jpg', type: 'image' },
  { id: 2, name: '办公室', src: '/bg-office.jpg', type: 'image' },
  { id: 3, name: '自然风光', src: '/bg-nature.jpg', type: 'image' },
  { id: 4, name: '科技抽象', src: '/bg-abstract-tech.jpg', type: 'image' },
]

export const presetColors = [
  '#3D3A5C', '#5B5590', '#7B74A8', '#9B8EC4',
  '#7CB8F5', '#9B8EC4', '#F0A0B0', '#10b981',
  '#f59e0b', '#ef4444', '#06b6d4', '#f1f5f9',
]

export interface StickerOption {
  id: number
  name: string
  icon: string
}

export const stickerOptions: StickerOption[] = [
  { id: 1, name: '热卖标签', icon: 'flame' },
  { id: 2, name: '新品标签', icon: 'star' },
  { id: 3, name: '限时标签', icon: 'clock' },
  { id: 4, name: '推荐标签', icon: 'thumbs-up' },
]

export interface WizardState {
  // Step 1: Script
  scriptSource: 'saved' | 'ai' | 'manual'
  scriptTitle: string
  scriptContent: string
  selectedScriptId: string | null

  // Step 2: Avatar
  selectedAvatarId: string | null
  selectedAvatarName: string
  selectedAvatarPreviewUrl: string
  selectedAvatarProvider: string
  selectedAvatarProviderAvatarId: string

  // Step 3: Voice
  selectedVoiceId: string | null
  selectedVoiceName: string
  selectedVoiceProvider: string
  voiceSpeed: number
  voicePitch: number
  emotionStyle: string
  pauseAtPunctuation: boolean
  pauseAtParagraph: boolean

  // Step 4: Template & Background
  selectedTemplateId: string | null
  selectedTemplateName: string
  templateTitle: string
  templateSubtitle: string
  templatePrimaryColor: string
  backgroundTab: 'image' | 'video' | 'color'
  selectedBackgroundId: string | null
  selectedBackgroundUrl: string
  selectedBackgroundName: string
  selectedColor: string
  selectedBgmId: string | null
  selectedBgmUrl: string
  selectedBgmName: string
  stickersEnabled: number[]

  // Step 5: Generation
  generationStatus: 'idle' | 'generating' | 'completed' | 'failed'
  overallProgress: number
  currentStepProgress: number
  currentStepIndex: number
}

export const initialWizardState: WizardState = {
  scriptSource: 'manual',
  scriptTitle: '',
  scriptContent: '',
  selectedScriptId: null,

  selectedAvatarId: null,
  selectedAvatarName: '',
  selectedAvatarPreviewUrl: '',
  selectedAvatarProvider: '',
  selectedAvatarProviderAvatarId: '',

  selectedVoiceId: null,
  selectedVoiceName: '',
  selectedVoiceProvider: '',
  voiceSpeed: 1.0,
  voicePitch: 0,
  emotionStyle: '平稳',
  pauseAtPunctuation: true,
  pauseAtParagraph: false,

  selectedTemplateId: null,
  selectedTemplateName: '',
  templateTitle: '',
  templateSubtitle: '',
  templatePrimaryColor: '#FF6B35',
  backgroundTab: 'image',
  selectedBackgroundId: null,
  selectedBackgroundUrl: '',
  selectedBackgroundName: '',
  selectedColor: '#3D3A5C',
  selectedBgmId: null,
  selectedBgmUrl: '',
  selectedBgmName: '',
  stickersEnabled: [],

  generationStatus: 'idle',
  overallProgress: 0,
  currentStepProgress: 0,
  currentStepIndex: 0,
}

export const generationSteps = [
  { id: 1, name: '准备脚本', status: 'pending' as const, icon: 'file-text' },
  { id: 2, name: '合成配音', status: 'pending' as const, icon: 'volume-2' },
  { id: 3, name: '生成数字人口播', status: 'pending' as const, icon: 'user' },
  { id: 4, name: '生成字幕', status: 'pending' as const, icon: 'type' },
  { id: 5, name: '合成视频', status: 'pending' as const, icon: 'video' },
]
