import * as T from 'three'
import { Effects } from './effects.js'
import { moons } from './events.js'
import { Terrain } from './tiles.js'
import { adventurer, monster, pose, freeParts, handItem } from './models.js'
import { SEA, N, biome, clamp, npcs, palette, unpack, rand } from './land.js'
import { distance, isBoss, cycle } from './rules.js'
const color = (x) => new T.Color(x)
const v = (...a) => new T.Vector3(...a)
const smooth = (x, y, t) => x + (y - x) * t
function mesh(parent, g, m) {
  let obj = new T.Mesh(g, m)
  parent.add(obj)
  return obj
}
function instances(scene, geo, mat, list) {
  let m = new T.InstancedMesh(geo, mat, list.length),
    dummy = new T.Object3D()
  list.forEach(([x, y, z, w, h, d, c], i) => {
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.updateMatrix()
    m.setMatrixAt(i, dummy.matrix)
    m.setColorAt(i, color(c))
  })
  scene.add(m)
  return m
}
function skybox(scene) {
  let uniforms = {
    sun: { value: v(0.54, 0.6, -0.5).normalize() },
    sky: { value: color(0x2787ef) },
    horizon: { value: color(0xffebcb) },
    light: { value: 1 },
    weather: { value: 0 },
    time: { value: 0 },
    flash: { value: 0 }
  }
  return mesh(
    scene,
    new T.SphereGeometry(175, 40, 28),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      vertexShader: `
 varying vec3 dir;
 void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
      fragmentShader: `
 varying vec3 dir;
 uniform vec3 sun,sky,horizon;
 uniform float light,time,weather,flash;
 float hash(vec2 p){vec3 k=fract(p.xyx*.1031);k+=dot(k,k.yzx+33.33);return fract((k.x+k.y)*k.z);}
 float cloud(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
 void main(){
 vec3 d=normalize(dir); float a=clamp(d.y,0.,1.);
 vec3 c=mix(horizon,sky,smoothstep(0.,.68,a));
 float q=distance(sun,d);c+=vec3(1.,.63,.25)*light*(.025/(.015+q*q)+1.-smoothstep(.054,.055,q));
 vec2 cell=floor(d.xz*247.);
 float stars=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.54);
 c+=step(.998,stars)*smoothstep(.13,.4,a)*(1.-light);
 if(weather>.01){
  vec2 p=d.xz/(.16+a)*2.4+vec2(.098*time,.025*time);
  float m=cloud(p)*.55+cloud(2.1*p+time*.041)*.25+cloud(4.4*p)*.14+cloud(9.2*p)*.06;
  c=mix(c,c*(.13+1.31*m*m)+vec3(.109,.065,.18)*pow(m,3.),weather*smoothstep(0.,.26,a));
 }
 c+=flash*vec3(.39,.41,.81);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`
    })
  )
}
export class View {
  constructor(canvas, L, p, prefs) {
    this.land = L
    this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: prefs.quality > 0,
      alpha: false,
      powerPreference: 'high-performance'
    })
    this.cam = new T.PerspectiveCamera(66, 1, 0.055, 230)
    this.cam.rotation.order = 'YXZ'
    const s = (this.scene = new T.Scene())
    s.fog = new T.Fog(0xaed9ed, 38, 85)
    this.ambient = new T.HemisphereLight(0xfffaff, 0xb6afff, 1.64)
    s.add(this.ambient)
    this.sun = new T.DirectionalLight(0xfff1cb, 2.15)
    s.add(this.sun, this.sun.target)
    this.sun.castShadow = true
    let sh = this.sun.shadow
    sh.mapSize.set(1536, 1536)
    Object.assign(sh.camera, { near: 0.5, far: 95, left: -23, right: 23, top: 23, bottom: -23 })
    sh.normalBias = 0.036
    sh.bias = -0.00032
    sh.camera.updateProjectionMatrix()
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.renderer.shadowMap.autoUpdate = false
    this.sky = skybox(s)
    this.lamp = new T.PointLight(0xffad58, 8, 13)
    s.add(this.lamp)
    this.lightning = new T.PointLight(0xcb28f8, 50, 22)
    s.add(this.lightning)
    this.box = new T.BoxGeometry()
    s.add(this.cam)
    this.fistMaterial = new T.MeshLambertMaterial({ vertexColors: true })

    let surface = [],
      indices = []
    for (let x = -N / 2; x < N / 2; x++)
      for (let z = -N / 2; z < N / 2; z++) {
        if (L.heights[x + N / 2 + (z + N / 2) * N] > SEA) continue
        const i = surface.length / 3
        surface.push(x, 0, z, x + 1, 0, z, x + 1, 0, z + 1, x, 0, z + 1)
        indices.push(i, i + 2, i + 1, i, i + 3, i + 2)
      }
    let stream = new T.BufferGeometry()
    stream.setAttribute('position', new T.Float32BufferAttribute(surface, 3))
    stream.setIndex(indices)
    stream.computeVertexNormals()
    this.water = mesh(
      s,
      stream,
      new T.MeshPhongMaterial({
        color: 0x12bed1,
        emissive: 0x06465e,
        shininess: 80,
        transparent: true,
        opacity: 0.76,
        side: T.DoubleSide
      })
    )
    this.water.position.set(0, SEA + 0.45, 0)
    let tufts = [],
      clouds = [],
      sparks = []
    for (let [x, y, z, r] of L.plants) {
      let h = 0.17 + r * 0.26
      tufts.push(
        [x, y + h / 2, z, 0.084, h, 0.08, 0x539a30],
        [x + 0.13, y + 0.09, z + 0.1, 0.13, 0.18, 0.11, 0x75ad35]
      )
      if (r > 0.72)
        tufts.push([x, y + h, z, 0.22, 0.16, 0.18, r > 0.93 ? 0xff4252 : r > 0.78 ? 0xffc234 : 0xfffee1])
    }
    this.grass = []
    const patches = new Map(),
      grassMat = new T.MeshLambertMaterial()
    for (let tuft of tufts) {
      let cell = Math.floor(tuft[0] / 20) + ',' + Math.floor(tuft[2] / 20)
      if (!patches.has(cell)) patches.set(cell, [])
      patches.get(cell).push(tuft)
    }
    for (let [cell, patch] of patches) {
      let [x, z] = cell.split(',').map(Number)
      this.grass.push({ x: x * 20 + 10, z: z * 20 + 10, mesh: instances(s, this.box, grassMat, patch) })
    }
    for (let i = 0; i < 68; i++) {
      let x = (rand(i, 1) - 0.5) * 260,
        z = (rand(i, 2) - 0.5) * 260,
        y = 42 + rand(i, 3) * 9
      for (let j = 0; j < 3; j++)
        clouds.push([
          x + 6 * j,
          y + j * 1.1,
          z + 2 * j,
          9 + rand(i, j) * 12,
          1.45 + j * 0.41,
          5 + j * 2,
          0xffffff
        ])
    }
    this.clouds = instances(
      s,
      this.box,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false }),
      clouds
    )
    for (let i = 0; i < 280; i++)
      sparks.push([
        (Math.random() - 0.5) * 34,
        Math.random() * 20,
        (Math.random() - 0.5) * 34,
        0.035,
        0.55,
        0.035,
        0xd1efff
      ])
    this.rain = instances(s, this.box, new T.MeshBasicMaterial({ transparent: true, opacity: 0.66 }), sparks)
    this.snow = instances(
      s,
      this.box,
      new T.MeshBasicMaterial(),
      sparks.map(([x, y, z]) => [x, y, z, 0.085, 0.085, 0.085, 0xffffff])
    )
    this.sand = instances(
      s,
      this.box,
      new T.MeshBasicMaterial({ transparent: true, opacity: 0.77 }),
      sparks.map(([x, y, z]) => [x, y, z, 0.26, 0.06, 0.06, 0xffce87])
    )
    this.leaves = instances(
      s,
      this.box,
      new T.MeshBasicMaterial(),
      sparks.slice(0, 75).map(([x, y, z], i) => [x, y, z, 0.09, 0.055, 0.09, i % 2 ? 0xffefa8 : 0xffb7b2])
    )
    this.effects = new Effects(s)
    this.water.material.onBeforeCompile = (shader) => {
      this.waterTime = shader.uniforms.uTime = { value: 0 }
      shader.vertexShader =
        'uniform float uTime;\n' +
        shader.vertexShader
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
        transformed.y+=.054*sin(1.2*position.x+uTime*1.85)+.044*cos(position.z*1.8+position.x*.8-uTime);`
          )
          .replace(
            '#include <beginnormal_vertex>',
            `#include <beginnormal_vertex>
        objectNormal.xz+=vec2(-.071*cos(1.2*position.x+uTime*1.85),.086*sin(position.z*1.8+position.x*.8-uTime));`
          )
    }
    this.t = new Terrain(s, L)
    this.actors = new Map()
    this.fx = []
    this.shake = 0
    this.time = 0
    this.lastShadow = -1
    this.speed = 0
    this.marker = new T.LineSegments(
      new T.EdgesGeometry(this.box),
      new T.LineBasicMaterial({ color: 0xffeb97 })
    )
    s.add(this.marker)
    this.marker.scale.setScalar(1.006)
    this.beacon = mesh(
      s,
      this.box,
      new T.MeshBasicMaterial({ color: 0x6efbff, transparent: true, opacity: 0.5 })
    )
    this.beacon.scale.set(0.19, 50, 0.19)
    this.configure(prefs)
    this.t.update(p, this.far, true)
  }
  configure(prefs) {
    this.prefs = prefs
    this.far = [53, 70, 91][prefs.quality]
    this.renderer.shadowMap.enabled = prefs.shadows
    this.sun.castShadow = prefs.shadows
    const resolution = [768, 1536, 2048][prefs.quality]
    if (resolution !== this.sun.shadow.mapSize.x) {
      this.sun.shadow.mapSize.set(resolution, resolution)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
    this.t.configure(prefs)
    this.renderer.shadowMap.needsUpdate = true
    this.resize()
  }
  resize() {
    this.cam.aspect = innerWidth / innerHeight
    this.cam.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.5, 2][this.prefs.quality]))
    this.renderer.setSize(innerWidth, innerHeight, false)
  }
  camera(p, dt, first) {
    const cam = this.cam,
      L = this.land
    cam.rotation.set(p.pitch, p.yaw, 0)
    let dir = cam.getWorldDirection(v()),
      o = v(p.x, p.y + (first ? 1.55 : 2.34), p.z)
    if (L.get(Math.floor(o.x), Math.floor(o.y), Math.floor(o.z))) o.y = p.y + 1.54
    if (!first) {
      let side = [Math.cos(p.yaw), 0, -Math.sin(p.yaw)],
        length = innerWidth > innerHeight ? 1.04 : 0.61
      if (!L.ray(o.toArray(), side, length + 0.12)) o.addScaledVector(v(...side), length)
    }
    let d = first ? 0 : 5.65
    if (d) {
      let hit = L.ray(o.toArray(), dir.clone().negate().toArray(), d + 0.18)
      if (hit) d = Math.max(0, hit.length - 0.23)
    }
    this.zoom = Math.min(d, smooth(this.zoom ?? d, d, dt * 10))
    if (this.zoom < 0.95) o.set(p.x, p.y + 1.55, p.z)
    cam.position.copy(o).addScaledVector(dir, -this.zoom)
    cam.position.y += this.shake * (Math.random() - 0.5)
    this.shake = Math.max(0, this.shake - dt * 1.4)
    this.target = L.ray(o.toArray(), dir.toArray(), 5.6)
  }
  actor(id, a, dt, visible = true) {
    let o = this.actors.get(id),
      human = typeof a.kind === 'number'
    if (!o) {
      o = human ? adventurer(a.kind, !!a.npc) : monster(a.kind, a.variant)
      this.scene.add(o)
      this.actors.set(id, o)
      o.position.set(a.x, a.y, a.z)
    }
    o.active = true
    o.visible = visible
    let t = this.time,
      moving = human ? a.walk : o.position.distanceToSquared(a) > 0.002
    o.position.lerp(a, id === 'self' ? 1 : Math.min(1, dt * 13))
    o.rotation.y = human ? a.yaw + Math.PI : a.yaw
    if (!visible) return
    o.position.y +=
      (moving ? 0.041 * Math.abs(Math.sin(t * 10)) : 0.013 * Math.sin(2 * t)) * Math.min(1, dt * 14)
    if (o.arms) pose(o, a.w || 'sword', t, moving, a.attack || 0, a.kind)
    if (o.feet) o.feet.forEach((l, i) => (l.rotation.y = 0.42 * Math.sin(t * 10 + i * 2.45)))
    if (o.halo) {
      o.halo.rotation.y = t * 0.65
      o.scale.setScalar(0.86 + a.phase * 0.36)
      o.halo.children.forEach((q, j) => (q.rotation.x = 0.2 * Math.sin(t * 3 + j)))
    }
    if (o.wings) o.wings.forEach((w, j) => (w.rotation.z = (j ? 1 : -1) * Math.sin(t * 4) * 0.58))
    const charge = this.attacking.has(a.id) ? 1 : 0
    if (a.kind === 'moon') {
      o.scale.setScalar(2.18 + Math.sin(t * 2) * 0.026)
      if (o.orbit) {
        if (a.variant === 'dune') o.orbit.rotation.y = t * 0.77
        else o.orbit.rotation.z = t * (a.variant === 'frost' ? 0.185 : 0.51)
      }
    }
    if (o.train) {
      o.train.forEach((f, i) => (f.rotation.x = -0.19 + 0.37 * Math.sin(t * 3 + i * 0.38)))
      o.rotation.x = -charge * 0.18 + 0.07 * Math.cos(t * 4)
      o.wings.forEach(
        (w, j) => (w.rotation.z = (j ? 1 : -1) * (0.31 + 0.61 * Math.sin(t * (charge ? 6 : 3.3))))
      )
    }
    if (o.sting) {
      o.sting.rotation.x = 0.2 * Math.sin(t * 3) + charge * 0.63
      o.sting.rotation.z = 0.18 * Math.sin(t * 2.7)
      o.claws.forEach((q, i) => (q.rotation.y = (i ? 1 : -1) * (-0.17 + 0.24 * Math.sin(t * 3.8 + i))))
    }
    if (o.fists) {
      o.fists.forEach(
        (q, i) =>
          (q.rotation.x = smooth(
            q.rotation.x,
            charge ? -2.34 : -0.32 + 0.31 * Math.sin(t * 2.6 + i * 3.14),
            Math.min(1, dt * (charge ? 3 : 15))
          ))
      )
      o.knees.forEach((q, i) => (q.rotation.x = 0.21 * Math.sin(t * 2.6 + i * 3.14)))
    }
    o.mat.emissive.setHex(
      o.flash > t
        ? 0xff4a38
        : a.kind === 'moon'
          ? a.variant === 'frost'
            ? 0x15457c
            : a.variant === 'dune'
              ? 0x53270a
              : 0x300908
          : charge
            ? 0x491b0b
            : 0x000000
    )
    if (o.flash > t) o.rotation.z = 0.12
    else o.rotation.z = 0
  }
  particle(start, end, c, sz, dur, arc = 0) {
    let m = mesh(this.scene, this.box, new T.MeshBasicMaterial({ color: c }))
    m.position.copy(start)
    m.scale.setScalar(sz)
    this.fx.push({ start, end, m, age: 0, dur, arc })
  }
  burst(a, c, n = 9) {
    for (let j = 0; j < n; j++)
      this.particle(
        a,
        v(a.x + Math.random() * 2 - 1, a.y + Math.random() - 0.65, a.z + Math.random() * 2 - 1),
        c,
        0.05 + Math.random() * 0.12,
        0.18 + Math.random() * 0.28,
        Math.random()
      )
  }
  event(e, game) {
    let m = this.actors.get(e.id)
    if (e.t === 'impact') this.effects.impact(e, this, game.p)
    if (e.t === 'edit') {
      let [x, y, z] = unpack(e.i),
        a = v(x + 0.5, y + 0.5, z + 0.5)
      if (e.who === '@void' && game.world.boss)
        this.particle(a, game.world.boss, palette[e.old], 0.88, 1.75, 2)
      else if (!e.b) this.burst(a, palette[e.old])
    }
    if (e.t === 'hit') {
      if (m) m.flash = this.time + 0.15
      let hero = this.actors.get(e.who === game.p.name ? 'self' : 'p' + e.who)
      if (hero && ['axe', 'sword'].includes(e.w)) {
        let where = hero.position
        for (let j = -5; j <= 5; j++) {
          let an = hero.rotation.y + j * 0.18,
            dy = 1.14 - j * 0.085
          this.particle(
            v(where.x + Math.sin(an) * 1.24, where.y + dy, where.z + Math.cos(an) * 1.24),
            v(where.x + Math.sin(an) * 2, where.y + dy - 0.45, where.z + Math.cos(an) * 2),
            e.w === 'sword' ? 0x8fffff : 0xff871e,
            0.093,
            0.14 + j * 0.007
          )
        }
      }
      let p = game.people.find((a) => a.name === e.who)
      if (p && ['bow', 'staff'].includes(e.w))
        this.particle(v(p.x, p.y + 1.5, p.z), e, e.w === 'bow' ? 0xffdc83 : 0xe358ff, 0.22, 0.16, 0.36)
      this.burst(e, e.dead ? 0xffc338 : 0xff5048, e.dead ? 20 : 9)
    }
    if (e.t === 'wound' && e.who === game.p.name) {
      this.shake = 0.3
      this.burst(e, 0xff3c27)
      if (!e.move && distance(e, game.p) > 3)
        this.particle(e, v(game.p.x, game.p.y + 1, game.p.z), 0xff2953, 0.42, 0.25, 0.55)
    }
  }
  project(a, h = 0) {
    let q = v(a.x, a.y + h, a.z).project(this.cam)
    return q.z > 0 && q.z < 1 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1
      ? [((q.x + 1) * innerWidth) / 2, ((1 - q.y) * innerHeight) / 2]
      : null
  }
  draw(g, dt) {
    let { world, p } = g,
      t = (this.time += dt),
      s = this.scene,
      cam = this.cam,
      c = biome(p.x, p.z),
      sun = this.sun
    this.t.update(p, this.far)
    for (let tile of this.grass) tile.mesh.visible = distance(tile, p) < (this.prefs.quality ? 39 : 27)
    let hour = world.time % cycle
    let light = clamp(Math.min((hour + 10) / 32, (316 - hour) / 32), 0, 1)
    if (hour > 455) light = (hour - 455) / 35
    this.attacking = new Set(world.zones.map((a) => a.owner).filter(Boolean))
    this.effects.draw(g, t, dt, this.prefs.quality)
    const f = world.weather,
      lit = this.prefs.lighting,
      active = f.kind !== 'clear',
      ash = f.kind === 'eruption'
    const strength = active ? clamp(Math.min(f.age, f.left) / 3, 0, 1) : 0,
      flash = lit ? this.effects.flash : 0
    const rain = active ? !ash : c === 2
    const sunset = clamp(1 - Math.abs(hour - 295) / 28, 0, 1)
    let mist = c === 3 ? 0xffdfa6 : c === 1 ? 0xe5f4ff : c === 2 ? 0xb1c7cc : 0xffefd1
    s.fog.color
      .copy(color(0x27315a))
      .lerp(color(mist), light)
      .lerp(color(0xf78564), sunset * 0.65)
      .lerp(color(ash ? 0xdb6946 : 0x827e99), strength * (0.56 + light * 0.37))
    s.fog.far = this.far * (rain && !active ? 0.82 : 1)
    s.fog.near = s.fog.far * (active ? 0.39 : 0.58)
    let u = this.sky.material.uniforms
    u.horizon.value.copy(s.fog.color)
    u.sky.value
      .copy(color(0x090d2c))
      .lerp(color(c === 2 ? 0x396384 : 0x287cde), light)
      .lerp(color(ash ? 0x501832 : 0x281f40), strength * 0.93)
    u.light.value = light * (1 - strength * 0.91)
    u.weather.value = strength
    u.time.value = t
    u.flash.value = flash
    this.sky.position.copy(p)
    this.ambient.intensity = lit ? 0.83 + light * (rain ? 0.82 : 1.17) + flash * 1.24 : 2.19
    this.ambient.color.copy(
      lit
        ? color(0x94a6ff)
            .lerp(color(0xfff9fa), light)
            .lerp(color(ash ? 0xffb69a : 0xcccaff), strength * 0.7)
        : color(0xffffff)
    )
    this.ambient.groundColor.setHex(lit ? 0xb59baa : 0xeeeeee)
    sun.intensity = lit ? 0.39 + light * (rain ? 0.83 : 1.76) + flash * 3.4 : 0.77
    sun.color
      .copy(color(0xb2bfff))
      .lerp(color(0xffefcd), light)
      .lerp(color(0xff9977), sunset * 0.83)
    const theta = clamp(hour / 300, 0, 1) * Math.PI
    let ray = lit ? v(31 * Math.cos(theta), 18 + 22 * Math.sin(theta), 18) : v(24, 34, 18)
    sun.position.copy(ray).add(p)
    u.sun.value.copy(ray).normalize()
    sun.target.position.set(p.x, p.y, p.z)
    if (t - this.lastShadow > 0.2) {
      this.renderer.shadowMap.needsUpdate = true
      this.lastShadow = t
    }
    this.lamp.position.set(p.x, p.y + 1.86, p.z)
    this.lamp.intensity = !lit ? 0 : p.y < 14 || !light ? 21 + Math.sin(t * 6) * 1.4 : 1.6
    this.clouds.material.opacity = 0.85 * (1 - strength)
    if (this.waterTime) this.waterTime.value = t
    this.clouds.position.x = 12 * Math.sin(t * 0.03)
    this.clouds.material.color.copy(s.fog.color)
    this.water.position.y = SEA + 0.4 + 0.056 * Math.sin(t * 2)
    let weather = active
      ? ash
        ? this.sand
        : this.rain
      : c === 1
        ? this.snow
        : c === 3
          ? this.sand
          : rain
            ? this.rain
            : this.leaves
    for (let f of [this.rain, this.snow, this.sand, this.leaves]) f.visible = f === weather && p.y > 13
    weather.rotation.z = active ? 0.36 : 0
    this.sand.material.color.setHex(ash ? 0xf45821 : 0xffffff)
    weather.position.set(p.x + (t % 4) - 2, p.y - 4 - ((t * (weather === this.rain ? 13 : 1.35)) % 5), p.z)
    this.beacon.visible = !!g.pin
    if (g.pin) this.beacon.position.set(g.pin.x, 29, g.pin.z)
    for (let o of this.actors.values()) o.active = false
    this.actor('self', p, dt, this.zoom > 1)
    if (this.heldItem !== p.w) {
      if (this.hand) cam.remove(this.hand)
      this.heldItem = p.w
      this.hand = handItem(p.w, this.fistMaterial)
      cam.add(this.hand)
      this.hand.scale.setScalar(0.42)
    }
    this.hand.visible = this.zoom <= 1
    if (this.hand.visible) {
      let a = Math.sin(p.attack * Math.PI)
      this.hand.position.set(
        0.22 * Math.min(cam.aspect, 1) - a * 0.18,
        -0.26 + (p.walk ? 0.012 * Math.sin(t * 10) : 0),
        -0.47
      )
      this.hand.rotation.set(-0.75 - a, -0.25, -0.29 + a * 1.18)
    }
    for (let a of g.people) if (a.name !== p.name) this.actor('p' + a.name, a, dt)
    npcs.forEach((a, i) =>
      this.actor(
        'npc' + i,
        {
          x: a.x + 0.5,
          z: a.z + 0.5,
          y: 16,
          yaw: Math.atan2(p.x - a.x - 0.5, p.z - a.z - 0.5) + Math.PI,
          kind: [1, 0, 2][i],
          npc: true,
          w: ['bow', 'sword', 'staff'][i]
        },
        dt
      )
    )
    for (let a of world.monsters) if (a.hp && distance(a, p) < (isBoss(a) ? 105 : 36)) this.actor(a.id, a, dt)
    for (let [id, o] of this.actors)
      if (!o.active) {
        s.remove(o)
        o.mat.dispose()
        this.actors.delete(id)
      }
    let boss = world.boss
    this.lightning.visible = lit && (!!boss || ash)
    if (boss) {
      this.lightning.position.copy(boss)
      this.lightning.intensity = 170 + Math.sin(t * 7) * 32
      this.lightning.color.setHex(
        moons[boss.variant]?.glow ||
          { colossus: 0xff3a07, scarab: 0x41ffe1, wyrm: 0x4fccff }[boss.kind] ||
          0xc13eff
      )
    } else if (ash) {
      this.lightning.position.set(f.x, f.y + 9, f.z)
      this.lightning.intensity = 900 + Math.sin(t * 5) * 160
      this.lightning.color.setHex(0xff5826)
    }
    this.marker.visible = !!this.target && (g.slot === 'pick' || g.canPlace)
    if (this.marker.visible) this.marker.position.set(...this.target.p).addScalar(0.5)
    this.fx = this.fx.filter((a) => {
      let f = (a.age += dt) / a.dur
      if (f >= 1) {
        s.remove(a.m)
        a.m.material.dispose()
        return false
      }
      a.m.position.lerpVectors(a.start, a.end, f)
      a.m.position.y += Math.sin(Math.PI * f) * a.arc
      a.m.rotation.set(f * 4, f * 6, 0)
      return true
    })
    this.renderer.render(s, cam)
  }
  dispose() {
    this.scene.traverse((o) => {
      o.geometry?.dispose()
      o.material?.map?.dispose()
      o.material?.dispose()
      if (o.isInstancedMesh) o.dispose()
    })
    this.t.dispose()
    freeParts()
    this.sun.shadow.dispose()
    this.renderer.dispose()
  }
}
