import * as T from 'three'
import { $, btn, panel, only, icon } from './ui.js'
import { R, N, SEA, shrines, palette, biome, npcs, caves, landmarks, clamp, rand } from './land.js'
import { isBoss, titleFor, clock, distance } from './rules.js'
import { forecasts } from './events.js'

const elev = (y) => (Math.max(SEA + 0.42, y) - SEA) * 0.79
const V = (...args) => new T.Vector3(...args)
const grid = (x, z) => x + R + (z + R) * N
// A separate relief mesh includes unseen parts of the world without loading all game chunks.
const width = 32
function relief(L, h, startX, startZ) {
  const pos = [],
    col = [],
    idx = []
  const top = (x, z) => (x < -R || z < -R || x >= R || z >= R ? -8 : h[grid(x, z)])
  const tile = (c, f, ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz) => {
    const n = pos.length / 3
    pos.push(ax, ay, az, bx, by, bz, cx, cy, cz, dx, dy, dz)
    for (let i = 0; i < 4; i++) col.push(c.r * f, c.g * f, c.b * f)
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const walls = [
    [1, 0, 1, 0, 1, 1],
    [-1, 0, 0, 1, 0, 0],
    [0, -1, 0, 0, 1, 0],
    [0, 1, 1, 1, 0, 1]
  ]
  for (let z = startZ; z < startZ + width; z++)
    for (let x = startX; x < startX + width; x++) {
      const y = top(x, z),
        Y = elev(y),
        b = L.get(x, y - 1, z)
      const c = new T.Color(
        y <= SEA ? (y < 11 ? 0x11688e : 0x26acae) : b === 1 && biome(x, z) === 2 ? 0x478558 : palette[b]
      )
      let shadow = 0
      for (let d = 1; d < 8; d++) shadow = Math.max(shadow, top(x + d, z - d) - y - d * 0.69)
      const s = clamp(1 - shadow * 0.14, 0.56, 1) * (0.93 + rand(x, z) * 0.18)
      tile(c, s, x, Y, z, x, Y, z + 1, x + 1, Y, z + 1, x + 1, Y, z)
      for (const [dx, dz, a, b1, a1, b2] of walls) {
        let adj = top(x + dx, z + dz),
          low = adj < 0 ? -6 : elev(adj)
        if (low >= Y) continue
        let wall = c.clone().lerp(new T.Color(0x4a3544), clamp((Y - low) * 0.037, 0, 0.58))
        tile(
          wall,
          s * (dx > 0 ? 0.82 : 0.72),
          x + a,
          Y,
          z + b1,
          x + a1,
          Y,
          z + b2,
          x + a1,
          low,
          z + b2,
          x + a,
          low,
          z + b1
        )
      }
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(col, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  return geo
}
export class Atlas {
  constructor(game) {
    this.g = game
    this.reset()
    this.names = true
    this.enemies = true
  }
  reset() {
    this.level = 1
    this.x = this.z = 0
    this.angle = -0.15
    this.tilt = 0.9
  }
  rebuild() {
    const L = this.g.land
    if (this.revision === (L.revision || 0)) return
    this.revision = L.revision || 0
    // Limit updates to the tile and any neighbours that can see its walls or shadow.
    const dirty = new Set()
    if (!this.heights) {
      this.heights = new Float32Array(N * N)
      for (let z = -R; z < R; z++) for (let x = -R; x < R; x++) this.heights[grid(x, z)] = L.top(x, z, true)
      for (let z = -R; z < R; z += width) for (let x = -R; x < R; x += width) dirty.add(grid(x, z))
      L.chartDirty = new Set()
    }
    for (const i of L.chartDirty) {
      const x = (i % N) - R,
        z = Math.floor(i / N) - R
      this.heights[i] = L.top(x, z, true)
      for (let u of [x - 7, x + 1])
        for (let v of [z - 1, z + 7]) {
          if (u >= -R && v >= -R && u < R && v < R)
            dirty.add(grid(Math.floor(u / width) * width, Math.floor(v / width) * width))
        }
    }
    L.chartDirty.clear()
    for (const i of dirty) {
      const geom = relief(L, this.heights, (i % N) - R, Math.floor(i / N) - R)
      const tile = this.tiles.get(i)
      if (tile) {
        tile.geometry.dispose()
        tile.geometry = geom
      } else {
        const m = new T.Mesh(geom, this.material)
        this.mesh.add(m)
        this.tiles.set(i, m)
      }
    }
  }
  init() {
    const r = (this.renderer = new T.WebGLRenderer({ antialias: true, alpha: true }))
    r.domElement.id = 'atlas'
    r.domElement.setAttribute('aria-label', 'Üç boyutlu krallık haritası')
    this.scene = new T.Scene()
    this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 1100)
    this.mesh = new T.Group()
    this.material = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
    this.tiles = new Map()
    const sun = new T.DirectionalLight(0xffedca, 1.74)
    sun.position.set(2, 6, -3)
    this.scene.add(this.mesh, new T.HemisphereLight(0xfffeff, 0xb7a5b8, 1.89), sun)
    this.bind(r.domElement)
  }
  show() {
    const g = this.g
    if (!this.renderer) this.init()
    panel(
      'Krallık Haritası',
      `<div class="mapgrid"><div id="chart"><div id="labels"></div><div id="north"><b>K</b>${icon('arrow-up')}</div>
      <div class="mapButtons">
       ${only('rotate/-1', 'rotate-ccw', 'Sola döndür')}${only('rotate/1', 'rotate-cw', 'Sağa döndür')}${only('tilt', 'layers', 'Bakış açısını değiştir')}
       ${only('follow', 'crosshair', 'Beni bul')}${only('reset-map', 'compass', 'Tüm harita')}
      </div>
      <div id="magnify">${only('zoom/-1', 'minus', 'Uzaklaştır')}<b id="scale"></b>${only('zoom/1', 'plus', 'Yaklaştır')}</div>
     </div>
     <div class="legend">
       <div class="mapTitle" id="point"></div>
       <div id="tracking"></div>
       <div class="key">
       <span>${icon('castle')} Kale ve görevler</span><span>${icon('gem')} Tapınak</span>
       <span>${icon('mountain')} Mağara</span><span>${icon('skull')} Düşman</span></div>
       <div class="pair">${btn('names', 'İsimler', 'flag', this.names ? 'selected' : '')}${btn('foes', 'Düşmanlar', 'skull', this.enemies ? 'selected' : '')}</div>
       <small>Taşı, iki parmakla yakınlaştır veya hedefe dokun.</small>
       ${btn('clear', 'İşareti sil', 'map-pin')}
       ${g.fun ? btn('warp', 'Işınlan', 'sparkles', 'primary') + btn('home', 'Kaleye dön', 'castle') : ''}
       ${g.h.shrines.map((i) => btn('travel/' + i, shrines[i].name, 'gem')).join('')}
       ${btn('summons', g.fun ? 'Bosslar ve Hava' : 'Bosslar', 'skull')}
     </div></div>`,
      'bigmap'
    )
    $('#chart').prepend(this.renderer.domElement)
    this.lastTrack = null
    this.dirty = true
    this.draw()
    requestAnimationFrame(() => this.draw())
  }
  zoom(step) {
    this.level = clamp(this.level * 1.43 ** step, 0.72, 9)
    this.dirty = true
    this.draw()
  }
  action(a, b) {
    if (a === 'rotate') this.angle += (Number(b) * Math.PI) / 8
    else if (a === 'reset-map') this.reset()
    else if (a === 'tilt') this.tilt = this.tilt < 0.8 ? 0.9 : this.tilt < 1.1 ? 1.46 : 0.54
    else if (a === 'follow') {
      const who = this.tracked()[Number(b) || 0]?.a
      if (!who) return
      this.x = who.x
      this.z = who.z
      this.level = Math.max(this.level, 2.6)
    } else if (a === 'names' || a === 'foes') {
      const key = a === 'names' ? 'names' : 'enemies'
      this[key] = !this[key]
      document.querySelector('[data-do="' + a + '"]').classList.toggle('selected', this[key])
    }
    this.dirty = true
    this.draw()
  }
  tracked() {
    const g = this.g,
      f = g.world.weather
    return [
      ...g.people.map((p, i) => ({
        a: p,
        name: i ? p.name : 'Sen',
        ico: i ? 'users' : 'user-round',
        c: i ? '#51ffe4' : '#88f7ff'
      })),
      ...g.world.monsters
        .filter((a) => a.hp && isBoss(a))
        .map((a) => ({ a, name: titleFor(a), ico: 'skull', c: '#ff7487' })),
      ...(f.kind === 'clear' || f.kind === 'storm'
        ? []
        : [{ a: f, name: forecasts[f.kind][0], ico: forecasts[f.kind][1], c: '#ffb464' }]),
      { a: { x: 0, z: -10 }, name: 'Şafak Kalesi', ico: 'castle', c: '#ffdb84' }
    ]
  }
  bind(c) {
    let start, pinch, dragged
    const pointers = new Map()
    const gap = () => {
      const [a, b] = [...pointers.values()]
      return Math.hypot(b.x - a.x, b.y - a.y)
    }
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 2) {
        pinch = { level: this.level, d: Math.max(5, gap()) }
        dragged = true
      } else if (pointers.size === 1) {
        start = { x: e.clientX, y: e.clientY, cx: this.x, cz: this.z, angle: this.angle }
        dragged = false
      }
    }
    c.onpointermove = (e) => {
      if (!pointers.has(e.pointerId)) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.size === 2 && pinch) this.level = clamp((pinch.level * gap()) / pinch.d, 0.72, 9)
      else if (!pinch && start) {
        const dx = e.clientX - start.x,
          dy = e.clientY - start.y
        if (!dragged && Math.hypot(dx, dy) < 5) return
        dragged = true
        if (e.buttons === 2) this.angle = start.angle + dx * 0.009
        else {
          const k = (this.cam.right - this.cam.left) / c.clientWidth,
            cs = Math.cos(this.angle),
            sn = Math.sin(this.angle)
          this.x = clamp(start.cx - k * (dx * cs + (dy * sn) / Math.sin(this.tilt)), -R, R)
          this.z = clamp(start.cz - k * (-dx * sn + (dy * cs) / Math.sin(this.tilt)), -R, R)
        }
      } else return
      this.dirty = true
      this.schedule()
    }
    c.onpointerup = (e) => {
      if (!dragged && !pinch && pointers.has(e.pointerId)) {
        const r = c.getBoundingClientRect(),
          x = e.clientX - r.left,
          y = e.clientY - r.top
        const hit = this.hits?.find(
          (h) =>
            Math.hypot(h.x - x, h.y - y) < 12 ||
            (h.box && x > h.box.l && x < h.box.r && y > h.box.u && y < h.box.d)
        )
        const ray = new T.Raycaster()
        ray.setFromCamera(new T.Vector2((2 * x) / r.width - 1, 1 - (2 * y) / r.height), this.cam)
        const p = hit?.a || ray.intersectObject(this.mesh, true)[0]?.point
        if (p)
          this.g.pin = {
            x: clamp(Math.floor(p.x) + 0.5, -95.5, 95.5),
            z: clamp(Math.floor(p.z) + 0.5, -95.5, 95.5)
          }
        this.draw()
      }
      pointers.delete(e.pointerId)
      if (!pointers.size) pinch = start = null
    }
    c.onlostpointercapture = (e) => {
      pointers.delete(e.pointerId)
      if (!pointers.size) pinch = start = null
    }
    c.oncontextmenu = (e) => e.preventDefault()
    c.onwheel = (e) => {
      e.preventDefault()
      this.zoom(-Math.sign(e.deltaY))
    }
  }
  schedule() {
    if (!this.frame)
      this.frame = requestAnimationFrame(() => {
        this.frame = 0
        this.draw()
      })
  }
  draw() {
    const c = $('#atlas')
    if (!c || !this.renderer) return
    const g = this.g,
      L = g.land,
      cam = this.cam,
      r = this.renderer,
      w = c.clientWidth,
      h = c.clientHeight
    if (!w || !h) return
    if (w !== this.w || h !== this.h) {
      this.w = w
      this.h = h
      r.setPixelRatio(Math.min(2.15, Math.max(1.36, devicePixelRatio)))
      r.setSize(w, h, false)
      this.dirty = true
    }
    if (this.dirty || this.revision !== (L.revision || 0)) {
      this.rebuild()
      const side = N * (Math.abs(Math.sin(this.angle)) + Math.abs(Math.cos(this.angle)))
      const height = Math.max(((side + 15) * h) / w, side * Math.sin(this.tilt) + 33)
      const half = height / (this.level * 2)
      Object.assign(cam, { left: (-half * w) / h, right: (half * w) / h, top: half, bottom: -half })
      const center = V(this.x, 5, this.z),
        radius = 440 * Math.cos(this.tilt)
      cam.position
        .set(radius * Math.sin(this.angle), 440 * Math.sin(this.tilt), radius * Math.cos(this.angle))
        .add(center)
      cam.lookAt(center)
      cam.updateProjectionMatrix()
      r.render(this.scene, cam)
      this.dirty = false
      $('#scale').textContent = this.level.toFixed(1) + '×'
      $('#north').style.transform = 'rotate(' + -this.angle + 'rad)'
    }
    const spots = [],
      labels = [],
      tracked = this.tracked()
    this.hits = []
    // Reserve marker footprints before placing text, including icons rendered later.
    const reserved = [
      ...tracked.map((t) => t.a),
      ...shrines,
      ...(this.level >= 1.25 ? npcs : []),
      { x: 0, z: -10 },
      ...caves.map(([x, z]) => ({ x, z }))
    ]
    for (const a of reserved) {
      const q = V(a.x, elev(L.top(a.x, a.z, true)) + 0.6, a.z).project(cam)
      const cx = (q.x + 1) * w * 0.5,
        cy = (1 - q.y) * h * 0.5
      spots.push({ l: cx - 11, u: cy - 11, r: cx + 11, d: cy + 11 })
    }
    spots.push({ l: 0, u: h - 47, r: 207, d: h }, { l: w - 135, u: h - 47, r: w, d: h })
    const put = (a, name, ico, tint, cls = '', priority = false) => {
      const q = V(a.x, elev(L.top(a.x, a.z, true)) + 0.6, a.z).project(cam)
      const x = Math.round(w * (q.x + 1) * 0.5),
        y = Math.round(h * (1 - q.y) * 0.5)
      if (x < 0 || y < 0 || x > w || y > h) return
      let tag = '',
        box
      if (name && this.names) {
        const ww = name.length * (cls === 'biome' ? 7.8 : 6.6) + 16
        const dirs =
          cls === 'biome' || priority
            ? [
                [-28, 0],
                [27, 0],
                [-48, 0],
                [48, 0],
                [0, -1],
                [0, 1],
                [-24, -1],
                [-24, 1],
                [23, -1],
                [23, 1],
                [65, 0]
              ]
            : [
                [-24, 0],
                [24, 0]
              ]
        for (const [shift, dx] of dirs) {
          const l = clamp(x - ww / 2 + dx * (ww * 0.5 + 15), 2, w - ww - 2),
            u = y + shift - 9
          if (u < 2 || u > h - 23 || spots.some((s) => s.l < l + ww && s.r > l && s.u < u + 20 && s.d > u))
            continue
          box = { l, u, r: l + ww, d: u + 20 }
          spots.push(box)
          tag = '<b style="left:' + (l - x + ww / 2) + 'px;top:' + (u - y + 10) + 'px">' + name + '</b>'
          break
        }
      }
      this.hits.push({ x, y, a, box })
      labels.push(
        '<div class="poi ' +
          cls +
          '" style="left:' +
          x +
          'px;top:' +
          y +
          'px;color:' +
          tint +
          '">' +
          (ico ? icon(ico) : '') +
          tag +
          '</div>'
      )
    }
    if (g.pin) put(g.pin, 'Hedef', 'map-pin', '#fff492', 'target', true)
    for (const { a, name, ico, c } of tracked) put(a, name, ico, c, 'tracked', true)
    for (const [x, z, name] of landmarks.slice(1)) put({ x, z }, name, '', '#fff7ce', 'biome')
    shrines.forEach((a) => put(a, this.level > 1.35 ? a.name : '', 'gem', '#acffeb'))
    if (this.level >= 1.25)
      npcs.forEach((a) => put(a, this.level >= 2 ? a.name : '', 'scroll-text', '#ffd577', 'npc'))
    caves.forEach(([x, z]) => put({ x, z }, this.level >= 2 ? 'Mağara' : '', 'mountain', '#e1c9ff'))
    if (this.enemies)
      for (const a of g.world.monsters)
        if (!isBoss(a) && a.hp)
          put(a, this.level >= 4 ? titleFor(a) : '', this.level > 2.2 ? 'skull' : '', '#ff5566', 'foe')
    for (const a of g.world.zones) put(a, '', 'cloud-lightning', '#ff9a54', 'hazard')
    $('#labels').innerHTML = labels.join('')
    const f = g.world.weather,
      point = g.pin || g.p
    $('#point').innerHTML =
      '<strong>' +
      forecasts[f.kind][0] +
      '</strong> · ' +
      clock(g.world.time) +
      '<small>' +
      (g.pin ? 'Hedef' : 'Konum') +
      ' &nbsp; X ' +
      Math.floor(point.x) +
      ' &nbsp; Z ' +
      Math.floor(point.z) +
      (g.pin ? ' · ' + Math.round(distance(g.pin, g.p)) + ' m' : '') +
      '</small>'
    const menu = tracked
      .map(
        ({ name, ico, c, a }, i) =>
          '<button data-do="follow/' +
          i +
          '" style="color:' +
          c +
          '">' +
          icon(ico) +
          name +
          (i ? '<small>' + Math.round(distance(a, g.p)) + ' m</small>' : '') +
          '</button>'
      )
      .join('')
    if (menu !== this.lastTrack) {
      $('#tracking').innerHTML = menu
      this.lastTrack = menu
    }
  }
  dispose() {
    cancelAnimationFrame(this.frame)
    for (let mesh of this.tiles?.values() || []) mesh.geometry.dispose()
    this.material?.dispose()
    this.g.land.chartDirty = null
    this.renderer?.dispose()
    this.renderer?.forceContextLoss()
  }
}
