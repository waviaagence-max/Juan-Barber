import { haptic } from './haptics'

const REVEAL = '.card, .reveal, .section-title, [data-reveal]'
const RIPPLE = 'button, a.btn, .btn, .btn-primary, .btn-outline, .btn-ghost, .chip, [data-ripple]'

export function initMotion() {
  if (typeof window === 'undefined') return
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>(RIPPLE)
      if (!el || el.hasAttribute('disabled')) return
      if (el.matches('.btn, .btn-primary, .btn-outline, .btn-ghost, .btn-danger, .chip, [data-haptic]')) haptic()
      if (reduce) return
      const r = el.getBoundingClientRect()
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
      const host = document.createElement('span')
      host.className = 'ripple-host'
      const dot = document.createElement('span')
      const d = Math.max(r.width, r.height) * 2.2
      dot.className = 'ripple'
      dot.style.width = dot.style.height = `${d}px`
      dot.style.left = `${e.clientX - r.left - d / 2}px`
      dot.style.top = `${e.clientY - r.top - d / 2}px`
      host.appendChild(dot)
      el.appendChild(host)
      setTimeout(() => host.remove(), 650)
    },
    { passive: true }
  )

  if (reduce || !('IntersectionObserver' in window)) return

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue
        en.target.classList.add('rv-in')
        io.unobserve(en.target)
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.05 }
  )

  const seen = new WeakSet<Element>()
  const scan = (root: ParentNode) => {
    const list = root.querySelectorAll<HTMLElement>(REVEAL)
    list.forEach((el) => {
      if (seen.has(el) || el.closest('[role="dialog"], header, nav, .no-reveal')) return
      seen.add(el)
      const sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0
      el.style.setProperty('--rv-d', `${Math.min(sib, 6) * 55}ms`)
      el.classList.add('rv')
      io.observe(el)
    })
  }

  let queued = false
  new MutationObserver(() => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      scan(document.body)
    })
  }).observe(document.body, { childList: true, subtree: true })
  scan(document.body)
}
