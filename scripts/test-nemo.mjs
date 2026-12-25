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
        assert.ok(first === next && (last === first || last === first+1), date + ' ' + size)
        next = last + 1
      }
      assert.equal(next - 1, panels[date].length, date + ' ' + size)
    }
  }

  const scan = page.locator('.page.comic:not([inert]) .print.guided .picture img.scan')
  const marks = page.locator('#marks button')
  async function spread(i, panel = 1) {
    const {title, date} = stories[i-1]
    const {width, height} = page.viewportSize()
    const parts = groups[date][width < height ? 'narrow' : 'wide']
    const step = parts.findIndex(([,last]) => last >= panel)
    const comic = page.locator(`.page.comic[data-date="${date}"]:not([inert])`)
    await comic.waitFor()
    assert.equal(await page.locator('#studies, [data-layout], .player, blockquote').count(), 0)
    assert.equal(await marks.count(), parts.length, title)
    assert.equal(await marks.nth(step).getAttribute('aria-current'), 'step', title)
    assert.equal(await comic.locator('.print .picture #ink').count(), 1)
    assert.ok((await scan.getAttribute('alt')).includes(title), title)
    const print = await comic.locator('.print').boundingBox()
    assert.ok(print.width > 200 && print.height > 180 && print.y + 180 <= height, title)
    if (panel === 1) assert.ok(Math.abs((await scan.boundingBox()).y - print.y) < 1, title + ' opens at the top')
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
    } else if (i === 2) {
      const count = groups[stories[i-1].date].narrow.length
      await page.mouse.move(305, 175)
      await page.mouse.down()
      await page.mouse.move(65, 175, {steps: 8})
      await page.mouse.up()
      assert.equal(await page.innerText('#progress'), '2 / ' + count)
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.innerText('#progress'), '3 / ' + count)
    }
    await page.tap('#turn')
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
  await spread(6, panels[stories[5].date].length)
  await page.keyboard.press('ArrowRight')
  await spread(7)
  await page.tap('#contents')
  await nav.last().tap()
  await spread(10)
  await page.tap('#turn')
  await page.waitForSelector('.page.ending:not([inert])')
  await page.tap('#contents')
  await nav.first().waitFor()

  await page.goto(url + '?comic=5&panel=9')
  await spread(5, 9)
  await page.tap('#zoom')
  const herd = await scan.boundingBox()
  const viewport = await page.locator('.print').boundingBox()
  const hooves = herd.y + herd.height*.91
  assert.ok(hooves > viewport.y && hooves < viewport.y + viewport.height,
    'zoom follows the zebras near the bottom of the sheet')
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
  assert.ok(position[0] > 0, 'the masthead zooms around the middle of the strip')
  await page.mouse.move(1346, 748)
  await page.mouse.down()
  await page.mouse.move(1040, 495, {steps: 5})
  await page.waitForSelector('.turning-page .print.zoomed')
  assert.deepEqual(await paper.evaluate(p => [p.scrollLeft, p.scrollTop]), position)
  await page.mouse.up()
  await spread(2)
  await page.click('#motion')
  assert.ok(await page.isHidden('#ink'))

  for (let i = 3; i <= stories.length; i++) {
    await page.click('#turn')
    await spread(i)
  }
  assert.ok(await page.isDisabled('#back'))
  const top = (await scan.boundingBox()).y
  await page.click('#ahead')
  assert.equal(await marks.nth(1).getAttribute('aria-current'), 'step')
  assert.ok((await scan.boundingBox()).y < top)
  await page.click('#back')
  assert.equal((await scan.boundingBox()).y, top)
  await marks.last().click()
  const frame = await page.locator('.print').boundingBox(), sheet = await scan.boundingBox()
  assert.ok(Math.abs(sheet.y + sheet.height - frame.y - frame.height) < 1, 'the last stop reaches the bottom margin')
  await page.click('#ahead')
  await page.waitForSelector('.page.ending:not([inert])')

  // At half travel both pairs of legs share the skyline. Pulling back
  // cancels the move. Crossing in reverse should pass through the same shot.
  await page.goto(url + '?comic=8&panel=11')
  await spread(8, 11)
  await page.click('#motion')
  const bed = page.locator('.print')
  const start = await bed.boundingBox()
  const drag = async (x, dx) => {
    await page.mouse.move(x, 380)
    await page.mouse.down()
    await page.mouse.move(x + dx, 380)
    return bed.boundingBox()
  }
  const both = await drag(760, -245)
  assert.ok(both.width > start.width * 1.75)
  await page.mouse.move(747, 380)
  await page.mouse.up()
  await page.waitForFunction(w => document.querySelector('.print').getBoundingClientRect().width === w, start.width)
  await spread(8, 11)
  await drag(760, -490)
  await page.mouse.up()
  await spread(8, 13)
  assert.deepEqual(await drag(605, 245), both)
  await page.mouse.up()
  assert.ok(await bed.evaluate(async print => {
    await new Promise(requestAnimationFrame)
    const ink = print.querySelector('#ink')
    const a = print.getBoundingClientRect(), b = ink.getBoundingClientRect()
    return ink.hidden || ['x','y','width','height'].every(key => Math.abs(a[key]-b[key]) < 1)
  }), 'the ink follows the camera on the same frame')
  await page.click('#motion')
  assert.deepEqual(await bed.boundingBox(), start, 'pause completes the return to the first pair')
  await page.click('#ahead')
  await spread(8, 13)
  await page.setViewportSize({width: 375, height: 667})
  await marks.nth(groups[stories[7].date].narrow.length - 1).waitFor({state:'attached'})
  await spread(8, 13)
  await page.goto(url + '?compare&layout=guided')
  await spread(8, 13)
  await page.goto(url + '?compare&layout=rows&comic=8&panel=13')
  await spread(8, 13)

  // Read every connection from both ends, including the instant of a cut.
  for (const [width,height] of [[390,844],[1440,900]]) {
    await page.setViewportSize({width,height})
    const checked = await page.evaluate(async () => {
      let count = 0
      for (let n=1; n<=10; n++) {
        setMotion(false)
        await go(n)
        reader.settle()
        setMotion(true)
        const distance = Math.min(490,find('.folio').clientWidth*.74)
        const pose = fraction => {
          reader.drag(distance*fraction)
          return find('.picture').style.transform
        }
        for (let i=1; i<find('#marks').childElementCount; i++) {
          const forward = [.25,.5,.75].map(pose)
          reader.drag(distance)
          reader.moveBy(1)
          const reverse = [-.25,-.5,-.75].map(pose).reverse()
          if (forward.some((value,j) => value !== reverse[j] || !value)) throw Error(dreams[n].title+' part '+i)
          reader.settle()
          count++
        }
      }
      return count
    })
    assert.equal(checked, width < height ? 108 : 76)
  }
  assert.deepEqual(errors, [])
  console.log('Passed 10 scans, 120 panels, 184 reversible transitions, zoom, motion and navigation.')
} finally {
  await browser.close()
}
