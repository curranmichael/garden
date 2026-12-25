// node scripts/test-nemo.mjs [http://localhost:3000/nemo]
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const browser = await chromium.launch({ channel: 'chrome' })
const url = process.argv[2] || new URL('../public/nemo.html', import.meta.url).href
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', hasTouch: true, viewport: {width: 375, height: 667} })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('requestfailed', request => errors.push(request.url().slice(0,100)))
  page.setDefaultTimeout(5000)
  if (url.startsWith('file:')) await page.context().setOffline(true)
  await page.goto(url)
  assert.ok(await page.isHidden('.wish'), 'respects reduced motion')
  await page.tap('.begin')
  let stops = 0
  for (let i = 1; i <= 10; i++) {
    const title = await page.locator('nav button').nth(i-1).evaluate(b => b.lastChild.textContent)
    await page.getByRole('heading', {name: title}).waitFor()
    await page.tap('.read')
    await page.locator('#print').evaluate(image => image.decode())
    await page.waitForSelector('#reader:not(.loading)')
    const canAnimate = await page.locator('#life').isVisible()
    const localScan = await page.locator('#print').evaluate(image => image.src.startsWith('file:'))
    if (!localScan) assert.ok(canAnimate, 'Expected WebGL animation on hosted and packed editions')
    if (canAnimate) {
      assert.ok(await page.isHidden('#ink'), 'honors reduced motion')
      await page.tap('#life')
      await page.waitForSelector('#ink')
      assert.equal(await page.locator('#ink').evaluate(c => c.getContext('webgl2').getError()), 0)
    }
    await page.tap('#highlights')
    await page.tap('#view')
    await page.tap('#zoomIn')
    await page.tap('#zoomOut')
    for (let n = 1; await page.locator('#reader').isVisible(); n++) {
      const count = await page.innerText('#count')
      const printed = i === 7 || i === 8 ? n : n-1
      assert.ok(printed ? count.startsWith('Panel ' + printed + ' of ') : count === 'Opening', count)
      if (canAnimate) assert.ok(await page.isVisible('#ink'), title + ' · ' + count)
      const box = await page.locator('#panel').boundingBox()
      assert.ok(box.width > 50 && box.height > 50 && box.x >= -1 && box.y >= 0, title)
      if (i === 8 && n === 13) {
        assert.ok(box.width > 300 && box.height > 667)
        await page.locator('#viewport').evaluate(node => node.scrollBy(0, 330))
      }
      stops++
      await page.keyboard.press('ArrowRight')
    }
  }
  assert.equal(stops, 120)
  await page.tap('.christmas .action')
  await page.tap('#contents')
  await page.tap('nav button:nth-child(8)')
  await page.waitForSelector('.walking')
  await page.tap('#previous')
  await page.waitForSelector('.garden')
  await page.tap('#contents')
  await page.tap('#cover')
  await page.setViewportSize({width: 1366, height: 768})
  await page.emulateMedia({reducedMotion: 'no-preference'})
  await page.reload()
  await page.click('.moon .wish')
  await page.waitForSelector('.flight img')
  await page.click('#turn')
  await page.waitForSelector('.sheet')
  await page.waitForSelector('.sheet', {state:'detached'})
  await page.waitForSelector('.somnus')
  await page.click('.read')
  await page.waitForSelector('#reader:not(.loading)')
  await page.locator('#panel').click({ position: { x: 150, y: 70 } })
  assert.equal(await page.innerText('#count'), 'Panel 5 of 12')
  await page.click('#view')
  await page.click('#forward')
  await page.getByText('The Mushroom Forest', {exact:true}).filter({visible:true}).last().waitFor()
  await page.keyboard.press('Escape')
  await page.waitForSelector('.mushrooms')
  assert.ok(!await page.isVisible('#reader'))
  assert.deepEqual(errors, [])
  console.log('Passed 10 dreams, ' + stops + ' panels, touch, keyboard and animated navigation.')
} finally {
  await browser.close()
}
