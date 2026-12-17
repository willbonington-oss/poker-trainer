import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './ui/theme.css'
import App from './App.tsx'
import { watchForUpdates } from './pwa'

// Installs the offline copy. When a new version is found it loads straight away.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (reg) watchForUpdates(reg)
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
