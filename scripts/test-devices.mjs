// Reads the book on separate devices at once and checks that their highlights
// and notes persist, survive being offline, and merge. Each device is its own
// Chrome profile, reaching the sync server through a link the test can cut.
//
//   node scripts/test-devices.mjs
//       starts a sync server of its own and a new document
//   SYNC_KEY=… node scripts/test-devices.mjs --server wss://… --document automerge:…
//       uses a running server and the document it serves; edits stay in it
import { spawn } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import http from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { generateAutomergeUrl } from '@automerge/automerge-repo'
import { chromium } from 'playwright-core'
import WebSocket, { WebSocketServer } from 'ws'
import { plainMarks } from '../reader/document.mjs'
import { fetchDocument, seed } from './seed-annotations.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const BOOK = '592b56ff4da8.html'
const { values: args } = parseArgs({ options: { server: { type: 'string' }, document: { type: 'string' }, headed: { type: 'boolean' } } })
const scratch = await mkdtemp(join(tmpdir(), 'annotations-'))
const closing = []
// What the pages complained of, shown if a check fails.
const trouble = []
let failed = 0

function check(name, ok, detail = '') {
  if (!ok) failed++
  console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${ok || !detail ? '' : '\n        ' + detail}`)
}
const listening = server => new Promise(resolve => server.listen(0, () => resolve(server.address().port)))
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

// The server and document under test.
let { server, document } = args
let key = process.env.SYNC_KEY
if (!server) {
  document = generateAutomergeUrl()
  key = randomBytes(32).toString('base64url')
  const probe = http.createServer()
  const port = await listening(probe)
  await new Promise(resolve => probe.close(resolve))
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: root + 'sync-server',
    env: { ...process.env, PORT: port, DATA_DIR: join(scratch, 'server'), SYNC_KEY: key, DOCUMENT: document },
    stdio: 'ignore',
  })
  closing.push(() => child.kill())
  server = `ws://localhost:${port}`
  for (let tries = 0; tries < 50; tries++) {
    if (await fetch(`http://localhost:${port}/health`).then(r => r.ok, () => false)) break
    await sleep(100)
  }
}
if (!key || !document) throw new Error('A running server needs SYNC_KEY and --document')
const seeded = await seed({ document, server, key, reader: 'Curran' })
const seedCount = Object.keys(plainMarks(seeded.doc)).length
console.log(`\n${server}  ${document}  ${seeded.created ? 'seeded with' : 'holds'} ${seedCount} marks\n`)

/** A device's line to the server, which can be cut and restored. */
async function line() {
  let up = true
  const open = new Set()
  const proxy = new WebSocketServer({ port: 0, verifyClient: (_info, done) => done(up, 503) })
  await new Promise(resolve => proxy.on('listening', resolve))
  proxy.on('connection', (near, request) => {
    const far = new WebSocket(server + request.url)
    const waiting = []
    const cut = () => {
      open.delete(cut)
      near.terminate()
      far.terminate()
    }
    open.add(cut)
    near.on('message', (data, binary) => far.readyState === 1 ? far.send(data, { binary }) : waiting.push([data, binary]))
    far.on('open', () => waiting.splice(0).forEach(([data, binary]) => far.send(data, { binary })))
    far.on('message', (data, binary) => near.send(data, { binary }))
    // Pass on the server's reason for closing, such as a refused key.
    far.on('close', (code, reason) => code >= 4000 ? near.close(code, reason) : cut())
    near.on('close', cut)
    near.on('error', cut)
    far.on('error', cut)
  })
  closing.push(() => proxy.close())
  return {
    url: `ws://localhost:${proxy.address().port}`,
    cut() {
      up = false
      for (const end of [...open]) end()
    },
    restore() { up = true },
  }
}

// The book, served to each device with its own line in place of the real server.
const lines = new Map()
const requests = []
const site = http.createServer(async (request, response) => {
  const [, name, file] = new URL(request.url, 'http://localhost').pathname.split('/')
  requests.push(`${name}/${file}`)
  const types = { html: 'text/html; charset=utf-8', js: 'text/javascript', wasm: 'application/wasm' }
  const type = types[file?.split('.').pop()]
  if (!lines.has(name) || !type) return response.writeHead(404).end()
  let body = await readFile(root + 'public/read/' + file)
  if (file === BOOK) {
    body = body.toString()
      .replace(/document: 'automerge:[^']*'/, `document: '${document}'`)
      .replace(/server: 'wss?:[^']*'/, `server: '${lines.get(name).url}'`)
  }
  response.writeHead(200, { 'Content-Type': type }).end(body)
})
const sitePort = await listening(site)
closing.push(() => site.close())

/** One reader's device: a browser profile that keeps its storage between launches. */
async function device(name, { invitation = `#key=${key}&name=${name}`, connected = true } = {}) {
  lines.set(name, await line())
  if (!connected) lines.get(name).cut()
  const profile = join(scratch, name)
  const address = `http://localhost:${sitePort}/${name}/${BOOK}`
  const self = {
    name,
    line: lines.get(name),
    async launch(fragment = '') {
      self.context = await chromium.launchPersistentContext(profile, {
        channel: 'chrome',
        headless: !args.headed,
        viewport: { width: 1280, height: 900 },
        acceptDownloads: true,
      })
      self.page = self.context.pages()[0] ?? await self.context.newPage()
      self.page.on('pageerror', error => trouble.push(`${name}: ${error.message}`))
      self.page.on('console', message => ['error', 'warning'].includes(message.type()) && trouble.push(`${name}: ${message.text()}`))
      self.page.on('response', response => response.status() >= 400 && trouble.push(`${name}: ${response.status()} ${response.url()}`))
      await self.page.goto(address + fragment)
      await self.page.waitForFunction(() => typeof marks !== 'undefined' && marks.size > 0)
      return self
    },
    /** Quits the browser a moment after the last edit, as fast as a reader could. */
    async quit() {
      await sleep(250)
      await self.context.close()
    },
    /** Another tab on the same device. */
    async tab() {
      const page = await self.context.newPage()
      await page.goto(address)
      return page
    },
  }
  closing.push(() => self.context?.close().catch(() => {}))
  return self.launch(invitation)
}

// What a page holds, read from the reader's own state.
const view = page => page.evaluate(() => ({
  shared: !!shared,
  status: syncStatus,
  hint: document.querySelector('#save-hint').textContent,
  marks: Object.fromEntries([...marks].map(([id, mark]) => [id, markData(mark)])),
}))
const marksOf = async page => (await view(page)).marks
const canonical = marks => JSON.stringify(Object.keys(marks).sort().map(id => [id, marks[id]]))
const joined = page => page.waitForFunction(() => !!shared, null, { timeout: 30000 })
const until = (page, test, arg, timeout = 30000) => page.waitForFunction(test, arg, { timeout }).then(() => true, () => false)
const has = (page, id) => until(page, id => marks.has(id), id)
const lacks = (page, id) => until(page, id => !marks.has(id), id)

/** Select a passage and choose an ink, as a reader would. Returns the mark's id. */
async function highlight(page, [number, from, to], ink) {
  await page.evaluate(([number, from, to]) => {
    const range = document.createRange()
    range.setStart(...locate([number, from]))
    range.setEnd(...locate([number, to]))
    pages[number - 1].scrollIntoView()
    scrollBy(0, range.getBoundingClientRect().top - innerHeight / 2)
    getSelection().removeAllRanges()
    getSelection().addRange(range)
  }, [number, from, to])
  await page.locator('#selection:popover-open').waitFor()
  await page.click(`#palette [data-ink="${ink}"]`)
  return page.evaluate(([number, from]) => [...marks.values()].find(m => m.start[0] === number && m.start[1] === from)?.key, [number, from])
}

/** Click a mark in the page to open its tools. */
async function openMark(page, id) {
  await page.keyboard.press('Escape')
  const spot = await page.evaluate(async id => {
    const frame = () => new Promise(requestAnimationFrame)
    const mark = marks.get(id)
    getSelection().removeAllRanges()
    // Far pages are laid out as they come into view, so settle on the mark in steps.
    pages[mark.start[0] - 1].scrollIntoView()
    for (let turn = 0; turn < 5; turn++) {
      await frame()
      scrollBy(0, mark.range.getBoundingClientRect().top - innerHeight / 2)
    }
    await frame()
    const rect = [...mark.range.getClientRects()].find(r => r.width > 4)
    return { x: rect.left + Math.min(rect.width / 2, 12), y: rect.top + rect.height / 2 }
  }, id)
  await page.mouse.click(spot.x, spot.y)
  await page.locator('#selection:popover-open').waitFor({ timeout: 5000 }).catch(async error => {
    const seen = await page.evaluate(([id, spot]) => {
      const mark = marks.get(id)
      const under = document.elementFromPoint(spot.x, spot.y)
      return JSON.stringify({
        spot, start: mark.start, end: mark.end, ink: mark.ink, quote: mark.quote.slice(0, 20).length,
        rects: [...mark.range.getClientRects()].slice(0, 3).map(r => [r.left | 0, r.top | 0, r.width | 0, r.height | 0]),
        under: under && under.tagName + '#' + under.id + ' in ' + under.closest('section')?.id,
        collapsed: getSelection().isCollapsed, active: !!active, dialog: !!document.querySelector('dialog[open]'),
        scrollY, innerHeight, popovers: [...document.querySelectorAll(':popover-open')].map(e => e.id),
      })
    }, [id, spot])
    throw new Error(error.message.split('\n')[0] + ' ' + seen)
  })
}

/** Type into a mark's note at its start or end. */
async function writeNote(page, id, text, at = 'end') {
  await openMark(page, id)
  if (await page.locator('#editor').isHidden()) await page.click('#add-note')
  await page.locator('#comment').evaluate((area, at) => {
    const caret = at === 'end' ? area.value.length : 0
    area.focus()
    area.setSelectionRange(caret, caret)
  }, at)
  await page.keyboard.type(text)
  await page.click('#save')
}

async function recolor(page, id, ink) {
  await openMark(page, id)
  await page.click(`#palette [data-ink="${ink}"]`)
  await page.keyboard.press('Escape')
}

async function remove(page, id) {
  await openMark(page, id)
  await page.click('#remove')
}

/** Both pages hold the same marks. */
async function agree(a, b, timeout = 30000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const [left, right] = [canonical(await marksOf(a)), canonical(await marksOf(b))]
    if (left === right) return true
    if (Date.now() > deadline) return false
    await sleep(250)
  }
}

try {
  console.log('Joining')
  const ada = await device('Ada')
  const ben = await device('Ben')
  await Promise.all([joined(ada.page), joined(ben.page)])
  let a = await view(ada.page)
  check('a device with the key opens the shared document', a.shared && Object.keys(a.marks).length === seedCount, `${Object.keys(a.marks).length} of ${seedCount} marks`)
  check('the key leaves the address bar', !ada.page.url().includes('#'))
  check('the seeded marks are Curran’s', Object.values(a.marks).every(mark => mark.by === 'Curran'))
  check('the notes panel says edits sync', (await until(ada.page, () => syncStatus === 'online')) && /sync across devices/.test((await view(ada.page)).hint))
  // The seeded marks in reading order, leaving out any over a link: a click there follows the link.
  const linked = await ada.page.evaluate(() => [...marks.values()]
    .filter(mark => mark.range.cloneContents().querySelector('a') || mark.range.commonAncestorContainer.parentElement.closest('a'))
    .map(mark => mark.key))
  const seeds = Object.entries(a.marks).filter(([id]) => !linked.includes(id))
    .sort(([, x], [, y]) => x.start[0] - y.start[0] || x.start[1] - y.start[1]).map(([id]) => id)

  console.log('\nSyncing')
  const first = await highlight(ada.page, [100, 120, 190], 'sage')
  check('a highlight made on one device reaches the other', await has(ben.page, first))
  check('with its reader’s name', (await marksOf(ben.page))[first]?.by === 'Ada')
  await writeNote(ada.page, first, 'shared note')
  check('and its note', await until(ben.page, id => marks.get(id)?.note === 'shared note', first))
  const labelled = await ben.page.evaluate(id => label(marks.get(id)), first)
  check('another reader’s mark is labelled with their name', /Page 100\s+·\s+Ada/.test(labelled), labelled)

  console.log('\nPersisting')
  await ada.quit()
  ada.line.cut()
  await ada.launch()
  await joined(ada.page)
  a = await view(ada.page)
  check('a restarted device has its marks without the server', a.marks[first]?.note === 'shared note' && Object.keys(a.marks).length === seedCount + 1, `${Object.keys(a.marks).length} marks, note ${JSON.stringify(a.marks[first]?.note)}`)
  check('and says it is offline', a.status === 'offline' && /^Offline/.test(a.hint), a.hint)

  console.log('\nEditing apart')
  const offline = await highlight(ada.page, [110, 200, 260], 'line-red')
  await writeNote(ada.page, offline, 'written offline')
  await writeNote(ada.page, first, ' from Ada', 'end')
  await recolor(ada.page, seeds[0], 'blue')
  await remove(ada.page, seeds[2])
  const online = await highlight(ben.page, [120, 300, 380], 'rose')
  await writeNote(ben.page, first, 'Ben says: ', 'start')
  await remove(ben.page, seeds[1])
  await writeNote(ben.page, seeds[0], 'a note on a mark recolored elsewhere')
  await sleep(1500)
  const [apartA, apartB] = [await marksOf(ada.page), await marksOf(ben.page)]
  check('edits made offline stay on the device', !!apartA[offline] && !apartB[offline] && !apartA[online] && !!apartB[online])

  console.log('\nReconnecting')
  ada.line.restore()
  check('the devices agree after reconnecting', await agree(ada.page, ben.page))
  const merged = await marksOf(ben.page)
  check('marks made apart are all kept', merged[offline]?.note === 'written offline' && merged[offline]?.ink === 'line-red' && !!merged[online])
  check('two edits to one note merge', merged[first]?.note === 'Ben says: shared note from Ada', JSON.stringify(merged[first]?.note))
  check('an ink and a note changed apart both hold', merged[seeds[0]]?.ink === 'blue' && merged[seeds[0]]?.note === 'a note on a mark recolored elsewhere')
  check('deletions made apart both hold', !merged[seeds[1]] && !merged[seeds[2]])
  check('nothing else was lost', Object.keys(merged).length === seedCount + 3 - 2, `${Object.keys(merged).length} marks`)
  const served = plainMarks(await fetchDocument({ document, server, key }))
  check('the server holds the same document', canonical(served) === canonical(merged))

  console.log('\nRestarting offline')
  ada.line.cut()
  await sleep(300)
  const unsent = await highlight(ada.page, [130, 150, 210], 'blue')
  await ada.quit()
  await ada.launch()
  await joined(ada.page)
  check('an unsynced edit survives a restart', !!(await marksOf(ada.page))[unsent] && !(await marksOf(ben.page))[unsent])
  ada.line.restore()
  check('and syncs once back online', await has(ben.page, unsent) && await agree(ada.page, ben.page))

  console.log('\nTabs')
  ada.line.cut()
  const second = await ada.tab()
  await joined(second)
  const tabbed = await highlight(ada.page, [140, 100, 160], 'sage')
  check('tabs on one device share edits without the server', await has(second, tabbed))
  await second.close()
  ada.line.restore()
  await has(ben.page, tabbed)

  console.log('\nJoining late')
  const cy = await device('Cy', { connected: false })
  await sleep(2500)
  let c = await view(cy.page)
  check('a device that cannot reach the server shows the book’s own marks', !c.shared && Object.keys(c.marks).length === seedCount)
  const early = await highlight(cy.page, [150, 100, 170], 'rose')
  await writeNote(cy.page, early, 'made before joining')
  await remove(cy.page, await cy.page.evaluate(() => [...marks.keys()][5]))
  cy.line.restore()
  await joined(cy.page)
  check('it joins when the server appears', await agree(cy.page, ben.page))
  c = await view(cy.page)
  const carried = Object.values(c.marks).find(mark => mark.note === 'made before joining')
  check('and brings the marks it made alone', carried?.by === 'Cy' && carried?.ink === 'rose')
  check('without removing anything from the others', Object.keys(c.marks).length === seedCount + 3 - 2 + 3, `${Object.keys(c.marks).length} marks`)
  check('and keeps nothing behind in its own storage', await until(cy.page, () => savedHere().length === 0))

  console.log('\nAccess')
  const eve = await device('Eve', { invitation: '#key=' + 'x'.repeat(43) + '&name=Eve' })
  await sleep(4000)
  const e = await view(eve.page)
  check('a device with the wrong key sees only the book’s own marks', !e.shared && Object.keys(e.marks).length === seedCount)
  const guest = await device('Guest', { invitation: '' })
  await sleep(1500)
  check('a device without a key never loads the sync code', !requests.includes('Guest/annotations.js') && !(await view(guest.page)).shared)
  const refused = await new Promise(resolve => {
    const socket = new WebSocket(server + '?key=nope')
    socket.on('close', code => resolve(code))
    socket.on('error', () => resolve('error'))
  })
  check('the server turns away a socket without the key', refused === 4401, String(refused))
  const other = await fetchDocument({ document: generateAutomergeUrl(), server, key })
  check('and serves no other document', other === undefined)

  console.log('\nExporting')
  await ben.page.click('#notebook')
  const [download] = await Promise.all([ben.page.waitForEvent('download'), ben.page.click('#save-book')])
  const saved = await readFile(await download.path(), 'utf8')
  const exported = JSON.parse(saved.match(/<script id="book-marks" type="application\/json">(.*?)<\/script>/s)[1]).marks
  const current = Object.values(await marksOf(ben.page))
  check('the annotated book saves with every mark', exported.length === current.length && exported.some(mark => mark.note === 'Ben says: shared note from Ada'), `${exported.length} of ${current.length}`)
  check('and without the key', !saved.includes(key))
} catch (error) {
  failed++
  console.error('\n' + (error.stack || error))
} finally {
  for (const close of closing.reverse()) await Promise.resolve(close()).catch(() => {})
  await rm(scratch, { recursive: true, force: true }).catch(() => {})
}
if (failed && trouble.length) console.log('\nFrom the pages:\n  ' + [...new Set(trouble.map(line => line.replace(/key=[^&\s']+/g, 'key=…')))].slice(0, 20).join('\n  '))
console.log(failed ? `\n${failed} failed` : '\nAll passed')
process.exit(failed ? 1 : 0)
