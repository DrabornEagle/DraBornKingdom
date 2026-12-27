import { DurableObject } from 'cloudflare:workers'
import { Land, clamp } from '../src/land.js'
import { Realm, isBoss, round, items, weapons } from '../src/rules.js'
const names = /^[a-z][a-z0-9_]{2,15}$/
const roomPattern = /^[A-Z0-9]{3,12}$/
const origins = new Set([
  'https://www.draborneagle.com',
  'https://draborneagle.com',
  'https://appassets.androidplatform.net'
])
const id = () => crypto.randomUUID()
const json = (result, status = 200, headers = {}) => Response.json(result, { status, headers })
// Discard unexpected fields before a save can be returned to a different device.
function profile(data) {
  const num = (n, max = 100000) => (Number.isFinite(n) ? clamp(n, 0, max) : 0)
  const int = (n, max) => Math.floor(num(n, max))
  const inv = {}
  for (const k of Object.keys(items)) if (int(data.inv?.[k])) inv[k] = int(data.inv[k])
  return {
    level: int(data.level, 60) || 1,
    hp: num(data.hp, 730),
    food: num(data.food, 100),
    kills: int(data.kills),
    xp: int(data.xp, 4500),
    inv,
    quest: [0, 1, 2].map((i) => int(data.quest?.[i], 2)),
    shrines: [0, 1, 2].filter((i) => Array.isArray(data.shrines) && data.shrines.includes(i))
  }
}
const user = (env, n) => env.USERS.getByName('account:' + n)
const room = (env, r) => env.ROOMS.getByName(r)
const utf = new TextEncoder()
async function derive(password, salt) {
  const key = await crypto.subtle.importKey('raw', utf.encode(password), 'PBKDF2', false, ['deriveBits'])
  const buffer = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: utf.encode(salt), hash: 'SHA-256', iterations: 100000 },
    key,
    256
  )
  return [...new Uint8Array(buffer)].map((n) => n.toString(16).padStart(2, '0')).join('')
}
export class Account extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.db = ctx.storage.sql
    this.db.exec('CREATE TABLE IF NOT EXISTS data (k TEXT PRIMARY KEY, v TEXT)')
    this.limits = []
  }
  read(k) {
    let row = this.db.exec('SELECT v FROM data WHERE k=?', k).toArray()[0]
    return row ? JSON.parse(row.v) : null
  }
  write(k, v) {
    this.db.exec('INSERT OR REPLACE INTO data VALUES(?,?)', k, JSON.stringify(v))
  }
  async login(password, register) {
    const now = Date.now()
    this.limits = this.limits.filter((n) => n > now - 60000)
    if (this.limits.length >= 10) return { error: 'Çok fazla deneme. Bir dakika bekle.' }
    this.limits.push(now)
    let account = this.read('auth')
    if (register && account) return { error: 'Bu ad kullanımda.' }
    if (!account && !register) return { error: 'Kullanıcı adı veya parola hatalı.' }
    let salt = account?.salt || id(),
      digest = await derive(password, salt)
    if (register) {
      if (this.read('auth')) return { error: 'Bu ad kullanımda.' }
      this.write('auth', { salt, digest })
    } else if (!crypto.subtle.timingSafeEqual(utf.encode(account.digest), utf.encode(digest)))
      return { error: 'Kullanıcı adı veya parola hatalı.' }
    let session = { token: id() + id(), expires: now + 30 * 86400000 }
    this.write('session', session)
    return { token: session.token, save: this.read('save') }
  }
  allowed(token) {
    let s = this.read('session')
    return !!s && s.expires > Date.now() && s.token === token
  }
  logout() {
    this.write('session', null)
  }
  profile(data) {
    if (data) this.write('save', data)
    return this.read('save')
  }
  contacts() {
    return this.read('friends') || {}
  }
  setFriend(name, state) {
    if (!this.read('auth')) return false
    let list = this.contacts()
    if (!list[name] && Object.keys(list).length >= 60) return false
    if (state === 'pending' && list[name]) return false
    if (state === 'accepted' && list[name] !== 'sent' && list[name] !== 'pending') return false
    if (!state) delete list[name]
    else list[name] = state
    this.write('friends', list)
    return true
  }
  at(key) {
    if (key) this.write('room', key)
    return this.read('room')
  }
  limit() {
    let t = Date.now()
    this.limits = this.limits.filter((v) => v > t - 60000)
    if (this.limits.length >= 45) return false
    this.limits.push(t)
    return true
  }
}
export class Kingdom extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    this.db = ctx.storage.sql
    this.db.exec('CREATE TABLE IF NOT EXISTS saves (k INTEGER PRIMARY KEY, v TEXT)')
    this.db.exec('CREATE TABLE IF NOT EXISTS tickets (id TEXT PRIMARY KEY, v TEXT, expires INTEGER)')
    this.last = 0
    this.checkpoint = 0
    this.cache = new Map()
  }
  init(fun) {
    if (this.world) return
    let L = new Land(),
      save
    for (let row of this.db.exec('SELECT * FROM saves'))
      if (row.k === -1) save = JSON.parse(row.v)
      else L.change(row.k, +row.v)
    this.world = new Realm(L, fun, save)
  }
  members() {
    return this.ctx.getWebSockets().filter((w) => w.readyState === 1)
  }
  here(name) {
    return this.members().some((w) => w.deserializeAttachment().name === name)
  }
  async ticket(p) {
    if (this.members().length >= 5 && !this.here(p.name))
      return { error: 'Bu dünya dolu. Başka bir kod seç.' }
    let ticket = id()
    this.db.exec('DELETE FROM tickets WHERE expires<?', Date.now())
    this.db.exec('INSERT INTO tickets VALUES(?,?,?)', ticket, JSON.stringify(p), Date.now() + 30000)
    return { ticket, name: p.name }
  }
  fetch(req) {
    const key = req.headers.get('Sec-WebSocket-Protocol') || ''
    let t = this.db.exec('DELETE FROM tickets WHERE id=? RETURNING *', key).toArray()[0]
    if (!t || t.expires < Date.now()) return new Response('Denied', { status: 403 })
    let p = JSON.parse(t.v)
    for (let w of this.members()) if (w.deserializeAttachment().name === p.name) w.close(4001, 'Yeni oturum')
    if (this.members().length >= 5) return new Response('Full', { status: 409 })
    this.init(p.fun)
    let [client, socket] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(socket)
    socket.serializeAttachment(p)
    socket.send(
      JSON.stringify({ t: 'welcome', name: p.name, edits: [...this.world.land.edits], ...this.state() })
    )
    return new Response(null, { status: 101, webSocket: client, headers: { 'Sec-WebSocket-Protocol': key } })
  }
  state() {
    const list = this.world.monsters
      .filter((m) => m.hp)
      .map((m) => [
        m.id,
        m.kind,
        round(m.x),
        round(m.y),
        round(m.z),
        round(m.yaw),
        m.hp,
        m.max,
        m.phase,
        m.feed,
        m.variant || null,
        isBoss(m) ? round(m.age) : 0
      ])
    return {
      time: this.world.time,
      weather: this.world.weather,
      zones: this.world.zones,
      list,
      people: this.members().map((w) => w.deserializeAttachment())
    }
  }
  persist() {
    this.db.exec('INSERT OR REPLACE INTO saves VALUES(-1,?)', JSON.stringify(this.world.save()))
    this.checkpoint = Date.now()
  }
  webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > 512) return
    let a
    try {
      a = JSON.parse(msg)
    } catch {
      return
    }
    if (!a || !['move', 'edit', 'hit', 'summon', 'time', 'dismiss', 'weather'].includes(a.t)) return
    let p = ws.deserializeAttachment(),
      now = Date.now(),
      rate = this.cache.get(ws) || { stamp: now, n: 0 }
    if (now - rate.stamp > 1000) {
      rate.stamp = now
      rate.n = 0
    }
    this.cache.set(ws, rate)
    if (++rate.n > 25) {
      if (rate.n > 50) ws.close(4008, 'Limit')
      return
    }
    this.init(p.fun)
    if (a.t === 'move') {
      if (![a.x, a.y, a.z, a.yaw, a.attack, a.level].every(Number.isFinite)) return
      Object.assign(p, {
        x: clamp(a.x, -95, 95),
        z: clamp(a.z, -95, 95),
        y: clamp(a.y, 0, 58),
        yaw: a.yaw % 6.283185,
        w: typeof a.w === 'string' && Object.hasOwn(items, a.w) ? a.w : 'sword',
        level: clamp(Math.floor(a.level), 1, 60),
        walk: !!a.walk,
        attack: clamp(a.attack, 0, 1)
      })
      ws.serializeAttachment(p)
    } else {
      if (a.t === 'edit' && now - rate.edit < 180) return
      if (a.t === 'edit') rate.edit = now
      this.world.input(p, a)
    }
    let diff = now - this.last
    if (diff < 95 && !this.world.events.length) return
    let clients = this.members()
    if (diff >= 95) {
      this.world.tick(
        Math.min(diff * 0.001, 0.22),
        clients.map((w) => w.deserializeAttachment())
      )
      this.last = now
    }
    let events = this.world.events.splice(0)
    for (let e of events)
      if (e.t === 'edit') this.db.exec('INSERT OR REPLACE INTO saves VALUES(?,?)', e.i, String(e.b))
    if (
      now - this.checkpoint > 25000 ||
      events.some((e) => e.t === 'rise' || e.t === 'sky' || e.t === 'dismiss' || e.dead)
    )
      this.persist()
    let str = JSON.stringify({ t: 'state', ...this.state(), events })
    for (let w of clients) w.send(str)
  }
  webSocketClose(ws, code, reason) {
    this.cache.delete(ws)
    if (this.world && !this.members().length) this.persist()
    try {
      ws.close(code, reason)
    } catch {
      ws.close()
    }
  }
  webSocketError(ws) {
    this.cache.delete(ws)
    ws.close(1011, 'Bağlantı')
  }
}
export default {
  async fetch(req, env) {
    let u = new URL(req.url),
      path = u.pathname,
      origin = req.headers.get('Origin') || ''
    if (
      origin &&
      !origins.has(origin) &&
      !/^https:\/\/[a-z0-9-]+-5173\.app\.github\.dev$/.test(origin) &&
      !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
    )
      return new Response('Origin', { status: 403 })
    let headers = {
      'Access-Control-Allow-Origin': origin || '*',
      'Access-Control-Allow-Headers': 'Authorization, Content-Type',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Cache-Control': 'no-store',
      Vary: 'Origin'
    }
    const send = (v, status) => json(v, status, headers),
      fail = (error, s = 400) => send({ error }, s)
    if (req.method === 'OPTIONS') return new Response(null, { headers })
    if (path === '/health') return send({ version: '0.2', capacity: 5 })
    if (path === '/socket' && req.headers.get('Upgrade') === 'websocket') {
      let r = u.searchParams.get('room')
      if (!/^[AF]-[A-Z0-9]{3,12}$/.test(r)) return fail('Kod hatalı')
      return room(env, r).fetch(req)
    }
    if (req.method !== 'POST' || Number(req.headers.get('content-length')) > 16384)
      return fail('Geçersiz istek')
    let raw = await req.text()
    if (raw.length > 16384) return fail('Boyut')
    let a
    try {
      a = JSON.parse(raw)
    } catch {
      return fail('JSON')
    }
    if (!a || typeof a !== 'object') return fail('İstek hatalı')
    let name = String(a.name || '').toLowerCase(),
      token = req.headers.get('Authorization')?.slice(7)
    let ip = req.headers.get('CF-Connecting-IP') || 'local'
    if (
      ['/login', '/register', '/ticket', '/invite'].includes(path) &&
      !(await env.USERS.getByName('rate:' + ip).limit())
    )
      return fail('Bir dakika bekle.', 429)
    let guest = !name && path === '/ticket' && !token
    if (!guest && (!names.test(name) || name === 'constructor'))
      return fail('Ad 3–16 karakter, ilk harf a–z, devamı a–z, 0–9 veya _ olmalı.')
    const me = user(env, name)
    if (path === '/login' || path === '/register') {
      if (typeof a.password !== 'string' || a.password.length < 8 || a.password.length > 100)
        return fail('Parola 8–100 karakter olmalı.')
      return send(await me.login(a.password, path === '/register'))
    }
    if (!guest && !(await me.allowed(token))) return fail('Oturum kapandı. Tekrar giriş yap.', 401)
    if (path === '/logout') {
      await me.logout()
      return send({ ok: true })
    }
    if (path === '/save') {
      if (a.data && typeof a.data === 'object' && raw.length < 5200) await me.profile(profile(a.data))
      return send({ ok: true })
    }
    if (path === '/ticket') {
      if (typeof a.code !== 'string' || !roomPattern.test(a.code))
        return fail('Dünya kodu 3–12 harf veya rakam olmalı.')
      let key = (a.fun ? 'F-' : 'A-') + a.code
      let result = await room(env, key).ticket({
        name: guest ? 'Gezgin-' + id().slice(0, 5) : name,
        kind: [0, 1, 2].includes(a.kind) ? a.kind : 0,
        x: 0.5,
        z: 22.5,
        y: 16,
        yaw: 0,
        level: 1,
        fun: !!a.fun,
        w: 'sword'
      })
      if (!guest && result.ticket) await me.at(key)
      return send({ ...result, room: key })
    }
    let friends = await me.contacts()
    if (path === '/friends') {
      let list = await Promise.all(
        Object.entries(friends).map(async ([other, status]) => {
          let key = null
          if (status === 'accepted') {
            let peer = user(env, other)
            if ((await peer.contacts())[name] === 'accepted') {
              let where = await peer.at()
              if (where && (await room(env, where).here(other))) key = where
            }
          }
          return { name: other, status, key }
        })
      )
      return send({ list })
    }
    let other = String(a.other || '').toLowerCase()
    if (other === name || !names.test(other) || other === 'constructor')
      return fail('Geçerli bir arkadaş adı gir.')
    let peer = user(env, other)
    if (
      path === '/invite' &&
      !friends[other] &&
      Object.keys(friends).length < 60 &&
      (await peer.setFriend(name, 'pending'))
    ) {
      await me.setFriend(other, 'sent')
      return send({ ok: true })
    }
    if (path === '/accept' && friends[other] === 'pending' && (await peer.setFriend(name, 'accepted'))) {
      await me.setFriend(other, 'accepted')
      return send({ ok: true })
    }
    if (path === '/remove' && friends[other]) {
      await peer.setFriend(name, null)
      await me.setFriend(other, null)
      return send({ ok: true })
    }
    return fail('Kullanıcı bulunamadı veya zaten ekli.')
  }
}
