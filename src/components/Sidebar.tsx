import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  Video,
  Layers,
  Image,
  ClipboardList,
  Coins,
  Shield,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  LogOut,
} from 'lucide-react'
import { isAdmin, getUser, logout } from '@/lib/auth'

export default function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)

  const sidebarItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: '工作台' },
    { to: '/script-studio', icon: FileText, label: 'AI脚本' },
    { to: '/script-studio-new', icon: Sparkles, label: 'AI脚本2.0' },
    { to: '/video-creation', icon: Video, label: '视频制作' },
    { to: '/batch-jobs', icon: Layers, label: '批量生成' },
    { to: '/assets', icon: Image, label: '素材库' },
    { to: '/task-center', icon: ClipboardList, label: '任务中心' },
    { to: '/points', icon: Coins, label: '我的积分' },
    ...(isAdmin() ? [{ to: '/admin/points', icon: Shield, label: '积分管理' }] : []),
  ]

  return (
    <aside
      className={`relative flex flex-col bg-white border-r border-neutral-100 h-screen transition-all duration-300 ${
        collapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Logo */}
      <div className={`flex items-center h-16 px-4 border-b border-neutral-100 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        {!collapsed && (
          <NavLink to="/" className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-accent-purple" />
            <span className="text-lg font-bold gradient-text">播小匠</span>
          </NavLink>
        )}
        {collapsed && <Sparkles className="w-5 h-5 text-accent-purple" />}
        <button
          onClick={() => setCollapsed(!collapsed)}
          className={`p-1 rounded-md text-neutral-400 hover:text-neutral-600 hover:bg-neutral-100 transition-colors ${collapsed ? 'absolute -right-3 top-5 bg-white border border-neutral-200 rounded-full w-6 h-6 flex items-center justify-center shadow-sm' : ''}`}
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
              `flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group ${
                isActive
                  ? 'bg-primary-100 text-primary-600 border-l-[3px] border-primary font-medium'
                  : 'text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700 border-l-[3px] border-transparent'
              } ${collapsed ? 'justify-center' : ''}`
            }
          >
            <item.icon className={`w-5 h-5 flex-shrink-0`} />
            {!collapsed && (
              <span className="text-sm">{item.label}</span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User Profile Mini */}
      <div className={`p-3 border-t border-neutral-100 ${collapsed ? 'flex justify-center' : ''}`}>
        <div className={`flex items-center gap-3 ${collapsed ? 'justify-center' : ''}`}>
          <div className="w-8 h-8 rounded-full bg-gradient-brand flex items-center justify-center text-white text-sm font-semibold flex-shrink-0">
            {(getUser()?.nickname || getUser()?.phone || '?')[0]}
          </div>
          {!collapsed && (
            <>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-neutral-700 truncate">
                  {getUser()?.nickname || getUser()?.phone || '未登录'}
                </p>
                <p className="text-xs text-neutral-400 truncate">
                  {getUser()?.role === 'admin' ? '管理员' : `${getUser()?.points_balance ?? 0} 积分`}
                </p>
              </div>
              <button
                onClick={logout}
                className="p-1.5 rounded-md text-neutral-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                title="退出登录"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </aside>
  )
}
