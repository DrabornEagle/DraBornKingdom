import { test } from 'node:test'
import assert from 'node:assert/strict'
import { local } from '../server/local.js'
import { WebSocket } from 'ws'
import { once } from 'node:events'
test('Signup, authentication, consent, same-room join, 5 sockets, shared edits and boss', async (t) => {
  const m = await local(),
    url = (await m.ready).href
  let clients = []
  t.after(async () => {
    for (let w of clients) w.close()
    await m.dispose()
  })
  async function api(path, a = {}, token = '') {
    let r = await fetch(url + path, {
      method: 'POST',
      headers: token ? { Authorization: 'Bearer ' + token } : {},
      body: JSON.stringify(a)
    })
    return r.json()
  }
  let a = { name: 'mira', password: 'test-54271' },
    b = { name: 'boran', password: 'test-06070' }
  let A = (await api('register', a)).token,
    B = (await api('register', b)).token
  assert.ok(A && B)
  assert.ok((await api('login', { ...b, password: a.password })).error)
  B = (await api('login', b)).token
  assert.ok(B)
  assert.ok((await api('invite', { ...a, other: b.name }, A)).ok)
  assert.equal((await api('friends', b, B)).list[0].status, 'pending')
  assert.ok((await api('accept', { ...b, other: a.name }, B)).ok)
  async function ticket(name, token) {
    return api('ticket', { name, code: 'BETA', fun: true }, token)
  }
  async function connect(data) {
    let w = new WebSocket(url.replace('http', 'ws') + 'socket?room=' + data.room, [data.ticket])
    clients.push(w)
    w.events = []
    w.on('message', (s) => w.events.push(JSON.parse(s)))
    await once(w, 'message')
    assert.equal(w.events[0].t, 'welcome')
    return w
  }
  let w = await connect(await ticket(a.name, A))
  let where = (await api('friends', b, B)).list[0]
  assert.equal(where.key, 'F-BETA')
  let peer = await connect(await ticket(b.name, B))
  for (let i = 0; i < 3; i++) await connect(await ticket())
  assert.match((await ticket()).error, /dolu/)
  const roundTrip = () =>
    Promise.all(clients.map((s) => once(s, 'message', { signal: AbortSignal.timeout(5500) })))
  let check = roundTrip()
  w.send(JSON.stringify({ t: 'edit', x: 0, y: 15, z: 22, b: 0 }))
  await check
  assert.equal(peer.events.at(-1).events[0].t, 'edit')
  assert.equal(peer.events.at(-1).people.length, 5)
  check = roundTrip()
  w.send(JSON.stringify({ t: 'summon', kind: 'void' }))
  await check
  assert.ok(peer.events.at(-1).list.some((a) => a[1] === 'void'))
  for (const action of [
    { t: 'weather', kind: 'tornado' },
    { t: 'dismiss' },
    { t: 'summon', kind: 'moon', variant: 'frost' }
  ]) {
    const received = roundTrip()
    w.send(JSON.stringify(action))
    const packets = (await received).map(([data]) => JSON.parse(data))
    for (const packet of packets) {
      assert.equal(packet.events[0].t, { weather: 'sky', dismiss: 'dismiss', summon: 'rise' }[action.t])
      assert.deepEqual(packet.weather, packets[0].weather)
      assert.equal(packet.weather.kind, 'tornado')
      if (action.t === 'summon') assert.equal(packet.list.find((m) => m[1] === 'moon')[10], 'frost')
    }
  }
  assert.ok((await api('logout', a, A)).ok)
  assert.ok((await api('friends', a, A)).error)
})
