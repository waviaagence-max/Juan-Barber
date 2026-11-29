let label: HTMLLabelElement | null = null

function iosSwitch() {
  if (label) return label
  label = document.createElement('label')
  label.setAttribute('aria-hidden', 'true')
  label.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0;pointer-events:none'
  const input = document.createElement('input')
  input.type = 'checkbox'
  input.setAttribute('switch', '')
  input.tabIndex = -1
  label.appendChild(input)
  document.body.appendChild(label)
  return label
}

export function haptic(kind: 'light' | 'medium' | 'success' = 'light') {
  try {
    if ('vibrate' in navigator) {
      navigator.vibrate(kind === 'success' ? [12, 60, 18] : kind === 'medium' ? 16 : 8)
      return
    }
    iosSwitch().click()
    if (kind === 'success') setTimeout(() => iosSwitch().click(), 110)
  } catch {
    /* sin soporte */
  }
}
