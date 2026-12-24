import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// The design prototype has its own sample data and never loads the live database.
const appModule = window.location.pathname.replace(/\/$/, '') === '/prototype'
  ? import('./prototype/MobilePrototype')
  : import('./App')

appModule.then(({ default: App }) => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
