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
  assert.equal(await page.locator('#audio, #reader').count(), 0)
  assert.equal(await page.getAttribute('#motion', 'aria-pressed'), 'false')
  const nav = page.locator('.bed nav button:visible')
  const stories = await page.evaluate(() => dreams.filter(d => d.date))
  assert.equal(stories.length, 10)
  assert.deepEqual(await nav.evaluateAll(list => list.map(b => b.lastChild.textContent.trim())), stories.map(d => d.title))
  for (const button of await nav.all()) await button.tap({trial: true})

  const validPanels = await page.evaluate(() => dreams.filter(d => d.date).flatMap(({date}) =>
    panels[date].map(([l,t,r,b], i) => {
      const paths = cutouts[date][i+1]
      return l >= 0 && l < r && r <= 100 && t >= 0 && t < b && b <= 100 &&
        paths?.length && paths.every(([role, path]) => role && path.startsWith('M'))
    })
  ))
  assert.equal(validPanels.length, 120)
  assert.ok(validPanels.every(Boolean), 'every panel has bounds and an animation mask')

  const scan = page.locator('.page.comic .print img.scan')
  async function spread(i) {
    const {title, words, date} = stories[i-1]
    const comic = page.locator('.page.comic:not([inert])').filter({hasText: words})
    await comic.waitFor()
    assert.ok(await comic.locator('.player img').isVisible(), title)
    assert.ok((await scan.getAttribute('alt')).includes(title), title)
    assert.equal(await comic.locator('blockquote').innerText(), '“' + words.toLowerCase() + '”')
    const print = await comic.locator('.print').boundingBox()
    assert.ok(print.width > 200 && print.height > 180 && print.y + 180 <= page.viewportSize().height, title)
    assert.ok(await scan.evaluate(async (img, file) => {
      await img.decode()
      return (img.src.endsWith(file) || img.src === window.bookFiles?.[file]) &&
        img.naturalWidth >= 1600 && img.naturalHeight >= 2300 && img.width >= 200
    }, 'sundays/' + date + '.jpg'), title)
  }

  await page.tap('.begin')
  for (let i = 1; i <= 10; i++) {
    await spread(i)
    assert.ok(await page.isHidden('#ink'), 'respects reduced motion')
    if (i === 1) {
      const {width} = await scan.boundingBox()
      await scan.tap()
      await page.waitForFunction(w => document.querySelector('.print.zoomed .scan')?.width > w, width)
      await page.tap('#zoom')
      await page.waitForSelector('.print:not(.zoomed)')
      await page.tap('#turn')
    } else if (i === 2) {
      await page.mouse.move(305, 175)
      await page.mouse.down()
      await page.mouse.move(65, 175, {steps: 8})
      await page.mouse.up()
    } else await page.keyboard.press('ArrowRight')
  }
  await page.tap('.christmas .action')
  await nav.nth(7).tap()
  await spread(8)
  await page.tap('#previous')
  await spread(7)
  await page.keyboard.press('ArrowLeft')
  await spread(6)
  await page.tap('#contents')
  await nav.last().tap()
  await spread(10)
  await page.tap('#turn')
  await page.waitForSelector('.christmas')
  await page.tap('#contents')
  await nav.first().waitFor()

  await page.setViewportSize({width: 1366, height: 768})
  await page.tap('#motion')
  assert.equal(await page.getAttribute('#motion', 'aria-pressed'), 'true')
  await page.click('#turn')
  await page.waitForSelector('.sheet')
  await spread(1)
  if (await scan.evaluate(img => img.src.startsWith('file:'))) assert.ok(await page.isHidden('#ink'))
  else {
    await page.waitForSelector('#ink')
    assert.equal(await page.locator('#ink').evaluate(c => c.getContext('webgl2').getError()), 0)
  }
  await page.click('#zoom')
  const paper = page.locator('.print.zoomed')
  const position = await paper.evaluate(p => [p.scrollLeft, p.scrollTop])
  assert.ok(position.every(n => n > 0))
  await page.mouse.move(1346, 748)
  await page.mouse.down()
  await page.mouse.move(1040, 495, {steps: 5})
  await page.waitForSelector('.sheet .print.zoomed')
  assert.deepEqual(await paper.evaluate(p => [p.scrollLeft, p.scrollTop]), position)
  await page.mouse.up()
  await spread(2)
  await page.click('#motion')
  assert.ok(await page.isHidden('#ink'))
  assert.deepEqual(errors, [])
  console.log('Passed 10 spreads, 120 panels, zoom, motion and navigation.')
} finally {
  await browser.close()
}
