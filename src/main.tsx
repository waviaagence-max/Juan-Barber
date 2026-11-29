import React from 'react'
import ReactDOM from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './hooks/useAuth'
import { registerServiceWorker } from './lib/push'
import { initMotion } from './lib/motion'
import { supabase } from './lib/supabase'
import '@fontsource/bebas-neue/400.css'
import '@fontsource/kaushan-script/400.css'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/600.css'
import '@fontsource/manrope/700.css'
import '@fontsource/manrope/800.css'
import '@fontsource/playfair-display/500-italic.css'
import '@fontsource/playfair-display/700-italic.css'
import '@fontsource-variable/big-shoulders-display'
import './index.css'

initMotion()
if (import.meta.env.PROD) registerServiceWorker()

async function boot() {
  if (/access_token|type=recovery|error_description/.test(window.location.hash)) {
    const recovery = window.location.hash.includes('type=recovery')
    await supabase.auth.getSession()
    window.history.replaceState(null, '', `${window.location.pathname}${recovery ? '#/cuenta/nueva-clave' : '#/cuenta'}`)
  }
  render()
}

function render() {
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </React.StrictMode>
)
}

boot()
