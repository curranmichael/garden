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
  const {stories, panels, cutouts} = await page.evaluate(() =>
    ({stories: dreams.filter(d => d.date), panels, cutouts}))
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
  }

  const scan = page.locator('.page.comic:not([inert]) .print.current .picture img.scan')
  const marks = page.locator('#marks button')
  async function spread(i, panel = 1) {
    const {title, date} = stories[i-1]
    const {width, height} = page.viewportSize()
    const parts = panels[date]
    const step = panel-1
    const comic = page.locator(`.page.comic[data-date="${date}"]:not([inert])`)
    await comic.waitFor()
    assert.equal(await page.locator('#studies, [data-layout], .player, blockquote').count(), 0)
    assert.equal(await marks.count(), parts.length, title)
    assert.equal(await marks.nth(step).getAttribute('aria-current'), 'step', title)
    assert.equal(await comic.locator('.print .picture #ink').count(), 1)
    assert.equal(await comic.locator('.print').count(), parts.length)
    assert.equal(await comic.locator('.print.current').getAttribute('data-index'), String(step))
    assert.ok((await scan.getAttribute('alt')).includes(title), title)
    const print = await comic.locator('.print.current').boundingBox()
    assert.ok(print.width > 100 && print.height > 50 && print.y + print.height <= height && Math.abs(print.x + print.width/2 - width/2) < 1, title + JSON.stringify(print))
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
      const count = panels[stories[i-1].date].length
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
  const enlarged = await page.locator('.print.current').boundingBox()
  const space = await page.locator('.folio').boundingBox()
  assert.ok(Math.abs(enlarged.height + 12 - space.height) < 1, 'zoom uses the available height')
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
  const viewport = await page.locator('.print.current').boundingBox()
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
    const drawing = page.locator('.print.current')
    const frame = await drawing.screenshot()
    await page.mouse.move(210, 170)
    await page.waitForTimeout(300)
    assert.ok(!frame.equals(await drawing.screenshot()), 'the original drawing moves')
  }
  await page.click('#zoom')
  const paper = page.locator('.print.zoomed')
  await page.waitForFunction(() => !reader.animate)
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
  const frame = await page.locator('.print.current').boundingBox(), sheet = await scan.boundingBox()
  assert.ok(Math.abs(sheet.y + sheet.height - frame.y - frame.height) < 1, 'the last stop reaches the bottom margin')
  await page.click('#ahead')
  await page.waitForSelector('.page.ending:not([inert])')

  // Pull the skyline partway across the screen and cancel. Tapping a
  // neighbor then centers that drawing without entering zoom.
  await page.goto(url + '?comic=8&panel=11')
  await spread(8, 11)
  await page.click('#motion')
  const bed = page.locator('.print[data-index="10"]')
  const start = await bed.boundingBox()
  await page.mouse.move(690,380)
  await page.mouse.down()
  await page.mouse.move(612,380)
  assert.ok(Math.abs((await bed.boundingBox()).x - start.x + 78) < 1)
  assert.ok(await page.isVisible('.passage'), 'the skyline opens during a drag')
  await page.mouse.move(678,380)
  await page.mouse.up()
  const resting = () => page.waitForFunction(() => !reader.animate)
  await resting()
  assert.ok(await page.isHidden('.passage'), 'cancel restores the unbroken skyline')
  assert.deepEqual(await bed.boundingBox(),start)
  await page.click('.print[data-index="11"]')
  await resting()
  await spread(8,12)
  assert.equal(await page.getAttribute('#zoom','aria-pressed'),'false')
  await page.mouse.move(730,380)
  await page.mouse.down()
  await page.mouse.move(552,380,{steps:4})
  await page.mouse.up()
  await resting()
  await spread(8,13)
  // A tap begun on a moving picture must not turn into a zoom if
  // the movement finishes before the finger comes up.
  await page.evaluate(() => reader.drag(-42))
  await page.mouse.move(684,370)
  await page.mouse.down()
  await page.evaluate(() => reader.settle())
  await page.mouse.up()
  assert.equal(await page.getAttribute('#zoom','aria-pressed'),'false')
  await page.setViewportSize({width:375,height:667})
  await page.waitForFunction(() => reader.fits)
  await spread(8,13)
  await page.goto(url + '?compare&layout=guided')
  await spread(8, 13)
  await page.goto(url + '?compare&layout=rows&comic=8&panel=13')
  await spread(8, 13)
  await page.mouse.move(180,320)
  await page.mouse.wheel(160,0)
  await page.waitForFunction(() => reader.position === 14)
  await spread(8,14)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto(url + '?comic=8')
  await page.waitForSelector('.print.current')
  await page.mouse.move(256,320)
  await page.mouse.down()
  await page.mouse.move(120,320,{steps:4})
  await page.mouse.up()
  await resting()
  await spread(8,2)
  // Redirect a long jump through the skyline before it has landed.
  assert.ok(await page.evaluate(() => {
    reader.moveBy(12)
    reader.moveBy(1)
    for (let ms=10;ms<660;ms+=20) {
      reader.animate?.(performance.now()+ms)
      if (!find('.passage').hidden) return false
    }
    reader.settle()
    return reader.position === 15
  }), 'skip intermediate animations when redirecting a jump')

  // Every original panel must be reachable in order. On a phone even
  // the widest picture leaves a visible, tappable edge on both sides.
  for (const [width,height] of [[390,844],[1440,900]]) {
    await page.setViewportSize({width,height})
    const checked = await page.evaluate(async () => {
      setMotion(false)
      let count = 0, animated = 0
      for (let n=1; n<=10; n++) {
        await go(n)
        const prints = [...document.querySelectorAll('.print')]
        const box = i => prints[i].getBoundingClientRect()
        const area = find('.folio').getBoundingClientRect()
        for (let i=0; i<prints.length; i++) {
          if (i) find('#ahead').click()
          const b = box(i)
          const aligned = Math.abs(b.x+b.width/2-innerWidth/2) < 1 && b.top >= area.top && b.bottom <= area.bottom
          const previous = !i || (box(i-1).right <= b.left+1 && box(i-1).right > area.left+24)
          const next = !prints[i+1] || (box(i+1).left >= b.right-1 && box(i+1).left < area.right-24)
          if (!aligned || !previous || !next || !prints[i].contains(ink) || !find('.passage').hidden) {
            throw Error(dreams[n].title+' panel '+(i+1))
          }
          count++
        }
        for (let i=1; i<prints.length; i++) find('#back').click()
        if (!prints[0].contains(ink)) throw Error(dreams[n].title)

        // Scrub each animated pair from either end. The time-independent
        // drawing must fill the middle and disappear on pause.
        const layer = find('.passage')
        const pairs = Object.keys(passages[dreams[n].date])
        animated += pairs.length
        if (n === 1 && !['5','9','10'].every(end => pairs.includes(end))) throw Error('missing flight or fall')
        if (!pairs.length) throw Error(dreams[n].title+' has no animated pair')
        for (const end of pairs) {
          const i = end-2
          find('#marks').children[i].click()
          const gap = box(i+1).left-box(i).right
          const distance = gap+(parseFloat(prints[i].style.width)+parseFloat(prints[i+1].style.width))/2
          for (const dir of [1,-1]) {
            if (dir < 0) find('#ahead').click()
            setMotion(true)
            // A sub-pixel start can be nonzero even when the panel index
            // plus the fraction rounds back to the integer.
            if (dir === 1 && passages[dreams[n].date][end][1] === crossGutter) {
              reader.drag(distance*(.07+.86*(.12+1e-10)))
            }
            reader.drag(dir*distance*.54)
            if (layer.hidden || layer.style.opacity !== '1') throw Error(dreams[n].title+' to '+end)
            if (!reader.scan.src.startsWith('file:')) {
              const ctx = layer.getContext('2d')
              // A pair of separate prints can put its 9px gutter at center.
              const middle = ctx.getImageData(layer.width/2-20,layer.height/2,40,1).data
              if (!middle.some((v,k) => k%4 === 3 && v)) throw Error(dreams[n].title+' blank at '+end)
              // Chrome can switch rasterizers after the first two reads.
              // Compare two visits after that switch, including the legs.
              const sample = fraction => {
                reader.drag(dir*distance*fraction)
                return [.5,.65].flatMap(y => [...ctx.getImageData(0,layer.height*y,layer.width,1).data])
              }
              const earlier = sample(.29)
              const held = sample(.54)
              const label = dreams[n].title+' to '+end
              if (held.every((v,k) => v === earlier[k])) throw Error('frozen '+label)
              sample(.29)
              if (sample(.54).some((v,k) => v !== held[k])) throw Error('unstable paper in '+label)
            }
            setMotion(false)
            if (!layer.hidden || reader.animate) throw Error('pause at '+end)
          }
        }
      }
      return {count,animated}
    })
    assert.deepEqual(checked,{count:120,animated:63})
  }
  assert.deepEqual(errors, [])
  console.log('Passed 10 scans, 120 panels with visible neighbors, animated pairs both ways on desktop and phone, zoom, motion and navigation.')
} finally {
  await browser.close()
}
