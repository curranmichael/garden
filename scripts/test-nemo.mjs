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
  if (await page.evaluate(() => window.compareLayouts)) {
    await page.waitForSelector('.page.comic:not([inert])')
    await page.tap('#contents')
  }
  const nav = page.locator('.page.cover:not([inert]) nav button:visible')
  await nav.first().waitFor()
  assert.equal(await page.locator('#audio, #reader, .player, blockquote').count(), 0)
  assert.equal(await page.getAttribute('#motion', 'aria-pressed'), 'false')
  const {stories, panels, cutouts, groups} = await page.evaluate(() =>
    ({stories: dreams.filter(d => d.date), panels, cutouts, groups}))
  assert.equal(stories.length, 10)
  assert.deepEqual(await nav.evaluateAll(list => list.map(b => ({
    title: b.querySelector('small').nextSibling.textContent.trim(), date: b.querySelector('time').dateTime,
  }))), stories.map(({title,date}) => ({title,date})))
  for (const button of await nav.all()) await button.tap({trial: true})

  assert.equal(stories.flatMap(d => panels[d.date]).length, 120)
  for (const {date} of stories) {
    panels[date].forEach(([l,t,r,b], i) => {
      const paths = cutouts[date][i+1]
      assert.ok(0 <= l && l < r && r <= 100 && 0 <= t && t < b && b <= 100, date)
      assert.ok(paths?.length && paths.every(([role, path]) => role && path.startsWith('M')), date)
    })
    for (const size of ['wide','narrow']) {
      let next = 1
      for (const [first,last] of groups[date][size]) {
        assert.ok(first === next && last >= first, date + ' ' + size)
        next = last + 1
      }
      assert.equal(next - 1, panels[date].length, date + ' ' + size)
    }
  }

  const scan = page.locator('.page.comic:not([inert]) .print .picture img.scan')
  async function spread(i) {
    const {title, date} = stories[i-1]
    const comic = page.locator(`.page.comic[data-date="${date}"]:not([inert])`)
    await comic.waitFor()
    assert.equal(await comic.locator('.player, blockquote').count(), 0)
    assert.equal(await comic.locator('.print .picture #ink').count(), 1)
    assert.ok((await scan.getAttribute('alt')).includes(title), title)
    const print = await comic.locator('.print').boundingBox()
    assert.ok(print.width > 200 && print.height > 180 && print.y + 180 <= page.viewportSize().height, title)
    assert.ok(await scan.evaluate(async (img, file) => {
      await img.decode()
      return (img.src.endsWith(file) || img.src === window.bookFiles?.[file]) &&
        img.naturalWidth >= 1600 && img.naturalHeight >= 2300 && img.getBoundingClientRect().width >= 200
    }, 'sundays/' + date + '.jpg'), title)
  }

  await page.tap('.begin')
  for (let i = 1; i <= 10; i++) {
    await spread(i)
    assert.ok(await page.isHidden('#ink'), 'respects reduced motion')
    if (i === 1) {
      const {width} = await scan.boundingBox()
      await scan.tap()
      assert.ok((await scan.boundingBox()).width > width)
      assert.equal(await page.getAttribute('#zoom', 'aria-pressed'), 'true')
      await page.tap('#zoom')
      await page.waitForSelector('.print:not(.zoomed)')
      assert.equal((await scan.boundingBox()).width, width)
      await page.tap('#turn')
    } else if (i === 2) {
      await page.mouse.move(305, 175)
      await page.mouse.down()
      await page.mouse.move(65, 175, {steps: 8})
      await page.mouse.up()
      assert.equal(await page.innerText('#progress'), '2 / 12')
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.innerText('#progress'), '3 / 12')
      await page.tap('#turn')
    } else await page.tap('#turn')
  }
  await page.tap('.page.ending:not([inert]) .begin')
  await nav.nth(7).tap()
  await spread(8)
  await page.tap('#zoom')
  const enlarged = await page.locator('.print').boundingBox()
  const space = await page.locator('.folio').boundingBox()
  assert.ok(Math.abs(enlarged.height - space.height) < 1, 'zoom uses the available height')
  await page.tap('#zoom')
  await page.tap('#previous')
  await spread(7)
  await page.keyboard.press('ArrowLeft')
  await spread(6)
  await page.tap('#contents')
  await nav.last().tap()
  await spread(10)
  await page.tap('#turn')
  await page.waitForSelector('.page.ending:not([inert])')
  await page.tap('#contents')
  await nav.first().waitFor()

  await page.setViewportSize({width: 1366, height: 768})
  await page.tap('#motion')
  assert.equal(await page.getAttribute('#motion', 'aria-pressed'), 'true')
  await page.click('#turn')
  await page.waitForSelector('.turning-page')
  await spread(1)
  if (await scan.evaluate(img => img.src.startsWith('file:'))) assert.ok(await page.isHidden('#ink'))
  else {
    await page.waitForSelector('#ink')
    assert.equal(await page.locator('#ink').evaluate(c => c.getContext('webgl2').getError()), 0)
    const drawing = page.locator('.print')
    const frame = await drawing.screenshot()
    await page.mouse.move(210, 170)
    await page.waitForTimeout(300)
    assert.ok(!frame.equals(await drawing.screenshot()), 'the original drawing moves')
  }
  await page.click('#zoom')
  const paper = page.locator('.print.zoomed')
  const position = await paper.evaluate(p => [p.scrollLeft, p.scrollTop])
  assert.ok(position.every(n => n > 0))
  await page.mouse.move(1346, 748)
  await page.mouse.down()
  await page.mouse.move(1040, 495, {steps: 5})
  await page.waitForSelector('.turning-page .print.zoomed')
  assert.deepEqual(await paper.evaluate(p => [p.scrollLeft, p.scrollTop]), position)
  await page.mouse.up()
  await spread(2)
  await page.click('#motion')
  assert.ok(await page.isHidden('#ink'))

  const compare = url + '?compare&comic=8&panel=13'
  await page.goto(compare)
  await spread(8)
  assert.equal(await page.inputValue('#sample'), '8')
  await page.click('[data-layout=sheet]')
  assert.ok(await page.isHidden('#steps'))
  await page.tap('#zoom')
  await page.waitForSelector('.print.sheet.zoomed')
  await page.tap('#zoom')
  for (const layout of ['rows', 'guided']) {
    await page.click(`[data-layout=${layout}]`)
    const print = page.locator('.print.' + layout)
    const marks = page.locator('#marks button:visible')
    const current = page.locator('#marks [aria-current=step]')
    assert.ok(await print.isVisible() && await marks.count() >= 2, layout)
    await marks.first().click()
    assert.ok(await page.isDisabled('#back'))
    const top = (await scan.boundingBox()).y
    assert.ok(Math.abs(top - (await print.boundingBox()).y) < 1, 'reading starts at the title strip')
    await page.click('#ahead')
    assert.equal(await current.getAttribute('aria-label'), await marks.nth(1).getAttribute('aria-label'))
    assert.ok((await scan.boundingBox()).y < top, layout)
    await page.click('#back')
    assert.equal((await scan.boundingBox()).y, top)
    await marks.last().click()
    const frame = await print.boundingBox(), sheet = await scan.boundingBox()
    assert.ok(Math.abs(sheet.y + sheet.height - frame.y - frame.height) < 1, 'the last stop reaches the bottom margin')
  }
  await page.setViewportSize({width: 375, height: 667})
  await page.goto(compare + '&layout=guided')
  await spread(8)
  const narrow = groups[stories[7].date].narrow
  assert.equal(await page.locator('#marks button').count(), narrow.length)
  assert.equal(await page.locator('#marks button').nth(narrow.findIndex(([,b]) => b >= 13)).getAttribute('aria-current'), 'step')
  assert.deepEqual(errors, [])
  console.log('Passed 10 scans, 120 panels, three reading layouts, zoom, motion and navigation.')
} finally {
  await browser.close()
}
