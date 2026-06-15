import { useState, useCallback, useRef, useEffect } from 'react'
import { toast } from 'sonner'
import { Loader2, Upload, Film, Download, ArrowLeft, Check, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'
import { uploadDigitalHumanImage, createDigitalHuman, getDigitalHuman, COSYVOICE_VOICES } from '@/lib/api'
import type { DigitalHumanResult } from '@/lib/api'
import type { Step1Data, Step2Data } from '@/pages/ScriptStudioNew'

interface Step3GenerateVideoProps {
  step1Data: Step1Data
  step2Data: Step2Data
  onBack: () => void
}

type DhStep = 'idle' | 'uploading' | 'generating' | 'done' | 'failed'

export default function Step3GenerateVideo({ step1Data, step2Data, onBack }: Step3GenerateVideoProps) {
  const [imageUrl, setImageUrl] = useState('')
  const [voiceId, setVoiceId] = useState('longxiaochun')
  const [scriptText, setScriptText] = useState(step2Data.scriptContent)
  const [showScriptEdit, setShowScriptEdit] = useState(false)
  const [dhStep, setDhStep] = useState<DhStep>('idle')
  const [dhResult, setDhResult] = useState<DigitalHumanResult | null>(null)
  const [dhError, setDhError] = useState<string | null>(null)
  const pollCancelled = useRef(false)

  useEffect(() => () => { pollCancelled.current = true }, [])

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setDhStep('uploading')
    try {
      const { image_url } = await uploadDigitalHumanImage(file)
      setImageUrl(image_url)
      setDhStep('idle')
    } catch (err) {
      setDhStep('idle')
      toast.error('上传失败', { description: err instanceof Error ? err.message : '未知错误' })
    }
  }

  const handleGenerate = useCallback(async () => {
    if (!imageUrl || !scriptText.trim()) return
    setDhStep('generating')
    setDhError(null)
    pollCancelled.current = false
    try {
      const { job_id } = await createDigitalHuman({
        image_url: imageUrl,
        script_text: scriptText,
        voice_id: voiceId,
        source_video_id: step1Data.videoId || undefined,
      })
      let attempts = 0
      const poll = async () => {
        if (pollCancelled.current) return
        if (attempts++ >= 90) {
          setDhError('生成超时，请重试')
          setDhStep('failed')
          return
        }
        try {
          const r = await getDigitalHuman(job_id)
          if (r.status === 'completed') {
            setDhResult(r)
            setDhStep('done')
            toast.success('数字人视频生成完成')
          } else if (r.status === 'failed') {
            setDhError(r.error_message || '生成失败')
            setDhStep('failed')
          } else {
            setTimeout(poll, 4000)
          }
        } catch {
          if (!pollCancelled.current) setTimeout(poll, 4000)
        }
      }
      poll()
    } catch (err) {
      setDhError(err instanceof Error ? err.message : '生成失败')
      setDhStep('failed')
    }
  }, [imageUrl, scriptText, voiceId, step1Data.videoId])

  const canGenerate = !!imageUrl && scriptText.trim().length > 0 && dhStep !== 'uploading'

  return (
    <div className="bg-white rounded-2xl shadow-card border border-neutral-200/60 p-6 lg:p-8">
      <div className="flex items-center gap-4 mb-6">
        <button onClick={onBack} className="p-2 text-neutral-400 hover:text-neutral-700 hover:bg-neutral-100 rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-bold text-neutral-900">生成数字人视频</h2>
          <p className="text-sm text-neutral-500">上传形象照片，选择音色，一键生成口播视频</p>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Left: Config */}
        <div className="flex-1 space-y-5">
          {/* Script Summary */}
          <div className="border border-neutral-200 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-neutral-900">口播脚本</h4>
              <div className="flex items-center gap-3">
                <span className="text-xs text-neutral-400">{step2Data.wordCount}字</span>
                <span className="text-xs text-neutral-400 flex items-center gap-1"><Clock className="w-3 h-3" />{step2Data.duration}</span>
              </div>
            </div>
            {!showScriptEdit ? (
              <div>
                <p className="text-sm text-neutral-700 whitespace-pre-wrap line-clamp-4 bg-neutral-50 rounded-lg p-3">{scriptText}</p>
                <button onClick={() => setShowScriptEdit(true)} className="text-xs text-primary-500 hover:text-primary-600 mt-2">
                  编辑脚本
                </button>
              </div>
            ) : (
              <div>
                <textarea value={scriptText} onChange={(e) => setScriptText(e.target.value)}
                  rows={6}
                  className="w-full bg-neutral-50 border border-neutral-200 rounded-lg p-3 text-sm resize-vertical focus:outline-none focus:border-primary-500" />
                <button onClick={() => setShowScriptEdit(false)} className="text-xs text-primary-500 hover:text-primary-600 mt-1">
                  <Check className="w-3 h-3 inline mr-1" />完成编辑
                </button>
              </div>
            )}
          </div>

          {/* Image Upload */}
          <div className="border border-neutral-200 rounded-xl p-4">
            <h4 className="text-sm font-semibold text-neutral-900 mb-3">数字人形象</h4>
            {imageUrl ? (
              <div className="flex items-center gap-4">
                <img src={imageUrl} alt="数字人形象" className="w-20 h-20 rounded-xl object-cover border border-neutral-200" />
                <div>
                  <p className="text-sm text-neutral-700">形象已上传</p>
                  <button onClick={() => { setImageUrl(''); setDhStep('idle'); setDhResult(null) }}
                    className="text-xs text-neutral-400 hover:text-error mt-1">重新上传</button>
                </div>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-neutral-300 rounded-xl cursor-pointer hover:border-primary-500 transition-colors">
                <Upload className="w-6 h-6 text-neutral-400 mb-2" />
                <span className="text-sm text-neutral-500">点击上传形象照片</span>
                <span className="text-xs text-neutral-400 mt-1">JPG/PNG，≤10MB</span>
                <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={handleImageUpload} />
              </label>
            )}
          </div>

          {/* Voice Selection */}
          <div className="border border-neutral-200 rounded-xl p-4">
            <h4 className="text-sm font-semibold text-neutral-900 mb-3">配音音色</h4>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {COSYVOICE_VOICES.map((v) => (
                <button key={v.id} onClick={() => setVoiceId(v.id)}
                  className={cn(
                    'py-2.5 px-2 rounded-lg text-xs font-medium border transition-all text-center',
                    voiceId === v.id
                      ? 'border-primary-500 bg-primary-100 text-primary-600'
                      : 'border-neutral-200 text-neutral-600 hover:border-neutral-300',
                  )}>
                  {v.name}
                </button>
              ))}
            </div>
          </div>

          {/* Generate Button */}
          <button onClick={handleGenerate} disabled={!canGenerate}
            className={cn(
              'w-full h-12 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2',
              canGenerate ? 'bg-gradient-brand hover:brightness-110' : 'bg-neutral-300 cursor-not-allowed',
            )}>
            {dhStep === 'generating' ? (
              <><Loader2 className="w-5 h-5 animate-spin" />生成中…</>
            ) : dhStep === 'uploading' ? (
              <><Loader2 className="w-5 h-5 animate-spin" />图片上传中…</>
            ) : (
              <><Film className="w-5 h-5" />生成数字人视频</>
            )}
          </button>

          {dhError && <p className="text-sm text-error">{dhError}</p>}
        </div>

        {/* Right: Preview */}
        <div className="flex flex-col items-center gap-4 lg:w-[320px] flex-shrink-0">
          <div className="w-[280px] aspect-[9/16] bg-neutral-900 rounded-xl flex items-center justify-center overflow-hidden">
            {dhStep === 'generating' && (
              <div className="text-center">
                <Loader2 className="w-8 h-8 text-primary-500 animate-spin mx-auto mb-3" />
                <p className="text-sm text-neutral-400">视频生成中…</p>
                <p className="text-xs text-neutral-500 mt-1">约 1-3 分钟</p>
              </div>
            )}
            {dhStep === 'done' && dhResult?.video_url ? (
              <video controls src={dhResult.video_url} className="w-full h-full object-contain" playsInline />
            ) : dhStep !== 'generating' && (
              <div className="text-center text-neutral-500">
                <Film className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p className="text-xs">视频预览</p>
              </div>
            )}
          </div>
          <p className="text-xs text-neutral-400">9:16 竖屏 · 预计 {step2Data.duration}</p>

          {dhStep === 'done' && dhResult?.video_url && (
            <a href={dhResult.video_url} download
              className="inline-flex items-center gap-2 px-6 py-2 rounded-lg bg-success text-white text-sm font-semibold hover:bg-success/90 transition-colors">
              <Download className="w-4 h-4" />下载视频
            </a>
          )}
        </div>
      </div>
    </div>
  )
}
