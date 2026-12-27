import { chromium } from 'playwright'
import { createServer } from 'vite'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const app = await createServer({ server: { hmr: false, port: 5202, strictPort: true, host: '127.0.0.1' } })
await app.listen()
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: ['--enable-unsafe-swiftshader']
})
const tall = { width: 390, height: 844 },
  wide = { width: 844, height: 390 }
mkdirSync('test-results', { recursive: true })
try {
  const p = await browser.newPage({ hasTouch: true, isMobile: true, viewport: tall })
  p.setDefaultTimeout(45000)
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack)
  })
  p.on('console', (m) => {
    if (m.text().includes('Shader Error')) errors.push(m.text())
  })
  const click = (k) =>
    p
      .locator('[data-do="' + k + '"]')
      .last()
      .tap()
  const shot = async (k) => {
    await p.waitForTimeout(500)
    await p.screenshot({ path: 'test-results/' + k + '.jpg', quality: 92 })
  }
  const box = (q) => p.locator(q).boundingBox()
  const center = async (q) => {
    const r = await box(q)
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  }
  const dev = await p.context().newCDPSession(p)
  const tap = (type, points) => dev.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  const drag = async (q, x, y) => {
    const a = await center(q)
    await tap('touchStart', [a])
    await tap('touchMove', [{ x: (x + a.x) * 0.5, y: (y + a.y) * 0.5 }])
    await p.waitForTimeout(60)
    await tap('touchMove', [{ x, y }])
    await p.waitForTimeout(90)
    await tap('touchEnd', [])
    const b = await center(q)
    assert.ok(Math.hypot(b.x - x, b.y - y) < 3, JSON.stringify({ b, x, y }))
  }
  await p.goto('http://127.0.0.1:5202/')
  await p.setViewportSize(wide)
  await p.waitForTimeout(400)
  // Chromium requires user activation when rotated without a preceding gesture.
  if (!(await p.evaluate(() => !!document.fullscreenElement))) {
    await p.locator('#fullHint').tap()
    await p.waitForFunction(() => !!document.fullscreenElement)
  }
  console.log('PASS landscape fullscreen')
  await click('settings')
  await click('switch/shadows')
  await click('switch/lighting')
  await click('switch/autoFull')
  await shot('mobile-settings')
  await click('arrange')
  await drag('#use', 638, 208)
  await shot('editor')
  await click('save-layout')
  await click('close')
  await p.reload()
  await click('settings')
  await click('arrange')
  assert.ok(Math.abs((await center('#use')).x - 638) < 3)
  await click('defaults')
  assert.ok((await center('#use')).x > 690)
  await click('cancel-layout')
  await click('close')
  console.log('PASS drag, persist, reset and cancel')
  await click('lobby')
  await click('fun')
  await click('offline')
  await click('go')
  await p.waitForFunction(() => window.realm?.view.time > 0.19)
  assert.equal(await p.evaluate(() => realm.view.renderer.shadowMap.enabled), true)
  assert.equal(await p.evaluate(() => realm.view.prefs.lighting), false)
  assert.ok(Math.abs((await center('#use')).y - 208) < 3)
  await click('pause')
  await click('settings')
  await click('arrange')
  await drag('#joystick', 135, 214)
  await click('save-layout')
  await click('switch/shadows')
  await click('switch/lighting')
  await click('close')
  await p.waitForFunction(() => realm.view.prefs.lighting && !realm.view.renderer.shadowMap.enabled)
  await p.setViewportSize(tall)
  await p.waitForTimeout(750)
  assert.ok((await center('#use')).x < 390)
  await p.setViewportSize(wide)
  await p.waitForTimeout(700)
  assert.ok(Math.abs((await center('#joystick')).x - 135) < 3)
  await click('pause')
  await click('summons')
  await shot('events')
  await click('weather/tornado')
  await p.waitForFunction(() => realm.world.weather.kind === 'tornado' && realm.score === 'tempest')
  await p.evaluate(() => (realm.world.weather.age = 5))
  await shot('tornado')
  await click('pause')
  await click('summons')
  await click('lunar/flame')
  await p.waitForFunction(() => realm.world.boss?.variant === 'flame')
  await p.locator('.round[data-do="map"]').tap()
  await shot('hazard-map')
  await click('rotate/1')
  await click('tilt')
  await click('follow/0')
  await click('reset-map')
  const { x, y } = await center('#atlas')
  await tap('touchStart', [
    { x: x - 44, y },
    { x: x + 44, y }
  ])
  await tap('touchMove', [
    { x: x - 90, y },
    { x: x + 90, y }
  ])
  await tap('touchEnd', [])
  assert.ok(await p.evaluate(() => realm.atlas.level > 1.8))
  await p.touchscreen.tap(x, y)
  assert.ok(await p.evaluate(() => !!realm.pin))
  await shot('pinch-map')
  // A single block edit must update only the affected region of the 3D map.
  assert.ok(
    await p.evaluate(() => {
      const a = realm.atlas,
        old = [...a.tiles.values()].map((m) => m.geometry)
      const terrain = realm.land,
        x = 29,
        z = 13
      const index = x + 96 + (z + 96) * 192 + terrain.top(x, z, true) * 192 * 192
      terrain.change(index, 11)
      a.draw()
      const touched = [...a.tiles.values()].filter((m, i) => m.geometry !== old[i]).length
      return a.heights[x + 96 + (z + 96) * 192] === terrain.top(x, z, true) && touched > 0 && touched <= 4
    })
  )
  await click('close')
  await click('pause')
  await click('leave')
  assert.deepEqual(errors, [])
  console.log('PASS in-world controls, weather, music, boss, 3D map, touch zoom, pin and leave')
} finally {
  await browser.close()
  await app.close()
}
