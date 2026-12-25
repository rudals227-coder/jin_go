import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import { requestPersist } from './lib/pwa'
import { installAudioUnlock } from './lib/sound'
import './styles.css'

installAudioUnlock()
void requestPersist()
// Ends the .launching state from index.html (styles.css), so turning the iPad later blanks nothing.
setTimeout(() => document.documentElement.classList.remove('launching'), 1000)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
