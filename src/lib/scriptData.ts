// Mock data for AI script generation

export interface GeneratedScript {
  id: string
  version: string
  style: string
  title: string
  content: string
  highlightedPhrases: string[]
  duration: string
  wordCount: number
}

export interface GeneratedTitle {
  id: number
  text: string
  selected?: boolean
}

export interface CoverText {
  id: number
  text: string
}

export interface HashtagGroup {
  category: string
  tags: string[]
}

export interface ScriptTemplate {
  id: number
  name: string
  category: string
  icon: string
  usageCount: string
  description: string
  defaults: {
    industry: string
    style: string
    productInfo: string
  }
}

export const industries = [
  '餐饮美食', '房产销售', '电商零售', '教育培训',
  '美容美发', '汽车服务', '医疗健康', '旅游酒店',
  '法律服务', '金融服务', '家居装修', '其他',
]

export const scriptStyles = [
  {
    id: 'grass',
    name: '种草型',
    subtitle: '推荐好物，引发兴趣',
    icon: 'sprout',
    color: '#10b981',
  },
  {
    id: 'acquire',
    name: '获客型',
    subtitle: '吸引线索，引导咨询',
    icon: 'target',
    color: '#7CB8F5',
  },
  {
    id: 'convert',
    name: '成交型',
    subtitle: '促销转化，推动购买',
    icon: 'banknote',
    color: '#f59e0b',
  },
  {
    id: 'knowledge',
    name: '知识型',
    subtitle: '分享干货，建立信任',
    icon: 'book-open',
    color: '#9B8EC4',
  },
  {
    id: 'franchise',
    name: '招商型',
    subtitle: '展示实力，招募加盟',
    icon: 'handshake',
    color: '#F0A0B0',
  },
]

export const durationOptions = ['15秒', '30秒', '45秒', '60秒']

export const toneOptions = [
  { value: 'professional', label: '专业正式' },
  { value: 'friendly', label: '亲切随和' },
  { value: 'humorous', label: '幽默风趣' },
  { value: 'urgent', label: '紧迫感' },
]

// Mock generated scripts
export const mockGeneratedScripts: GeneratedScript[] = [
  {
    id: '1',
    version: '版本 A',
    style: '种草型',
    title: '亲测！这家火锅店真的绝了',
    content: `姐妹们，今天必须给你们安利一家宝藏火锅店！\n\n就在三里屯附近，店名叫「老王火锅」。一进门就被那股浓郁的牛油香味征服了。\n\n他们家的招牌毛肚，七上八下之后脆嫩弹牙，配上秘制香油碟，一口入魂！\n\n双人套餐原价198，现在只要128，人均才60多，性价比真的太高了。\n\n赶紧带上你的饭搭子来打卡吧！`,
    highlightedPhrases: ['宝藏火锅店', '一口入魂', '人均才60多'],
    duration: '约30秒',
    wordCount: 142,
  },
  {
    id: '2',
    version: '版本 B',
    style: '获客型',
    title: '三里屯附近竟藏着这样的火锅店',
    content: `你绝对想不到，在三里屯黄金地段，居然有一家性价比这么高的火锅店！\n\n「老王火锅」，秘制牛油锅底，香味醇厚不上火。\n\n招牌毛肚每天限量供应，新鲜程度肉眼可见。\n\n现在双人套餐特惠价只要128，比平时便宜70块！\n\n想知道具体地址和优惠信息？评论区告诉我，我私信发你！`,
    highlightedPhrases: ['性价比这么高', '限量供应', '评论区告诉我'],
    duration: '约30秒',
    wordCount: 138,
  },
  {
    id: '3',
    version: '版本 C',
    style: '成交型',
    title: '最后3天！老王火锅双人套餐限时特惠',
    content: `最后3天！老王火锅春季特惠活动倒计时！\n\n原价198元的豪华双人套餐，现在立减70，只要128！\n\n套餐包含：秘制牛油锅底、招牌毛肚、嫩牛肉、鸭血、时蔬拼盘，还有免费饮料。\n\n每天仅限50桌，名额真的不多了。\n\n点击下方链接直接购买，手慢无！`,
    highlightedPhrases: ['最后3天', '只要128', '手慢无'],
    duration: '约30秒',
    wordCount: 135,
  },
]

export const mockGeneratedTitles: GeneratedTitle[] = [
  { id: 1, text: '亲测！这家火锅店真的绝了🔥', selected: true },
  { id: 2, text: '三里屯附近竟藏着这样的宝藏店🍲', selected: false },
  { id: 3, text: '人均60吃撑！老王火锅太值了💰', selected: false },
  { id: 4, text: '限时特惠！双人套餐只要128⚡', selected: false },
]

export const mockCoverTexts: CoverText[] = [
  { id: 1, text: '人均60\n吃撑扶墙出' },
  { id: 2, text: '秘制牛油锅底\n一口入魂' },
  { id: 3, text: '双人套餐\n立减70元' },
]

export const mockHashtagGroups: HashtagGroup[] = [
  {
    category: '热门标签',
    tags: ['#美食探店', '#火锅推荐', '#三里屯美食', '#北京必吃'],
  },
  {
    category: '行业标签',
    tags: ['#餐饮创业', '#火锅店', '#美食推荐', '#吃货必备'],
  },
  {
    category: '地域标签',
    tags: ['#北京美食', '#朝阳美食', '#三里屯'],
  },
]

export const scriptTemplates: ScriptTemplate[] = [
  {
    id: 1,
    name: '餐饮团购种草脚本',
    category: '餐饮',
    icon: 'utensils',
    usageCount: '2.3k',
    description: '适合餐饮门店的团购套餐推广，突出性价比和菜品特色',
    defaults: {
      industry: '餐饮美食',
      style: 'grass',
      productInfo: '店名：\n特色菜品：\n团购活动：\n地址：',
    },
  },
  {
    id: 2,
    name: '房产项目介绍脚本',
    category: '房产',
    icon: 'home',
    usageCount: '1.8k',
    description: '房产项目介绍和带看引导，突出地段和配套优势',
    defaults: {
      industry: '房产销售',
      style: 'acquire',
      productInfo: '项目名称：\n户型面积：\n周边配套：\n价格区间：',
    },
  },
  {
    id: 3,
    name: '电商商品开箱脚本',
    category: '电商',
    icon: 'package',
    usageCount: '3.5k',
    description: '电商商品种草和开箱测评，突出产品卖点和使用体验',
    defaults: {
      industry: '电商零售',
      style: 'grass',
      productInfo: '商品名称：\n核心卖点：\n使用场景：\n促销价格：',
    },
  },
  {
    id: 4,
    name: '教育培训招生脚本',
    category: '教育',
    icon: 'graduation-cap',
    usageCount: '1.2k',
    description: '教育培训课程推广，突出师资力量和学习效果',
    defaults: {
      industry: '教育培训',
      style: 'convert',
      productInfo: '课程名称：\n适合人群：\n课程亮点：\n优惠活动：',
    },
  },
  {
    id: 5,
    name: '美容护肤种草脚本',
    category: '美容',
    icon: 'sparkles',
    usageCount: '2.1k',
    description: '美容护肤产品推荐，突出效果和使用感受',
    defaults: {
      industry: '美容美发',
      style: 'grass',
      productInfo: '产品名称：\n核心功效：\n适用肤质：\n优惠价格：',
    },
  },
  {
    id: 6,
    name: '汽车服务获客脚本',
    category: '汽车',
    icon: 'car',
    usageCount: '890',
    description: '汽车服务门店引流，突出专业性和优惠力度',
    defaults: {
      industry: '汽车服务',
      style: 'acquire',
      productInfo: '服务项目：\n服务优势：\n优惠活动：\n门店地址：',
    },
  },
  {
    id: 7,
    name: '旅游酒店推广脚本',
    category: '旅游',
    icon: 'plane',
    usageCount: '1.5k',
    description: '旅游酒店推广，突出环境特色和性价比',
    defaults: {
      industry: '旅游酒店',
      style: 'knowledge',
      productInfo: '酒店名称：\n房型特色：\n周边景点：\n优惠价格：',
    },
  },
  {
    id: 8,
    name: '法律咨询服务脚本',
    category: '法律',
    icon: 'scale',
    usageCount: '650',
    description: '法律咨询服务获客，突出专业背景和成功案例',
    defaults: {
      industry: '法律服务',
      style: 'acquire',
      productInfo: '律所名称：\n擅长领域：\n服务优势：\n咨询方式：',
    },
  },
]
