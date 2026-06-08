import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Layout from './components/Layout'

// Dashboard placeholder
function Dashboard() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-4">工作台</h1>
      <p className="text-neutral-500">Dashboard workspace coming soon...</p>
    </div>
  )
}

// Script Studio placeholder
function ScriptStudio() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-4">AI脚本工作室</h1>
      <p className="text-neutral-500">AI Script Studio coming soon...</p>
    </div>
  )
}

// Video Creation placeholder
function VideoCreation() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-4">视频制作</h1>
      <p className="text-neutral-500">Video Creation Wizard coming soon...</p>
    </div>
  )
}

// Batch Jobs placeholder
function BatchJobs() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-4">批量生成</h1>
      <p className="text-neutral-500">Batch Generation coming soon...</p>
    </div>
  )
}

// Asset Library placeholder
function AssetLibrary() {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-4">素材库</h1>
      <p className="text-neutral-500">Asset Library coming soon...</p>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<Layout />}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/script-studio" element={<ScriptStudio />} />
        <Route path="/video-creation" element={<VideoCreation />} />
        <Route path="/batch-jobs" element={<BatchJobs />} />
        <Route path="/assets" element={<AssetLibrary />} />
      </Route>
    </Routes>
  )
}
