import { Sparkles } from 'lucide-react'
import { Link } from 'react-router-dom'

const productLinks = [
  { label: '脚本生成', to: '/script-studio' },
  { label: '视频制作', to: '/video-creation' },
  { label: '批量生成', to: '/batch-jobs' },
  { label: '素材管理', to: '/assets' },
  { label: '定价方案', to: '/#pricing' },
]

const resourceLinks = [
  { label: '帮助中心', href: '#' },
  { label: '视频教程', href: '#' },
  { label: 'API文档', href: '#' },
  { label: '更新日志', href: '#' },
]

const contactLinks = [
  { label: '商务合作', href: '#' },
  { label: '技术支持', href: '#' },
  { label: '意见反馈', href: '#' },
  { label: '联系我们', href: '#' },
]

export default function Footer() {
  return (
    <footer className="bg-neutral-50 pt-16 pb-8 border-t border-neutral-100">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          {/* Brand Column */}
          <div className="sm:col-span-2 lg:col-span-1">
            <Link to="/" className="flex items-center gap-2 mb-4">
              <Sparkles className="w-5 h-5 text-accent-purple" />
              <span className="text-xl font-bold gradient-text">播小匠</span>
            </Link>
            <p className="text-sm text-neutral-500 leading-relaxed">
              播小匠 — AI口播短视频批量生成平台，让每个人都能轻松制作专业口播视频。
            </p>
          </div>

          {/* Product Column */}
          <div>
            <h4 className="text-sm font-semibold text-neutral-700 mb-4">产品</h4>
            <ul className="space-y-3">
              {productLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    to={link.to}
                    className="text-sm text-neutral-500 hover:text-primary transition-colors"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Resources Column */}
          <div>
            <h4 className="text-sm font-semibold text-neutral-700 mb-4">资源</h4>
            <ul className="space-y-3">
              {resourceLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-neutral-500 hover:text-primary transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Column */}
          <div>
            <h4 className="text-sm font-semibold text-neutral-700 mb-4">联系我们</h4>
            <ul className="space-y-3">
              {contactLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-neutral-500 hover:text-primary transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 pt-6 border-t border-neutral-200">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-neutral-400">
              &copy; 2024 播小匠. All rights reserved.
            </p>
            <div className="flex items-center gap-4">
              <a href="#" className="text-xs text-neutral-400 hover:text-neutral-600 transition-colors">
                服务条款
              </a>
              <span className="text-neutral-300">|</span>
              <a href="#" className="text-xs text-neutral-400 hover:text-neutral-600 transition-colors">
                隐私政策
              </a>
              <span className="text-neutral-300">|</span>
              <span className="text-xs text-neutral-400">京ICP备XXXXXXXX号</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
