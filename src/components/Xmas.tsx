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

const LOGO_URL = `${import.meta.env.BASE_URL}images/logo-juan-barber.webp`

export function Frost() {
  const mask = { WebkitMaskImage: `url(${LOGO_URL})`, maskImage: `url(${LOGO_URL})` }
  return (
    <>
      <span className="frost frost-tint" style={mask} aria-hidden />
      <span className="frost frost-snow" style={mask} aria-hidden />
      <svg viewBox="0 0 300 40" className="icicles" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="ice" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="0.22" stopColor="#ffffff" />
            <stop offset="0.55" stopColor="#bfe6ff" />
            <stop offset="1" stopColor="#7cc4f5" stopOpacity="0.75" />
          </linearGradient>
        </defs>
        <path
          d="M0 4 Q10 0 18 4 L14 22 L10 5 Q24 2 34 5 L30 34 L25 6 Q40 2 52 5 L49 18 L45 6 Q62 2 76 5 L72 38 L66 6 Q84 2 96 5 L93 24 L89 6 Q104 2 118 5 L115 30 L110 6 Q128 2 140 5 L137 16 L133 6 Q150 2 164 5 L160 36 L155 6 Q172 2 186 5 L183 22 L179 6 Q196 2 208 5 L205 28 L200 6 Q218 2 230 5 L227 17 L223 6 Q240 2 254 5 L250 32 L245 6 Q262 2 276 5 L273 20 L269 6 Q286 2 300 4 L300 0 L0 0 Z"
          fill="url(#ice)"
        />
      </svg>
    </>
  )
}
