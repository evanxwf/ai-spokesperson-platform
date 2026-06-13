// Types for link extraction feature

export interface ExtractedContent {
    id: string;
    source_url: string;
    source_platform: string;
    video_info: {
        title: string;
        description: string;
        hashtags: string[];
        duration: number;
        cover_url: string;
    };
    voiceover_text: string;
    subtitle_text: string;
    extracted_at: string;
}

export type RewriteMode = 'style_switch' | 'dedup' | 'expand' | 'extract_sell';

export interface RewriteModeOption {
    mode: RewriteMode;
    label: string;
    description: string;
    requiresStyle: boolean;
}

export const rewriteModeOptions: RewriteModeOption[] = [
    { mode: 'style_switch', label: '换风格重写', description: '保留核心信息，切换语调结构', requiresStyle: true },
    { mode: 'dedup', label: '去重改写', description: '保留原意，变换表达方式', requiresStyle: false },
    { mode: 'expand', label: '自由扩写', description: '提取核心主题，自由创作新脚本', requiresStyle: false },
    { mode: 'extract_sell', label: '提取卖点', description: '结构化提取卖点后生成脚本', requiresStyle: true },
];

export interface RewriteRequest {
    source_text: string;
    mode: RewriteMode;
    target_style?: string;
    industry?: string;
    version_count?: number;
}

export interface RewriteResult {
    id: string;
    scripts: RewriteScript[];
    titles: string[];
    cover_text: string;
    hashtags: string[];
    cost: number;
    latency_ms: number;
}

export interface RewriteScript {
    version: string;
    title: string;
    hook: string;
    body: string;
    cta: string;
    word_count: number;
    keywords_highlight: string[];
}

// Mock extracted content for development / demo
export const mockExtractedContent: ExtractedContent = {
    id: 'ext_mock_001',
    source_url: 'https://v.douyin.com/example123/',
    source_platform: 'douyin',
    video_info: {
        title: '夏季连衣裙测评 | 这件真的绝了',
        description: '姐妹们，今天来测评这款夏季新款连衣裙，遮肉显瘦，百搭不挑人',
        hashtags: ['#连衣裙', '#夏季穿搭', '#显瘦穿搭', '#百搭裙子', '#OOTD'],
        duration: 32.5,
        cover_url: 'https://example.com/cover.jpg',
    },
    voiceover_text: '姐妹们，今天给大家安利一款夏季必备连衣裙。这件真的是我今年买到的最满意的一件，上身效果绝了。它是那种很轻盈的雪纺面料，夏天穿完全不会闷热，而且版型特别显瘦，小肚腩完全看不出来。颜色也很百搭，配白鞋、凉鞋、甚至拖鞋都好看。关键是价格也不贵，才一百多块钱。喜欢的姐妹直接点下方链接购买。',
    subtitle_text: '夏季连衣裙测评 | 遮肉显瘦 | 百搭不挑人 | 限时特惠',
    extracted_at: '2026-06-13T10:30:00Z',
};

// Mock rewrite results
export const mockRewriteResults: RewriteResult = {
    id: 'rew_mock_001',
    scripts: [
        {
            version: 'A',
            title: '这条连衣裙太适合夏天了',
            hook: '姐妹们，这条裙子必须让你们知道',
            body: '最近发现了一条巨好看的连衣裙，真的忍不住要分享给你们。雪纺面料轻薄透气，夏天穿超级舒服。版型设计特别适合亚洲女生，该遮的地方都遮住了，显瘦效果拉满。最重要是价格实惠，一百多就能拿下这种品质的裙子。不管是上班通勤还是周末约会都能穿，实用性超高。点击下方链接，现在还有限时优惠哦。',
            cta: '点击下方链接立即购买',
            word_count: 128,
            keywords_highlight: ['雪纺面料', '显瘦效果', '限时优惠'],
        },
        {
            version: 'B',
            title: '夏季必入手的显瘦连衣裙',
            hook: '被问了800遍的连衣裙链接来了',
            body: '这件连衣裙已经被身边姐妹问了无数次链接了。面料是高级雪纺，穿在身上特别飘逸有质感。设计上很用心，腰线位置刚好，视觉上拉长比例。遮手臂、遮小腹，完全不挑身材。日常逛街、约会拍照都很上镜，搭配一双小白鞋就能出门。现在正好赶上活动优惠，比我买的时候还便宜，赶紧冲吧。',
            cta: '抓紧优惠时间，点击下单',
            word_count: 135,
            keywords_highlight: ['高级雪纺', '拉长比例', '不挑身材'],
        },
        {
            version: 'C',
            title: '一百多买到专柜品质连衣裙',
            hook: '这条裙子让我被夸了一整天',
            body: '穿上这条裙子的第一天就收到了好多同事的夸赞。它的面料真的不输大牌，垂坠感和透气性都非常好。小圆领设计优雅大方，长度刚好到小腿最细的位置，显高又显瘦。浅色系三色可选，都很有夏天的清新感。现在活动期间只要一百多，去年我在商场看到类似款要卖三四百。性价比绝了，姐妹们闭眼入。',
            cta: '点击链接查看详情',
            word_count: 142,
            keywords_highlight: ['不输大牌', '显高显瘦', '三色可选'],
        },
    ],
    titles: [
        '这条连衣裙太适合夏天了🔥',
        '一百多买到专柜品质连衣裙',
        '夏季必入手的显瘦神裙',
    ],
    cover_text: '夏季连衣裙\n显瘦遮肉',
    hashtags: ['#连衣裙推荐', '#夏季穿搭', '#显瘦裙子', '#百元好物', '#夏日OOTD'],
    cost: 0.012,
    latency_ms: 3200,
};

// Link validation
const DOUYIN_LINK_PATTERNS = [
    /v\.douyin\.com\/[A-Za-z0-9_-]+\/?/,
    /douyin\.com\/video\/\d+/,
    /douyin\.com\/user\/[A-Za-z0-9_-]+/,
];

export function isValidDouyinUrl(url: string): boolean {
    return DOUYIN_LINK_PATTERNS.some((p) => p.test(url));
}

// Style options for rewrite (reuse from scriptData)
export const rewriteStyles = [
    { id: 'grass', name: '种草型', label: '种草型' },
    { id: 'acquire', name: '获客型', label: '获客型' },
    { id: 'convert', name: '成交型', label: '成交型' },
    { id: 'knowledge', name: '知识型', label: '知识型' },
    { id: 'franchise', name: '招商型', label: '招商型' },
];
