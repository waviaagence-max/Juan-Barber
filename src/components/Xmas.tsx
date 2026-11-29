import { useEffect, useRef } from 'react'

export function SantaHat({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 100" className={`santa-hat ${className}`} aria-hidden>
      <defs>
        <linearGradient id="hat-r" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff4b4b" />
          <stop offset="0.55" stopColor="#d4162c" />
          <stop offset="1" stopColor="#8f0d1c" />
        </linearGradient>
        <radialGradient id="hat-w" cx="0.4" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#cfd6e0" />
        </radialGradient>
      </defs>
      <path d="M22 74 C24 40 48 12 78 10 C96 9 108 22 110 40 C102 30 92 28 84 34 C92 46 96 60 96 74 Z" fill="url(#hat-r)" stroke="#5a0711" strokeWidth="2" />
      <path d="M40 40 C50 26 62 20 76 18" fill="none" stroke="#ff8f8f" strokeWidth="3" strokeLinecap="round" opacity="0.6" />
      <circle cx="109" cy="44" r="10" fill="url(#hat-w)" stroke="#9aa3b0" strokeWidth="1.5" />
      <rect x="12" y="68" width="94" height="22" rx="11" fill="url(#hat-w)" stroke="#9aa3b0" strokeWidth="1.5" />
    </svg>
  )
}

export function Snow() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const ctx = c.getContext('2d')!
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    let w = 0
    let h = 0
    const size = () => {
      w = window.innerWidth
      h = window.innerHeight
      c.width = w * dpr
      c.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    size()
    const n = Math.min(90, Math.round(w / 6))
    const flakes = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.6, v: 0.4 + Math.random() * 1.1, p: Math.random() * 6.28, o: 0.35 + Math.random() * 0.55 }))
    let raf = 0
    let t = 0
    const tick = () => {
      t += 0.012
      ctx.clearRect(0, 0, w, h)
      for (const f of flakes) {
        f.y += f.v
        f.x += Math.sin(t + f.p) * 0.5
        if (f.y > h + 4) {
          f.y = -4
          f.x = Math.random() * w
        }
        ctx.globalAlpha = f.o
        ctx.fillStyle = '#fff'
        ctx.beginPath()
        ctx.arc(f.x, f.y, f.r, 0, 6.28)
        ctx.fill()
      }
      raf = requestAnimationFrame(tick)
    }
    const vis = () => {
      cancelAnimationFrame(raf)
      if (!document.hidden) raf = requestAnimationFrame(tick)
    }
    vis()
    window.addEventListener('resize', size)
    document.addEventListener('visibilitychange', vis)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', size)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])
  return <canvas ref={ref} className="pointer-events-none fixed inset-0 z-[35] h-full w-full" aria-hidden />
}
