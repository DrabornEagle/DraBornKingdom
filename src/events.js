import { safe, clamp, SEA } from './land.js'

// All randomness that affects combat lives in the room. Clients animate the supplied snapshot.
export const moons = {
  blood: {
    name: 'Kanlı Ay',
    stone: 0xa99587,
    shadow: 0x615365,
    glow: 0xff203d,
    rim: 0xff6659,
    move: 'blood'
  },
  flame: {
    name: 'Alev Ayı',
    stone: 0x953821,
    shadow: 0x521e23,
    glow: 0xff4708,
    rim: 0xffc23d,
    move: 'flare'
  },
  frost: {
    name: 'Kırağı Ayı',
    stone: 0x96eaff,
    shadow: 0x275597,
    glow: 0x27caff,
    rim: 0xd5ffff,
    move: 'frost'
  },
  dune: { name: 'Kum Ayı', stone: 0xe6a555, shadow: 0x995729, glow: 0xffb72d, rim: 0xffee98, move: 'sand' },
  magma: {
    name: 'Yanardağ Ayı',
    stone: 0x41303b,
    shadow: 0x241f30,
    glow: 0xff3000,
    rim: 0xff8e0a,
    move: 'magma'
  }
}
export const raidBosses = ['void', 'wyrm', 'raptor', 'colossus', 'scarab']
export const forecasts = {
  clear: ['Açık gökyüzü', 'sun'],
  storm: ['Yıldırım fırtınası', 'cloud-lightning'],
  tornado: ['Hortum', 'tornado'],
  eruption: ['Volkan patlaması', 'mountain']
}
export const attacks = {
  blood: 0xff1546,
  bolt: 0x98a3ff,
  flare: 0xff5921,
  frost: 0x4efcff,
  sand: 0xffc334,
  magma: 0xff4108,
  quake: 0xff8b32
}
export function choose(object, previous) {
  const options = Object.keys(object).filter((k) => k !== previous && k !== 'clear')
  return options[Math.floor(Math.random() * options.length)]
}
export const calm = () => ({ kind: 'clear', left: 78, age: 0 })
export function changeSky(w, kind, p, manual = false) {
  if (typeof kind !== 'string' || !Object.hasOwn(forecasts, kind)) return
  w.zones = w.zones.filter((a) => a.owner)
  const f = (w.weather = calm())
  if (kind !== 'clear') {
    // Aim alongside the castle, even for players summoning from the bridge.
    let angle = p.yaw + 0.53
    let x = p.x - 32 * Math.sin(angle),
      z = p.z - 32 * Math.cos(angle)
    if (safe(p.x, p.z) && p.z > 10) {
      x = p.x
      z = p.z + 32
    }
    if (safe(x, z)) x = x < 0 ? -23 : 23
    if (Math.abs(x) > 90) x = p.x * 0.6
    if (Math.abs(z) > 90) z = p.z * 0.6
    Object.assign(f, {
      kind,
      left: kind === 'storm' ? 45 : 55,
      cx: x,
      cz: z,
      x,
      z,
      dir: Math.atan2(p.x - x, p.z - z),
      pulse: 1.2
    })
    f.y = Math.max(SEA, w.land.top(x, z))
    w.previousWeather = kind
  }
  w.events.push({ t: 'sky', ...f, who: manual ? p.name : null })
}
export function warn(w, move, x, z, r, delay, owner = 0) {
  x = clamp(x, -94, 94)
  z = clamp(z, -94, 94)
  let y = Math.max(SEA + 0.5, w.land.top(x, z))
  w.zones.push({ id: ++w.serial, move, x, z, y, r, left: delay, delay, owner })
}
export function advanceSky(w, dt, players) {
  let f = w.weather
  f.age += dt
  if ((f.left -= dt) <= 0) {
    changeSky(
      w,
      f.kind === 'clear' ? choose(forecasts, w.previousWeather) : 'clear',
      players[Math.floor(Math.random() * players.length)]
    )
    f = w.weather
  }
  if (f.kind === 'tornado') {
    const progress = 19 - 19 * Math.cos(f.age * 0.156),
      veer = 6 * Math.sin(f.age * 0.39)
    f.x = clamp(f.cx + progress * Math.sin(f.dir) + veer * Math.cos(f.dir), -93, 93)
    f.z = clamp(f.cz + progress * Math.cos(f.dir) - veer * Math.sin(f.dir), -93, 93)
    f.y = Math.max(SEA, w.land.top(f.x, f.z))
  }
  if (f.kind !== 'clear' && (f.pulse -= dt) <= 0) {
    let volcano = f.kind === 'eruption'
    let p = players[Math.floor(Math.random() * players.length)]
    let radius = Math.random() < 0.36 ? 1 : 12 + Math.random() * 12,
      theta = p.yaw + Math.random() * 1.7 - 0.85
    warn(
      w,
      volcano ? 'magma' : 'bolt',
      p.x - radius * Math.sin(theta),
      p.z - radius * Math.cos(theta),
      volcano ? 3.1 : 2.6,
      volcano ? 2.25 : 1.5
    )
    f.pulse = (volcano ? 2.1 : 3.1) + Math.random() * 2
  }
  w.zones = w.zones.filter((a) => {
    if (a.owner && !w.monsters.some((m) => m.hp && m.id === a.owner)) return false
    if ((a.left -= dt) > 0) return true
    w.events.push({ t: 'impact', ...a })
    for (const p of players) {
      if (Math.hypot(a.x - p.x, a.z - p.z) > a.r || Math.abs(a.y - p.y) > 3.5 || (!a.owner && safe(p.x, p.z)))
        continue
      w.events.push({
        t: 'wound',
        who: p.name,
        dmg: a.move === 'quake' ? 22 : 15,
        id: a.owner,
        move: a.move,
        x: a.x,
        y: a.y,
        z: a.z
      })
    }
    return false
  })
}
export function bossSpell(w, m, p, d) {
  if (m.kind === 'void' || m.kind === 'wyrm') return false
  if (m.cd > 0 || d > 36) return true
  m.cd = m.hp < m.max / 2 ? 4.1 : 5.8
  const cast = (move, x, z, r, t) => warn(w, move, x, z, r, t, m.id)
  if (m.kind === 'raptor') {
    // A staggered lightning line. Dodge perpendicular to the wings.
    for (let i = -1; i <= 1; i++)
      cast('bolt', p.x + i * 5 * Math.cos(m.yaw), p.z - i * 5 * Math.sin(m.yaw), 2.85, 1.36 + i * 0.26)
  } else if (m.kind === 'colossus') {
    cast('quake', p.x, p.z, 5.3, 1.95)
    for (let side of [-1, 1])
      cast('magma', p.x + side * 6 * Math.sin(m.yaw), p.z + side * 6 * Math.cos(m.yaw), 2.6, 2.48)
  } else if (m.kind === 'scarab') {
    for (let i = 0; i < 5; i++)
      cast('sand', p.x + 4 * Math.cos(i * 1.257), p.z + 4 * Math.sin(i * 1.257), 2.25, 1.25 + i * 0.19)
    cast('sand', p.x, p.z, 2.1, 2.6)
  } else {
    const move = (moons[m.variant] || moons.blood).move
    cast(move, p.x, p.z, move === 'magma' ? 4.6 : 3.4, 1.84)
    if (move === 'frost' || move === 'flare') {
      for (let s of [-1, 1]) cast(move, p.x + 5 * s, p.z + 3, 2.8, 2.32)
    }
  }
  return true
}
