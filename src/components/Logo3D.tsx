import { useEffect, useRef } from 'react'
import { LOGO_SRC } from './ui'
import { Frost, SantaHat } from './Xmas'

const DEPTH = 9

export default function Logo3D({ className = '' }: { className?: string }) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let tx = 0
    let ty = 0
    let raf = 0
    const apply = () => {
      raf = 0
      const ry = reduce ? 0 : window.scrollY * 0.3 + tx
      el.style.setProperty('--ry', `${ry}deg`)
      el.style.setProperty('--rx', `${reduce ? 0 : 8 + ty}deg`)
    }
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(apply)
    }
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return
      tx = (e.clientX / window.innerWidth - 0.5) * 30
      ty = -(e.clientY / window.innerHeight - 0.5) * 16
      queue()
    }
    apply()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => {
      window.removeEventListener('scroll', queue)
      window.removeEventListener('pointermove', onMove)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className={`logo3d-stage ${className}`}>
      <div className="logo3d-float">
        <div ref={ref} className="logo3d">
          {Array.from({ length: DEPTH }, (_, i) => (
            <img
              key={i}
              src={LOGO_SRC}
              alt=""
              aria-hidden
              className="l-layer"
              style={{ transform: `translateZ(${-(i + 1) * 1.6}px)`, filter: `brightness(${0.55 - i * 0.04}) saturate(1.1)` }}
            />
          ))}
          <img src={LOGO_SRC} alt="" aria-hidden className="l-layer l-back" style={{ transform: `translateZ(${-(DEPTH + 1) * 1.6}px) rotateY(180deg)` }} />
          <div className="l-front relative" style={{ transform: 'translateZ(1px)' }}>
            <img src={LOGO_SRC} alt="Juan Barber" />
            <Frost />
            <SantaHat />
            <span className="pole-glass" aria-hidden>
              <span className="pole-spin" />
              <span className="pole-shade" />
            </span>
          </div>
        </div>
      </div>
      <div className="logo3d-shadow mx-auto -mt-2 h-5 w-2/3 rounded-[50%] bg-black/70 blur-md" />
    </div>
  )
}
