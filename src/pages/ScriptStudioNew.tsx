import { useState, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { VideoDownloadInfo } from '@/lib/extractData'
import type { VideoAnalysisResult, ScriptItem } from '@/lib/api'
import Step1GetContent from '@/components/steps/Step1GetContent'
import Step2RewriteScript from '@/components/steps/Step2RewriteScript'
import Step3GenerateVideo from '@/components/steps/Step3GenerateVideo'

/* ─── Shared Types ─── */
export interface Step1Data {
  mode: 'link' | 'manual'
  sourceText?: string
  parsedScript?: VideoAnalysisResult['parsed_script'] | null
  videoInfo?: VideoDownloadInfo | null
  videoId?: string
  industry?: string
  style?: string
  productInfo?: string
  tone?: string
  duration?: string
  versionCount?: number
}

export interface Step2Data {
  scriptTitle: string
  scriptContent: string
  wordCount: number
  duration: string
  scripts: ScriptItem[]
  titles: string[]
  hashtags: string[]
}

type StepNumber = 1 | 2 | 3

/* ─── Step config ─── */
const stepConfig = [
  { num: 1 as StepNumber, label: '获取内容', desc: '链接提取或手动填写' },
  { num: 2 as StepNumber, label: '改写脚本', desc: 'DeepSeek 生成多版本' },
  { num: 3 as StepNumber, label: '生成视频', desc: '数字人口播视频' },
]

/* ─── Framer variants ─── */
const fadeSlide = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] as const } },
  exit: { opacity: 0, y: -20, transition: { duration: 0.2 } },
}

export default function ScriptStudioNew() {
  const [currentStep, setCurrentStep] = useState<StepNumber>(1)
  const [step1Data, setStep1Data] = useState<Step1Data | null>(null)
  const [step2Data, setStep2Data] = useState<Step2Data | null>(null)
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set())

  useEffect(() => { window.scrollTo(0, 0) }, [])

  const handleStep1Complete = useCallback((data: Step1Data) => {
    setStep1Data(data)
    setCompletedSteps((prev) => new Set([...prev, 1]))
    setCurrentStep(2)
    window.scrollTo(0, 0)
  }, [])

  const handleStep2Complete = useCallback((data: Step2Data) => {
    setStep2Data(data)
    setCompletedSteps((prev) => new Set([...prev, 1, 2]))
    setCurrentStep(3)
    window.scrollTo(0, 0)
  }, [])

  const handleStep2Back = useCallback(() => {
    setCurrentStep(1)
  }, [])

  const handleStep3Back = useCallback(() => {
    setCurrentStep(2)
  }, [])

  const canAccessStep = (step: StepNumber): boolean => {
    if (step === 1) return true
    if (step === 2) return completedSteps.has(1)
    if (step === 3) return completedSteps.has(2)
    return false
  }

  const getStepStatus = (step: StepNumber): 'completed' | 'active' | 'locked' => {
    if (completedSteps.has(step)) return 'completed'
    if (step === currentStep) return 'active'
    return 'locked'
  }

  return (
    <div className="min-h-full bg-neutral-50 p-6 lg:p-8">
      {/* Page Header */}
      <div className="mb-8">
        <h1 className="text-[40px] font-bold text-neutral-900 leading-tight tracking-tight">
          AI脚本工作室
        </h1>
        <p className="text-neutral-500 mt-2">三步生成专业口播视频：获取内容 → AI改写 → 数字人生成</p>
      </div>

      {/* Step Indicator */}
      <div className="flex items-center justify-center mb-10">
        {stepConfig.map((step, idx) => {
          const status = getStepStatus(step.num)
          return (
            <div key={step.num} className="flex items-center">
              <button
                onClick={() => canAccessStep(step.num) && setCurrentStep(step.num)}
                disabled={!canAccessStep(step.num)}
                className={cn(
                  'flex items-center gap-3 px-4 py-2 rounded-xl transition-all',
                  !canAccessStep(step.num) && 'cursor-not-allowed opacity-50',
                )}
              >
                <div
                  className={cn(
                    'w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold transition-all',
                    status === 'completed'
                      ? 'bg-success text-white'
                      : status === 'active'
                        ? 'bg-gradient-brand text-white shadow-lg shadow-primary-600/25'
                        : 'bg-neutral-100 text-neutral-400 border-2 border-neutral-200',
                  )}
                >
                  {status === 'completed' ? <Check className="w-4 h-4" /> : step.num}
                </div>
                <div className="text-left hidden sm:block">
                  <div
                    className={cn(
                      'text-sm font-semibold',
                      status === 'active' ? 'text-neutral-900' : 'text-neutral-500',
                    )}
                  >
                    {step.label}
                  </div>
                  <div className="text-xs text-neutral-400">{step.desc}</div>
                </div>
              </button>
              {idx < stepConfig.length - 1 && (
                <div
                  className={cn(
                    'w-12 h-0.5 mx-2 transition-colors',
                    completedSteps.has(step.num) ? 'bg-success' : 'bg-neutral-200',
                  )}
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Step Content */}
      <div className="max-w-5xl mx-auto">
        <AnimatePresence mode="wait">
          {currentStep === 1 && (
            <motion.div key="step1" {...fadeSlide}>
              <Step1GetContent onComplete={handleStep1Complete} initialData={step1Data} />
            </motion.div>
          )}
          {currentStep === 2 && step1Data && (
            <motion.div key="step2" {...fadeSlide}>
              <Step2RewriteScript
                step1Data={step1Data}
                onComplete={handleStep2Complete}
                onBack={handleStep2Back}
              />
            </motion.div>
          )}
          {currentStep === 3 && step1Data && step2Data && (
            <motion.div key="step3" {...fadeSlide}>
              <Step3GenerateVideo
                step1Data={step1Data}
                step2Data={step2Data}
                onBack={handleStep3Back}
              />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
