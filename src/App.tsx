import { Routes, Route } from 'react-router-dom'
import Home from './pages/Home'
import Dashboard from './pages/Dashboard'
import ScriptStudio from './pages/ScriptStudio'
import ScriptStudioNew from './pages/ScriptStudioNew'
import VideoCreation from './pages/VideoCreation'
import BatchJobs from './pages/BatchJobs'
import AssetLibrary from './pages/AssetLibrary'
import TaskCenter from './pages/TaskCenter'
import Login from './pages/Login'
import Points from './pages/Points'
import AdminPoints from './pages/AdminPoints'
import Layout from './components/Layout'
import AuthGuard from './components/AuthGuard'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route element={<AuthGuard><Layout /></AuthGuard>}>
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/script-studio" element={<ScriptStudio />} />
        <Route path="/script-studio-new" element={<ScriptStudioNew />} />
        <Route path="/video-creation" element={<VideoCreation />} />
        <Route path="/batch-jobs" element={<BatchJobs />} />
        <Route path="/assets" element={<AssetLibrary />} />
        <Route path="/task-center" element={<TaskCenter />} />
        <Route path="/points" element={<Points />} />
        <Route path="/admin/points" element={<AdminPoints />} />
      </Route>
    </Routes>
  )
}
