import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { unlockAudio } from './lib/sound'
import './styles.css'

window.addEventListener('pointerdown', unlockAudio, { once: true, capture: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
