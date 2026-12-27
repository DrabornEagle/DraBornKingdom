import { $, btn, only, icon, read, store, prefs } from './ui.js'
const img = (i) => '<img src="./portrait-' + i + '.webp" alt="">'
export const hudFrame = (kind) => `
 <div id="stats"><button data-do="bag">${img(kind)}<b id="lvl"></b></button>
 <div><span id="role"></span><div class="meter health"><i></i><b></b></div><div class="meter hunger"><i></i></div><div class="meter xp"><i></i></div></div></div>
 <div id="hudright"><button id="where" data-do="map"></button>${only('map', 'map', 'Harita (M)')}${only('pause', 'menu', 'Menü')}</div>
 <div id="boss" hidden></div><div id="tags"></div><div id="cross"></div>
 <div id="way"></div><div id="hints"></div>
 <div id="bottom">${only('bag', 'backpack', 'Çanta (B)')}<div id="bar"></div>${only('craft', 'hammer', 'Üretim (C)')}</div>
 <div id="joystick"><div></div></div>
 <div id="touch"><button id="use" class="round" aria-label="Kullan">${icon('sword')}</button>${only('jump', 'arrow-big-up', 'Zıpla')}${only('talk', 'hand', 'Konuş')}</div>
 <button id="book" data-do="journal">${icon('scroll-text')}<span>Görevler</span></button>
 <div id="hurt"></div>`
const controls = {
  profile: '#stats',
  journal: '#book',
  zone: '#where',
  map: '#hudright .round[data-do="map"]',
  menu: '#hudright .round[data-do="pause"]',
  bag: '#bottom [data-do="bag"]',
  craft: '#bottom [data-do="craft"]',
  belt: '#bar',
  stick: '#joystick',
  use: '#use',
  jump: '#touch [data-do="jump"]',
  talk: '#touch [data-do="talk"]'
}
const mode = () => (innerWidth > innerHeight ? 'wide' : 'tall')
let saved = read('layout', {}),
  draft,
  drag,
  cleanup
const fit = (value, extent, size, pad1, pad2) =>
  Math.max(pad1 + extent / 2, Math.min(size - pad2 - extent / 2, value))
function move(el, x, y) {
  const r = el.getBoundingClientRect()
  if (!r.width) return
  const safe = getComputedStyle($('#hud'))
  const pad = (edge) => Math.max(5, parseFloat(safe.getPropertyValue('padding-' + edge)) || 0)
  const tx = fit(x, r.width, innerWidth, pad('left'), pad('right')),
    ty = fit(y, r.height, innerHeight, pad('top'), pad('bottom'))
  const dx = Math.round(tx - r.x - r.width / 2 + Number(el.dataset.dx || 0)),
    dy = Math.round(ty - r.y - r.height / 2 + Number(el.dataset.dy || 0))
  el.dataset.dx = dx
  el.dataset.dy = dy
  el.style.translate = dx + 'px ' + dy + 'px'
  return [tx / innerWidth, ty / innerHeight]
}
export function placeControls() {
  let positions = (draft || saved)[mode()] || {}
  for (const [key, q] of Object.entries(controls)) {
    const el = $(q)
    if (!el) continue
    el.dataset.control = key
    const p = positions[key]
    if (p) move(el, p[0] * innerWidth, p[1] * innerHeight)
    else if (el.style.translate) {
      el.style.translate = ''
      el.dataset.dx = el.dataset.dy = 0
    }
  }
}
window.addEventListener('resize', () => {
  drag = null
  requestAnimationFrame(placeControls)
})
export const editing = () => !!draft
export function editControls(game) {
  if (draft) return
  draft = structuredClone(saved)
  const veil = $('#veil'),
    hud = $('#hud')
  if (!game) {
    hud.innerHTML = hudFrame(prefs.kind)
    $('#role').textContent = 'Gezgin'
    $('#lvl').textContent = '1'
    $('#where').innerHTML = 'Güneş Vadisi<small>12:00</small>'
    $('#bar').innerHTML = ['sword', 'pickaxe', 'apple', 'panels-top-left', 'mountain', 'logs']
      .map((k, i) => btn('slot/' + i, '', k, i ? '' : 'active'))
      .join('')
  }
  const bar = document.createElement('aside')
  bar.id = 'arrange'
  bar.innerHTML =
    '<div><b>Kontrolleri sürükle</b><small>Yatay ve dikey düzenler ayrı kaydedilir.</small></div>' +
    only('dock', 'chevron-down', 'Araçları taşı') +
    only('defaults', 'rotate-ccw', 'Varsayılana dön') +
    only('cancel-layout', 'x', 'İptal') +
    btn('save-layout', 'Kaydet', 'check', 'gold')
  veil.classList.add('editing')
  veil.append(hud, bar)
  const controller = new AbortController()
  const listen = (type, fn) => hud.addEventListener(type, fn, { capture: true, signal: controller.signal })
  placeControls()
  for (const el of hud.querySelectorAll('[data-control]')) el.tabIndex = 0
  function update(el, x, y) {
    const pos = move(el, x, y)
    if (pos) (draft[mode()] ??= {})[el.dataset.control] = pos
  }
  listen('click', (e) => {
    e.stopPropagation()
    e.preventDefault()
  })
  listen('pointerdown', (e) => {
    e.stopPropagation()
    const el = e.target.closest('[data-control]')
    if (!el || drag) return
    e.preventDefault()
    el.focus({ preventScroll: true })
    const r = el.getBoundingClientRect()
    drag = { el, id: e.pointerId, ox: r.x + r.width / 2 - e.clientX, oy: r.y + r.height / 2 - e.clientY }
    el.classList.add('grabbed')
    el.setPointerCapture(e.pointerId)
  })
  listen('pointermove', (e) => {
    e.stopPropagation()
    if (e.pointerId === drag?.id) update(drag.el, e.clientX + drag.ox, e.clientY + drag.oy)
  })
  listen('pointerup', (e) => {
    if (e.pointerId === drag?.id) update(drag.el, e.clientX + drag.ox, e.clientY + drag.oy)
  })
  listen('lostpointercapture', (e) => {
    e.target.classList.remove('grabbed')
    if (e.pointerId === drag?.id) drag = null
  })
  listen('keydown', (e) => {
    const el = e.target.closest('[data-control]'),
      dir = { ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1] }[e.key]
    if (!dir || !el) return
    e.preventDefault()
    let r = el.getBoundingClientRect(),
      step = e.shiftKey ? 12 : 2
    update(el, r.x + r.width * 0.5 + step * dir[0], r.y + r.height * 0.5 + step * dir[1])
  })
  cleanup = () => {
    controller.abort()
    for (const el of hud.querySelectorAll('[data-control]')) {
      el.classList.remove('grabbed')
      el.removeAttribute('tabindex')
    }
    bar.remove()
    veil.classList.remove('editing')
    $('#world').append(hud)
    if (!game) hud.replaceChildren()
    drag = draft = cleanup = null
    placeControls()
  }
}
export function layoutAction(a) {
  if (a === 'defaults') {
    draft[mode()] = {}
    placeControls()
  } else if (a === 'dock') $('#arrange').classList.toggle('lower')
  else if (a === 'save-layout' || a === 'cancel-layout') {
    if (a === 'save-layout') {
      saved = draft
      store('layout', saved)
    }
    cleanup()
  }
}
