import * as T from 'three'
import { rand, clamp } from './land.js'
import { attacks, moons } from './events.js'
import { distance } from './rules.js'

const TAU = Math.PI * 2
const vec = (...args) => new T.Vector3(...args)
const color = (hex) => new T.Color(hex)
function mesh(group, geo, options) {
  const m = new T.Mesh(geo, options.isMaterial ? options : new T.MeshBasicMaterial(options))
  group.add(m)
  return m
}
function clear(group) {
  group.traverse((obj) => {
    if (obj.isInstancedMesh) obj.dispose()
    obj.geometry?.dispose()
    obj.material?.dispose()
  })
  group.removeFromParent()
}
function scatter(parent, n, geometry) {
  const m = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ fog: false }), n),
    o = new T.Object3D()
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(m)
  return (draw, init) => {
    for (let i = 0; i < n; i++) {
      let c = draw(o, i, rand(i, 13), rand(i, 3), rand(i, 7))
      if (init) m.setColorAt(i, color(c))
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    }
    if (init) m.instanceColor.needsUpdate = true
    m.instanceMatrix.needsUpdate = true
  }
}
// Animated value noise is sampled in the coordinates of each effect. No image sequences.
const noise = `
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float n2(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
}
float fBm(vec2 p){return .54*n2(p)+.26*n2(2.1*p)+.13*n2(4.3*p)+.07*n2(8.9*p);}
`
function aura(group, width, height, col, hot, flame) {
  const uniforms = {
    t: { value: 0 },
    base: { value: color(col) },
    hot: { value: color(hot) },
    fire: { value: flame }
  }
  const m = mesh(
    group,
    new T.PlaneGeometry(width, height),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `varying vec2 v;
   void main(){v=2.*uv-1.;vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
    center.xy+=position.xy*length(modelMatrix[0].xyz);
    gl_Position=projectionMatrix*center;}`,
      fragmentShader:
        noise +
        `
   uniform float t,fire;uniform vec3 base,hot;varying vec2 v;
   void main(){
    vec2 p=v;float r=length(p);
    if(r>1.)discard;
    float haze=pow(max(0.,1.-r),2.);
    float q=fBm(p*7.-vec2(0.,t*1.19));
    float edge=fBm(11.*p+vec2(q*3.,-t*2.8)-p*1.6*tanh(sin(t)));
    float body=.35-haze*.1+(.53*q+.22*edge)*(.27+fire*.54)+p.y*.14*fire;
    float heat=1.-smoothstep(.0,.20,r-body+.11);
    float tongues=1.-smoothstep(.015,.055,abs(r-body+.095));
    vec3 c=mix(base,hot,clamp(heat*.93+tongues*.8,0.,1.));
    gl_FragColor=vec4(c,min(1.,haze*1.36+heat*.86+tongues*.86)*smoothstep(0.,.22,1.-r));
    #include <colorspace_fragment>
   }`
    })
  )
  m.renderOrder = 2
  return m
}
function lunarFX(parent, variant, count) {
  const group = new T.Group()
  parent.add(group)
  const { glow, rim } = moons[variant] || moons.blood,
    fire = variant === 'flame' || variant === 'magma'
  const shell = aura(group, 21, 22, glow, rim, fire ? 1 : 0)
  const sparks = scatter(group, count, new T.BoxGeometry())
  const jet = variant === 'magma' ? aura(group, 10, 14, 0xff3902, 0xffd02d, 1) : null
  if (jet) jet.position.y = 6.3
  const eyes = [-1, 1].map((side) => {
    const eye = aura(group, 4.4, 2.5, 0xff0000, 0xff4523, 0)
    eye.position.set(side * 1.76, 1.2, 5.87)
    return eye
  })
  return {
    group,
    animate(t, m, init) {
      group.position.copy(m)
      group.rotation.y = m.yaw
      shell.material.uniforms.t.value = t
      if (jet) jet.material.uniforms.t.value = t * 1.8
      for (let eye of eyes) eye.material.uniforms.t.value = t * 0.67
      sparks((o, i, u, v, w) => {
        const age = (t * (0.26 + 0.34 * w) + u) % 1,
          an = v * TAU + age * (fire ? 0.55 : 2)
        const r = 5.1 + age * (1.4 + w * 2.7)
        if (variant === 'dune')
          o.position.set(r * Math.cos(an), 2 * Math.sin(an) * w + u * 2 - 1, r * Math.sin(an))
        else if (jet && i % 2)
          o.position.set(age * 9 * Math.sin(an), 6 + 22 * age * (1 - age), age * 6 * Math.cos(an))
        else o.position.set(r * Math.sin(an), r * Math.cos(an) + (fire ? 4 * age : 0), w * 4 - 2)
        o.rotation.set(an, i, fire ? -0.24 * Math.sin(t + i) : an)
        o.scale.setScalar(0.045 + 0.135 * (1 - age))
        o.scale.y *= fire ? 3.3 : 1.1
        return v > 0.49 ? glow : rim
      }, init)
    }
  }
}
function vortex(group, count) {
  // Stacked turbulent bands narrow down to a moving contact point.
  const body = mesh(
    group,
    new T.CylinderGeometry(1, 1, 1, 64, 42, true),
    new T.ShaderMaterial({
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      uniforms: { t: { value: 0 } },
      vertexShader: `
    varying vec2 v; varying vec3 normalW; uniform float t;
    void main(){
      v=uv; float h=uv.y;float a=uv.x*6.28318;
      float rad=1.25+19.*pow(h,2.5)+2.5*h+sin(h*30.+t*4.+a*4.)*(.24+h);
      vec3 p=position;p.xz*=rad;p.y=46.*h-1.5;
      p.x+=h*6.+4.*sin(h*6.+t*.6)*h;
      p.z+=h*sin(h*9.+t)*3.;normalW=normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
      fragmentShader:
        noise +
        `
    varying vec2 v; varying vec3 normalW;uniform float t;
    void main(){
      float h=v.y;float a=v.x*6.28318+2.*t+10.*h;vec2 z=vec2(sin(a),cos(a));
      float k=fBm(z*2.8+vec2(h*16.-t,h*33.-t*3.));
      float d=fBm(z*5.+vec2(h*70.-t*3.,h*42.-t*4.)+2.*k);
      float l=clamp(k*.67+.44*d+.19*normalW.x,0.,1.);
      float ring=sin(h*108.-t*8.+2.*a+k*9.)*.09;
      vec3 c=mix(vec3(.019,.009,.035),vec3(.53,.44,.67),pow(max(0.,l+ring),2.7));
      float flash=pow(max(0.,sin(t*2.4)),18.);
      c+=vec3(.27,.125,.48)*flash*d;
      gl_FragColor=vec4(c,(.57+.42*d)*(1.-smoothstep(.82,1.,h)));
      #include <colorspace_fragment>
    }`
    })
  )
  const debris = scatter(group, count * 2, new T.BoxGeometry())
  return (t, init) => {
    body.material.uniforms.t.value = t
    debris((o, i, u, v, w) => {
      const age = (u + t * (0.14 + 0.21 * w)) % 1,
        a = TAU * v - t * (1.2 + w * 2.4),
        h = age * age
      const radius = 1.5 + (1 - age) * (2 + w * 9) + 10 * h * h
      o.position.set(radius * Math.sin(a) + 3 * h, 28 * h + v, radius * Math.cos(a))
      o.rotation.set(a + t, i, a)
      o.scale.set(0.14 + 0.55 * w, 0.085 + v * 0.24, 0.16 + w * 0.42)
      return [0x44312c, 0x423947, 0x967858, 0xb4a0bb, 0x494334][i % 5]
    }, init)
  }
}
function eruption(group, count) {
  const lava = scatter(group, 220, new T.BoxGeometry())
  lava((o, i, u, v, w) => {
    const a = ((i % 20) * TAU) / 20,
      level = Math.floor(i / 20),
      radius = 9 - level * 0.58
    o.position.set(Math.sin(a) * radius, level * 0.95 - 1, Math.cos(a) * radius)
    o.scale.set(radius * 0.36, 3 + v * 0.91, 2)
    o.rotation.y = a
    return i % 20 === 1 || i % 20 === 10 || i % 20 === 17 || (level === 10 && u > 0.5)
      ? 0xff5215
      : u > 0.5
        ? 0x482932
        : 0x362433
  }, true)
  const jet = aura(group, 16, 23, 0xff3a03, 0xffcb2c, 1)
  jet.position.y = 12
  const bombs = scatter(group, count, new T.DodecahedronGeometry(0.55, 0))
  return (t, init) => {
    jet.material.uniforms.t.value = t * 2
    bombs((o, i, u, v, w) => {
      const age = (u + t * (0.31 + w * 0.14)) % 1,
        a = v * TAU,
        r = (1 + w * 17) * age,
        smoke = i % 4 === 0
      o.position.set(
        Math.cos(a) * r,
        smoke ? 12 + age * 32 : 11 + age * (1 - age) * (32 + 44 * v) - age * 11,
        Math.sin(a) * r
      )
      o.scale.setScalar(smoke ? 2.7 + age * 7 : 0.14 + 0.69 * w)
      o.rotation.set(t * 2, v, age * 6)
      return smoke ? (u > 0.5 ? 0x392c36 : 0x574047) : v > 0.5 ? 0xff5316 : 0xffb827
    }, init)
  }
}
function lightning(group) {
  const segment = (from, to, r) => {
    const dir = to.clone().sub(from)
    const bolt = mesh(group, new T.CylinderGeometry(r, r * 0.75, dir.length(), 4), {
      color: 0xf3eeff,
      fog: false
    })
    bolt.position.lerpVectors(from, to, 0.5)
    bolt.quaternion.setFromUnitVectors(vec(0, 1, 0), dir.normalize())
    const glow = mesh(group, new T.CylinderGeometry(r * 3.5, r * 3, dir.length(), 4), {
      color: 0x7d5dff,
      transparent: true,
      opacity: 0.46,
      fog: false,
      blending: T.AdditiveBlending,
      depthWrite: false
    })
    glow.position.copy(bolt.position)
    glow.quaternion.copy(bolt.quaternion)
  }
  let pt = vec()
  for (let i = 1; i <= 17; i++) {
    const to = vec((Math.random() - 0.5) * 4 + i * 0.26, 2.53 * i, (Math.random() - 0.5) * 3)
    segment(pt, to, 0.14)
    if (i % 4 === 0) {
      let b = pt
      for (let j = 1; j <= 3; j++) {
        let end = pt
          .clone()
          .add(vec((i % 8 ? -1 : 1) * (1.6 * j + Math.random()), -j * (1 + Math.random()), 1.1 * j))
        segment(b, end, 0.064)
        b = end
      }
    }
    pt = to
  }
}
export class Effects {
  constructor(scene) {
    this.scene = scene
    this.markers = new Map()
    this.hits = []
    this.flash = 0
    this.moon = null
  }
  impact(e, view, p) {
    const g = new T.Group(),
      d = distance(e, p),
      bolt = e.move === 'bolt',
      c = attacks[e.move]
    g.position.copy(e)
    this.scene.add(g)
    if (bolt) {
      lightning(g)
      this.flash = Math.max(0.23, 1 - d / 82)
    }
    const ring = mesh(g, new T.RingGeometry(0.84, 1, 48), {
      color: c,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false
    })
    ring.rotation.x = -Math.PI / 2
    ring.position.y = 0.23
    const hit = aura(g, e.r * 3.6, e.r * 3.6, c, 0xffefa6, 1)
    hit.position.y = 1
    this.hits.push({ g, ring, hit, age: 0, bolt, r: e.r })
    if (d < 30) {
      view.shake = Math.max(view.shake, 0.46 * (1 - d / 30))
      for (let j = 0; j < 15; j++) {
        const a = (j * TAU) / 15
        view.particle(
          vec(e.x, e.y + 0.11, e.z),
          vec(e.x + e.r * Math.cos(a), e.y, e.z + e.r * Math.sin(a)),
          c,
          0.19 + 0.48 * Math.random(),
          0.4 + 0.4 * Math.random(),
          1.6 + Math.random() * 2
        )
      }
    }
  }
  zone(a) {
    const group = new T.Group()
    group.position.set(a.x, a.y + 0.11, a.z)
    this.scene.add(group)
    const make = (r, R, alpha, steps = 56) => {
      let obj = mesh(group, new T.RingGeometry(r * a.r, R * a.r, steps), {
        color: attacks[a.move],
        transparent: true,
        opacity: alpha,
        side: T.DoubleSide,
        depthTest: false,
        depthWrite: false
      })
      obj.rotation.x = -Math.PI / 2
      obj.renderOrder = 4
      return obj
    }
    make(0, 1, 0.14)
    make(0.96, 1, 0.88)
    const timer = make(0.93, 1, 0.84),
      sigil = make(0.77, 0.81, 0.81, 6)
    let orb = mesh(group, new T.OctahedronGeometry(0.63), { color: attacks[a.move] })
    let trail = aura(group, 3.7, 6, attacks[a.move], 0xffffaa, 1)
    this.markers.set(a.id, {
      group,
      draw: (f, t, origin) => {
        timer.scale.setScalar(f)
        sigil.rotation.z = t * 2
        orb.position.set(0, 22 * (1 - f * f), 0)
        if (origin) {
          orb.position.set(
            (origin.x - a.x) * (1 - f),
            (origin.y + 12 - a.y) * (1 - f) + 56 * f * (1 - f),
            (origin.z - a.z) * (1 - f)
          )
        }
        orb.rotation.set(t * 2, 0, t * 5)
        orb.visible = trail.visible = a.move !== 'bolt'
        trail.position.copy(orb.position)
        trail.material.uniforms.t.value = t
      }
    })
  }
  draw(game, t, dt, quality) {
    const { world: w } = game,
      f = w.weather,
      n = quality ? 210 : 96
    this.flash = Math.max(0, this.flash - dt * 2.6)
    this.hits = this.hits.filter((b) => {
      b.age += dt
      const k = b.age / (b.bolt ? 0.33 : 0.62)
      if (k >= 1) {
        clear(b.g)
        return false
      }
      b.ring.scale.setScalar((0.1 + k) * b.r * 1.66)
      b.ring.material.opacity = 1 - k
      b.hit.scale.setScalar(1 - k * k)
      b.hit.material.uniforms.t.value = t
      return true
    })
    for (const a of w.zones) {
      if (!this.markers.has(a.id)) this.zone(a)
      this.markers.get(a.id).draw(1 - a.left / a.delay, t, !a.owner && f.kind === 'eruption' ? f : null)
    }
    for (const [id, obj] of this.markers)
      if (!w.zones.some((a) => a.id === id)) {
        clear(obj.group)
        this.markers.delete(id)
      }
    const m = w.monsters.find((a) => a.kind === 'moon' && a.hp)
    let init = false
    if (this.moon?.id !== m?.id) {
      if (this.moon) clear(this.moon.group)
      this.moon = m ? { ...lunarFX(this.scene, m.variant, n), id: m.id } : null
      init = true
    }
    if (m) this.moon.animate(t, m, init)
    if (this.kind !== f.kind) {
      if (this.body) clear(this.body)
      this.kind = f.kind
      this.animate = null
      this.body = new T.Group()
      this.scene.add(this.body)
      if (f.kind === 'tornado') this.animate = vortex(this.body, n)
      if (f.kind === 'eruption') this.animate = eruption(this.body, n)
      this.fresh = true
    }
    if (this.animate) {
      this.body.position.copy(f)
      this.body.scale.setScalar(clamp(Math.min(f.age, f.left) / 2.4, 0.01, 1))
      this.animate(t, this.fresh)
      this.fresh = false
    }
  }
}
