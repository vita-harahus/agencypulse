import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import { Toaster } from 'sonner'
import './index.css'
import App from './App'
import { AppDataProvider } from './store/AppData'
import { applyTheme } from './lib/theme'

applyTheme()

// Static hosts without rewrites (GitHub Pages, an iframe preview) build with VITE_ROUTER=hash.
const Router = import.meta.env.VITE_ROUTER === 'hash' ? HashRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <AppDataProvider>
        <App />
        <Toaster
          position="bottom-right"
          toastOptions={{
            style: {
              borderRadius: 16,
              fontSize: 13,
              background: 'var(--surface)',
              color: 'var(--ink)',
              border: '1px solid var(--line)',
            },
          }}
        />
      </AppDataProvider>
    </Router>
  </StrictMode>,
)
