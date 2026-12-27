import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Land } from '../src/land.js'
import { Realm, isBoss } from '../src/rules.js'
import { moons, warn, forecasts } from '../src/events.js'
const land = new Land()
const p = { x: 50, z: 12, y: land.top(50, 12), yaw: 0, name: 'ranger' }
test('Every dusk draws a different moon, even in a raid. Dawn only removes the moon.', () => {
  let room = new Realm(land, false, { time: 80, monsters: [] }) // v0.1 save
  assert.equal(room.weather.kind, 'clear')
  room.summon('raptor', p)
  let previous
  for (let i = 0; i < 35; i++) {
    room.time = 299.98
    room.tick(0.1, [p])
    const m = room.monsters.find((a) => a.kind === 'moon')
    assert.ok(moons[m.variant])
    assert.notEqual(m.variant, previous)
    assert.equal(room.monsters.filter(isBoss).length, 2)
    previous = m.variant
    room.time = 479.97
    room.tick(0.1, [p])
    assert.equal(room.boss.kind, 'raptor')
    assert.equal(room.monsters.length, 1)
    room = new Realm(land, false, JSON.parse(JSON.stringify(room.save())))
  }
})
test('Fun mode controls weather and every moon. Survival cannot set the sky.', () => {
  const w = new Realm(land, true)
  for (const kind of Object.keys(forecasts)) {
    w.input(p, { t: 'weather', kind })
    assert.equal(w.weather.kind, kind)
  }
  w.input(p, { t: 'weather', kind: '__proto__' })
  assert.equal(w.weather.kind, 'eruption')
  for (const variant of Object.keys(moons)) {
    w.input(p, { t: 'summon', kind: 'moon', variant })
    assert.equal(w.boss.variant, variant)
    w.input(p, { t: 'dismiss' })
    w.tick(0.1, [p])
  }
  const survival = new Realm(land, false)
  survival.input(p, { t: 'weather', kind: 'storm' })
  survival.input(p, { t: 'summon', kind: 'moon', variant: 'dune' })
  assert.equal(survival.weather.kind, 'clear')
  assert.equal(survival.boss, undefined)
  survival.weather.left = 0.05
  survival.tick(0.1, [p])
  assert.notEqual(survival.weather.kind, 'clear')
  survival.weather.left = 0.05
  survival.tick(0.1, [p])
  assert.equal(survival.weather.kind, 'clear')
})
test('Synchronized funnel travels, warnings persist and attacks can be dodged', () => {
  const w = new Realm(land, true)
  w.input(p, { t: 'weather', kind: 'tornado' })
  let { x, z } = w.weather
  for (let i = 0; i < 14; i++) w.tick(0.1, [p])
  assert.ok(Math.hypot(w.weather.x - x, w.weather.z - z) > 1)
  assert.ok(w.zones.length)
  const room = new Realm(land, true, JSON.parse(JSON.stringify(w.save())))
  assert.deepEqual(room.zones, w.zones)
  assert.deepEqual(room.weather, w.weather)
  room.input(p, { t: 'weather', kind: 'clear' })
  assert.equal(room.zones.length, 0)
  warn(room, 'bolt', p.x, p.z, 2, 1)
  for (let i = 0; i < 9; i++) room.tick(0.1, [p])
  assert.ok(!room.events.some((e) => e.t === 'impact'))
  room.tick(0.2, [p, { ...p, name: 'escaped', x: p.x + 4 }])
  assert.equal(room.events.filter((e) => e.t === 'impact').length, 1)
  assert.deepEqual(
    room.events.filter((e) => e.move === 'bolt' && e.t === 'wound').map((e) => e.who),
    [p.name]
  )
})
test('Each raid has its own pattern. Dismissing cancels pending attacks.', () => {
  for (const [kind, move, n] of [
    ['colossus', 'quake', 3],
    ['scarab', 'sand', 6],
    ['raptor', 'bolt', 3]
  ]) {
    const w = new Realm(land, true)
    w.input(p, { t: 'summon', kind })
    w.tick(0.1, [p])
    assert.equal(w.zones[0].move, move)
    assert.equal(w.zones.length, n)
    w.input(p, { t: 'dismiss' })
    w.tick(0.1, [p])
    assert.equal(w.zones.length, 0)
  }
})
