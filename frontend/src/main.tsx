import '@fontsource/mukta/400.css'
import '@fontsource/mukta/600.css'
import '@fontsource/tiro-devanagari-hindi/400.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { LangProvider } from './i18n'
import './index.css'
import { ThemeProvider } from './theme'

document.documentElement.lang = localStorage.getItem('lang') || 'en'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </LangProvider>
  </StrictMode>,
)

// opens without internet from the second visit on
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {})
