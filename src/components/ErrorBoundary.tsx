import { Component, type ReactNode } from 'react'

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="font-poster text-[40px] leading-none">Algo se ha torcido</p>
        <p className="max-w-xs text-zinc-400">Esta pantalla no ha cargado bien. Vuelve a intentarlo.</p>
        <button
          className="btn-primary"
          onClick={() => {
            this.setState({ failed: false })
            window.location.reload()
          }}
        >
          Recargar
        </button>
      </div>
    )
  }
}
