import * as T from 'three'
import { H, palette, rand, inside, area, index, R, N } from './land.js'
const S = 128
// A padded 1024 × 512 atlas with discrete painted texels, one draw call per terrain chunk.
function atlas() {
  const c = document.createElement('canvas')
  c.width = S * 8
  c.height = S * 4
  const a = c.getContext('2d')
  for (let b = 1; b <= 27; b++) {
    a.save()
    a.translate((b % 8) * S, Math.floor(b / 8) * S)
    a.scale(4, 4)
    let base = palette[b] || palette[2],
      wood = b === 4 || b === 17
    a.fillStyle = base
    a.fillRect(0, 0, 32, 32)
    if (b === 26 || b === 27) {
      a.fillStyle = palette[b === 26 ? 1 : 6]
      for (let x = 0; x < 32; x += 2) a.fillRect(x, 0, 2, 9 + Math.floor(5 * rand(x, b)))
    }
    if (b === 12 || b === 25) {
      a.fillStyle = palette[3]
      a.fillRect(0, 0, 32, 32)
      for (let i = 0; i < 16; i++) {
        let x = 4 + Math.floor(rand(i, b) * 22),
          y = 4 + Math.floor(rand(b, i) * 22)
        a.fillStyle = '#23304b'
        a.fillRect(x - 1, y, 5, 5)
        a.fillStyle = base
        a.fillRect(x, y, 4, 4)
        a.fillStyle = '#ffffff70'
        a.fillRect(x, y, 3, 1)
      }
    }
    for (let i = 0; i < 190; i++) {
      let x = Math.floor(rand(i, b, 3) * 32),
        y = Math.floor(rand(i, b, 9) * 32),
        v = rand(i, b, 5),
        leaf = [5, 16, 22, 23].includes(b)
      a.fillStyle = v > 0.5 ? '#ffecac' : '#17213e'
      a.globalAlpha = Math.abs(v - 0.5) * (leaf ? 0.58 : 0.29)
      a.fillRect(x, y, wood ? 1 : Math.ceil(rand(i, b, 7) * 4), wood ? 10 : leaf ? 4 : 2)
    }
    a.globalAlpha = 1
    if ([9, 10, 11, 20].includes(b)) {
      let h = b === 9 ? 12 : 6
      for (let y = 3; y < 30; y += h) {
        a.fillStyle = '#15203f6e'
        a.fillRect(0, y, 32, 1)
        a.fillRect(((y - 3) / h) % 2 === 0 ? 10 : 22, y, 1, h)
        a.fillStyle = '#ffffcc59'
        a.fillRect(0, y + 1, 32, 1)
      }
    }
    if (b === 14 || b === 24) {
      if (b === 14) {
        a.fillStyle = '#944119'
        a.fillRect(3, 3, 26, 26)
        a.fillStyle = '#f29725'
        a.fillRect(5, 5, 22, 22)
      }
      a.fillStyle = b === 14 ? '#ffdd73' : '#b1ffff'
      a.fillRect(6, 6, 20, 20)
      a.fillStyle = '#ffffff'
      a.fillRect(10, 10, 12, 12)
    }
    a.restore()
  }
  let map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  map.magFilter = T.NearestFilter
  map.minFilter = T.NearestMipmapLinearFilter
  map.anisotropy = 4
  return map
}
const faces = [
  [
    [1, 0, 0],
    [0, 0, -1],
    [0, 1, 0]
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0]
  ],
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1]
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1]
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0]
  ],
  [
    [0, 0, -1],
    [-1, 0, 0],
    [0, 1, 0]
  ]
].map(([n, u, v]) => {
  let step = (a) => a[0] + a[1] * area + a[2] * N
  return {
    n,
    d: step(n),
    corners: [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ].map(([i, j]) => ({
      xyz: n.map((k, q) => (1 + k + i * u[q] + j * v[q]) * 0.5),
      a: i * step(u),
      b: j * step(v),
      s: i > 0 ? 0.87 : 0.13,
      t: j > 0 ? 0.13 : 0.87
    }))
  }
})
export class Terrain {
  constructor(scene, land) {
    this.scene = scene
    this.land = land
    this.mat = new T.MeshLambertMaterial({ map: atlas(), vertexColors: true })
    this.chunks = new Map()
  }
  build(cx, cz) {
    if (cx < -6 || cz < -6 || cx >= 6 || cz >= 6) return
    let key = cx + ',' + cz,
      m = this.chunks.get(key)
    if (m) {
      m.geometry.dispose()
      this.scene.remove(m)
    }
    let pos = [],
      norm = [],
      uv = [],
      color = [],
      idx = [],
      L = this.land,
      A = L.blocks
    for (let z = cz * 16; z < cz * 16 + 16; z++)
      for (let x = cx * 16; x < cx * 16 + 16; x++)
        for (let y = 1; y < H; y++) {
          let i = index(x, y, z),
            b = A[i]
          if (!b) continue
          let v = 0.88 + rand(x, z, y) * 0.2
          for (let f = 0; f < 6; f++) {
            let { n, d, corners } = faces[f],
              j = i + d
            if (A[j] && inside(x + n[0], y + n[1], z + n[2])) continue
            let tile = f === 2 ? b : f === 3 && (b === 1 || b === 6) ? 2 : b === 1 ? 26 : b === 6 ? 27 : b
            let k = pos.length / 3,
              dim = (f === 3 ? 0.6 : f === 2 ? 1 : 0.88) * v
            for (let { xyz, a, b: side, s, t } of corners) {
              let l = A[j + a] ? 1 : 0,
                r = A[j + side] ? 1 : 0,
                ao = l && r ? 3 : l + r + (A[j + a + side] ? 1 : 0)
              let shade = dim * (1 - ao * 0.145)
              if (b === 14 || b === 24) shade = 1.32
              pos.push(x + xyz[0], y + xyz[1], z + xyz[2])
              norm.push(...n)
              color.push(shade, shade, shade)
              uv.push(((tile % 8) + s) / 8, 1 - ((tile >> 3) + t) / 4)
            }
            idx.push(k, k + 1, k + 2, k, k + 2, k + 3)
          }
        }
    let g = new T.BufferGeometry()
    for (let [k, a, n] of [
      ['position', pos, 3],
      ['normal', norm, 3],
      ['uv', uv, 2],
      ['color', color, 3]
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(a, n))
    g.setIndex(idx)
    g.computeBoundingSphere()
    m = new T.Mesh(g, this.mat)
    m.receiveShadow = m.castShadow = true
    m.userData = { cx, cz }
    this.chunks.set(key, m)
    this.scene.add(m)
  }
  update(p, far, initial = false) {
    let queue = []
    for (let key of this.land.dirty) this.build(...key.split(',').map(Number))
    this.land.dirty.clear()
    for (let x = -R / 16; x < R / 16; x++)
      for (let z = -R / 16; z < R / 16; z++) {
        let d = Math.hypot(x * 16 + 8 - p.x, z * 16 + 8 - p.z),
          m = this.chunks.get(x + ',' + z)
        if (m) m.visible = d < far + 10
        else if (d < far + 10) queue.push([d, x, z])
      }
    queue.sort((a, b) => a[0] - b[0])
    for (let [, x, z] of queue.slice(0, initial ? 16 : 2)) this.build(x, z)
  }
}
