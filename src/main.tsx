import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { requestPersist } from './lib/pwa'
import { unlockAudio } from './lib/sound'
import './styles.css'

window.addEventListener('pointerdown', unlockAudio, { once: true, capture: true })
void requestPersist()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
