// Integer voxels occupy [x,x+1) × [y,y+1) × [z,z+1). Coordinates increase south and east.
export const R = 96,
  N = R * 2,
  H = 60,
  SEA = 12,
  area = N * N
export const B = {
  air: 0,
  grass: 1,
  soil: 2,
  rock: 3,
  trunk: 4,
  leaf: 5,
  snow: 6,
  sand: 7,
  ice: 8,
  brick: 9,
  tile: 10,
  board: 11,
  ore: 12,
  banner: 13,
  lamp: 14,
  gold: 15,
  jungle: 16,
  cactus: 17,
  gravel: 18,
  wall: 19,
  red: 20,
  bedrock: 21,
  pine: 22,
  blossom: 23,
  gem: 24,
  coal: 25
}
export const palette = [
  '#000000',
  '#84bd52',
  '#946243',
  '#85899a',
  '#744128',
  '#498d37',
  '#edfaff',
  '#efc071',
  '#82e0ef',
  '#b8b8b2',
  '#2c559b',
  '#bf8243',
  '#5bdcee',
  '#b31f3e',
  '#ffca57',
  '#ffc443',
  '#207c54',
  '#58a54b',
  '#cd9964',
  '#ffe1ab',
  '#b8422f',
  '#343648',
  '#246555',
  '#ff9ebb',
  '#35f7ff',
  '#393b59'
]
export const regions = ['Güneş Vadisi', 'Kırağı Dağları', 'Yağmur Ormanı', 'Kehribar Çölü']
export const npcs = [
  {
    x: -3,
    z: 6,
    name: 'Mira',
    job: 'Orman bekçisi',
    goal: 'wood',
    count: 4,
    desc: 'Köprüyü onarmak için 4 odun bul. Ağaçlara yaklaşıp kazmanı kullan.',
    prize: { apple: 4, stone: 6 },
    xp: 75
  },
  {
    x: 2,
    z: -5,
    name: 'Boran',
    job: 'Başmuhafız',
    goal: 'kills',
    count: 3,
    desc: 'Vadi yollarını tutan 3 yaratığı avla. Güney yolundan başla.',
    prize: { crystal: 4, apple: 2 },
    xp: 130
  },
  {
    x: -5,
    z: -12,
    name: 'Lira',
    job: 'Rün ustası',
    goal: 'crystal',
    count: 5,
    desc: 'Mağaralardan 5 gök kristali getir. Onları mor ışığın izinde bulabilirsin.',
    prize: { sigil: 1, apple: 5 },
    xp: 180
  }
]
export const shrines = [
  { x: -64, z: 4, name: 'Kök Tapınağı', color: 16 },
  { x: 28, z: -67, name: 'Ayaz Kulesi', color: 8 },
  { x: 68, z: -9, name: 'Güneş Sunağı', color: 15 }
]
export const caves = [
  [-23, 18],
  [29, -21],
  [-50, -29],
  [58, 30],
  [3, -52],
  [-45, 60]
]
export const landmarks = [
  [0, -10, 'Şafak Kalesi'],
  [-62, 18, 'Yağmur Ormanı'],
  [3, -72, 'Kırağı Dağları'],
  [66, 10, 'Kehribar Çölü'],
  [0, 52, 'Güneş Vadisi']
]
export function rand(x, z, s = 0) {
  let a = (Math.imul(x | 0, 374761393) + Math.imul(z | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0
  a = Math.imul(a ^ (a >>> 13), 1274126177)
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296
}
export const mix = (a, b, t) => a + (b - a) * t,
  clamp = (n, a, b) => Math.min(b, Math.max(a, n)),
  smooth = (t) => t * t * (3 - 2 * t)
function noise(x, z, w, s = 1) {
  x /= w
  z /= w
  let i = Math.floor(x),
    j = Math.floor(z),
    u = smooth(x - i),
    v = smooth(z - j)
  return mix(mix(rand(i, j, s), rand(i + 1, j, s), u), mix(rand(i, j + 1, s), rand(i + 1, j + 1, s), u), v)
}
export function biome(x, z) {
  if (z < -35 + 7 * Math.sin(x / 10)) return 1
  if (x < -34 + Math.sin(z * 0.14) * 6) return 2
  if (x > 39 + 7 * Math.cos(z * 0.12)) return 3
  return 0
}
export const inside = (x, y, z) => x >= -R && x < R && z >= -R && z < R && y >= 0 && y < H
export const col = (x, z) => x + R + (z + R) * N
export const index = (x, y, z) => col(x, z) + y * area
export function unpack(i) {
  return [(i % N) - R, Math.floor(i / area), (Math.floor(i / N) % N) - R]
}
export const hollow = (b) => [5, 16, 22, 23].includes(b)
export const safe = (x, z) =>
  (Math.abs(x) < 16 && z > -28 && z < 15) || (Math.abs(x) <= 3 && z >= 15 && z <= 31)
export const drop = (b) =>
  ({
    1: 'soil',
    2: 'soil',
    3: 'stone',
    4: 'wood',
    5: 'apple',
    6: 'snow',
    7: 'sand',
    8: 'ice',
    9: 'brick',
    10: 'stone',
    11: 'board',
    12: 'crystal',
    13: 'silk',
    14: 'lamp',
    15: 'crystal',
    16: 'apple',
    17: 'apple',
    18: 'sand',
    19: 'stone',
    20: 'brick',
    22: 'wood',
    23: 'apple',
    24: 'crystal',
    25: 'coal'
  })[b]
export const building = {
  soil: 2,
  wood: 4,
  stone: 3,
  sand: 7,
  board: 11,
  brick: 9,
  lamp: 14,
  ice: 8,
  snow: 6,
  crystal: 24
}
export class Land {
  constructor() {
    this.blocks = new Uint8Array(area * H)
    this.heights = new Uint8Array(area)
    this.edits = new Map()
    this.dirty = new Set()
    this.plants = []
    this.torches = []
    this.generate()
  }
  get(x, y, z) {
    return inside(x, y, z) ? this.blocks[index(x, y, z)] : 0
  }
  put(x, y, z, b) {
    if (inside(x, y, z)) this.blocks[index(x, y, z)] = b
  }
  top(x, z, leaves = false) {
    x = Math.floor(x)
    z = Math.floor(z)
    for (let y = H - 1; y >= 0; y--) {
      let b = this.get(x, y, z)
      if (b && (leaves || !hollow(b))) return y + 1
    }
    return 0
  }
  ground(x, z, y) {
    x = Math.floor(x)
    z = Math.floor(z)
    let h = Math.min(H - 1, Math.floor(y + 1.05))
    while (h > 0 && !this.get(x, h - 1, z)) h--
    return h
  }
  change(i, b) {
    if (this.blocks[i] === b) return
    this.revision = (this.revision || 0) + 1
    this.blocks[i] = b
    this.edits.set(i, b)
    let [x, , z] = unpack(i)
    this.chartDirty?.add(x + R + (z + R) * N)
    for (let a of [-1, 0, 1])
      for (let c of [-1, 0, 1]) this.dirty.add(Math.floor((x + a) / 16) + ',' + Math.floor((z + c) / 16))
  }
  fill(x, y, z, w, h, d, b) {
    for (let j = y; j < y + h; j++)
      for (let k = z; k < z + d; k++) for (let i = x; i < x + w; i++) this.put(i, j, k, b)
  }
  generate() {
    for (let z = -R; z < R; z++)
      for (let x = -R; x < R; x++) {
        const c = biome(x, z),
          n = noise(x, z, 24),
          m = noise(x, z, 8, 3),
          ridge = Math.max(0, Math.abs(x) - 60, -z - 47, z - 70)
        const river = Math.abs(z - 22 - 5 * Math.sin(x * 0.079) - 0.005 * x * x)
        let h = 13 + 7 * n + 3 * m + Math.min(23, ridge * 0.62) * (n + 0.3)
        h = mix(16, h, smooth(clamp((Math.max(Math.abs(x), Math.abs(z + 6)) - 18) / 15, 0, 1)))
        if (z > -2 && river < 7) h = mix(9 + noise(x, z, 6), h, smooth(clamp((river - 2.9) / 4.1, 0, 1)))
        for (let [cx, cz] of caves) {
          let d = Math.hypot((x - cx) * 0.9, z - cz + 6)
          if (d < 13) h = mix(h, 28 - d * 0.55, clamp((13 - d) / 3, 0, 1))
          if (Math.abs(x - cx) <= 2 && z >= cz && z <= cz + 5) h = Math.min(h, 16 + cz + 5 - z)
        }
        h = Math.floor(h)
        this.heights[col(x, z)] = h
        let top = [1, 6, 1, 7][c]
        if (h <= SEA + 1) top = c === 1 ? 8 : 7
        if (
          ((Math.abs(x - 3 * Math.sin(z / 9)) < 2 && z > 6 && z < 53) ||
            (Math.abs(z - 5) < 1.8 && Math.abs(x) < 30)) &&
          h >= 14
        )
          top = 18
        for (let y = 0; y < h; y++)
          this.put(
            x,
            y,
            z,
            y === 0
              ? 21
              : y === h - 1
                ? top
                : y > h - 4
                  ? top === 7
                    ? 7
                    : 2
                  : rand(x + 33 * y, z, 44) < 0.037
                    ? 12
                    : rand(x, z + y, 6) < 0.061
                      ? 25
                      : 3
          )
      }
    for (let [cx, cz] of caves) {
      for (let t = -5; t < 31; t++) {
        let u = cx + Math.round(Math.sin(Math.max(0, t - 3) / 4) * 4),
          v = cz - t,
          h = 16 - Math.floor(Math.max(0, t) / 3),
          r = t > 16 ? 4 : 2
        for (let z = v - 1; z <= v + 1; z++)
          for (let x = u - r; x <= u + r; x++) {
            this.fill(x, h, z, 1, 4 + (t > 16 ? 2 : 0), 1, 0)
            this.put(x, h - 1, z, rand(x, z) < 0.065 ? 12 : 3)
            if (t % 7 === 0 && x === u + r && z === v) {
              this.put(x, h, z, 14)
              this.torches.push([x, h + 1, z])
            }
            if (t > 15 && rand(x, z, t) < 0.1) this.put(x, h + 4, z, 24)
          }
      }
    }
    for (let z = -R + 2; z < R - 2; z++)
      for (let x = -R + 2; x < R - 2; x++) {
        let y = this.heights[col(x, z)],
          a = this.get(x, y - 1, z),
          c = biome(x, z),
          p = rand(x, z, 8)
        if (
          y <= SEA ||
          !a ||
          a === 18 ||
          safe(x, z) ||
          (Math.abs(x) < 4 && z < 35) ||
          caves.some(([u, v]) => Math.hypot(x - u, z - v) < 6)
        )
          continue
        if (p < [0.023, 0.037, 0.061, 0.012][c] && Math.abs(z - 5) > 2) {
          if (c === 3) {
            this.fill(x, y, z, 1, 3, 1, 17)
            this.fill(x + 1, y + 1, z, 1, 2, 1, 17)
            continue
          }
          let pine = c === 1 || (c === 0 && rand(x, z) > 0.52)
          let ht = 4 + Math.floor(rand(x, z) * 3) + (c === 2 ? 2 : 0),
            leaf = c === 2 ? 16 : pine ? 22 : rand(x, z, 4) < 0.18 ? 23 : 5
          this.fill(x, y, z, 1, ht, 1, 4)
          for (let k = pine ? -3 : -2; k <= (pine ? 2 : 1); k++) {
            let size = pine ? [2, 1, 2, 1, 1, 0][k + 3] : k === 1 ? 1 : 2
            for (let i = -size; i <= size; i++)
              for (let j = -size; j <= size; j++) {
                if (i * i + j * j > size * size + 1 || (!i && !j && k < 0)) continue
                this.put(x + i, y + ht + k, z + j, leaf)
                if (c === 1 && k % 2 === 0 && rand(x + i, z + j) > 0.45)
                  this.put(x + i, y + ht + k + 1, z + j, 6)
              }
          }
        } else if (a === 1 && p < 0.32) this.plants.push([x + 0.5, y, z + 0.5, rand(x, z, 33)])
      }
    this.town()
    for (let { x, z, color } of shrines) {
      const y = this.heights[col(x, z)]
      this.fill(x - 5, y, z - 5, 11, H - y, 11, 0)
      this.fill(x - 5, y - 5, z - 5, 11, 5, 11, 9)
      this.fill(x - 4, y, z - 4, 9, 1, 9, 19)
      this.fill(x - 3, y + 1, z - 3, 7, 1, 7, 9)
      for (let a of [-3, 3])
        for (let b of [-3, 3]) {
          this.fill(x + a, y + 2, z + b, 1, 5, 1, color)
          this.put(x + a, y + 7, z + b, 15)
          this.put(x + a, y + 8, z + b, 14)
        }
      this.fill(x - 3, y + 7, z - 3, 7, 1, 1, 19)
      this.fill(x, y + 2, z, 1, 3, 1, 25)
      this.put(x, y + 5, z, 24)
      this.put(x, y + 6, z, 15)
      this.fill(x - 1, y + 2, z - 1, 3, 1, 1, 12)
    }
    for (let [cx, cz] of caves) {
      for (let sign of [-1, 1]) {
        let x = cx + sign * 3
        this.fill(x, 14, cz + 2, 1, 6, 1, 4)
        this.put(x, 20, cz + 2, 14)
      }
      this.fill(cx - 2, 20, cz + 2, 5, 1, 1, 11)
      this.put(cx, 21, cz + 2, 24)
    }
    this.plants = this.plants.filter(
      ([x, y, z]) =>
        this.get(Math.floor(x), y - 1, Math.floor(z)) === 1 && !this.get(Math.floor(x), y, Math.floor(z))
    )
  }
  town() {
    const f = this.fill.bind(this),
      put = this.put.bind(this)
    f(-15, 16, -27, 31, 29, 40, 0)
    f(-15, 15, -27, 31, 1, 39, 1)
    f(-13, 15, -24, 27, 1, 24, 9)
    f(-2, 15, -10, 5, 1, 26, 18)
    for (let z = 13; z <= 31; z++) {
      f(-2, 15, z, 5, 1, 1, 11)
      for (let x of [-3, 3]) {
        f(x, 15, z, 1, 2, 1, 4)
        if (z % 4 === 2) {
          f(x, 8, z, 1, 10, 1, 4)
          put(x, 18, z, 14)
        }
      }
    }
    for (let x = -12; x <= 12; x++)
      for (let z of [-24, 0]) {
        if (z === 0 && Math.abs(x) < 3) continue
        f(x, 16, z, 1, 5, 1, 9)
        put(x, 21, z, x % 2 ? 0 : 9)
      }
    for (let x of [-13, 13])
      for (let z = -24; z <= 0; z++) {
        if (z >= -11 && z <= -8) continue
        f(x, 16, z, 1, 5, 1, 9)
        if (z % 2) put(x, 21, z, 9)
      }
    f(-3, 21, 0, 7, 2, 1, 9)
    f(-2, 20, 0, 1, 1, 1, 9)
    f(2, 20, 0, 1, 1, 1, 9)
    const tower = (x, z, h, s) => {
      f(x - s, 16, z - s, s * 2 + 1, h, s * 2 + 1, 9)
      for (let i of [-1, 1]) for (let j of [-1, 1]) f(x + i * s, 16, z + j * s, 1, h, 1, 19)
      for (let k of [3, 7, 11, 15])
        if (k < h - 1) {
          f(x, 16 + k, z + s, 1, 2, 1, 14)
          for (let i of [-1, 1]) f(x + i * s, 16 + k, z, 1, 2, 1, 14)
        }
      f(x - s - 1, 16 + h, z - s - 1, s * 2 + 3, 1, s * 2 + 3, 19)
      let y = h + 17
      for (let i = s + 1; i >= 0; i--) {
        f(x - i, y, z - i, 2 * i + 1, 2, 2 * i + 1, 10)
        y += 2
      }
      f(x, y, z, 1, 4, 1, 15)
      f(x + 1, y + 2, z, 3, 2, 1, 13)
      put(x + 4, y + 3, z, 13)
    }
    for (let x of [-12, 12]) for (let z of [0, -24]) tower(x, z, 8, 2)
    for (let x of [-5, 5]) {
      tower(x, -1, 10, 2)
      f(x - 1, 20, 2, 3, 5, 1, 13)
      put(x, 19, 2, 13)
      f(x, 21, 3, 1, 2, 1, 15)
      f(x - 1, 18, 2, 1, 1, 1, 14)
    }
    tower(0, -20, 17, 3)
    tower(6, -19, 12, 2)
    tower(-6, -19, 12, 2)
    for (let x of [-9, 9]) {
      f(x - 2, 16, -14, 5, 4, 9, 19)
      f(x - 1, 16, -13, 3, 3, 7, 0)
      for (let s of [-2, 2]) {
        f(x + s, 16, -10, 1, 2, 1, 0)
        for (let i of [-14, -12, -8, -5]) f(x + s, 16, i, 1, 4, 1, 4)
      }
      for (let i = 0; i < 4; i++) f(x - 3 + i, 20 + i, -15, 7 - 2 * i, 1, 11, x < 0 ? 20 : 10)
      for (let z of [-13, -7]) put(x - Math.sign(x) * 2, 18, z, 14)
    }
    for (let [x, z] of [
      [-7, 6],
      [8, 5],
      [-11, 9],
      [12, 11],
      [-6, -14],
      [6, -14]
    ]) {
      f(x, 16, z, 1, 3, 1, 4)
      put(x, 19, z, 14)
      put(x, 20, z, 10)
      this.torches.push([x, 19, z])
    }
    for (let x of [-1, 1]) for (let z = -11; z < 0; z++) put(x, 15, z, 18)
    // Flower beds and cherry trees along the approach.
    for (let x of [-10, 11]) {
      f(x, 16, 7, 1, 5, 1, 4)
      for (let r of [1, 2, 3]) f(x - r, 23 - r, 7 - r, 2 * r + 1, 1, 2 * r + 1, 23)
    }
  }
  // DDA picking works for solid, hollow and player-built blocks.
  ray(o, d, limit) {
    let p = o.map(Math.floor),
      step = d.map(Math.sign),
      delta = d.map((n) => (n ? Math.abs(1 / n) : Infinity)),
      t = d.map((n, i) => (n ? ((n > 0 ? p[i] + 1 : p[i]) - o[i]) / n : Infinity)),
      last = null
    for (let l = 0; l < limit;) {
      if (this.get(...p)) return { p, last, b: this.get(...p), length: l }
      let k = t[0] < t[1] ? (t[0] < t[2] ? 0 : 2) : t[1] < t[2] ? 1 : 2
      last = [...p]
      p[k] += step[k]
      l = t[k]
      t[k] += delta[k]
    }
    return null
  }
}
