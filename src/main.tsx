import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { requestPersist } from './lib/pwa'
import { installAudioUnlock } from './lib/sound'
import './styles.css'

installAudioUnlock()
void requestPersist()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
