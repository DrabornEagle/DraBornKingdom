import { hudFrame, placeControls, editing, layoutAction } from './layout.js'
import { raidBosses, moons, forecasts } from './events.js'
import { Land, index, shrines, building, biome, regions, inside, npcs, clamp, SEA, safe, R } from './land.js'
import {
  Realm,
  hero,
  weapons,
  classes,
  isBoss,
  aim,
  life,
  threshold,
  round,
  earn,
  quest,
  progress,
  items,
  creatures,
  titleFor,
  recipes,
  craft,
  distance,
  clock,
  isNight
} from './rules.js'
import { View } from './view.js'
import { Atlas } from './map.js'
import {
  $,
  icon,
  btn,
  only,
  apiBase,
  api,
  prefs,
  auth,
  store,
  read,
  music,
  ambience,
  thunder,
  sound,
  toast,
  panel,
  close,
  open
} from './ui.js'
const img = (i) => '<img src="./portrait-' + i + '.webp" alt="">'
const list = (obj) =>
  Object.entries(obj)
    .map(([k, v]) => items[k][0] + ' ×' + v)
    .join(' · ')
export class Game {
  constructor(options) {
    Object.assign(this, options)
    this.keys = {}
    this.axis = [0, 0]
    this.listeners = new AbortController()
    this.score = ''
    this.fx = []
    this.people = []
    this.cool = 0
    this.since = 0
    this.lastSend = 0
    this.infoTimer = 0
    this.vy = 0
    this.p = {
      x: 0.5,
      y: 16,
      z: 22.5,
      yaw: 0,
      pitch: 0.045,
      name: auth.name || 'Misafir',
      kind: prefs.kind,
      level: 1,
      attack: 0,
      walk: false
    }
    this.saveKey = 'hero:' + (auth.name || 'guest')
    this.localKey = 'local:' + (auth.name || 'guest') + ':' + this.fun
    this.h = hero(prefs.kind, this.fun, this.fun ? null : read(this.saveKey, null))
    this.h.hp = Math.max(1, this.h.hp)
    this.p.level = this.h.level
    this.slots = [
      ['sword', 'bow', 'staff'][prefs.kind],
      'pick',
      'apple',
      'board',
      this.fun ? 'axe' : 'stone',
      this.fun ? ['staff', 'staff', 'bow'][prefs.kind] : 'wood'
    ]
    this.slot = this.slots[0]
  }
  async start() {
    this.canvas = $('#screen')
    if (
      !this.canvas.getContext('webgl2', {
        antialias: prefs.quality > 0,
        alpha: false,
        powerPreference: 'high-performance'
      })
    )
      throw Error('WebGL 2 gerekli. Chrome veya Android System WebView uygulamasını güncelle.')
    this.land = new Land()
    let file = this.offline && read(this.localKey, null)
    if (file) for (let [i, b] of file.edits) this.land.change(i, b)
    this.world = new Realm(this.land, this.fun, file?.world)
    this.people = [this.p]
    if (!this.offline) await this.connect()
    if (!this.land.get(0, 15, 22) || this.collide(0.5, 16, 22.5)) this.returnHome()
    this.view = new View(this.canvas, this.land, this.p, prefs)
    this.atlas = new Atlas(this)
    this.hud()
    this.controls()
    this.live = true
    this.saveTimer = setInterval(() => this.save(), 30000)
    this.last = performance.now()
    this.frame = requestAnimationFrame((t) => this.run(t))
    if (import.meta.env.DEV) window.realm = this
  }
  async connect() {
    const data = await api('ticket', { code: this.code, fun: this.fun, kind: prefs.kind })
    let ws = (this.ws = new WebSocket(
      apiBase.replace(/^http/, 'ws') + '/socket?room=' + data.room,
      data.ticket
    ))
    this.p.name = data.name
    await new Promise((resolve, reject) => {
      let timeout = setTimeout(() => {
        reject(Error('Dünya yanıt vermedi. Tek oyuncuyu deneyebilirsin.'))
        ws.close()
      }, 14000)
      ws.onmessage = (e) => {
        let d = JSON.parse(e.data)
        if (d.t === 'welcome') {
          clearTimeout(timeout)
          for (let [i, b] of d.edits) this.land.change(i, b)
          this.land.dirty.clear()
          resolve()
        }
        this.people = [this.p, ...d.people.filter((a) => a.name !== this.p.name)]
        this.world.time = d.time
        if (d.weather) this.world.weather = d.weather
        this.world.zones = d.zones || []
        this.world.monsters = d.list.map(([id, kind, x, y, z, yaw, hp, max, phase, feed, variant, age]) => ({
          id,
          kind,
          x,
          y,
          z,
          yaw,
          hp,
          max,
          phase,
          feed,
          variant,
          age
        }))
        for (let e of d.events || []) this.event(e)
      }
      ws.onclose = () => {
        clearTimeout(timeout)
        if (!this.live) reject(Error('Odaya bağlanılamadı. Başka bir kod veya tek oyuncuyu dene.'))
        else {
          if (editing()) layoutAction('cancel-layout')
          this.disconnected = true
          this.action('pause')
          toast('Bağlantı kesildi.')
        }
      }
      ws.onerror = () => reject(Error('Bağlantı kurulamadı. Tek oyuncu modunu deneyebilirsin.'))
    })
  }
  send(a) {
    if (this.offline) this.world.input(this.p, a)
    else if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(a))
  }
  save() {
    if (!this.live) return
    if (!this.fun) {
      store(this.saveKey, this.h)
      if (auth.token)
        api('save', { data: this.h }).catch(() => toast('İlerlemen yalnızca cihazda kaydedildi.'))
    }
    if (this.offline) store(this.localKey, { edits: [...this.land.edits], world: this.world.save() })
  }
  on(target, type, listener) {
    target.addEventListener(type, listener, { signal: this.listeners.signal })
  }
  destroy() {
    this.save()
    this.live = false
    clearInterval(this.saveTimer)
    if (editing()) layoutAction('cancel-layout')
    this.listeners.abort()
    cancelAnimationFrame(this.frame)
    this.ws?.close()
    document.exitPointerLock?.()
    this.atlas?.dispose()
    ambience(null)
    this.view?.dispose()
    $('#hud').replaceChildren()
    if (import.meta.env.DEV) delete window.realm
  }
  hud() {
    $('#hud').innerHTML = hudFrame(this.p.kind)
    requestAnimationFrame(placeControls)
    this.hotbar()
  }
  get canPlace() {
    return !!building[this.slot]
  }
  hotbar() {
    this.p.w = this.slot
    $('#bar').innerHTML = this.slots
      .map(
        (k, i) =>
          `<button title="${items[k][0]}" class="${this.slot === k ? 'active' : ''}" data-do="slot/${i}">${icon(items[k][1])}<small>${!weapons[k] ? (this.fun ? '∞' : this.h.inv[k] || 0) : ''}</small></button>`
      )
      .join('')
    $('#use').innerHTML = icon(items[this.slot][1])
  }
  controls() {
    const c = this.canvas
    this.on(window, 'resize', () => {
      this.view.resize()
      this.previewSize = performance.now()
      if ($('#atlas')) this.atlas.draw()
    })
    this.on(window, 'pagehide', () => this.save())
    this.on(window, 'blur', () => this.clear())
    this.on(c, 'webglcontextlost', (e) => {
      e.preventDefault()
      this.save()
      toast('Görüntü durdu. Grafik belleği yenileniyor.')
    })
    this.on(c, 'webglcontextrestored', () => location.reload())
    this.on(document, 'keydown', (e) => {
      if (e.repeat || open()) return
      this.keys[e.code] = true
      let a = {
        KeyM: 'map',
        KeyC: 'craft',
        KeyE: 'talk',
        KeyB: 'bag',
        KeyJ: 'journal',
        KeyV: 'camera',
        Space: 'jump'
      }[e.code]
      if (a) this.action(a)
      if (/^Digit[1-6]$/.test(e.code)) this.action('slot', +e.key - 1)
    })
    this.on(document, 'keyup', (e) => delete this.keys[e.code])
    const look = (x, y) => {
      let a = 0.0007 + prefs.look * 0.00005
      this.p.yaw -= x * a
      this.p.pitch = clamp(this.p.pitch - y * a, -1.44, 1.25)
    }
    this.on(c, 'contextmenu', (e) => e.preventDefault())
    this.on(c, 'pointerdown', (e) => {
      if (open()) return
      if (e.button === 2) {
        c.requestPointerLock?.()?.catch?.(() => {})
        return
      }
      if (document.pointerLockElement === c) {
        this.held = true
        this.use()
        return
      }
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, total: 0 }
      c.setPointerCapture(e.pointerId)
    })
    this.on(document, 'mousemove', (e) => {
      if (document.pointerLockElement === c && !open()) look(e.movementX, e.movementY)
    })
    this.on(c, 'pointermove', (e) => {
      let d = this.drag
      if (!d || d.id !== e.pointerId || open()) return
      let x = e.clientX - d.x,
        y = e.clientY - d.y
      d.total += Math.abs(x) + Math.abs(y)
      look(x, y)
      d.x = e.clientX
      d.y = e.clientY
    })
    this.on(c, 'pointerup', (e) => {
      if (this.drag?.id === e.pointerId) {
        if (this.drag.total < 7) this.use()
        this.drag = null
      }
      this.held = false
    })
    this.on(c, 'wheel', (e) =>
      this.action('slot', (this.slots.indexOf(this.slot) + Math.sign(e.deltaY) + 6) % 6)
    )
    let joy = $('#joystick'),
      move = (e) => {
        if (e.pointerId !== this.stick) return
        let r = joy.getBoundingClientRect(),
          x = e.clientX - r.left - r.width / 2,
          z = e.clientY - r.top - r.height / 2
        let s = Math.max(r.width * 0.34, Math.hypot(x, z))
        this.axis = [x / s, z / s]
        joy.firstChild.style.transform = 'translate(' + (x / s) * 31 + 'px,' + (z / s) * 31 + 'px)'
      }
    this.on(joy, 'pointerdown', (e) => {
      this.stick = e.pointerId
      joy.setPointerCapture(e.pointerId)
      move(e)
    })
    this.on(joy, 'pointermove', move)
    this.on(joy, 'lostpointercapture', () => {
      this.stick = null
      this.axis = [0, 0]
      joy.firstChild.style.transform = ''
    })
    let use = $('#use')
    this.on(use, 'pointerdown', (e) => {
      use.setPointerCapture(e.pointerId)
      this.held = true
      this.use()
    })
    this.on(use, 'lostpointercapture', () => (this.held = false))
    this.on(c, 'pointercancel', () => this.clear())
  }
  clear() {
    this.keys = {}
    this.held = false
    this.axis = [0, 0]
    this.drag = null
  }
  collide(x, y, z) {
    for (let i of [x - 0.28, x + 0.28])
      for (let j of [z - 0.28, z + 0.28])
        for (let k of [y + 0.00001, y + 0.93, y + 1.86])
          if (this.land.get(Math.floor(i), Math.floor(k), Math.floor(j))) return true
    return false
  }
  physics(dt) {
    let p = this.p,
      k = this.keys,
      [x, z] = this.axis
    x += Number(!!k.KeyD) - Number(!!k.KeyA)
    z += Number(!!k.KeyS) - Number(!!k.KeyW)
    let m = Math.hypot(x, z),
      fast = k.ShiftLeft || Math.hypot(...this.axis) > 0.92
    p.walk = m > 0.08
    let water = p.y < SEA + 0.24 && this.land.top(p.x, p.z) < SEA + 1
    let speed = (water ? 3 : fast ? 7.5 : 4.8) / Math.max(1, m)
    let dx = (x * Math.cos(p.yaw) + z * Math.sin(p.yaw)) * speed,
      dz = (-x * Math.sin(p.yaw) + z * Math.cos(p.yaw)) * speed
    let boss = this.world.boss
    if (boss?.kind === 'void') {
      let d = distance(p, boss)
      if (d < 16 + boss.phase * 5 && d > 1.4) {
        let pull = (1.4 + 1.05 * boss.phase) * (1 - 0.016 * d)
        dx += ((boss.x - p.x) * pull) / d
        dz += ((boss.z - p.z) * pull) / d
        if (d < 4 && p.y < boss.y - 0.3) this.vy = Math.max(this.vy, 3)
      }
    }
    const wind = this.world.weather
    if (wind.kind === 'tornado' && !safe(p.x, p.z) && p.y >= wind.y - 2) {
      const d = distance(p, wind)
      if (d < 19) {
        const strength = (1 - d / 19) * Math.min(1, wind.age / 3, wind.left / 3)
        let u = (wind.x - p.x) / Math.max(0.5, d),
          v = (wind.z - p.z) / Math.max(0.5, d)
        dx += (u * 3.8 - v * 7) * strength
        dz += (v * 3.8 + u * 7) * strength
        if (d < 6 && p.y < wind.y + 7 && strength > 0.36) this.vy = Math.max(this.vy, 6 * strength)
      }
    }
    let xx = clamp(p.x + dx * dt, -R + 0.45, R - 0.45),
      zz = clamp(p.z + dz * dt, -R + 0.45, R - 0.45)
    for (let axis of ['x', 'z']) {
      let a = axis === 'x' ? xx : p.x,
        b = axis === 'z' ? zz : p.z
      if (this.collide(a, p.y, b)) {
        if (
          (this.grounded || water) &&
          !this.collide(a, p.y + 1.01, b) &&
          !this.collide(p.x, p.y + 1.01, p.z)
        )
          p.y = Math.floor(p.y) + 1.01
        else continue
      }
      p.x = a
      p.z = b
    }
    if ((k.Space || this.jump) && (this.grounded || water)) {
      this.vy = 8.05
      this.grounded = false
    }
    this.jump = false
    this.vy = clamp(this.vy + (water ? 12 : -21) * dt, -28, 8.1)
    if (water && p.y > SEA - 0.55) this.vy = Math.max(this.vy, 1.3)
    let yy = p.y + this.vy * dt
    if (this.collide(p.x, yy, p.z)) {
      if (this.vy <= 0) {
        if (this.vy < -15 && !water) this.damage(Math.floor((-this.vy - 14) * 2))
        p.y = Math.floor(p.y + 0.001)
        this.grounded = true
      }
      this.vy = 0
    } else {
      p.y = yy
      this.grounded = false
    }
    if (p.y < 0.2) this.returnHome()
    if (!this.fun) {
      this.h.food = Math.max(0, this.h.food - (p.walk ? (fast ? 0.39 : 0.23) : 0.073) * dt)
      if (this.h.food > 72) this.h.hp = Math.min(life(this.h), this.h.hp + dt * 0.39)
      if (!this.h.food) this.damage(dt * 1.6)
    }
  }
  returnHome() {
    Object.assign(this.p, { x: 0.5, z: 11.5, y: 16, pitch: -0.09, yaw: 0 })
    this.vy = 0
  }
  damage(n) {
    if (this.fun) return
    let h = this.h
    h.hp -= n
    if (n >= 1) {
      sound('hurt')
      $('#hurt').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500 })
    }
    if (h.hp <= 0) {
      h.hp = life(h)
      h.food = 72
      this.returnHome()
      toast('Şafak Kalesi’nde yeniden doğdun.')
    }
  }
  consume(k) {
    if (!this.fun) this.h.inv[k] = Math.max(0, (this.h.inv[k] || 0) - 1)
    this.hotbar()
  }
  get shrine() {
    return shrines.findIndex((s) => distance(this.p, s) < 5)
  }
  get near() {
    return npcs.findIndex(
      (n) => distance(this.p, { x: n.x + 0.5, z: n.z + 0.5 }) < 3.8 && Math.abs(this.p.y - 16) < 3
    )
  }
  use() {
    if (open() || this.cool > 0 || this.disconnected) return
    let w = this.slot,
      p = this.p,
      h = this.h,
      target = this.view.target
    if (!h.inv[w]) return toast('Bu eşya çantanda yok.')
    if (['apple', 'feast', 'potion'].includes(w)) {
      h.hp = Math.min(life(h), h.hp + (w === 'potion' ? 55 : w === 'feast' ? 22 : 7))
      h.food = Math.min(100, h.food + (w === 'potion' ? 0 : w === 'feast' ? 55 : 21))
      this.consume(w)
      sound('loot')
      this.cool = 0.5
      return
    }
    if (w === 'sigil') {
      if (this.world.boss) return toast('Bir boss zaten uyanık.')
      return this.summons()
    }
    if (!weapons[w] && !this.canPlace) return toast('Bu malzemeyi üretimde kullanabilirsin.')
    this.cool = this.duration = weapons[w]?.[1] || 0.34
    if (weapons[w]) {
      let mob = this.world.monsters
        .filter((m) => aim(p, m, w, this.land))
        .sort((a, b) => distance(p, a) - distance(p, b))[0]
      sound('swing')
      if (mob) {
        this.send({ t: 'hit', id: mob.id, w })
        return
      }
      if (w !== 'pick') {
        if (this.near >= 0) this.action('talk')
        return
      }
    }
    if (!target) return
    let spot = this.canPlace ? target.last : target.p
    if (!spot || !inside(...spot)) return
    let [x, y, z] = spot
    if (safe(x, z) && !this.fun && !this.land.edits.has(index(x, y, z)))
      return toast('Kale koruma altında. Köprünün ötesinde dene.')
    if (
      this.canPlace &&
      this.people.some(
        (q) => distance(q, { x: x + 0.5, z: z + 0.5 }) < 0.83 && y >= Math.floor(q.y) && y <= q.y + 1.86
      )
    )
      return
    this.send({ t: 'edit', x, y, z, b: building[w] || 0 })
  }
  event(e) {
    if (e.t === 'edit') this.land.change(e.i, e.b)
    if (!this.view) return
    this.view.event(e, this)
    let h = this.h,
      p = this.p,
      own = e.who === p.name
    if (e.t === 'edit' && own) {
      sound('hit')
      if (e.b) this.consume(e.item)
      else if (e.item) {
        h.inv[e.item] = (h.inv[e.item] || 0) + 1
        toast('+1 ' + items[e.item][0])
        earn(h, 2)
        this.hotbar()
      }
    }
    if (e.t === 'spent' && own) this.consume('sigil')
    if (e.t === 'sky') {
      toast(forecasts[e.kind][0] + (e.kind === 'clear' ? '' : ' · Siper ara!'))
      if (own && this.fun && (e.kind === 'tornado' || e.kind === 'eruption')) {
        p.yaw = Math.atan2(p.x - e.x, p.z - e.z)
        p.pitch = e.kind === 'eruption' ? 0.23 : 0.34
      }
    }
    if (e.t === 'impact') {
      if (e.move === 'bolt') thunder(distance(p, e))
      else if (distance(p, e) < 20) sound('hit')
    }
    if (e.t === 'rise') {
      let boss = this.world.monsters.find((a) => a.id === e.id) || this.world.boss
      if (boss && (own || !e.who) && distance(p, boss) < 60) {
        p.yaw = Math.atan2(p.x - boss.x, p.z - boss.z)
        p.pitch = clamp(Math.atan2(boss.y - p.y - 2, distance(p, boss)), 0, 0.84)
      }
      toast(titleFor(e) + ' uyandı!')
    }
    if (e.t === 'dawn') toast('Şafak söktü. ' + titleFor(e) + ' kayboldu.')
    if (e.t === 'wound' && own) this.damage(e.dmg)
    if (e.t === 'hit') {
      if (own) {
        sound('hit')
        this.view.shake = 0.115
      }
      this.fx.push({ a: e, text: '−' + e.dmg, until: performance.now() + 720 })
      if (e.dead && (own || distance(p, e) < 25)) {
        h.kills++
        let boss = isBoss(e),
          k = boss ? 'ember' : e.kind === 'spider' ? 'silk' : 'apple',
          xp = boss ? 400 : 35
        h.inv[k] = (h.inv[k] || 0) + 1
        let up = earn(h, xp)
        toast((up ? 'Seviye ' + h.level + '  ·  ' : '') + '+' + xp + ' XP   +1 ' + items[k][0])
        this.hotbar()
      }
    }
  }
  run(now) {
    if (!this.live) return
    this.frame = requestAnimationFrame((t) => this.run(t))
    let dt = Math.min(0.1, (now - this.last) * 0.001)
    this.last = now
    if (document.hidden || this.disconnected) return
    let modal = open()
    if (modal) {
      this.clear()
      if (this.offline && this.view.time > 0) {
        if (editing() && this.preview !== this.previewSize) {
          this.view.camera(this.p, 0, prefs.first)
          this.view.draw(this, 0)
          this.preview = this.previewSize
        }
        return
      }
    }
    if (!modal || !this.offline) {
      this.cool = Math.max(0, this.cool - dt)
      this.p.level = this.h.level
      this.p.attack = this.cool && this.duration ? 1 - this.cool / this.duration : 0
      if (this.held) this.use()
      for (let left = dt; left > 0; left -= 0.016) this.physics(Math.min(left, 0.016))
      if (this.offline) {
        this.world.tick(dt, this.people)
        for (let e of this.world.events.splice(0)) this.event(e)
      } else if (now - this.lastSend > 107) {
        let { x, y, z, yaw, level, w, walk, attack } = this.p
        this.send({
          t: 'move',
          x: round(x),
          y: round(y),
          z: round(z),
          yaw: round(yaw),
          level,
          w,
          walk,
          attack: round(attack)
        })
        this.lastSend = now
      }
    }
    // Online simulation and network snapshots continue under the opaque panels.
    if (!modal || editing() || now - (this.lastBackground || 0) > 700) {
      this.view.camera(this.p, dt, prefs.first)
      this.view.draw(this, dt)
      this.lastBackground = now
    }
    if (now - this.infoTimer > 100) {
      this.updateHud()
      this.infoTimer = now
    }
    if ($('#atlas') && now - (this.mapTimer || 0) > 440) {
      this.atlas.draw()
      this.mapTimer = now
    }
    const f = this.world.weather
    if (now - (this.soundTimer || 0) > 170) {
      ambience(f.kind, f.kind === 'clear' ? 0 : distance(f, this.p), biome(this.p.x, this.p.z) === 2)
      this.soundTimer = now
    }
    let song =
      f.kind === 'tornado'
        ? 'tempest'
        : this.world.boss && distance(this.world.boss, this.p) < 31
          ? 'boss'
          : f.kind !== 'clear'
            ? 'tempest'
            : isNight(this.world.time)
              ? 'night'
              : 'day'
    if (this.score !== song) {
      music(song)
      this.score = song
    }
  }
  updateHud() {
    let { p, h, world, view } = this,
      n = this.near,
      boss = world.monsters
        .filter((a) => a.hp && isBoss(a))
        .sort((a, b) => distance(a, p) - distance(b, p))[0]
    $('#lvl').textContent = h.level
    $('#role').textContent = p.name
    $('.health i').style.width = (100 * h.hp) / life(h) + '%'
    $('.health b').textContent = Math.ceil(h.hp) + ' / ' + life(h)
    $('.hunger i').style.width = h.food + '%'
    $('.xp i').style.width = (100 * h.xp) / threshold(h) + '%'
    $('#where').innerHTML =
      (world.weather.kind === 'clear' ? regions[biome(p.x, p.z)] : forecasts[world.weather.kind][0]) +
      '<small>' +
      clock(world.time) +
      '  ·  ' +
      (this.offline ? 'Tek oyuncu' : this.code + ' ' + this.people.length + '/5') +
      '</small>'
    let hintKey = n + ':' + this.shrine
    if (this.hint !== hintKey) {
      this.hint = hintKey
      $('#hints').innerHTML =
        this.shrine >= 0
          ? btn('talk', shrines[this.shrine].name, 'gem')
          : n < 0
            ? ''
            : btn('talk', npcs[n].name + ' ile konuş', 'hand')
    }
    $('#boss').hidden = !boss
    if (boss)
      $('#boss').innerHTML =
        '<b>' +
        titleFor(boss) +
        (boss.kind === 'void' ? ' · Evre ' + boss.phase : '') +
        '</b><div class="meter"><i style="width:' +
        (boss.hp / boss.max) * 100 +
        '%"></i></div>'
    let occupied = []
    let tags = '',
      add = (a, h, text, c = '') => {
        let pos = view.project(a, h)
        if (pos && c === 'enemy') {
          if (occupied.some(([x, y]) => Math.abs(x - pos[0]) < 148 && Math.abs(y - pos[1]) < 31)) return
          occupied.push(pos)
        }
        if (pos)
          tags +=
            '<span class="' + c + '" style="left:' + pos[0] + 'px;top:' + pos[1] + 'px">' + text + '</span>'
      }
    npcs.forEach((n, i) => {
      if (distance(n, p) < 17)
        add(
          { ...n, x: n.x + 0.5, z: n.z + 0.5, y: 16 },
          2.75,
          (h.quest[i] === 2 ? '' : h.quest[i] ? '?  ' : '!  ') + n.name,
          'npc'
        )
    })
    for (let a of world.monsters)
      if (!isBoss(a) && a.hp && distance(a, p) < 10)
        add(a, a.kind === 'zombie' ? 2.5 : 1.4, creatures[a.kind] + ' · ' + a.hp, 'enemy')
    for (let a of this.people) if (a !== p && distance(a, p) < 45) add(a, 2.7, a.name, 'ally')
    let now = performance.now()
    this.fx = this.fx.filter((f) => f.until > now)
    for (let f of this.fx) add(f.a, 1 + (f.until - now) * -0.001, f.text, 'dmg')
    $('#tags').innerHTML = tags
    $('#way').textContent = this.pin
      ? '◆  ' +
        Math.round(distance(this.pin, p)) +
        ' m  ' +
        (this.pin.z < p.z ? 'K' : 'G') +
        (this.pin.x < p.x ? 'B' : 'D')
      : ''
    let q = h.quest.findIndex((a) => a === 1)
    $('#book span').textContent =
      q < 0
        ? 'Görevler'
        : npcs[q].name + ' · ' + Math.min(npcs[q].count, progress(h, q)) + '/' + npcs[q].count
  }
  bag() {
    let h = this.h
    panel(
      'Çanta',
      `<div class="identity">${img(this.p.kind)}<div><b>${classes[this.p.kind]} · Sv. ${h.level}</b><small>${h.xp} / ${threshold(h)} XP · ${Math.round(h.food)} / 100 tokluk</small></div></div>
 <div class="inventory">${Object.entries(h.inv)
   .filter(([k, v]) => v > 0 && Object.hasOwn(items, k))
   .map(([k, v]) =>
     btn(
       'equip/' + k,
       items[k][0] + '<small>' + (this.fun ? '∞' : v) + '</small>',
       items[k][1],
       k === this.slot ? 'selected' : ''
     )
   )
   .join('')}</div>
 <p>Eşyaya dokunarak kuşan. Zırh otomatik giyilir. Altıncı yuva son seçilen eşyanı taşır.</p>${btn('craft', 'Üretim', 'hammer', 'primary')}`,
      'wide'
    )
  }
  craftPage(type = 'Tümü', id) {
    let rows = recipes.filter((a) => type === 'Tümü' || a[3] === type),
      [k, n, cost] = rows.find((r) => r[0] === id) || rows[0],
      inv = this.h.inv
    this.filter = type
    panel(
      'Üretim',
      `<div class="tabs">${['Tümü', 'Yapı', 'İksir', 'Silah', 'Rün'].map((t) => btn('filter/' + t, t, null, t === type ? 'selected' : '')).join('')}</div>
 <div class="workbench"><div class="catalog">${rows.map(([i]) => btn('recipe/' + i, items[i][0], items[i][1], i === k ? 'selected' : '')).join('')}</div>
 <div class="details"><h3>${icon(items[k][1])} ${items[k][0]} ×${n}</h3>
 <p>${weapons[k] ? weapons[k][0] + ' hasar · ' + weapons[k][2] + ' m menzil' : { armor: '+40 azami can', potion: '+55 can', sigil: 'Bir dünya bossu çağırır.', feast: '+55 tokluk, +22 can' }[k] || 'Yerleştirilebilir blok'}</p>
 ${Object.entries(cost)
   .map(
     ([i, v]) =>
       '<div class="line ' +
       ((inv[i] || 0) < v ? 'missing' : '') +
       '">' +
       icon(items[i][1]) +
       '<span>' +
       items[i][0] +
       '</span> ' +
       (inv[i] || 0) +
       ' / ' +
       v +
       '</div>'
   )
   .join('')}
 ${btn('make/' + k, 'Üret', 'hammer', 'primary')}${btn('bag', 'Çanta', 'backpack', 'link')}</div></div>`,
      'wide'
    )
  }
  journal(q) {
    if (q === undefined)
      return panel(
        'Görevler',
        npcs
          .map((n, i) =>
            btn(
              'task/' + i,
              n.name + ' · ' + ['Görev bekliyor', 'Devam ediyor', 'Tamamlandı'][this.h.quest[i]],
              'scroll-text'
            )
          )
          .join('') + btn('map', 'Haritayı aç', 'map', 'link')
      )
    let n = npcs[q],
      h = this.h,
      done = h.quest[q] === 2
    panel(
      n.name,
      `<div class="identity">${img([1, 0, 2][q])}<b>${n.job}</b></div><p>${n.desc}</p>
 <b>${Math.min(progress(h, q), n.count)} / ${n.count}</b><p>Ödül · ${n.xp} XP · ${list(n.prize)}</p>
 ${done ? '<b>Tamamlandı</b>' : this.near === q ? btn('quest/' + q, h.quest[q] ? 'Teslim Et' : 'Görevi Al', 'scroll-text', 'primary') : btn('pin/' + q, 'Hedefi işaretle', 'map-pin', 'primary')}`
    )
  }
  summons() {
    const boss = this.world.boss
    const select = (k, i) =>
      btn('summon/' + k, creatures[k], ['skull', 'snowflake', 'bird', 'flame', 'bug'][i])
    const story = boss
      ? '<p>' + titleFor(boss) + ' uyanık. Yeni çağrı için savaşı bitir.</p>'
      : '<div class="pair">' +
        raidBosses.map(select).join('') +
        (this.fun ? btn('summon/moon', 'Rastgele Ay', 'moon') : '') +
        '</div>'
    const power = this.fun
      ? (boss
          ? btn('dismiss', 'Bossu uzaklaştır', 'x')
          : '<label>Ay canavarları</label><div class="pair">' +
            Object.entries(moons)
              .map(([k, v], i) =>
                btn('lunar/' + k, v.name, ['moon', 'flame', 'snowflake', 'hourglass', 'mountain'][i])
              )
              .join('') +
            '</div>') +
        '<label>Hava olayları</label><div class="pair">' +
        Object.entries(forecasts)
          .map(([k, [name, i]]) =>
            btn('weather/' + k, name, i, this.world.weather.kind === k ? 'selected' : '')
          )
          .join('') +
        '</div>' +
        btn('time', isNight(this.world.time) ? 'Şafağı getir' : 'Geceyi başlat', 'moon', 'primary')
      : '<p>Her çağrı bir Hiçlik mührü harcar. Ay canavarı gün batımında kendiliğinden doğar.</p>'
    panel(this.fun ? 'Dünya Olayları' : 'Dünya Bossları', story + power, 'events')
  }
  action(a, b) {
    if (a === 'pause')
      return panel(
        this.disconnected
          ? 'Bağlantı Kesildi'
          : this.offline
            ? 'Tek Oyuncu'
            : this.code + ' · ' + this.people.length + ' / 5',
        `
 ${
   !this.disconnected
     ? btn('close', 'Devam Et', 'swords', 'primary') +
       '<div class="pair">' +
       btn('bag', 'Çanta', 'backpack') +
       btn('craft', 'Üretim', 'hammer') +
       btn('map', 'Harita', 'map') +
       btn('journal', 'Görevler', 'scroll-text') +
       btn('camera', 'Kamera', 'eye') +
       btn('summons', this.fun ? 'Bosslar ve Hava' : 'Bosslar', 'skull') +
       btn('settings', 'Ayarlar', 'settings') +
       btn('help', 'Kontroller', 'gamepad-2') +
       '</div>'
     : ''
 }
 ${btn('leave', 'Kaydet ve Ana Menüye Dön', 'log-out')}`
      )
    if (a === 'jump') this.jump = true
    if (a === 'camera') {
      prefs.first = !prefs.first
      store('prefs', prefs)
      close()
    }
    if (a === 'travel') {
      const id = +b,
        s = shrines[id]
      if (!s || !this.h.shrines.includes(id)) return toast('Önce anıtı keşfet.')
      if (this.world.boss && distance(this.p, this.world.boss) < 25)
        return toast('Boss savaşında yolculuk yapılamaz.')
      this.p.x = s.x + 0.5
      this.p.z = s.z + 2.5
      this.p.y = this.land.top(s.x, s.z + 2, true)
      this.p.yaw = 0
      this.p.pitch = 0.04
      this.vy = 0
      close()
      sound('loot')
      return
    }
    if (a === 'talk' && this.shrine >= 0) {
      let i = this.shrine
      if (!this.h.shrines.includes(i)) {
        this.h.shrines.push(i)
        earn(this.h, 50)
        this.h.inv.crystal = (this.h.inv.crystal || 0) + 2
        this.hotbar()
        sound('loot')
        toast(shrines[i].name + '  ·  +50 XP  ·  +2 kristal')
      } else this.atlas.show()
      return
    }
    if (a === 'talk') return this.near < 0 ? toast('Bir görev verene yaklaş.') : this.journal(this.near)
    if (a === 'task') return this.journal(+b)
    if (a === 'journal') return this.journal()
    if (a === 'pin') {
      this.pin = npcs[+b]
      close()
    }
    if (a === 'quest' && this.near === +b) {
      let result = quest(this.h, +b)
      toast(result || 'Görev hedefi henüz tamamlanmadı.')
      this.hotbar()
      close()
    }
    if (a === 'slot') {
      this.slot = this.slots[+b]
      this.hotbar()
      toast(items[this.slot][0])
    }
    if (a === 'bag') return this.bag()
    if (a === 'equip') {
      if (['armor', 'coal', 'silk', 'ember'].includes(b))
        return toast(b === 'armor' ? 'Zırh üzerinde. +40 azami can.' : 'Üretimde kullanılan malzeme.')
      if (!this.slots.includes(b)) this.slots[5] = b
      this.slot = b
      this.hotbar()
      close()
      if (b === 'sigil') this.summons()
    }
    if (a === 'map') return this.atlas.show()
    if (['rotate', 'tilt', 'follow', 'reset-map', 'names', 'foes'].includes(a)) return this.atlas.action(a, b)
    if (a === 'zoom') return this.atlas.zoom(+b)
    if (a === 'clear') {
      this.pin = null
      this.atlas.draw()
    }
    if (a === 'dismiss' && this.fun) {
      this.send({ t: 'dismiss' })
      close()
    }
    if (a === 'home' && this.fun) {
      this.returnHome()
      close()
    }
    if (a === 'warp' && !this.pin) return toast('Önce haritaya dokunarak hedef işaretle.')
    if (a === 'warp' && this.fun && this.pin) {
      let { x, z } = this.pin
      this.p.x = Math.floor(x) + 0.5
      this.p.z = Math.floor(z) + 0.5
      this.p.y = this.land.top(x, z, true) + 0.05
      this.vy = 0
      close()
    }
    if (a === 'craft') return this.craftPage()
    if (a === 'filter') return this.craftPage(b)
    if (a === 'recipe') return this.craftPage(this.filter, b)
    if (a === 'make') {
      if (!craft(this.h, b, this.fun)) return toast('Malzeme yetersiz.')
      sound('loot')
      toast(items[b][0] + ' üretildi.')
      this.hotbar()
      return this.craftPage(this.filter, b)
    }
    if (a === 'summons') return this.summons()
    if (a === 'weather' && this.fun) {
      this.send({ t: 'weather', kind: b })
      close()
    }
    if (a === 'lunar' && this.fun && !this.world.boss) {
      this.send({ t: 'summon', kind: 'moon', variant: b })
      close()
    }
    if (a === 'summon') {
      if (this.world.boss) return toast('Bir boss zaten uyanık.')
      if (!this.fun && !this.h.inv.sigil) return toast('Önce bir Hiçlik mührü üret.')
      this.send({ t: 'summon', kind: b })
      close()
    }
    if (a === 'time' && this.fun) {
      this.send({ t: 'time', night: !isNight(this.world.time) })
      close()
    }
    if (a === 'leave') this.leave()
  }
}
