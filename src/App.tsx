import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProfileProvider } from './state/ProfileContext'
import ProfileManager from './screens/ProfileManager'
import Home from './screens/Home'
import GameSetup from './screens/GameSetup'
import GamePlay from './screens/GamePlay'
import Settings from './screens/Settings'

export default function App() {
  return (
    <ProfileProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/profiles" element={<ProfileManager />} />
          <Route path="/home" element={<Home />} />
          <Route path="/game/new" element={<GameSetup />} />
          <Route path="/game/play" element={<GamePlay />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/home" replace />} />
        </Routes>
      </HashRouter>
    </ProfileProvider>
  )
}
