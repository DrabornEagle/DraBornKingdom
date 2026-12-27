import {
  createElement,
  CloudLightning,
  Tornado,
  Move,
  RotateCw,
  Layers,
  SunMedium,
  Eclipse,
  Bird,
  Bug,
  Grip,
  ChevronDown,
  ArrowUp,
  Wind,
  MapPinned,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Users,
  Settings,
  Swords,
  Shield,
  ChevronRight,
  X,
  Download,
  BookOpen,
  UserPlus,
  LogOut,
  Globe,
  WifiOff,
  ArrowRight,
  Gamepad2,
  Map,
  MapPin,
  Crown,
  ScrollText,
  Hammer,
  Backpack,
  Sun,
  Moon,
  Menu,
  ArrowBigUp,
  Hand,
  Apple,
  Heart,
  Drumstick,
  FlaskRound,
  Sparkles,
  Sword,
  Pickaxe,
  BowArrow,
  WandSparkles,
  Axe,
  Logs,
  Mountain,
  Sprout,
  PanelsTopLeft,
  Hourglass,
  BrickWall,
  Lamp,
  Gem,
  Snowflake,
  Box,
  Flame,
  Webhook,
  Orbit,
  Beef,
  Castle,
  Skull,
  Plus,
  Minus,
  ShieldCheck,
  Check,
  Compass,
  CloudRain,
  Trees,
  Footprints,
  Eye,
  RotateCcw,
  Crosshair,
  Smartphone,
  Music,
  ArrowLeft,
  LockKeyhole,
  Send,
  UserRound,
  Flag
} from 'lucide'
const icons = {
  CloudLightning,
  Tornado,
  Move,
  RotateCw,
  Layers,
  SunMedium,
  Eclipse,
  Bird,
  Bug,
  Grip,
  ChevronDown,
  ArrowUp,
  Wind,
  MapPinned,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Users,
  Settings,
  Swords,
  Shield,
  ChevronRight,
  X,
  Download,
  BookOpen,
  UserPlus,
  LogOut,
  Globe,
  WifiOff,
  ArrowRight,
  Gamepad2,
  Map,
  MapPin,
  Crown,
  ScrollText,
  Hammer,
  Backpack,
  Sun,
  Moon,
  Menu,
  ArrowBigUp,
  Hand,
  Apple,
  Heart,
  Drumstick,
  FlaskRound,
  Sparkles,
  Sword,
  Pickaxe,
  Bow: BowArrow,
  WandSparkles,
  Axe,
  Logs,
  Mountain,
  Sprout,
  PanelsTopLeft,
  Hourglass,
  BrickWall,
  Lamp,
  Gem,
  Snowflake,
  Box,
  Flame,
  Webhook,
  Orbit,
  Beef,
  Castle,
  Skull,
  Plus,
  Minus,
  ShieldCheck,
  Check,
  Compass,
  CloudRain,
  Trees,
  Footprints,
  Eye,
  RotateCcw,
  Crosshair,
  Smartphone,
  Music,
  ArrowLeft,
  LockKeyhole,
  Send,
  UserRound,
  Flag
}
export const $ = (q) => document.querySelector(q)
const cache = {}
export function icon(k) {
  let a = k.replace(/(^|-)(.)/g, (_, s, c) => c.toUpperCase())
  return (cache[k] ??= createElement(icons[a] || Gem, { 'aria-hidden': true, 'stroke-width': 1.8 }).outerHTML)
}
export const btn = (doit, label, i, cl = '') =>
  `<button class="${cl}" data-do="${doit}">${i ? icon(i) : ''}${label}</button>`
export const only = (a, k, l) =>
  `<button class="round" title="${l}" aria-label="${l}" data-do="${a}">${icon(k)}</button>`
export function toast(msg) {
  let e = $('#toast')
  e.textContent = msg
  e.className = 'shown'
  clearTimeout(e.timer)
  e.timer = setTimeout(() => (e.className = ''), 3000)
}
export function store(k, v) {
  try {
    localStorage.setItem('dbk:' + k, JSON.stringify(v))
  } catch {
    toast('Cihazda kayıt alanı kalmadı.')
  }
}
export function read(k, d) {
  try {
    return JSON.parse(localStorage.getItem('dbk:' + k)) ?? d
  } catch {
    return d
  }
}
export const prefs = {
  ...{
    kind: 0,
    music: 50,
    sfx: 65,
    mute: false,
    quality: matchMedia('(pointer:coarse)').matches ? 0 : 1,
    look: 60,
    first: false,
    lighting: true,
    autoFull: true
  },
  ...read('prefs', {})
}
prefs.shadows ??= prefs.quality > 0
export const auth = read('auth', {})
export const open = () => !$('#veil').hidden
export function close() {
  $('#veil').hidden = true
  $('#sheet').replaceChildren()
}
export function panel(title, content, cls = '') {
  document.exitPointerLock?.()
  $('#sheet').className = cls
  $('#sheet').innerHTML =
    `<div class="top"><h2 id="heading">${title}</h2>${only('close', 'x', 'Kapat')}</div><div class="content">${content}</div>`
  $('#veil').hidden = false
}
export const apiBase = import.meta.env.VITE_SERVER || 'https://draborn-kingdom.draborneagle.workers.dev'
export async function api(path, data = {}) {
  let opts = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(auth.token ? { Authorization: 'Bearer ' + auth.token } : {})
    },
    body: JSON.stringify({ name: auth.name, ...data })
  }
  try {
    let response = await fetch(apiBase + '/' + path, { ...opts, signal: AbortSignal.timeout(11500) })
    let v = await response.json()
    if (response.status === 401) {
      delete auth.name
      delete auth.token
      store('auth', {})
    }
    if (v.error) throw new Error(v.error)
    return v
  } catch (e) {
    throw new Error(
      e instanceof TypeError || e.name === 'TimeoutError'
        ? 'Sunucuya ulaşılamadı. Çevrimdışı oynayabilirsin.'
        : e.message
    )
  }
}
let ctx,
  audio,
  score = '',
  unlocked = false
export function unlock() {
  if (unlocked) return
  unlocked = true
  try {
    ctx = new AudioContext()
    ctx.resume()
  } catch {}
  music('day')
}
export function music(key) {
  if (!unlocked || (key === score && audio && !audio.paused)) return
  if (key !== score) {
    audio?.pause()
    score = key
    audio = new Audio('./score/' + key + '.mp3')
    audio.loop = true
  }
  if (!prefs.mute && prefs.music) {
    audio.volume = prefs.music * 0.01 * { day: 1, boss: 0.21, night: 0.51, tempest: 0.7 }[key]
    audio.play().catch(() => {})
  } else audio?.pause()
}
export function sound(k) {
  if (!ctx || prefs.mute || !prefs.sfx) return
  let hit = k === 'hit' || k === 'hurt',
    start = ctx.currentTime,
    d = hit ? 0.21 : k === 'swing' ? 0.24 : 0.12
  let gain = ctx.createGain()
  gain.connect(ctx.destination)
  gain.gain.setValueAtTime(0.001, start)
  gain.gain.linearRampToValueAtTime(prefs.sfx * 0.002, start + 0.008)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + d)
  let osc = ctx.createOscillator()
  osc.type = hit ? 'triangle' : 'sine'
  osc.frequency.setValueAtTime({ hit: 202, hurt: 155, swing: 390, click: 630, loot: 930 }[k] || 420, start)
  osc.frequency.exponentialRampToValueAtTime(hit ? 40 : k === 'swing' ? 114 : 520, start + d)
  osc.connect(gain)
  osc.start()
  osc.stop(start + d)
  if (hit || k === 'swing') {
    let s = ctx.createBufferSource(),
      b = ctx.createBuffer(1, ctx.sampleRate * d, ctx.sampleRate),
      a = b.getChannelData(0)
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1
    s.buffer = b
    let f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(hit ? 4500 : 490, start)
    f.frequency.exponentialRampToValueAtTime(hit ? 110 : 1900, start + d)
    s.connect(f)
    f.connect(gain)
    s.start()
  }
}
const loops = {}
let stormTimer, weatherBus
function playAmbience(key, gain) {
  const volume = !prefs.mute && !document.hidden && unlocked ? Math.min(1, gain * prefs.sfx * 0.01) : 0
  if (!volume && !loops[key]) return
  if (!loops[key]) {
    const a = (loops[key] = new Audio('./score/' + key + '.mp3'))
    a.loop = key !== 'thunder'
    a.volume = 0
  }
  const a = loops[key]
  a.volume = volume
  if (!volume) a.pause()
  else if (a.paused) a.play().catch(() => {})
}
export function thunder(meters) {
  if ((loops.thunder && !loops.thunder.paused) || stormTimer) return
  stormTimer = setTimeout(
    () => {
      stormTimer = null
      if (!weatherBus) return
      if (loops.thunder) loops.thunder.currentTime = 0
      playAmbience('thunder', 0.85 / (1 + meters * 0.026))
    },
    Math.min(1200, meters * 10)
  )
}
export function ambience(kind, d = 0, wet = false) {
  if (!kind) {
    clearTimeout(stormTimer)
    stormTimer = weatherBus = null
    for (let a of Object.values(loops)) a.pause()
    return
  }
  weatherBus = [kind, d, wet]
  const fraction = 1 / (1 + d * 0.045)
  playAmbience('twister', kind === 'tornado' ? 0.12 + 0.82 * fraction : 0)
  playAmbience('ashfall', kind === 'eruption' ? 0.1 + 0.54 * fraction : 0)
  playAmbience('downpour', kind === 'storm' ? 0.48 : kind === 'tornado' ? 0.3 : wet ? 0.17 : 0)
}
export function refreshAudio() {
  if (audio) {
    audio.pause()
    music(score)
  }
  if (weatherBus) ambience(...weatherBus)
  if (prefs.mute || !prefs.sfx) loops.thunder?.pause()
  $('#volume').innerHTML = icon(prefs.mute ? 'volume-x' : 'volume-2')
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    audio?.pause()
    for (const a of Object.values(loops)) a.pause()
  } else if (unlocked) {
    music(score)
    if (weatherBus) ambience(...weatherBus)
  }
})
