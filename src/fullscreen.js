import { prefs, toast, icon } from './ui.js'
const root = document.documentElement
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement)
const standalone = () =>
  navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches
const supported = () => root.requestFullscreen || root.webkitRequestFullscreen
let armed = false,
  landscape = false,
  busy = false
const prompt = document.createElement('button')
prompt.id = 'fullHint'
prompt.hidden = true
prompt.innerHTML = icon('maximize') + 'Tam ekran'
document.body.append(prompt)
function ready(v) {
  armed = v
  prompt.hidden = !v
}
async function enter(auto) {
  if (!supported() || busy || isFull()) return
  busy = true
  try {
    await supported().call(root)
    ready(false)
  } catch {
    if (auto) ready(landscape && prefs.autoFull)
    else toast('Bu tarayıcı tam ekranı engelledi.')
  } finally {
    busy = false
  }
}
export function toggleFull() {
  ready(false)
  if (isFull()) return (document.exitFullscreen || document.webkitExitFullscreen).call(document)
  if (!supported()) return toast('Tam ekran için oyunu ana ekrana ekleyip oradan aç.')
  return enter(false)
}
export function orientation(force = false) {
  const wide = innerWidth > innerHeight
  const changed = wide !== landscape
  landscape = wide
  if (!prefs.autoFull || !wide || standalone() || isFull()) {
    ready(false)
    return
  }
  if (!supported() || (!changed && force !== true) || location.hostname === 'appassets.androidplatform.net')
    return
  if (!navigator.maxTouchPoints && !matchMedia('(pointer:coarse)').matches) return
  if (document.activeElement?.matches('input,textarea')) return
  enter(true)
}
function activate(e) {
  if (
    !armed ||
    !e.isTrusted ||
    e.target.closest?.('input,a,[data-do="fullscreen"],[data-do="switch/autoFull"]')
  )
    return
  if (landscape && prefs.autoFull) enter(true)
}
document.addEventListener('pointerup', activate, true)
document.addEventListener('touchend', activate, { capture: true, passive: true })
prompt.onclick = () => enter(false)
window.addEventListener('resize', orientation)
screen.orientation?.addEventListener('change', () => requestAnimationFrame(() => orientation()))
document.addEventListener('fullscreenchange', () => ready(false))
document.addEventListener('webkitfullscreenchange', () => ready(false))
orientation()
