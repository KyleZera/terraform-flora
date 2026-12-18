import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

// Tự động reload 1 lần khi chunk React.lazy cũ bị thay thế sau mỗi lần rebuild/deploy
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('agritech_chunk_reloaded_at') || 0)
  if (Date.now() - last > 10000) {
    event.preventDefault()
    sessionStorage.setItem('agritech_chunk_reloaded_at', String(Date.now()))
    window.location.reload()
  }
})

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
