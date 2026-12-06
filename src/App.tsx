import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ProfileProvider } from './state/ProfileContext'
import ProfilePicker from './screens/ProfilePicker'
import Home from './screens/Home'
import GameSetup from './screens/GameSetup'
import GamePlay from './screens/GamePlay'
import Settings from './screens/Settings'
import PracticeHome from './screens/PracticeHome'
import PuzzleGrid from './screens/PuzzleGrid'
import PuzzleScreen from './screens/PuzzleScreen'
import PuzzleReview from './screens/PuzzleReview'

export default function App() {
  return (
    <ProfileProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<ProfilePicker />} />
          <Route path="/home" element={<Home />} />
          <Route path="/game/new" element={<GameSetup />} />
          <Route path="/game/play" element={<GamePlay />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/practice" element={<PracticeHome />} />
          <Route path="/practice/:stage" element={<PuzzleGrid />} />
          <Route path="/practice/:stage/:n" element={<PuzzleScreen />} />
          <Route path="/review" element={<PuzzleReview />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </ProfileProvider>
  )
}
