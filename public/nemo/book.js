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
const asset = name => window.bookFiles?.[name] || 'nemo/' + name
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
    words: 'BE GOOD AND TRUE! BE BRAVE! AND BY ALL MEANS DON’T WAKE UP!!! YOU MAY PASS.',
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
    <button class="action read">${icon('book')} Enter the comic</button>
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
  if (!date) {
    const wish = document.createElement('button')
    wish.className = 'wish'
    wish.ariaLabel = wish.title = 'Make a wish'
    wish.onclick = () => makeWish(page, wish)
    if (!i) page.querySelector('.moon').append(wish)
    else {
      const lights = document.createElement('div')
      lights.className = 'lights'
      // Flames measured on the illustrated tree, including the star at its tip.
      const flames = [[568,36],[520,69],[617,86],[491,129],[563,143],[655,144],[467,194],[599,220],[672,223]]
      flames.forEach(([x,y], n) => {
        const glow = n ? document.createElement('i') : wish
        glow.style.cssText = `left:${x/701*100}%;top:${y/561*100}%;animation-delay:${-.53*n}s`
        lights.append(glow)
      })
      page.querySelector('.player').append(lights)
    }
  }
  return page
}

// Somnus, from the very first Sunday, comes back for one last ride.
function makeWish(page, button) {
  if (!moving || turning || page.querySelector('.flight')) return
  const box = button.getBoundingClientRect()
  const x = box.left + box.width / 2, y = box.top + box.height / 2
  const horizon = innerHeight * (innerWidth < innerHeight*.9 ? .49 : .14)
  stars.sparkle(x,y)
  const flight = document.createElement('div')
  flight.className = 'flight'
  flight.innerHTML = `<img alt="" src="${asset('somnus.webp')}">` + icon('spark').repeat(18)
  page.append(flight)
  const trail = Array.from(flight.children, (piece, i) => {
    const path = Array.from({length: 31}, (_, j) => {
      const t = j/30
      const px = x - (x + innerWidth*.1)*t
      const py = y + (horizon-y)*Math.sin(t*Math.PI/2) + (i ? Math.cos(i*7)*14 : 0)
      const k = Math.min(1, t*5) * (1 - .5*t) * (i ? Math.abs(Math.sin(i*3+t*9)) : 1)
      return { transform: `translate(${px}px,${py}px) translate(-50%,-50%) scale(${i ? k : -k},${k})` }
    })
    return piece.animate(path, {duration: 2650, delay: 39*i, fill: 'both'}).finished
  })
  Promise.all(trail).then(() => flight.remove())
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
  const curl = moving && !reader.open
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
  if (curl) old.prepend(stars.snapshot())
  next.prepend(sky)
  if (curl) await flip(reverse ? next : old, reverse, pull)
  old.remove()
  next.inert = false
  current = i
  prev.hidden = i === 0
  turn.classList.remove('turning')
  turn.setAttribute('aria-label', i === dreams.length - 1 ? 'Back to cover' : 'Turn the page')
  if (focusAction) next.querySelector('.action').focus({preventScroll: true})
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
const life = find('#life')
const highlights = find('#highlights')
const film = inkTheater(find('#ink'), viewport)
let animated = moving
const view = find('#view')
const back = find('#back')
const forward = find('#forward')
// Each opening keeps adjacent panels together in McCay's original layout.
// The second crop, where present, is for tall, narrow phone screens.
const sequences = {
  somnus: [[0,50.2,100,83.3]],
  mushrooms: [[0,34.9,100,100],[50.5,34.9,100,100]],
  sea: [[0,38,100,79.2],[0,38,66.2,79.2]],
  luna: [[0,33.6,100,82.2]],
  guard: [[0,50,100,99.8],[0,16,100,99.8]],
  dragon: [[0,39.5,100,99.6],[0,17.8,100,99.6]],
  garden: [[0,20.1,100,99.7],[0,20.1,33.8,99.7]],
  walking: [[0,49.8,99.7,99.7],[20.2,49.8,59.7,99.7]],
  icicle: [[0,31.9,99.6,84.6]],
  sleigh: [[0,48.7,99.5,83.5],[0,15.8,99.5,99.9]],
}
let stop = 0, mode = 'scene', zoom = 1
let shownHint = false
function framePanel(entering = false) {
  if (!reader.open || reader.classList.contains('loading')) return
  panel.getAnimations().forEach(animation => animation.cancel())
  const {art, date} = dreams[current]
  const rects = panels[date]
  const [wide, tall = wide] = sequences[art]
  const opening = viewport.clientWidth < viewport.clientHeight * .85 ? tall : wide
  const detail = mode === 'panel'
  const [x, y, right, bottom] = detail ? rects[stop] : mode === 'scene' ? opening : [0,0,100,100]
  const w = (right - x) * printImage.naturalWidth / 100
  const h = (bottom - y) * printImage.naturalHeight / 100
  const pad = innerWidth < 700 ? 8 : 22
  const fit = Math.min((viewport.clientWidth-pad) / w, (viewport.clientHeight-pad) / h)
  // In portrait the bed's long legs can shrink a balloon to a few pixels.
  // Start at the top and let the reader follow the legs down the page.
  if (entering && detail && innerWidth < 600 && innerWidth < innerHeight && w/h < .55) {
    zoom = Math.min(2, (viewport.clientWidth-pad) / w / fit)
  }
  const scale = zoom * Math.min(fit, 1.65)
  const gap = (viewport.clientHeight - h*scale) / 2
  const hint = find('#hint')
  const widePanel = detail && innerWidth < 600 && w/h > 2
  hint.hidden = (detail ? !widePanel : shownHint) || zoom > 1 || gap < 49
  hint.textContent = detail ? 'Turn your phone for bigger letters' : 'Tap a panel to step inside'
  hint.style.bottom = gap / 2 + 'px'
  panel.style.width = w * scale + 'px'
  panel.style.height = h * scale + 'px'
  printImage.style.width = printImage.naturalWidth * scale + 'px'
  printImage.style.left = -x * printImage.naturalWidth * scale / 100 + 'px'
  printImage.style.top = -y * printImage.naturalHeight * scale / 100 + 'px'
  life.hidden = !film || printImage.src.startsWith('file:')
  life.setAttribute('aria-pressed', animated)
  life.title = life.ariaLabel = animated ? 'Show still artwork' : 'Animate artwork'
  if (animated && !life.hidden) {
    film.show(detail ? stop : -1, [x*printImage.naturalWidth/100, y*printImage.naturalHeight/100, w, h], scale)
  } else film?.hide()
  find('#count').hidden = !detail
  const titlePanel = art === 'walking' || art === 'garden' ? 0 : 1
  find('#count').textContent = stop < titlePanel ? 'Opening' : `Panel ${stop+1-titlePanel} of ${rects.length-titlePanel}`
  view.textContent = detail ? 'Full page' : stop ? 'Resume reading' : 'Read from start'
  view.classList.toggle('action', !detail)
  highlights.textContent = mode === 'full' ? '✦ Scene' : 'Full page'
  highlights.hidden = detail
  viewport.classList.toggle('zoomed', w*scale > viewport.clientWidth)
  viewport.classList.toggle('tall', h*scale > viewport.clientHeight)
  if (entering) viewport.scrollTo(0,0)
  back.disabled = detail ? stop === 0 : current === 1
  back.ariaLabel = detail ? 'Previous panel' : 'Previous comic'
  const nextPanel = detail && stop < rects.length - 1
  const destination = current === dreams.length-2 ? 'The end' : detail ? 'Next dream' : 'Next comic'
  forward.ariaLabel = nextPanel ? 'Next panel' : destination
  forward.innerHTML = (nextPanel ? '' : `<span>${destination}</span>`) + icon('arrow')
  find('#zoomOut').disabled = zoom <= 1
  find('#zoomIn').disabled = zoom >= 4
}
function openReader() {
  if (turning) return
  const {title, date} = dreams[current]
  stop = 0
  mode = 'scene'
  zoom = 1
  if (!reader.open) animated = moving
  find('#readerTitle').textContent = title
  find('#readerDate').textContent = dateLabel(date)
  loading()
  printImage.alt = `Little Nemo in Slumberland · ${title} · ${dateLabel(date)}`
  printImage.src = asset('sundays/' + date + '.jpg')
  if (!reader.open) reader.showModal()
  stars.animate(false)
}
function loading() {
  film?.hide()
  reader.classList.add('loading')
  find('#status').textContent = 'Opening the comic…'
}
reader.onclose = () => {
  film?.hide()
  stars.animate(moving)
  if (!turning) pages.querySelector('.action').focus({preventScroll: true})
}
printImage.onload = () => {
  if (!reader.open) return
  const local = printImage.src.startsWith('file:')
  if (!local) film?.mount(printImage, dreams[current].date)
  reader.classList.remove('loading')
  framePanel()
}
printImage.onerror = () => { find('#status').textContent = 'Couldn’t load this comic. Close it and try again.' }
new ResizeObserver(() => framePanel()).observe(viewport)
function movePanel(step) {
  if (reader.classList.contains('loading')) return
  if (mode !== 'panel') {
    if (current + step < 1) return
    if (current + step === dreams.length - 1) {
      reader.close()
      return go(current+step)
    }
    loading()
    return go(current + step).then(() => { if (reader.open) openReader() })
  }
  if (stop + step < 0) return
  if (stop + step >= panels[dreams[current].date].length) {
    reader.close()
    return go(current+1)
  }
  stop += step
  zoom = 1
  framePanel(true)
}
function changeView(next, origin) {
  mode = next
  if (mode === 'panel') shownHint = true
  zoom = 1
  framePanel(true)
  if (!animated) return
  const target = panel.getBoundingClientRect()
  const from = origin
    ? `translate(${origin.left-target.left}px,${origin.top-target.top}px) scale(${origin.width/target.width})`
    : 'scale(.97)'
  panel.animate([{opacity: .55, transform: from}, {opacity: 1, transform: 'none'}], {
    duration: 380, easing: 'cubic-bezier(.2,.74,.25,1)',
  })
}
view.onclick = () => changeView(mode === 'panel' ? 'full' : 'panel')
life.onclick = () => { animated = !animated; framePanel() }
highlights.onclick = () => changeView(mode === 'full' ? 'scene' : 'full')
function magnify(factor) {
  const x = (viewport.scrollLeft + viewport.clientWidth/2) / viewport.scrollWidth
  const y = (viewport.scrollTop + viewport.clientHeight/2) / viewport.scrollHeight
  zoom = Math.min(4, Math.max(1, zoom * factor))
  framePanel()
  viewport.scrollTo(viewport.scrollWidth*x - viewport.clientWidth/2, viewport.scrollHeight*y - viewport.clientHeight/2)
}
find('#zoomIn').onclick = () => magnify(2)
find('#zoomOut').onclick = () => magnify(.5)
back.onclick = () => movePanel(-1)
forward.onclick = () => movePanel(1)

function swipe(surface, onSwipe) {
  let touch
  surface.addEventListener('pointerdown', e => {
    if (e.target.closest('button') && !turn.contains(e.target)) return
    if (!e.isPrimary || e.button !== 0) return
    surface.setPointerCapture(e.pointerId)
    touch = {x:e.clientX, y:e.clientY, corner:turn.contains(e.target)}
    if (surface === viewport && (viewport.classList.contains('zoomed') || (zoom > 1 && e.pointerType === 'mouse'))) {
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
    else if (Math.hypot(dx,dy) > 10) return
    else if (touch.corner) turn.click()
    else if (surface === viewport) openPanelAt(e)
    else stars.sparkle(e.clientX,e.clientY)
    touch = null
  })
}
function openPanelAt(e) {
  if (mode === 'panel') {
    if (!viewport.classList.contains('zoomed')) movePanel(e.clientX < innerWidth * .3 ? -1 : 1)
    return
  }
  if (reader.classList.contains('loading')) return
  const visible = panel.getBoundingClientRect()
  if (e.clientX < visible.left || e.clientX > visible.right || e.clientY < visible.top || e.clientY > visible.bottom) return
  const box = printImage.getBoundingClientRect()
  const x = 100 * (e.clientX - box.left) / box.width
  const y = 100 * (e.clientY - box.top) / box.height
  // The round moon vignette straddles the panels on either side of it.
  const {date, art} = dreams[current]
  const inMoon = art === 'luna' && Math.hypot((x-50)/34, (y-56)/20) <= 1
  const index = inMoon ? 8 : panels[date].findIndex(([l,t,r,b]) => x >= l && x <= r && y >= t && y <= b)
  if (index < 0) return
  stop = index
  const [l,t,r] = panels[date][stop]
  changeView('panel', {
    left: box.left + l * box.width / 100,
    top: box.top + t * box.height / 100,
    width: (r-l) * box.width / 100,
  })
}
swipe(find('#stage'), step => go(step === 1 ? (current + 1) % dreams.length : current - 1))
swipe(viewport, movePanel)
window.addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || contents.open || turning) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    if (reader.open && viewport.classList.contains('zoomed')) return
    e.preventDefault()
    if (reader.open) movePanel(e.key === 'ArrowRight' ? 1 : -1)
    else (e.key === 'ArrowRight' ? turn : prev).click()
  }
})
