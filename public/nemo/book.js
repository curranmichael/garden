const find = (selector) => document.querySelector(selector)
const pages = find('#pages')
const sky = find('#sky')
const contents = find('#index')
const reader = find('#reader')
const turn = find('#turn')
const prev = find('#previous')
const motion = find('#motion')
const sound = find('#audio')
const full = find('#full')
const music = new Audio()
const rustle = new Audio()
const asset = name => 'nemo/' + name
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`

// Excerpts follow the printed balloons, with words rejoined across line breaks.
const dreams = [
  { art: 'bed', title: 'Little Nemo in Slumberland', back: 'palace', moon: true },
  {
    art: 'somnus', date: '1905-10-15', title: 'The Star Race',
    words: 'SLUMBERLAND IS THE MOST WONDERFUL PLACE IN THE SKY. YOU MUSTN’T MISS A SINGLE THING. SEE IT ALL!',
    alt: 'Nemo races across the stars on the back of the pony Somnus.',
  },
  {
    art: 'mushrooms', date: '1905-10-22', title: 'The Mushroom Forest', back: 'grove',
    words: 'JUST TAKE THIS PATH AND FOLLOW IT UNTIL YOU COME TO THE PALACE. DON’T TOUCH ANY OF THE MUSHROOMS FOR THEY ARE SO VERY TENDER',
    alt: 'Nemo reaches for the stalk of an enormous red mushroom.',
  },
  {
    art: 'sea', date: '1905-11-05', title: 'A Bed at Sea', back: 'tide',
    words: 'JUST BE CALM SONNY, I’LL WATCH OVER YOU JUST STEP OFF NOW',
    alt: 'A long green head rises from the waves beside Nemo’s floating bed.',
  },
  {
    art: 'luna', date: '1905-12-03', title: 'The Man in the Moon',
    words: 'YOUR MAJESTY. MAY I TRY TO BRING NEMO HERE? I HAVE A VERY BRILLIANT IDEA.',
    alt: 'Nemo walks along his bed frame toward a doorway in the laughing moon.',
  },
  {
    art: 'guard', date: '1906-03-04', title: 'The Gates of Slumberland', back: 'palace',
    words: 'BE GOOD AND TRUE! BE BRAVE! AND BY ALL MEANS DON’T WAKE UP!! YOU MAY PASS.',
    alt: 'Palace guards ride racing zebras, their standards streaming behind them.',
  },
  {
    art: 'dragon', date: '1906-07-22', title: 'The Dragon Carriage', back: 'palace',
    words: 'HE’S TELLING HIM TO OPEN HIS MOUTH NEMO. LOOK!',
    alt: 'Inside the green dragon’s open mouth sits a plush blue carriage seat.',
  },
  {
    art: 'garden', date: '1906-08-12', title: 'The Umbrella Tree', back: 'grove',
    words: 'THEY ARE GOING TO THE UMBRELLA TREE OVER YONDER',
    alt: 'Nemo and the Princess climb a vine among giant butterflies.',
  },
  {
    art: 'walking', date: '1908-07-26', title: 'The Walking Bed', back: 'roofs', moon: true,
    words: 'A BED LIKES TO GET OUT ONCE IN A WHILE!',
    alt: 'Nemo and Flip cling to a bed striding over the city on long wooden legs.',
  },
  {
    art: 'icicle', date: '1905-12-17', title: 'The Palace of Gold', back: 'palace',
    words: 'THAT’S WHERE OLD SANTA CLAUS LIVES YES SIR!',
    alt: 'Icicle and Nemo stand in the snow looking out at Santa’s golden city.',
  },
  {
    art: 'sleigh', date: '1905-12-24', title: 'Santa’s Sleigh', back: 'roofs', moon: true,
    words: 'BE CAREFUL! JUST SPEAK GENTLY TO THEM AND THEY’LL STAND.',
    alt: 'Nemo takes the reins as Santa’s reindeer soar over the snowy rooftops.',
  },
  { art: 'christmas', title: 'Merry Christmas!', alt: 'Nemo sleeps beside a Christmas tree and a little toy pony.' },
]
const numerals = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const dateLabel = date => new Date(date + 'T12:00:00').toLocaleDateString('en-US', { dateStyle: 'long' })
let current = 0
let turning = false
let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches
let audible = false

function illustration(layer, file, alt = '') {
  return `<div class="layer ${layer}"><img src="${asset(file + '.webp')}" alt="${alt}"></div>`
}

function lettering(i) {
  const {title, words, date} = dreams[i]
  if (!i) return `<div class="copy">
      <h1><img src="${asset('title.webp')}" alt="${title}"></h1>
      <p class="byline"><i>by</i> Winsor McCay</p>
    </div>
    <button class="action begin">Begin the story ${icon('arrow')}</button>`
  if (!date) return `<div class="copy">
    <p class="number">${icon('spark')} The End ${icon('spark')}</p>
    <h2>${title}</h2>
    <button class="action">Dream again ${icon('arrow')}</button>
  </div>`
  return `<div class="copy">
    <p class="number">${icon('spark')} Dream ${numerals[i]} ${icon('spark')}</p>
    <h2>${title}</h2>
    <blockquote>“${words}”</blockquote>
    <button class="action read">${icon('book')} Read the comic</button>
    <p class="date">${dateLabel(date)}</p>
  </div>`
}

function makePage(i) {
  const {art, back, moon, alt, date} = dreams[i]
  const page = document.createElement('article')
  page.className = 'page ' + art
  const clouds = !['tide','grove','roofs'].includes(back)
  page.innerHTML = `
    <div class="scene">
      ${moon ? illustration('moon', 'moon') : ''}
      ${back ? illustration('far', back) : ''}
      ${illustration('player', art, alt)}
      ${clouds ? illustration('near', 'clouds') + illustration('bank', 'clouds') : ''}
    </div>
    ${lettering(i)}`
  page.querySelector('button').onclick = date ? openReader : () => go(i ? 0 : 1)
  return page
}

// Reflect the departing sheet across x + y = width + height − fold.
// CSS clips both faces on that same moving diagonal.
function flip(front, reverse, pull) {
  const wrapper = document.createElement('div')
  wrapper.className = 'sheet'
  const paper = document.createElement('div')
  paper.className = 'fold'
  pages.append(wrapper)
  wrapper.append(front, paper)
  const distance = innerWidth + innerHeight
  const finish = reverse ? 0 : distance
  let from = reverse ? distance : 0
  let start
  return new Promise(resolve => {
    function step(now) {
      const held = pull && !pull.released
      if (held) from = Math.min(distance, pull.distance)
      if (held || !start) start = now
      const t = Math.min(1, (now - start) / (pull ? 580 : 850))
      const fold = from + (finish - from) * t * t * (3 - 2 * t)
      const edge = 'calc(100% - ' + fold + 'px)'
      front.style.clipPath = `polygon(0 0,100% 0,100% ${edge},${edge} 100%,0 100%)`
      paper.style.clipPath = `polygon(100% ${edge},100% 100%,${edge} 100%)`
      paper.style.transform = `translate(${-fold}px,${-fold}px) matrix(0,-1,-1,0,0,0)`
      paper.style.setProperty('--fold', fold / Math.SQRT2 + 'px')
      if (t < 1) requestAnimationFrame(step)
      else {
        front.style.clipPath = ''
        wrapper.replaceWith(front)
        resolve()
      }
    }
    requestAnimationFrame(step)
  })
}

async function go(i, pull) {
  if (turning || i < 0 || i >= dreams.length || i === current) return
  turning = true
  const old = pages.firstElementChild
  const next = makePage(i)
  const reverse = i < current && !(current === dreams.length - 1 && !i)
  const images = Array.from(next.querySelectorAll('img'), img => img.decode())
  await Promise.allSettled(images)
  const focusAction = old.contains(document.activeElement) || (!i && document.activeElement === prev)
  old.inert = next.inert = true
  turn.classList.add('turning')
  if (audible) { rustle.currentTime = 0; rustle.play().catch(() => {}) }
  pages.append(next)
  if (moving) old.prepend(stars.snapshot())
  next.prepend(sky)
  if (moving) await flip(reverse ? next : old, reverse, pull)
  old.remove()
  next.inert = false
  current = i
  prev.hidden = i === 0
  turn.classList.remove('turning')
  turn.setAttribute('aria-label', i === dreams.length - 1 ? 'Back to cover' : 'Turn the page')
  if (focusAction) next.querySelector('button').focus({preventScroll: true})
  turning = false
  preload()
}

function preload() {
  const next = dreams[(current + 1) % dreams.length]
  for (const file of [next.art, next.back]) {
    if (file) new Image().src = asset(file + '.webp')
  }
}

pages.append(makePage(0))
pages.firstChild.prepend(sky)
window.addEventListener('load', preload)
turn.onclick = () => go((current + 1) % dreams.length)
prev.onclick = () => go(current - 1)
const nav = contents.querySelector('nav')
for (const [i, dream] of dreams.entries()) {
  if (!dream.date) continue
  const button = document.createElement('button')
  button.innerHTML = `<span>${numerals[i]}</span>${dream.title}`
  button.onclick = () => { contents.close(); go(i) }
  nav.append(button)
}
find('#contents').onclick = () => {
  Array.from(nav.children).forEach((button, index) => {
    button.setAttribute('aria-current', current === index + 1 ? 'page' : 'false')
  })
  contents.showModal()
}
find('#cover').onclick = () => { contents.close(); go(0) }
find('#credits').onclick = () => find('#about').showModal()
for (const modal of document.querySelectorAll('dialog')) {
  modal.querySelector('.close').onclick = () => modal.close()
  modal.onclick = e => {
    if (e.target !== modal) return
    const box = modal.getBoundingClientRect()
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) modal.close()
  }
}
full.hidden = !document.fullscreenEnabled
full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => full.setAttribute('aria-pressed', String(!!document.fullscreenElement))

music.loop = true
music.volume = .38
rustle.volume = .76
function playMusic() {
  if (!audible || document.hidden) {
    rustle.pause()
    music.pause()
    return
  }
  music.play().catch(() => { audible = false; sound.setAttribute('aria-pressed', 'false') })
}
sound.onclick = () => {
  if (!music.src) { music.src = asset('dream.m4a'); rustle.src = asset('turn.m4a') }
  audible = !audible
  sound.setAttribute('aria-pressed', audible)
  playMusic()
}
document.addEventListener('visibilitychange', playMusic)

const stars = starlight(sky, pages)
function setMotion(enabled) {
  moving = enabled
  motion.setAttribute('aria-pressed', moving)
  motion.textContent = moving ? 'Motion on' : 'Motion off'
  document.body.classList.toggle('still', !moving)
  stars.animate(moving)
}
setMotion(moving)
motion.onclick = () => setMotion(!moving)

// Move the same high-resolution page behind a window for each reading stop.
const printImage = find('#print')
const viewport = find('#viewport')
const panel = find('#panel')
const view = find('#view')
const back = find('#back')
const forward = find('#forward')
let stop = 0, whole = false, zoom = 1
function framePanel() {
  if (!reader.open || reader.classList.contains('loading')) return
  const rects = panels[dreams[current].date]
  const [x, y, right, bottom] = whole ? [0,0,100,100] : rects[stop]
  const w = (right - x) * printImage.naturalWidth / 100
  const h = (bottom - y) * printImage.naturalHeight / 100
  const fit = Math.min(viewport.clientWidth / w, viewport.clientHeight / h)
  const scale = zoom * Math.min(fit, 1.65)
  panel.style.width = w * scale + 'px'
  panel.style.height = h * scale + 'px'
  printImage.style.width = printImage.naturalWidth * scale + 'px'
  printImage.style.left = -x * printImage.naturalWidth * scale / 100 + 'px'
  printImage.style.top = -y * printImage.naturalHeight * scale / 100 + 'px'
  viewport.scrollTo(0, 0)
  find('#count').hidden = whole
  find('#count').textContent = `Panel ${stop+1} of ${rects.length}`
  view.textContent = whole ? 'Read panel by panel' : 'Full page'
  view.classList.toggle('action', whole)
  viewport.classList.toggle('zoomed', zoom > 1)
  back.disabled = stop === 0
  back.hidden = forward.hidden = whole
  forward.setAttribute('aria-label', stop === rects.length-1 ? 'Finish comic' : 'Next panel')
  forward.innerHTML = icon(stop === rects.length-1 ? 'close' : 'arrow')
  find('#zoomOut').disabled = zoom <= 1
  find('#zoomIn').disabled = zoom >= 4
}
function openReader() {
  if (turning) return
  const {title, date} = dreams[current]
  stop = 0
  whole = true
  zoom = 1
  find('#readerTitle').textContent = dateLabel(date)
  reader.classList.add('loading')
  find('#status').textContent = 'Opening the comic…'
  printImage.alt = `Little Nemo in Slumberland · ${title} · ${dateLabel(date)}`
  printImage.src = asset('sundays/' + date + '.jpg')
  reader.showModal()
  stars.animate(false)
}
reader.onclose = () => stars.animate(moving)
printImage.onload = () => {
  reader.classList.remove('loading')
  framePanel()
}
printImage.onerror = () => { find('#status').textContent = 'Couldn’t load this comic. Close it and try again.' }
new ResizeObserver(framePanel).observe(viewport)
function movePanel(step) {
  if (reader.classList.contains('loading')) return
  if (whole) {
    if (step > 0) view.click()
    return
  }
  if (stop + step < 0) return
  if (stop + step >= panels[dreams[current].date].length) return reader.close()
  stop += step
  zoom = 1
  framePanel()
}
view.onclick = () => { whole = !whole; zoom = 1; framePanel() }
find('#zoomIn').onclick = () => { zoom *= 2; framePanel() }
find('#zoomOut').onclick = () => { zoom /= 2; framePanel() }
back.onclick = () => movePanel(-1)
forward.onclick = () => movePanel(1)

function swipe(surface, onSwipe) {
  let touch
  surface.addEventListener('pointerdown', e => {
    if (e.target.closest('button') && !turn.contains(e.target)) return
    if (!e.isPrimary || e.button !== 0) return
    surface.setPointerCapture(e.pointerId)
    touch = {x:e.clientX, y:e.clientY, corner:turn.contains(e.target)}
    if (surface === viewport && zoom > 1) {
      touch.scroll = [viewport.scrollLeft, viewport.scrollTop]
    }
  })
  surface.addEventListener('pointermove', e => {
    if (touch?.scroll && e.pointerType === 'mouse') {
      viewport.scrollTo(touch.scroll[0] + touch.x - e.clientX, touch.scroll[1] + touch.y - e.clientY)
    }
    if (!touch?.corner || !moving) return
    const drag = Math.max(0, touch.x - e.clientX, touch.y - e.clientY)
    touch.distance = turn.offsetWidth + drag
    if (!touch.pulling && drag > 8) {
      touch.pulling = true
      go((current + 1) % dreams.length, touch)
    }
  })
  surface.addEventListener('lostpointercapture', () => {
    if (touch) touch.released = true
    touch = null
  })
  surface.addEventListener('pointerup', e => {
    if (!touch) return
    touch.released = true
    if (touch.pulling) return
    const dx = e.clientX - touch.x, dy = e.clientY - touch.y
    if (touch.scroll && Math.hypot(dx,dy) > 6) return
    if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) onSwipe(dx < 0 ? 1 : -1)
    else if (touch.corner) turn.click()
    else if (surface === viewport) openPanelAt(e)
    else stars.sparkle(e.clientX,e.clientY)
    touch = null
  })
}
function openPanelAt(e) {
  if (!whole) {
    if (zoom === 1) movePanel(e.clientX < innerWidth * .3 ? -1 : 1)
    return
  }
  const box = panel.getBoundingClientRect()
  const x = 100 * (e.clientX - box.left) / box.width
  const y = 100 * (e.clientY - box.top) / box.height
  // The round moon vignette straddles the panels on either side of it.
  const {date, art} = dreams[current]
  const inMoon = art === 'luna' && Math.hypot((x-50)/34, (y-56)/20) <= 1
  const index = inMoon ? 8 : panels[date].findIndex(([l,t,r,b]) => x >= l && x <= r && y >= t && y <= b)
  if (index >= 0) { stop = index; view.click() }
}
swipe(find('#stage'), step => go(step === 1 ? (current + 1) % dreams.length : current - 1))
swipe(viewport, movePanel)
window.addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || contents.open || turning) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    if (reader.open && zoom > 1) return
    e.preventDefault()
    if (reader.open) movePanel(e.key === 'ArrowRight' ? 1 : -1)
    else (e.key === 'ArrowRight' ? turn : prev).click()
  }
})
