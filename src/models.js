import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rand } from './land.js'
const gold = 0xf1ab38,
  dark = 0x202039,
  iron = 0x42548d,
  white = 0xffebcc,
  red = 0xbb1c34,
  blue = 0x21366c,
  cyan = 0x51faff,
  purple = 0xa64afa
const parts = new Map()
const cube = new T.BoxGeometry()
function part(key, list, material) {
  if (!parts.has(key)) {
    let geos = list.map(([c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0]) => {
      let g = cube.clone()
      g.scale(w, h, d)
      g.rotateX(rx)
      g.rotateZ(rz)
      g.rotateY(ry)
      g.translate(x, y, z)
      let color = new T.Color(c)
      if ([cyan, 0xff167d, 0xff1000, purple].includes(c)) color.multiplyScalar(3)
      let a = []
      for (let i = 0; i < 24; i++) a.push(...color.toArray())
      g.setAttribute('color', new T.Float32BufferAttribute(a, 3))
      return g
    })
    let merged = mergeGeometries(geos)
    geos.forEach((g) => g.dispose())
    parts.set(key, merged)
  }
  let m = new T.Mesh(parts.get(key), material)
  m.castShadow = true
  return m
}
function add(o, m, x = 0, y = 0, z = 0) {
  o.add(m)
  m.position.set(x, y, z)
  return m
}
const sides = [-1, 1]
export function adventurer(kind = 0, npc = false) {
  let o = new T.Group(),
    mat = new T.MeshLambertMaterial({ vertexColors: true })
  let k = kind,
    arm = [],
    leg = [],
    head = [],
    body = [],
    cloak = []
  let armor = [blue, 0x14634e, 0x492672, 0x3e5351][k],
    trim = [gold, 0xfad97c, 0xffae37, 0x76943d][k],
    skin = [dark, 0xc78553, 0x804635, 0x60804b][k],
    hair = k === 1 ? 0x8a341d : k === 2 ? 0xedf5ff : 0x314825
  if (npc) {
    trim = 0xffce76
    armor = [0x2367ad, 0xb64522, 0x7159a6][k]
  }
  let key = (npc ? 'npc' : 'hero') + k
  const make = (id, v) => part(key + id, v, mat)
  body.push(
    [armor, 0, 1.01, 0, 0.58, 0.66, 0.36],
    [dark, 0, 0.8, 0, 0.61, 0.13, 0.41],
    [trim, 0, 0.81, 0.225, 0.18, 0.11, 0.07],
    [k === 0 ? red : trim, 0, 1.29, 0, 0.61, 0.13, 0.43]
  )
  for (let s of sides)
    body.push(
      [trim, 0.22 * s, 1.09, 0.19, 0.05, 0.43, 0.03, -s * 0.18],
      [iron, 0.17 * s, 0.705, 0.05, 0.28, 0.15, 0.38]
    )
  body.push(
    [trim, 0, 1.15, 0.22, 0.21, 0.21, 0.05, 0.78],
    [k === 2 ? purple : cyan, 0, 1.15, 0.25, 0.126, 0.126, 0.04, 0.78]
  )
  arm.push(
    [k === 3 ? skin : armor, 0, -0.32, 0, 0.21, 0.63, 0.255],
    [dark, 0, -0.61, 0, 0.23, 0.2, 0.27],
    [trim, 0, -0.48, 0, 0.25, 0.065, 0.29],
    [k ? armor : iron, 0, -0.055, 0, 0.32, 0.27, 0.39],
    [trim, 0, -0.15, 0, 0.33, 0.055, 0.4]
  )
  leg.push(
    [dark, 0, -0.3, 0, 0.25, 0.58, 0.295],
    [k ? 0x452835 : iron, 0, -0.51, 0.036, 0.27, 0.25, 0.38],
    [trim, 0, -0.41, 0.02, 0.28, 0.05, 0.35]
  )
  head.push([skin, 0, 1.62, 0, 0.51, 0.5, 0.48])
  if (k === 0) {
    head.push(
      [iron, 0, 1.79, 0, 0.59, 0.23, 0.59],
      [blue, 0, 1.66, -0.16, 0.6, 0.41, 0.33],
      [trim, 0, 1.69, 0.29, 0.62, 0.063, 0.08],
      [iron, 0, 1.49, 0.263, 0.53, 0.17, 0.086],
      [trim, 0, 1.61, 0.327, 0.068, 0.35, 0.063],
      [red, 0, 1.951, -0.09, 0.135, 0.18, 0.58],
      [red, 0, 1.84, -0.36, 0.13, 0.25, 0.18]
    )
    for (let s of sides) {
      head.push(
        [gold, 0.305 * s, 1.737, -0.03, 0.092, 0.36, 0.145, 0, -0.49],
        [trim, 0.35 * s, 1.86, -0.126, 0.058, 0.2, 0.12, 0, -0.68],
        [iron, 0.257 * s, 1.561, 0, 0.096, 0.29, 0.55]
      )
      for (let i = 1; i <= 2; i++) head.push([dark, 0.076 * s * i, 1.49, 0.31, 0.033, 0.119, 0.013])
    }
  } else {
    head.push([hair, 0, 1.838, -0.03, 0.555, 0.15, 0.56], [hair, 0, 1.55, -0.212, 0.54, 0.5, 0.19])
    for (let s of sides)
      head.push(
        [hair, 0.245 * s, 1.56, 0.125, 0.085, 0.48, 0.19],
        [trim, 0.3 * s, 1.55, 0.15, 0.055, 0.15, 0.05]
      )
    if (k === 1) {
      head.push(
        [armor, 0, 1.89, 0, 0.67, 0.17, 0.68],
        [armor, 0, 2, -0.06, 0.46, 0.1, 0.46],
        [trim, 0, 1.84, 0.347, 0.6, 0.05, 0.03]
      )
      for (let s of sides)
        head.push(
          [armor, 0.299 * s, 1.59, 0, 0.12, 0.5, 0.5],
          [skin, 0.371 * s, 1.645, 0.095, 0.19, 0.093, 0.1, s * 0.36]
        )
    } else if (k === 2) {
      head.push(
        [armor, 0, 1.88, 0, 0.92, 0.09, 0.86],
        [trim, 0, 1.97, 0, 0.54, 0.14, 0.54],
        [armor, 0, 2.12, 0, 0.48, 0.23, 0.49],
        [armor, 0.07, 2.293, 0, 0.3, 0.22, 0.33, -0.27],
        [armor, 0.2, 2.414, 0, 0.23, 0.13, 0.2, -0.6],
        [purple, 0, 1.979, 0.313, 0.13, 0.13, 0.12, 0.78]
      )
    } else
      head.push(
        [0x293727, 0.09, 1.51, 0.252, 0.24, 0.075, 0.037],
        [0x88a754, -0.14, 1.79, 0.245, 0.19, 0.12, 0.03]
      )
  }
  for (let s of sides)
    head.push([
      k === 0 ? cyan : k === 3 ? 0xff1000 : dark,
      0.124 * s,
      1.623,
      k === 0 ? 0.265 : 0.243,
      k === 0 ? 0.172 : 0.085,
      0.065,
      0.048
    ])
  if (k !== 3) {
    let fabric = [red, 0x1a7053, 0x612699][k]
    cloak.push(
      [fabric, 0, -0.45, 0, 0.67, 0.94, 0.061],
      [trim, 0, -0.48, -0.036, 0.29, 0.29, 0.032, 0.785],
      [fabric, 0, -0.48, -0.06, 0.16, 0.16, 0.024, 0.785],
      [trim, 0, -0.455, -0.047, 0.046, 0.63, 0.03]
    )
    for (let s of sides)
      cloak.push(
        [trim, s * 0.31, -0.47, -0.041, 0.033, 0.89, 0.03],
        [fabric, s * 0.213, -0.95, 0, 0.21, 0.14, 0.06]
      )
    o.cape = add(o, make('cloak', cloak), 0, 1.3, -0.22)
  }
  add(o, make('head', head))
  add(o, make('body', body))
  o.legs = sides.map((s) => add(o, make('legs', leg), 0.155 * s, 0.638, 0))
  o.arms = sides.map((s) => add(o, make('arms', arm), 0.422 * s, 1.285, 0))
  if (k === 3) {
    o.scale.setScalar(1.08)
    o.rotation.x = 0.18
  }
  o.mat = mat
  return o
}
export function handItem(w, mat) {
  let h = [
    [0x4b3131, 0, 0.04, 0, 0.085, 0.63, 0.09],
    [gold, 0, -0.26, 0, 0.14, 0.08, 0.14]
  ]
  if (w === 'sword')
    h.push(
      [gold, 0, 0.275, 0, 0.17, 0.106, 0.53],
      [blue, 0, 0.28, 0, 0.2, 0.14, 0.18],
      [cyan, 0, 0.854, 0, 0.087, 1.06, 0.17],
      [white, 0, 1.4, 0, 0.066, 0.13, 0.08],
      [0x138bdb, 0, 0.728, 0, 0.1, 0.78, 0.055]
    )
  else if (w === 'bow') {
    h = []
    for (let s of sides)
      h.push(
        [gold, 0, 0.28 * s, 0, 0.084, 0.62, 0.085, 0, -s * 0.24],
        [0x5e301b, 0, 0.65 * s, -0.194, 0.077, 0.371, 0.078, 0, -s * 0.76],
        [white, 0, 0.39 * s, -0.32, 0.013, 0.785, 0.013]
      )
  } else if (w === 'staff')
    h.push(
      [gold, 0, 0.32, 0, 0.083, 1.92, 0.08],
      [purple, 0, 1.32, 0, 0.25, 0.35, 0.25, 0.7],
      [gold, 0, 1.1, 0, 0.16, 0.14, 0.45]
    )
  else if (w === 'axe' || w === 'pick')
    h.push(
      [0x60301d, 0, 0.32, 0, 0.097, 1.03, 0.097],
      [gold, 0, 0.812, 0, 0.15, 0.16, 0.48],
      [w === 'pick' ? 0x8babc6 : red, 0, 0.825, 0.305, 0.163, w === 'pick' ? 0.136 : 0.52, 0.24],
      [0xfbd49e, 0, 0.74, -0.3, 0.12, 0.13, 0.29, 0, 0.44]
    )
  else h.push([w === 'apple' ? red : 0x94623b, 0, 0.116, 0, 0.355, 0.375, 0.37])
  return part('weapon' + w, h, mat)
}
export function pose(o, w, t, moving, attack, k = 0) {
  if (!o.arms) return
  let [r, l] = o.arms,
    s = Math.sin(t * 10) * (moving ? 0.68 : 0.025)
  o.legs[0].rotation.x = s
  o.legs[1].rotation.x = -s
  l.rotation.x = s
  r.rotation.x = -s * 0.5 - 0.38
  r.rotation.z = 0
  r.rotation.y = 0
  if (k === 3) {
    r.rotation.x = l.rotation.x = -1.34 + s * 0.24
    return
  }
  if (o.cape) o.cape.rotation.x = 0.17 + (moving ? 0.45 : 0) + 0.076 * Math.sin(t * 5)
  if (o.w !== w) {
    if (o.blade) r.remove(o.blade)
    o.blade = add(r, handItem(w, o.mat), 0, -0.6, 0.08)
    o.w = w
  }
  let blade = o.blade,
    arc = Math.sin(Math.PI * attack),
    snap = Math.sin(Math.PI * Math.pow(attack, 0.68))
  blade.rotation.set(1.42, 0, 0)
  if (w === 'bow') {
    r.rotation.x = -1.54
    l.rotation.x = -1.25 + arc * 0.65
    l.rotation.z = -0.42
    r.rotation.y = 0.27
    blade.rotation.x = 1.54
  } else if (w === 'staff') {
    r.rotation.x = -0.65 - 0.98 * arc
    blade.rotation.x = 0.83 + 0.88 * arc
  } else if (w === 'sword') {
    r.rotation.z = -0.36 - arc * 1.05
    r.rotation.x -= 1.43 * snap
    r.rotation.y = 1.52 * snap
    blade.rotation.z = 1.09 - 2.5 * snap
    blade.rotation.x = 2.5 - 0.67 * arc
  } else {
    r.rotation.x -= 2.55 * arc
    blade.rotation.x = 1.64 + 0.6 * attack
    l.rotation.x -= arc
  }
  l.rotation.z = w === 'bow' ? -0.42 : 0
}
export function monster(kind) {
  if (kind === 'zombie') return adventurer(3)
  let o = new T.Group(),
    mat = (o.mat = new T.MeshLambertMaterial({ vertexColors: true })),
    a = [],
    color = 0x261832
  function piece(id, v, x, y, z) {
    return add(o, part(kind + id, v, mat), x, y, z)
  }
  if (kind === 'spider') {
    a.push(
      [color, 0, 0.53, -0.25, 0.83, 0.61, 0.834],
      [0x4c325d, 0, 0.38, 0.34, 0.602, 0.44, 0.51],
      [red, 0, 0.84, -0.275, 0.2, 0.043, 0.5]
    )
    o.feet = []
    for (let s of sides) {
      for (let i = 0; i < 4; i++)
        o.feet.push(
          piece(
            'feet' + s,
            [
              [color, 0.28 * s, 0, 0, 0.68, 0.109, 0.126, s * 0.31],
              [color, 0.65 * s, -0.202, 0, 0.107, 0.71, 0.112, s * 0.41]
            ],
            s * 0.245,
            0.418,
            0.367 - i * 0.24
          )
        )
      for (let i of [1, 2]) a.push([0xff1000, 0.108 * i * s, 0.41, 0.61, 0.081, 0.091, 0.051])
      a.push([white, 0.21 * s, 0.165, 0.536, 0.07, 0.211, 0.09, -s * 0.28])
    }
  } else if (kind === 'wyrm') {
    o.wings = []
    for (let s of sides) {
      let wing = []
      for (let i = 0; i < 7; i++)
        wing.push(
          [
            i === 0 ? white : 0x39acd7,
            s * (0.4 + i * 0.63),
            0.16 * i,
            -0.3 + i * 0.11,
            0.66,
            0.15,
            4 - i * 0.38
          ],
          [blue, s * (0.4 + i * 0.63), 0.16 * i, 1.62 - i * 0.08, 0.71, 0.27, 0.3]
        )
      o.wings.push(piece('wing' + s, wing, s * 1.2, 0.443, 0))
      a.push(
        [cyan, 0.754 * s, 0.712, 2.2, 0.33, 0.19, 0.52],
        [white, 0.754 * s, 1.3, 1.6, 0.21, 1, 0.36, s * -0.38],
        [blue, s * 0.81, -0.89, 0.68, 0.57, 1.78, 0.7],
        [white, s * 0.81, -1.69, 0.92, 0.55, 0.44, 1]
      )
    }
    a.push(
      [blue, 0, 0, 0, 2.52, 2.17, 3.62],
      [0x2180af, 0, 0.537, 1.88, 1.92, 1.38, 1.22],
      [0x135c83, 0, 0.217, 2.75, 1.46, 0.95, 0.98]
    )
    for (let i = 0; i < 7; i++)
      a.push([i % 2 ? blue : 0x3176b8, 0, 0.1 * i, -2 - i * 0.8, 1.5 - i * 0.17, 1.35 - i * 0.14, 1])
  } else {
    let moon = kind === 'moon'
    if (moon) {
      mat.fog = false
      mat.emissive.setHex(0x42090a)
    }
    let rock = moon ? 0xa99587 : 0x21142e,
      eye = moon ? 0xff1000 : 0xff167d
    for (let x = -3; x <= 3; x++)
      for (let y = -3; y <= 3; y++) {
        let d = x * x + y * y
        if (d > 12) continue
        let depth = 1.8 + Math.sqrt(13 - d)
        a.push([
          rand(x, y) > 0.7 ? (moon ? 0x615365 : 0x412c59) : rock,
          x * 0.73,
          y * 0.73,
          0,
          0.75,
          0.75,
          depth * 0.82
        ])
      }
    for (let s of sides) {
      if (moon)
        a.push(
          [dark, s * 0.84, 0.56, 2.23, 1.52, 0.84, 0.43, 0.32 * s],
          [eye, s * 0.84, 0.55, 2.47, 1.11, 0.47, 0.21, 0.32 * s],
          [0xffb59b, s * 0.74, 0.55, 2.6, 0.23, 0.36, 0.12]
        )
      else {
        for (let j = 0; j < 5; j++)
          a.push([
            j === 0 ? gold : color,
            s * (2.1 + Math.sin(j * 0.7) * 0.8),
            1 + j * 0.555,
            0,
            1 - j * 0.17,
            0.7,
            1 - j * 0.14
          ])
        a.push([gold, s * 1.22, 1.71, 1.38, 2.36, 0.27, 0.43, 0.22 * s])
      }
    }
    if (!moon)
      a.push(
        [gold, 0, 2.19, 1.52, 1.16, 1.16, 0.53, 0.785],
        [purple, 0, 2.2, 1.82, 0.655, 0.655, 0.27, 0.785],
        [dark, 0, 0.55, 2.16, 3.66, 1.47, 0.49],
        [eye, 0, 0.52, 2.46, 2.54, 1.09, 0.33],
        [0xffcdfb, 0, 0.52, 2.655, 1.18, 1.23, 0.21],
        [color, 0, 0.52, 2.82, 0.33, 1.33, 0.18]
      )
    for (let j = -4; j <= 4; j++) {
      let v = j * j * 0.034
      a.push([0x140f22, 0.411 * j, -0.987 + v, 2.09, 0.425, 1.254, 0.633])
      for (let q of sides)
        for (let i = 0; i < 3; i++)
          a.push([
            white,
            j * 0.411 + (q > 0 ? 0 : 0.12),
            -0.987 + v + q * (0.55 - i * 0.155),
            2.428,
            0.31 - i * 0.113,
            0.182,
            0.163
          ])
    }
    if (!moon) {
      o.halo = new T.Group()
      o.add(o.halo)
      for (let j = 0; j < 9; j++) {
        let s = j * 0.698
        let pieces = []
        for (let i = 0; i < 7; i++)
          pieces.push([
            i % 3 === 2 ? 0x833ef2 : color,
            0.23 * Math.sin(i),
            -i * 0.78,
            0.47 * i,
            1 - i * 0.1,
            0.91,
            0.97 - i * 0.1,
            0,
            -0.41
          ])
        let q = add(o.halo, part('tendril', pieces, mat), Math.sin(s) * 2.4, -0.07, Math.cos(s) * 2.4)
        q.rotation.y = s
      }
    }
  }
  piece('body', a, 0, 0, 0)
  return o
}
export function freeParts() {
  for (let g of parts.values()) g.dispose()
  parts.clear()
}
