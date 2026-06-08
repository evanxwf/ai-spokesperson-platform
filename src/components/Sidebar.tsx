import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  LayoutDashboard,
  FileText,
  Video,
  Layers,
  Image,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Crown,
} from 'lucide-react'

const sidebarItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: '工作台' },
  { to: '/script-studio', icon: FileText, label: 'AI脚本' },
  { to: '/video-creation', icon: Video, label: '视频制作' },
  { to: '/batch-jobs', icon: Layers, label: '批量生成' },
  { to: '/assets', icon: Image, label: '素材库' },
]

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)

  return (
    <aside
      className={`relative flex flex-col bg-primary-900 h-screen transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Logo */}
      <div className={`flex items-center h-16 px-4 border-b border-white/[0.08] ${collapsed ? 'justify-center' : 'justify-between'}`}>
        {!collapsed && (
          <NavLink to="/" className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-accent-purple" />
            <span className="text-lg font-extrabold text-white">AI口播</span>
          </NavLink>
        )}
        {collapsed && <Sparkles className="w-5 h-5 text-accent-purple" />}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`p-1 rounded-md text-neutral-500 hover:text-white hover:bg-white/10 transition-colors ${collapsed ? 'absolute -right-3 top-5 bg-primary-800 border border-white/10 rounded-full w-6 h-6 flex items-center justify-center' : ''}`}
        >
          {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Navigation Items */}
      <nav className="flex-1 py-4 px-2 space-y-1">
        {sidebarItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group ${
                isActive
                  ? 'bg-primary-700 text-primary-400 border-l-[3px] border-primary-500'
                  : 'text-neutral-400 hover:bg-primary-800 hover:text-neutral-200 border-l-[3px] border-transparent'
              } ${collapsed ? 'justify-center' : ''}`
            }
          >
            <item.icon className={`w-5 h-5 flex-shrink-0`} />
            {!collapsed && (
              <span className="text-sm font-medium">{item.label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Upgrade CTA */}
      {!collapsed && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="p-3 mx-3 mb-3 rounded-xl bg-gradient-brand"
        >
          <div className="flex items-center gap-2 mb-2">
            <Crown className="w-4 h-4 text-white" />
            <span className="text-sm font-semibold text-white">升级专业版</span>
          </div>
          <p className="text-xs text-white/80 mb-2">解锁更多数字人和高级模板</p>
          <button className="w-full py-1.5 text-xs font-medium bg-white/20 hover:bg-white/30 rounded-lg text-white transition-colors">
            立即升级
          </button>
        </motion.div>
      )}

      {/* User Profile Mini */}
      <div className={`p-3 border-t border-white/[0.08] ${collapsed ? 'flex justify-center' : ''}`}>
        <div className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-8 h-8 rounded-full bg-gradient-brand flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
            用
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-sm font-medium text-white truncate">用户</p>
              <p className="text-xs text-neutral-500 truncate">免费版</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}
