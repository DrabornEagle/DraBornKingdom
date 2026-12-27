import { R, SEA, rand, clamp, inside, safe, index, building, drop, npcs, caves } from './land.js'
import { moons, raidBosses, choose, advanceSky, changeSky, calm, bossSpell } from './events.js'
export const classes = ['Şövalye', 'İzci', 'Büyücü']
export const items = {
  sword: ['Şafak Kılıcı', 'sword'],
  pick: ['Demir Kazma', 'pickaxe'],
  bow: ['Gölge Yayı', 'bow'],
  staff: ['Yıldız Asası', 'wand-sparkles'],
  axe: ['Kor Baltası', 'axe'],
  apple: ['Elma', 'apple'],
  wood: ['Odun', 'logs'],
  stone: ['Taş', 'mountain'],
  soil: ['Toprak', 'sprout'],
  board: ['Kalas', 'panels-top-left'],
  sand: ['Kum', 'hourglass'],
  brick: ['Tuğla', 'brick-wall'],
  lamp: ['Fener', 'lamp'],
  crystal: ['Gök kristali', 'gem'],
  snow: ['Kar', 'snowflake'],
  ice: ['Buz', 'box'],
  coal: ['Kömür', 'flame'],
  silk: ['İpek', 'webhook'],
  potion: ['Can iksiri', 'flask-round'],
  sigil: ['Hiçlik mührü', 'orbit'],
  ember: ['Kadim öz', 'sparkles'],
  feast: ['Yol azığı', 'beef'],
  armor: ['Ejder zırhı', 'shield']
}
export const weapons = {
  sword: [22, 0.49, 3.65],
  pick: [11, 0.45, 3.85],
  bow: [26, 0.78, 32],
  staff: [35, 0.97, 25],
  axe: [46, 1.05, 4.5]
}
export const recipes = [
  ['board', 4, { wood: 1 }, 'Yapı'],
  ['brick', 3, { stone: 2, sand: 1 }, 'Yapı'],
  ['lamp', 3, { wood: 1, coal: 1 }, 'Yapı'],
  ['feast', 2, { apple: 2, wood: 1 }, 'İksir'],
  ['potion', 2, { apple: 1, crystal: 1 }, 'İksir'],
  ['bow', 1, { wood: 3, silk: 2 }, 'Silah'],
  ['staff', 1, { wood: 3, crystal: 4 }, 'Silah'],
  ['axe', 1, { stone: 5, wood: 2, coal: 2 }, 'Silah'],
  ['armor', 1, { stone: 10, ember: 1, crystal: 6 }, 'Silah'],
  ['sigil', 1, { crystal: 6, silk: 2, coal: 2 }, 'Rün']
]
export const creatures = {
  zombie: 'Mezar Kaçağı',
  spider: 'Diken Örümceği',
  void: 'Kül Yutan',
  moon: 'Kanlı Ay',
  wyrm: 'Buz Ejderi',
  raptor: 'Şimşek Anka',
  colossus: 'Köz Devi',
  scarab: 'Çöl Hükümdarı'
}
export function hero(kind, fun, save) {
  const state = {
    hp: 100,
    food: 100,
    xp: 0,
    level: 1,
    kills: 0,
    shrines: [],
    quest: [0, 0, 0],
    inv: { sword: 1, pick: 1, apple: 5, board: 8 },
    ...save
  }
  state.inv[['sword', 'bow', 'staff'][kind]] = 1
  if (fun) state.hp = 140
  if (fun) state.inv = Object.fromEntries(Object.keys(items).map((k) => [k, 99]))
  return state
}
export const threshold = (h) => h.level * 75
export const life = (h) => 90 + h.level * 10 + (h.inv.armor ? 40 : 0)
export function earn(h, xp) {
  h.xp += xp
  let up = false
  while (h.level < 60 && h.xp >= threshold(h)) {
    h.xp -= threshold(h)
    h.level++
    h.hp = life(h)
    up = true
  }
  if (h.level >= 60) h.xp = threshold(h)
  return up
}
export function craft(h, id, fun = false) {
  let r = recipes.find((a) => a[0] === id)
  if (!r) return false
  let costs = Object.entries(r[2])
  if (!fun && costs.some(([k, v]) => !(h.inv[k] >= v))) return false
  if (!fun) for (let [k, v] of costs) h.inv[k] -= v
  h.inv[id] = (h.inv[id] || 0) + r[1]
  return true
}
export function progress(h, q) {
  let n = npcs[q]
  return n.goal === 'kills' ? h.kills : h.inv[n.goal] || 0
}
export function quest(h, q) {
  let n = npcs[q]
  if (!n || h.quest[q] === 2) return false
  if (!h.quest[q]) {
    h.quest[q] = 1
    return 'Görev alındı'
  }
  if (progress(h, q) < n.count) return false
  if (n.goal !== 'kills') h.inv[n.goal] -= n.count
  h.quest[q] = 2
  for (let [k, v] of Object.entries(n.prize)) h.inv[k] = (h.inv[k] || 0) + v
  earn(h, n.xp)
  return 'Görev tamamlandı  +' + n.xp + ' XP'
}
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const round = (n) => Math.round(n * 100) / 100
export const coords = (x, y, z) => ({ x, y, z })
export const cycle = 480
export const isNight = (t) => t % cycle >= 300
export const clock = (t) => {
  let n = Math.floor(((((t % cycle) / cycle) * 24 + 5) % 24) * 60)
  return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
}
export const isBoss = (m) => m.kind === 'moon' || raidBosses.includes(m.kind)
export const titleFor = (m) =>
  m.kind === 'moon' ? (moons[m.variant] || moons.blood).name : creatures[m.kind]
export const range = (m) => (isBoss(m) ? (m.kind === 'void' ? 3 + m.phase : 4) : 0.55)
export function aim(p, m, w, land) {
  let d = distance(p, m),
    r = range(m),
    dx = m.x - p.x,
    dz = m.z - p.z,
    dy = m.y + (isBoss(m) ? 0 : 0.8) - p.y - 1.3
  if (Math.hypot(d, dy) > weapons[w][2] + r || !m.hp) return false
  if (
    d > r + 1 &&
    (-dx * Math.sin(p.yaw) - dz * Math.cos(p.yaw)) / d <
      (weapons[w][2] > 10 ? 0.958 : 0.22) - (r / Math.max(2, d)) * 0.6
  )
    return false
  let len = Math.hypot(d, dy)
  return !land.ray([p.x, p.y + 1.25, p.z], [dx / len, dy / len, dz / len], len - r - 0.15)
}
export class Realm {
  constructor(land, fun = false, save) {
    this.land = land
    this.fun = fun
    this.events = []
    this.time = save?.time ?? 66
    this.monsters = save?.monsters || []
    this.cool = new Map()
    this.weather = save?.weather || calm()
    this.zones = save?.zones || []
    this.previousWeather = save?.previousWeather
    this.previousMoon = save?.previousMoon || this.monsters.find((m) => m.kind === 'moon')?.variant
    this.serial = save?.serial ?? 5000
    if (!save) {
      const pts = [
        [5, 32],
        [-9, 33],
        [18, 8],
        [-18, 3],
        [22, -9],
        [-12, 39],
        [0, 42],
        ...caves.map(([x, z]) => [x, z + 6])
      ]
      for (let i = 0; i < 50; i++) {
        let [x, z] = pts[i] || [Math.floor(rand(i, 7) * 162 - 81), Math.floor(rand(i, 9) * 162 - 81)]
        if (safe(x, z) || Math.hypot(x, z - 22) < 10) continue
        this.spawn(i % 2 ? 'zombie' : 'spider', x + 0.5, z + 0.5, i + 1)
      }
    }
  }
  get boss() {
    return this.monsters.find((m) => isBoss(m) && m.hp > 0)
  }
  spawn(kind, x, z, id) {
    let max = {
        zombie: 62,
        spider: 44,
        void: 860,
        moon: 660,
        wyrm: 740,
        raptor: 810,
        colossus: 1040,
        scarab: 765
      }[kind],
      y = this.land.top(x, z)
    let m = { id, kind, x, z, y, yaw: 0, hp: max, max, phase: 1, age: 0, feed: 0, cd: 0 }
    if (isBoss(m)) m.y += kind === 'moon' ? 40 : 5
    this.monsters.push(m)
    return m
  }
  summon(kind, p, variant, natural = false) {
    if (typeof kind !== 'string' || !['moon', ...raidBosses].includes(kind)) return false
    if (this.boss && !(natural && kind === 'moon' && !this.monsters.some((m) => m.kind === 'moon' && m.hp)))
      return false
    if (kind === 'moon' && !isNight(this.time)) this.time = 300
    let d = kind === 'moon' ? 48 : 19
    let x = clamp(p.x - Math.sin(p.yaw) * d, -86, 86),
      z = clamp(p.z - Math.cos(p.yaw) * d, -86, 86)
    if (safe(x, z) && kind !== 'moon') {
      z = p.z + 18
      x = p.x
    }
    if (Math.hypot(x - p.x, z - p.z) < 12) {
      x = p.x * 0.58
      z = p.z * 0.58
    }
    let m = this.spawn(kind, x, z, ++this.serial)
    if (kind === 'moon') {
      m.variant =
        typeof variant === 'string' && Object.hasOwn(moons, variant)
          ? variant
          : choose(moons, this.previousMoon)
      this.previousMoon = m.variant
    }
    this.events.push({ t: 'rise', kind, variant: m.variant, id: m.id, who: natural ? null : p.name })
    return true
  }
  input(p, a) {
    let { t, x, y, z, b, w, id } = a,
      L = this.land
    if (t === 'weather' && this.fun) {
      changeSky(this, a.kind, p, true)
      return
    }
    if (t === 'dismiss' && this.fun && this.boss) {
      const id = this.boss.id
      this.boss.hp = 0
      this.zones = this.zones.filter((a) => a.owner !== id)
      this.events.push({ t: 'dismiss', id })
      return
    }
    if (t === 'time' && this.fun) {
      this.time = a.night ? 299.999 : 65
      this.cool.clear()
      return
    }
    if (t === 'summon') {
      if (this.fun || raidBosses.includes(a.kind))
        if (this.summon(a.kind, p, a.variant) && !this.fun) this.events.push({ t: 'spent', who: p.name })
      return
    }
    if (
      t === 'edit' &&
      [x, y, z, b].every(Number.isInteger) &&
      inside(x, y, z) &&
      y > 0 &&
      y < 52 &&
      Math.hypot(x + 0.5 - p.x, y - 0.8 - p.y, z + 0.5 - p.z) <= 6.5
    ) {
      let old = L.get(x, y, z)
      if (
        (!this.fun && safe(x, z) && !L.edits.has(index(x, y, z))) ||
        (!old && !b) ||
        (old && b) ||
        (b && !Object.values(building).includes(b))
      )
        return
      if (b && distance(p, { x: x + 0.5, z: z + 0.5 }) < 0.82 && y >= Math.floor(p.y) && y <= p.y + 1.8)
        return
      this.edit(x, y, z, b, p.name)
      return
    }
    if (t !== 'hit' || !Object.hasOwn(weapons, w)) return
    let m = this.monsters.find((m) => m.id === id)
    if (!m || !aim(p, m, w, L) || (this.cool.get(p.name) || 0) > this.time) return
    this.cool.set(p.name, this.time + weapons[w][1] * 0.8)
    let dmg = Math.round(
      weapons[w][0] *
        (1 + 0.065 * (p.level - 1)) *
        (p.kind === ['sword', 'bow', 'staff'].indexOf(w) ? 1.2 : 1)
    )
    m.hp = Math.max(0, m.hp - dmg)
    let shove = isBoss(m) ? 0 : w === 'axe' ? 1.7 : 0.65
    let nx = m.x - Math.sin(p.yaw) * shove,
      nz = m.z - Math.cos(p.yaw) * shove
    if (!L.get(Math.floor(nx), Math.floor(m.y + 0.6), Math.floor(nz))) {
      m.x = nx
      m.z = nz
    }
    this.events.push({
      t: 'hit',
      who: p.name,
      w,
      x: m.x,
      y: m.y + 1,
      z: m.z,
      id,
      dmg,
      dead: !m.hp,
      kind: m.kind
    })
    if (!m.hp) m.respawn = 42
  }
  edit(x, y, z, b, who) {
    let i = index(x, y, z),
      old = this.land.blocks[i]
    if (this.land.edits.size >= 10000 && !this.land.edits.has(i)) return
    this.land.change(i, b)
    this.events.push({ t: 'edit', i, b, old, who, item: drop(b || old) })
  }
  tick(dt, players) {
    let was = isNight(this.time)
    this.time = (this.time + dt) % cycle
    if (this.time < dt) this.cool.clear()
    if (!players.length) return
    let L = this.land,
      night = isNight(this.time)
    if (night && !was) this.summon('moon', players[0], null, true)
    if (!night)
      for (const m of this.monsters)
        if (m.kind === 'moon' && m.hp) {
          m.hp = 0
          this.events.push({ t: 'dawn', kind: 'moon', variant: m.variant })
        }
    advanceSky(this, dt, players)
    this.monsters = this.monsters.filter((m) => !isBoss(m) || m.hp)
    for (let m of this.monsters) {
      if (!m.hp) {
        if ((m.respawn -= dt) <= 0) m.hp = m.max
        continue
      }
      let p = players[0]
      for (let a of players) if (distance(a, m) < distance(p, m)) p = a
      let d = distance(p, m),
        boss = isBoss(m),
        dx = (p.x - m.x) / (d || 1),
        dz = (p.z - m.z) / (d || 1)
      m.age += dt
      m.cd -= dt
      if (!boss && d > 32) continue
      let speed = 0
      if (boss) {
        m.yaw = Math.atan2(dx, dz)
        let start = m.kind === 'moon',
          voidling = m.kind === 'void'
        speed = d > (start ? 6 : 5) ? (start ? 0.48 : voidling ? 1.25 : 2.55) : 0
        let high = start ? Math.max(4.8, 40 - m.age * 0.39) : 4.8
        m.y += (p.y + high + Math.sin(m.age * 1.8) * 0.6 - m.y) * Math.min(1, dt * 1.8)
        if (voidling) {
          m.phase = 1 + Number(m.feed >= 12) + Number(m.feed >= 32)
          if (m.age > (m.nextEat || 0)) {
            m.nextEat = m.age + 0.65 / m.phase
            for (let j = 0; j < 12; j++) {
              let x = Math.floor(m.x + (rand(m.feed, j, Math.floor(m.age)) - 0.5) * 29),
                z = Math.floor(m.z + (rand(j, m.feed, 42 + Math.floor(m.age)) - 0.5) * 29)
              if (!inside(x, 1, z) || safe(x, z)) continue
              let y = L.top(x, z, true) - 1
              if (y < 2) continue
              this.edit(x, y, z, 0, '@void')
              m.feed++
              break
            }
          }
        }
        if (m.kind === 'raptor') m.y += dt * 3
        if (m.kind === 'scarab' || m.kind === 'colossus')
          m.y += (L.top(m.x, m.z) + (m.kind === 'scarab' ? 1.9 : 4.2) - m.y) * Math.min(1, dt * 5)
        if (!bossSpell(this, m, p, d) && m.cd <= 0 && d < 14) {
          m.cd = start ? 4 : 3
          this.events.push({
            t: 'wound',
            who: p.name,
            dmg: 10 + 3 * m.phase,
            id: m.id,
            x: m.x,
            y: m.y,
            z: m.z
          })
        }
      } else {
        let angry = d < (night ? 22 : 10) && !safe(p.x, p.z)
        if (angry) {
          m.yaw = Math.atan2(dx, dz)
          speed = d > 1.35 ? (m.kind === 'spider' ? 2.9 : 1.72) : 0
          if (d < 1.85 && Math.abs(m.y - p.y) < 2 && m.cd <= 0) {
            m.cd = 1.6
            this.events.push({
              t: 'wound',
              who: p.name,
              dmg: night ? 12 : 8,
              id: m.id,
              x: m.x,
              y: m.y,
              z: m.z
            })
          }
        } else {
          m.yaw = m.id + Math.floor(m.age / 5) * 2.4
          dx = Math.sin(m.yaw)
          dz = Math.cos(m.yaw)
          speed = 0.46
        }
      }
      if (!boss && d < 14) {
        for (let n of this.monsters) {
          if (n === m || !n.hp || Math.abs(n.z - m.z) > 1.4 || Math.abs(n.x - m.x) > 1.4) continue
          let gap = distance(n, m)
          if (gap > 0 && gap < 1.4) {
            let push = ((1.4 - gap) * dt * 2) / gap
            m.x += (m.x - n.x) * push
            m.z += (m.z - n.z) * push
          }
        }
      }
      let x = clamp(m.x + dx * speed * dt, -R + 1, R - 1),
        z = clamp(m.z + dz * speed * dt, -R + 1, R - 1)
      if (!boss) {
        let y = L.ground(x, z, m.y)
        if (y < SEA - 2 || y > m.y + 1.1 || safe(x, z) || L.get(Math.floor(x), y + 1, Math.floor(z))) continue
        m.y = y
      }
      m.x = x
      m.z = z
    }
  }
  save() {
    let { time, monsters, weather, previousWeather, zones, serial, previousMoon } = this
    return { time, monsters, weather, previousWeather, zones, serial, previousMoon }
  }
}
