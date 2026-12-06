import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './app/App'
import { lang } from './i18n'
import './app/styles.css'

document.documentElement.lang = lang() === 'sr' ? 'sr-Latn' : 'en'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
