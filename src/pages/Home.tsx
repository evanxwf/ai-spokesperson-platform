import { useState, useEffect, useRef } from 'react'
import { motion, useInView, AnimatePresence } from 'framer-motion'
import { Link } from 'react-router-dom'
import CountUp from 'react-countup'
import {
  Sparkles,
  PlayCircle,
  FileText,
  User,
  Layers,
  Check,
  ChevronRight,
  ArrowRight,
} from 'lucide-react'
import Navbar from '@/components/Navbar'
import Footer from '@/components/Footer'
import {
  landingStats,
  testimonials,
  workflowSteps,
  videoTemplates,
  pricingPlans,
  faqItems,
} from '@/lib/mockData'

// Animation variants
const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: (delay: number = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, delay, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] },
  }),
}

const staggerContainer = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
    },
  },
}

const staggerChild = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.5, ease: [0.25, 0.46, 0.45, 0.94] as [number, number, number, number] },
  },
}

// Section wrapper with scroll reveal
function SectionReveal({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.15 })

  return (
    <motion.div
      ref={ref}
      initial="hidden"
      animate={isInView ? 'visible' : 'hidden'}
      variants={staggerContainer}
      className={className}
    >
      {children}
    </motion.div>
  )
}

// ============ Hero Section ============
function HeroSection() {
  return (
    <section className="relative min-h-[100dvh] flex flex-col items-center justify-center bg-gradient-hero bg-[url('/hero-avatar-showcase.png')] bg-cover bg-center bg-no-repeat bg-blend-overlay">
      <div className="absolute inset-0 bg-gradient-hero opacity-95" />
      <div className="relative z-10 max-w-[900px] mx-auto px-4 sm:px-6 text-center pt-24 pb-16">
        {/* Tagline Badge */}
        <motion.div
          custom={0.2}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent-purple/15 border border-accent-purple/30 mb-8"
        >
          <Sparkles className="w-3.5 h-3.5 text-accent-purple" />
          <span className="text-xs font-medium text-accent-purple tracking-wide">AI驱动 · 批量生成 · 一键出片</span>
        </motion.div>

        {/* Headline */}
        <motion.h1
          custom={0.4}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="text-[40px] sm:text-[56px] lg:text-[72px] font-extrabold text-white leading-[1.1] tracking-tight"
        >
          <span className="block">不会拍视频？</span>
          <motion.span
            custom={0.6}
            initial="hidden"
            animate="visible"
            variants={fadeUp}
            className="block gradient-text mt-2"
          >
            AI数字人帮你批量做口播
          </motion.span>
        </motion.h1>

        {/* Subheadline */}
        <motion.p
          custom={0.8}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="mt-6 text-base sm:text-xl text-neutral-300 max-w-[640px] mx-auto leading-relaxed"
        >
          输入商品信息，AI自动生成口播脚本、配音、数字人视频和字幕。支持Excel批量导入，一次生成100条短视频。
        </motion.p>

        {/* CTA Group */}
        <motion.div
          custom={1.0}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center h-12 sm:h-14 px-8 text-base sm:text-lg font-semibold text-white rounded-xl bg-gradient-brand hover:brightness-110 transition-all duration-150 hover:scale-[1.02] active:scale-[0.97] btn-ai-magic"
          >
            免费开始制作
          </Link>
          <button className="inline-flex items-center gap-2 h-12 sm:h-14 px-6 text-base font-medium text-neutral-300 hover:text-white hover:bg-white/10 rounded-xl transition-all duration-200">
            <PlayCircle className="w-5 h-5" />
            观看演示视频
          </button>
        </motion.div>

        <motion.p
          custom={1.1}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="mt-4 text-xs text-neutral-500"
        >
          无需信用卡 · 每天免费生成3条
        </motion.p>

        {/* Hero Visual */}
        <motion.div
          custom={1.2}
          initial="hidden"
          animate="visible"
          variants={fadeUp}
          className="mt-14"
        >
          <motion.img
            src="/hero-avatar-showcase.png"
            alt="AI数字人展示"
            className="max-w-[720px] w-full mx-auto rounded-2xl shadow-2xl"
            animate={{ y: [0, -8, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
          />
          {/* Partner logos marquee */}
          <div className="mt-8 flex items-center justify-center gap-8 text-neutral-600 text-sm font-medium overflow-hidden">
            <div className="flex gap-8 animate-marquee">
              {['火山引擎', '百度智能云', '硅基智能', 'HeyGen'].map((name) => (
                <span key={name} className="whitespace-nowrap opacity-50">{name}</span>
              ))}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

// ============ Stats Section ============
function StatsSection() {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, amount: 0.3 })

  return (
    <section ref={ref} className="bg-white py-16 border-t border-neutral-200">
      <div className="max-w-[960px] mx-auto px-4 sm:px-6">
        {/* Stats Row */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
          {landingStats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 30 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: index * 0.15 }}
              className="text-center"
            >
              <div className="text-[40px] sm:text-[56px] font-extrabold gradient-text leading-none">
                {isInView ? (
                  <CountUp end={stat.value} duration={2} separator="," suffix={stat.suffix} />
                ) : (
                  `0${stat.suffix}`
                )}
              </div>
              <p className="mt-2 text-sm text-neutral-500">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Divider */}
        <div className="my-12 h-px bg-neutral-200" />

        {/* Testimonials */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {testimonials.map((t, index) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20 }}
              animate={isInView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: 0.3 + index * 0.1 }}
              className="flex flex-col items-center text-center"
            >
              <div className="w-10 h-10 rounded-full bg-gradient-brand flex items-center justify-center mb-3 overflow-hidden">
                <img src={t.avatar} alt={t.name} className="w-full h-full object-cover" />
              </div>
              <p className="text-sm text-neutral-700 italic leading-relaxed mb-3">&ldquo;{t.quote}&rdquo;</p>
              <p className="text-xs font-semibold text-neutral-900">{t.name}</p>
              <p className="text-xs text-neutral-500">{t.role}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ============ Features Section ============
function FeaturesSection() {
  const features = [
    {
      image: '/feature-script.png',
      icon: FileText,
      iconColor: 'text-primary-500',
      iconBg: 'bg-primary-100',
      title: 'AI智能脚本',
      description: '输入商品或门店信息，AI自动生成多版本口播脚本，支持种草、获客、成交等多种风格。还能生成标题、封面文案和话题标签。',
      link: '/script-studio',
      linkText: '了解脚本生成',
    },
    {
      image: '/feature-video-editor.png',
      icon: User,
      iconColor: 'text-accent-purple',
      iconBg: 'bg-accent-purple/10',
      title: '数字人口播视频',
      description: '选择AI数字人和配音音色，一键生成自然流畅的口播视频。支持多种形象风格和情绪表达，让视频更有感染力。',
      link: '/video-creation',
      linkText: '了解视频制作',
    },
    {
      image: '/feature-batch.png',
      icon: Layers,
      iconColor: 'text-accent-cyan',
      iconBg: 'bg-accent-cyan/10',
      title: 'Excel批量出片',
      description: '上传Excel表格，每行数据自动生成一条视频。支持批量任务管理、进度追踪、失败重试和一键打包下载。',
      link: '/batch-jobs',
      linkText: '了解批量生成',
    },
  ]

  return (
    <section id="features" className="bg-neutral-50 py-24">
      <SectionReveal className="max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <motion.div variants={staggerChild} className="text-center mb-16">
          <span className="text-xs font-semibold text-primary-500 uppercase tracking-[0.05em]">核心能力</span>
          <h2 className="mt-3 text-[32px] sm:text-[40px] font-bold text-neutral-900 leading-tight">
            一条完整的AI视频生产线
          </h2>
          <p className="mt-3 text-base text-neutral-500">从文案到成片，每一步都由AI驱动</p>
        </motion.div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              variants={staggerChild}
              whileHover={{ y: -6, transition: { duration: 0.25 } }}
              className="bg-white rounded-xl border border-neutral-200 shadow-card overflow-hidden group hover:shadow-card-hover transition-shadow duration-300"
            >
              <div className="overflow-hidden">
                <img
                  src={feature.image}
                  alt={feature.title}
                  className="w-full h-[200px] object-cover group-hover:scale-105 transition-transform duration-500"
                />
              </div>
              <div className="p-6 sm:p-8">
                <div className={`w-12 h-12 rounded-full ${feature.iconBg} flex items-center justify-center mb-4`}>
                  <feature.icon className={`w-6 h-6 ${feature.iconColor}`} />
                </div>
                <h3 className="text-xl font-semibold text-neutral-900 mb-3">{feature.title}</h3>
                <p className="text-sm text-neutral-500 leading-relaxed mb-4">{feature.description}</p>
                <Link
                  to={feature.link}
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary-500 hover:underline"
                >
                  {feature.linkText}
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>
      </SectionReveal>
    </section>
  )
}

// ============ Workflow Section ============
function WorkflowSection() {
  return (
    <section className="bg-gradient-hero py-24">
      <SectionReveal className="max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <motion.div variants={staggerChild} className="text-center mb-16">
          <span className="text-xs font-semibold text-primary-400 uppercase tracking-[0.05em]">工作流程</span>
          <h2 className="mt-3 text-[32px] sm:text-[40px] font-bold text-white leading-tight">
            5步完成视频制作
          </h2>
          <p className="mt-3 text-base text-neutral-300">从输入到成片，全程自动化</p>
        </motion.div>

        {/* Steps */}
        <div className="flex flex-col lg:flex-row items-start justify-center gap-6 lg:gap-4">
          {workflowSteps.map((step, index) => (
            <motion.div
              key={step.number}
              variants={staggerChild}
              className="flex items-center gap-4 lg:flex-col lg:items-center lg:text-center flex-1"
            >
              <motion.div
                initial={{ scale: 0 }}
                whileInView={{ scale: 1 }}
                viewport={{ once: true }}
                transition={{
                  type: 'spring',
                  stiffness: 260,
                  damping: 20,
                  delay: 0.2 + index * 0.12,
                }}
                className="w-14 h-14 rounded-full bg-gradient-brand flex items-center justify-center text-white font-bold text-xl flex-shrink-0"
              >
                {step.number}
              </motion.div>
              <div className="lg:mt-4">
                <h3 className="text-lg font-semibold text-white">{step.title}</h3>
                <p className="mt-1 text-sm text-neutral-300">{step.description}</p>
              </div>
              {index < workflowSteps.length - 1 && (
                <div className="hidden lg:block absolute right-0 top-1/2 -translate-y-1/2">
                  <ChevronRight className="w-5 h-5 text-neutral-500" />
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* CTA */}
        <motion.div variants={staggerChild} className="text-center mt-12">
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center h-14 px-10 text-lg font-semibold text-white rounded-xl bg-gradient-brand hover:brightness-110 transition-all duration-150 hover:scale-[1.02] active:scale-[0.97] btn-ai-magic"
          >
            立即体验
          </Link>
        </motion.div>
      </SectionReveal>
    </section>
  )
}

// ============ Templates Section ============
function TemplatesSection() {
  return (
    <section id="templates" className="bg-white py-24">
      <SectionReveal className="max-w-[960px] mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <motion.div variants={staggerChild} className="text-center mb-16">
          <span className="text-xs font-semibold text-primary-500 uppercase tracking-[0.05em]">视频模板</span>
          <h2 className="mt-3 text-[32px] sm:text-[40px] font-bold text-neutral-900 leading-tight">
            覆盖主流行业的视频模板
          </h2>
          <p className="mt-3 text-base text-neutral-500">餐饮、房产、电商、教育……更多行业模板持续更新</p>
        </motion.div>

        {/* Template Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {videoTemplates.slice(0, 3).map((template) => (
            <motion.div
              key={template.id}
              variants={staggerChild}
              whileHover={{ y: -4 }}
              className="group relative aspect-[9/16] rounded-xl overflow-hidden cursor-pointer"
            >
              <img
                src={template.thumbnail}
                alt={template.name}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              {/* Overlay */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              {/* Content */}
              <div className="absolute bottom-0 left-0 right-0 p-4 translate-y-2 group-hover:translate-y-0 transition-transform duration-300">
                <h3 className="text-lg font-semibold text-white">{template.name}</h3>
                <span className="inline-block mt-1 text-xs text-neutral-300 bg-white/20 px-2 py-0.5 rounded">
                  {template.category}
                </span>
              </div>
              {/* Hover preview button */}
              <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                <span className="px-4 py-2 bg-white/90 rounded-lg text-sm font-medium text-neutral-900">
                  预览模板
                </span>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Link */}
        <motion.div variants={staggerChild} className="text-center mt-8">
          <Link
            to="/video-creation"
            className="inline-flex items-center gap-1 text-sm font-medium text-primary-500 hover:underline"
          >
            浏览全部模板
            <ArrowRight className="w-4 h-4" />
          </Link>
        </motion.div>
      </SectionReveal>
    </section>
  )
}

// ============ Pricing Section ============
function PricingSection() {
  const [yearly, setYearly] = useState(false)

  return (
    <section id="pricing" className="bg-neutral-50 py-24">
      <SectionReveal className="max-w-[960px] mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <motion.div variants={staggerChild} className="text-center mb-12">
          <span className="text-xs font-semibold text-primary-500 uppercase tracking-[0.05em]">定价方案</span>
          <h2 className="mt-3 text-[32px] sm:text-[40px] font-bold text-neutral-900 leading-tight">
            选择适合你的方案
          </h2>
          {/* Toggle */}
          <div className="mt-6 inline-flex items-center gap-3 bg-white rounded-full p-1 border border-neutral-200">
            <button
              onClick={() => setYearly(false)}
              className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                !yearly ? 'bg-primary-500 text-white' : 'text-neutral-500 hover:text-neutral-700'
              }`}
            >
              月付
            </button>
            <button
              onClick={() => setYearly(true)}
              className={`px-5 py-2 rounded-full text-sm font-medium transition-all ${
                yearly ? 'bg-primary-500 text-white' : 'text-neutral-500 hover:text-neutral-700'
              }`}
            >
              年付
              <span className="ml-1 text-xs text-accent-pink">-20%</span>
            </button>
          </div>
        </motion.div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {pricingPlans.map((plan, index) => (
            <motion.div
              key={plan.id}
              variants={staggerChild}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.15 }}
              className={`relative rounded-2xl p-6 sm:p-8 ${
                plan.popular
                  ? 'bg-gradient-card border border-accent-purple/20 shadow-card-gradient scale-[1.02] md:scale-[1.03]'
                  : 'bg-white border border-neutral-200 shadow-card'
              }`}
            >
              {/* Popular Badge */}
              {plan.popular && (
                <span className="absolute -top-3 right-6 px-3 py-1 bg-accent-pink text-white text-xs font-medium rounded-md">
                  最受欢迎
                </span>
              )}

              <h3 className={`text-xl font-semibold ${plan.popular ? 'text-white' : 'text-neutral-900'}`}>
                {plan.name}
              </h3>
              <div className="mt-4 flex items-baseline gap-1">
                <span className={`text-[40px] sm:text-[56px] font-extrabold leading-none ${plan.popular ? 'text-white' : 'text-neutral-900'}`}>
                  ¥{yearly ? plan.priceYearly : plan.priceMonthly}
                </span>
                <span className={`text-sm ${plan.popular ? 'text-neutral-300' : 'text-neutral-500'}`}>
                  {plan.period}
                </span>
              </div>

              <ul className="mt-6 space-y-3">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check className={`w-5 h-5 flex-shrink-0 ${plan.popular ? 'text-accent-cyan' : 'text-success'}`} />
                    <span className={`text-sm ${plan.popular ? 'text-white/90' : 'text-neutral-700'}`}>
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <button
                className={`mt-8 w-full h-12 rounded-xl text-base font-medium transition-all duration-200 ${
                  plan.popular
                    ? 'bg-gradient-brand text-white hover:brightness-110 hover:scale-[1.02] active:scale-[0.98] btn-ai-magic'
                    : 'border-2 border-primary-500 text-primary-500 hover:bg-primary-50 active:scale-[0.98]'
                }`}
              >
                {plan.cta}
              </button>
            </motion.div>
          ))}
        </div>
      </SectionReveal>
    </section>
  )
}

// ============ FAQ Section ============
function FAQSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <section id="faq" className="bg-white py-24">
      <SectionReveal className="max-w-[720px] mx-auto px-4 sm:px-6">
        {/* Section Heading */}
        <motion.h2 variants={staggerChild} className="text-[32px] sm:text-[40px] font-bold text-neutral-900 text-center mb-12">
          常见问题
        </motion.h2>

        {/* Accordion */}
        <div>
          {faqItems.map((item, index) => (
            <motion.div
              key={index}
              variants={staggerChild}
              className="border-b border-neutral-200"
            >
              <button
                onClick={() => setOpenIndex(openIndex === index ? null : index)}
                className="w-full flex items-center justify-between py-6 text-left group"
              >
                <span className="text-base font-semibold text-neutral-900 pr-4">{item.question}</span>
                <motion.div
                  animate={{ rotate: openIndex === index ? 90 : 0 }}
                  transition={{ duration: 0.2 }}
                  className="flex-shrink-0"
                >
                  <ChevronRight className="w-5 h-5 text-neutral-500 group-hover:text-primary-500 transition-colors" />
                </motion.div>
              </button>
              <AnimatePresence initial={false}>
                {openIndex === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: 'easeInOut' }}
                    className="overflow-hidden"
                  >
                    <p className="pb-6 text-base text-neutral-500 leading-relaxed">
                      {item.answer}
                    </p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>
      </SectionReveal>
    </section>
  )
}

// ============ CTA Section ============
function CTASection() {
  return (
    <section className="bg-gradient-hero py-24">
      <div className="max-w-[800px] mx-auto px-4 sm:px-6 text-center">
        <motion.h2
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5 }}
          className="text-[32px] sm:text-[48px] font-bold text-white leading-tight"
        >
          开始你的AI视频之旅
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.15 }}
          className="mt-4 text-lg text-neutral-300"
        >
          免费体验，每天3条视频额度，无需信用卡
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.95 }}
          whileInView={{ opacity: 1, y: 0, scale: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="mt-10"
        >
          <Link
            to="/dashboard"
            className="inline-flex items-center justify-center h-14 px-10 text-lg font-semibold text-white rounded-xl bg-gradient-brand hover:brightness-110 transition-all duration-150 hover:scale-[1.02] active:scale-[0.97] btn-ai-magic"
          >
            免费注册，立即制作
          </Link>
        </motion.div>
        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="mt-4 text-xs text-neutral-500"
        >
          支持抖音、小红书、视频号等全平台发布
        </motion.p>
      </div>
    </section>
  )
}

// ============ Home Page ============
export default function Home() {
  return (
    <div className="min-h-[100dvh]">
      <Navbar />
      <HeroSection />
      <StatsSection />
      <FeaturesSection />
      <WorkflowSection />
      <TemplatesSection />
      <PricingSection />
      <FAQSection />
      <CTASection />
      <Footer />
    </div>
  )
}
