import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Land, caves, index, unpack } from '../src/land.js'
import { Realm, hero, quest, craft } from '../src/rules.js'
const land = new Land()
test('Stable worlds, open caves, face picking', () => {
  assert.deepEqual(new Land().blocks, land.blocks)
  for (let [x, z] of caves) assert.equal(land.get(x, 16, z), 0)
  assert.deepEqual(land.ray([0.5, 17.5, 10.5], [0, -1, 0], 4).p, [0, 15, 10])
  assert.deepEqual(unpack(index(-94, 2, 7)), [-94, 2, 7])
})
test('Quest rewards and crafting costs', () => {
  let a = hero(1, false)
  assert.equal(craft(a, 'staff'), false)
  a.inv.wood = 5
  quest(a, 0)
  assert.ok(quest(a, 0))
  assert.equal(a.level, 2)
  assert.ok(craft(a, 'board'))
  assert.equal(a.inv.wood, 0)
  assert.equal(quest(a, 0), false)
})
test('Night ends at dawn, vortex consumes the landscape in phases', () => {
  const p = { x: 30, y: 18, z: 55, yaw: 0, name: 'ana' }
  let w = new Realm(land, true)
  w.time = 299.95
  w.tick(0.1, [p])
  assert.equal(w.boss.kind, 'moon')
  w.time = 479.99
  w.tick(0.1, [p])
  assert.equal(w.boss, undefined)
  w.summon('void', p)
  for (let i = 0; i < 250; i++) w.tick(0.1, [p])
  assert.equal(w.boss.phase, 3)
  assert.ok(land.edits.size >= 32)
})
