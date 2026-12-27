import { $, btn, panel, only } from './ui.js'
import { R, N, SEA, shrines, palette, biome, npcs, caves, landmarks, clamp, rand } from './land.js'
import { creatures, isBoss } from './rules.js'
export class Atlas {
  constructor(game) {
    this.g = game
    this.level = 1
    this.x = this.z = 0
  }
  terrain() {
    let c = document.createElement('canvas')
    c.width = c.height = N * 6
    let a = c.getContext('2d'),
      L = this.g.land
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++) {
        let i = (x + R) * 6,
          j = (z + R) * 6,
          y = L.top(x, z, true),
          b = L.get(x, y - 1, z)
        a.fillStyle =
          y <= SEA
            ? y < 11
              ? '#145587'
              : '#318dbc'
            : b === 1
              ? biome(x, z) === 2
                ? '#4b9663'
                : '#92bb61'
              : palette[b]
        a.fillRect(i, j, 6, 6)
        let shade = L.top(x - 1, z - 1, true) - y
        a.fillStyle = shade > 0 ? '#030c32' : '#ffffff'
        a.globalAlpha = clamp(Math.abs(shade) * 0.12 + rand(x, z) * 0.05, 0, 0.48)
        a.fillRect(i, j, 6, 6)
        a.globalAlpha = 1
        if (y <= SEA && rand(x, z) > 0.73) {
          a.fillStyle = '#bafaff55'
          a.fillRect(i, j, 4, 1)
        }
      }
    this.base = c
  }
  show() {
    let g = this.g
    this.terrain()
    panel(
      'Krallık Haritası',
      `<div class="mapgrid"><canvas id="atlas" width="1380" height="1380"></canvas><div class="legend">
 <div class="line">${only('zoom/-1', 'minus', 'Uzaklaştır')}<b id="scale"></b>${only('zoom/1', 'plus', 'Yaklaştır')}</div>
 <p><b style="color:#44f5ff">▲</b> Sen ve arkadaşların<br><b style="color:#ffe383">◆</b> Kale ve görevler<br><b style="color:#d9c6ff">●</b> Mağara<br><b style="color:#ff6889">◆</b> Boss ve düşmanlar</p>
 ${g.h.shrines.map((i) => btn('travel/' + i, shrines[i].name, 'gem')).join('')}
 <small id="point"></small><small>Dokunarak işaret koy. Yakınlaştırıp sürükle.</small>${btn('clear', 'İşareti sil', 'map-pin')}
 ${g.fun ? btn('warp', 'Işınlan', 'sparkles') + btn('home', 'Kaleye dön', 'castle') : ''}${btn('summons', 'Bosslar', 'skull')}</div></div>`,
      'bigmap'
    )
    let c = $('#atlas'),
      d
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      d = { x: e.clientX, z: e.clientY, ox: this.x, oz: this.z, moved: false }
    }
    c.onpointermove = (e) => {
      if (!d) return
      let k = N / (c.clientWidth * this.level),
        x = e.clientX - d.x,
        z = e.clientY - d.z
      if (Math.hypot(x, z) > 4) d.moved = true
      if (d.moved) {
        this.x = d.ox - x * k
        this.z = d.oz - z * k
        this.draw()
      }
    }
    c.onpointerup = (e) => {
      if (!d?.moved) {
        let r = c.getBoundingClientRect()
        g.pin = {
          x: clamp(this.x + (N * ((e.clientX - r.left) / r.width - 0.5)) / this.level, -95, 95),
          z: clamp(this.z + (N * ((e.clientY - r.top) / r.height - 0.5)) / this.level, -95, 95)
        }
      }
      d = null
      this.draw()
    }
    c.onpointercancel = () => (d = null)
    c.onwheel = (e) => {
      e.preventDefault()
      this.zoom(-Math.sign(e.deltaY))
    }
    this.draw()
  }
  zoom(step) {
    this.level = clamp(this.level + step, 1, 5)
    if (this.level === 2 && step > 0) {
      this.x = this.g.p.x
      this.z = this.g.p.z
    }
    this.draw()
  }
  draw() {
    let c = $('#atlas')
    if (!c) return
    let g = this.g,
      ctx = c.getContext('2d'),
      w = c.width,
      size = N / this.level,
      r = size / 2,
      S = w / size
    this.x = clamp(this.x, r - R, R - r)
    this.z = clamp(this.z, r - R, R - r)
    let x0 = this.x - r,
      z0 = this.z - r
    ctx.drawImage(this.base, (x0 + R) * 6, (z0 + R) * 6, size * 6, size * 6, 0, 0, w, w)
    ctx.strokeStyle = '#e0f5ff29'
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = -R; i <= R; i += 16) {
      ctx.moveTo((i - x0) * S, 0)
      ctx.lineTo((i - x0) * S, w)
      ctx.moveTo(0, (i - z0) * S)
      ctx.lineTo(w, (i - z0) * S)
    }
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    const text = (name, x, y, color, sz = 31) => {
      ctx.font = '800 ' + sz + 'px "Manrope Variable",sans-serif'
      ctx.lineWidth = 8
      ctx.strokeStyle = '#061529'
      ctx.fillStyle = color
      ctx.strokeText(name, x, y)
      ctx.fillText(name, x, y)
    }
    const mark = (x, z, name, symbol, color, dy = -23, sz = 30) => {
      let i = (x - x0) * S,
        j = (z - z0) * S
      text(symbol, i, j + 12, color, 40)
      if (name) text(name, i, j + dy, color, sz)
    }
    for (let [x, z, name] of landmarks.slice(1)) text(name, (x - x0) * S, (z - z0) * S, '#fff6cd', 38)
    for (let s of shrines) mark(s.x, s.z, s.name, '✦', '#afeaff', -26, 31)
    for (let [x, z] of caves) mark(x, z, this.level > 1 ? 'Mağara' : '', '●', '#d9c6ff')
    for (let m of g.world.monsters)
      if (m.hp) {
        if (!isBoss(m)) {
          ctx.fillStyle = '#e33552'
          ctx.beginPath()
          ctx.arc((m.x - x0) * S, (m.z - z0) * S, 7, 0, Math.PI * 2)
          ctx.fill()
        } else mark(m.x, m.z, creatures[m.kind], '◆', '#ff6d98', -30, 36)
      }
    mark(0, -18, 'Şafak Kalesi', '♛', '#ffe28a', -27, 36)
    for (let n of npcs) mark(n.x, n.z, this.level >= 3 ? n.name : '', '◆', '#ffe28a')
    g.people.forEach((p, i) =>
      mark(p.x, p.z, i ? p.name : 'Sen', '▲', i ? '#9affee' : '#28efff', 52 + 35 * i, 34)
    )
    if (g.pin) mark(g.pin.x, g.pin.z, 'Hedef', '✦', '#fff', -29)
    $('#point').textContent = 'X ' + Math.round(g.p.x) + '   ·   Z ' + Math.round(g.p.z) + '   ·   Kuzey ↑'
    $('#scale').textContent = this.level + '×'
  }
}
