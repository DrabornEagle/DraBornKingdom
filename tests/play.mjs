import { chromium } from 'playwright'
import { createServer } from 'vite'
import { local } from '../server/local.js'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'

const backend = await local()
process.env.VITE_SERVER = (await backend.ready).href.slice(0, -1)
const app = await createServer({ server: { hmr: false, host: '127.0.0.1', port: 5199, strictPort: true } })
await app.listen()
mkdirSync('test-results', { recursive: true })
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader']
})
const errors = []
async function probe(width, height, touch = false) {
  const p = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch })
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(24000)
  await p.goto('http://127.0.0.1:5199/')
  await p.locator('#net.online').waitFor()
  const click = (a) =>
    p
      .locator('[data-do="' + a + '"]')
      .last()
      .click()
  const shot = async (n) => {
    await p.waitForTimeout(680)
    await p.screenshot({ path: 'test-results/' + n + '.jpg', quality: 92 })
  }
  return { p, click, shot }
}
try {
  const { p, click, shot } = await probe(1280, 800)
  await shot('launcher')
  await click('chars')
  await shot('characters')
  await click('choose/1')
  await click('lobby')
  await click('offline')
  await click('go')
  await p.waitForFunction(() => window.realm?.view.time > 0.27)
  assert.equal(await p.evaluate(() => realm.slot), 'bow')
  await shot('castle')
  await p.setViewportSize({ width: 820, height: 504 })
  await p.keyboard.down('w')
  await p.waitForFunction(() => realm.p.z < 8.1)
  await p.keyboard.up('w')
  await p.keyboard.press('e')
  await click('quest/0')
  assert.equal(await p.evaluate(() => realm.h.quest[0]), 1)
  await p.evaluate(() => {
    let g = realm
    g.p.x = 64.5
    g.p.z = -6.5
    g.p.y = g.land.top(g.p.x, g.p.z)
    g.p.pitch = -1.22
    g.action('slot', 1)
  })
  await p.waitForFunction(() => realm.view.target?.p[0] > 60)
  await p.evaluate(() => realm.use())
  await p.waitForFunction(() => realm.land.edits.size > 0)
  console.log('Dug a voxel')
  await p.waitForFunction(() => !realm.cool)
  await p.keyboard.press('4')
  await p.evaluate(() => realm.use())
  await p.waitForFunction(() => realm.h.inv.board === 7)
  console.log('Placed a plank')
  await p.evaluate(() => {
    realm.h.inv.wood = 4
    realm.action('craft')
  })
  await click('make/board')
  await click('close')
  assert.equal(await p.evaluate(() => realm.h.inv.board), 11)
  await p.keyboard.press('m')
  await p.waitForTimeout(3000)
  await shot('atlas')
  await click('zoom/1')
  await p.locator('#atlas').click()
  assert.ok(await p.evaluate(() => !!realm.pin))
  await click('close')
  await p.keyboard.press('Escape')
  await click('leave')
  await click('lobby')
  await click('fun')
  await click('offline')
  await click('go')
  await p.waitForFunction(() => window.realm?.view.time > 0.25)
  await p.keyboard.press('m')
  await click('summons')
  await click('summon/void')
  await p.waitForFunction(() => realm.world.boss?.kind === 'void')
  await shot('vortex')
  await p.evaluate(() => {
    const g = realm
    g.world.input(g.p, { t: 'dismiss' })
    g.world.tick(0.1, [g.p])
    g.p.x = 54
    g.p.z = 0
    g.p.y = g.land.top(54, 0)
    g.p.yaw = 0
    g.world.summon('moon', g.p)
    const m = g.world.boss
    m.age = 113
    m.x = 54
    m.z = -16
    m.y = g.p.y + 6
    g.world.time = 406
  })
  await p.waitForTimeout(3200)
  await shot('moon')
  await p.evaluate(() => {
    realm.world.time = 479.99
  })
  await p.waitForFunction(() => !realm.world.boss)
  await p.close()
  const mobile = await probe(844, 390, true)
  await mobile.shot('landscape')
  await mobile.click('account')
  await mobile.click('register')
  await mobile.p.fill('#username', 'kartal')
  await mobile.p.fill('#pass', 'online-qa-only')
  await mobile.p.locator('#login button').click()
  await mobile.p.waitForFunction(() => document.querySelector('#profile b').textContent === 'kartal')
  await mobile.click('lobby')
  await mobile.click('online')
  await mobile.shot('lobby')
  await mobile.click('go')
  await mobile.p.waitForFunction(() => window.realm?.ws?.readyState === 1)
  await mobile.shot('touch')
  await mobile.p.locator('.round[data-do="map"]').tap()
  await mobile.shot('mobile-map')
  await mobile.click('close')
  await mobile.p.setViewportSize({ width: 390, height: 844 })
  await mobile.shot('portrait')
  await mobile.click('pause')
  await mobile.click('leave')
  assert.deepEqual(errors, [])
  console.log(
    'PASS: launcher, hero, survival, quest, mine, craft, map, both boss events, touch, registration & online room'
  )
} finally {
  console.log(errors)
  await browser.close()
  await app.close()
  await backend.dispose()
}
