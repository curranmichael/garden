const find = (selector) => document.querySelector(selector)
const pages = find('#pages')
const sky = find('#sky')
const about = find('#about')
const stage = find('#stage')
const zoom = find('#zoom')
const ink = find('#ink')
const film = inkTheater(ink, stage)
const turn = find('#turn')
const prev = find('#previous')
const motion = find('#motion')
const full = find('#full')
const asset = name => window.bookFiles?.[name] || 'nemo/' + name
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`

// Excerpts follow the printed balloons, with words rejoined across line breaks.
const dreams = [
  { art: 'bed', title: 'Little Nemo in Slumberland', back: 'palace', moon: true },
  {
    art: 'somnus', date: '1905-10-15', title: 'The Star Race',
    words: 'slumberland is the most wonderful place in the sky. you mustn’t miss a single thing. see it all!',
    alt: 'Nemo races across the stars on the back of the pony Somnus.',
  },
  {
    art: 'mushrooms', date: '1905-10-22', title: 'The Mushroom Forest', back: 'grove',
    words: 'just take this path and follow it until you come to the palace. don’t touch any of the mushrooms for they are so very tender',
    alt: 'Nemo reaches for the stalk of an enormous red mushroom.',
  },
  {
    art: 'sea', date: '1905-11-05', title: 'A Bed at Sea', back: 'tide',
    words: 'just be calm sonny, i’ll watch over you just step off now',
    alt: 'A long green head rises from the waves beside Nemo’s floating bed.',
  },
  {
    art: 'luna', date: '1905-12-03', title: 'The Man in the Moon',
    words: 'your majesty. may i try to bring nemo here? i have a very brilliant idea.',
    alt: 'Nemo walks along his bed frame toward a doorway in the laughing moon.',
  },
  {
    art: 'guard', date: '1906-03-04', title: 'The Gates of Slumberland', back: 'palace',
    words: 'be good and true! be brave! and by all means don’t wake up!!! you may pass.',
    alt: 'Palace guards ride racing zebras, their standards streaming behind them.',
  },
  {
    art: 'dragon', date: '1906-07-22', title: 'The Dragon Carriage', back: 'palace',
    words: 'he’s telling him to open his mouth nemo. look!',
    alt: 'Inside the green dragon’s open mouth sits a plush blue carriage seat.',
  },
  {
    art: 'garden', date: '1906-08-12', title: 'The Umbrella Tree', back: 'grove',
    words: 'they are going to the umbrella tree over yonder',
    alt: 'Nemo and the Princess climb a vine among giant butterflies.',
  },
  {
    art: 'walking', date: '1908-07-26', title: 'The Walking Bed', back: 'roofs', moon: true,
    words: 'a bed likes to get out once in a while!',
    alt: 'Nemo and Flip cling to a bed striding over the city on long wooden legs.',
  },
  {
    art: 'icicle', date: '1905-12-17', title: 'The Palace of Gold', back: 'palace',
    words: 'that’s where old santa claus lives yes sir!',
    alt: 'Icicle and Nemo stand in the snow looking out at Santa’s golden city.',
  },
  {
    art: 'sleigh', date: '1905-12-24', title: 'Santa’s Sleigh', back: 'roofs', moon: true,
    words: 'be careful! just speak gently to them and they’ll stand.',
    alt: 'Nemo takes the reins as Santa’s reindeer soar over the snowy rooftops.',
  },
  { art: 'christmas', title: 'Merry Christmas!', alt: 'Nemo sleeps beside a Christmas tree and a little toy pony.' },
]
const numerals = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const dateLabel = date => new Date(date + 'T12:00:00').toLocaleDateString('en-US', { dateStyle: 'long' })
let current = 0
let turning = false
let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches

function illustration(layer, file, alt = '') {
  return `<div class="layer ${layer}"><img src="${asset(file + '.webp')}" alt="${alt}"></div>`
}

function lettering(i) {
  const {title, words, date} = dreams[i]
  if (!i) return `<div class="copy">
      <h1><img src="${asset('title.webp')}" alt="${title}"></h1>
      <p class="byline"><i>by</i> Winsor McCay</p>
    </div>
    <div class="directory">
      <p class="number">${icon('spark')} Contents ${icon('spark')}</p>
      <nav aria-label="Table of contents"></nav>
    </div>
    <button class="action begin">Begin the story ${icon('arrow')}</button>`
  if (!date) return `<div class="copy">
    <p class="number">${icon('spark')} The End ${icon('spark')}</p>
    <h2>${title}</h2>
    <button class="action">Dream again ${icon('arrow')}</button>
  </div>`
  return `<div class="copy">
    <blockquote>“${words}”</blockquote>
    <p class="date">${icon('spark')} ${dateLabel(date)} ${icon('spark')}</p>
  </div>
  <div class="folio">
    <div class="print">
      <div class="picture">
        <img class="scan" src="${asset('sundays/' + date + '.jpg')}" alt="${title} · ${dateLabel(date)}" draggable="false">
      </div>
    </div>
  </div>`
}

function makePage(i) {
  const {art, back, moon, alt, date} = dreams[i]
  const page = document.createElement('article')
  page.className = 'page ' + art + (date ? ' comic' : '')
  const clouds = !['tide','grove','roofs'].includes(back)
  page.innerHTML = `
    <div class="scene">
      ${moon ? illustration('moon', 'moon') : ''}
      ${back ? illustration('far', back) : ''}
      ${illustration('player', art, alt)}
      ${clouds ? illustration('near', 'clouds') + illustration('bank', 'clouds') : ''}
    </div>
    ${lettering(i)}`
  if (!i) {
    const nav = page.querySelector('nav')
    dreams.forEach((dream, index) => {
      if (!dream.date) return
      const button = document.createElement('button')
      button.innerHTML = `<span>${numerals[index]}</span>${dream.title}`
      button.onclick = () => go(index)
      nav.append(button)
    })
  }
  if (!date) {
    page.querySelector('.action').onclick = () => go(i ? 0 : 1)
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
  // Reparenting a zoomed sheet resets its scroll position in Chrome.
  const print = front.querySelector('.print.zoomed')
  const offset = print && [print.scrollLeft, print.scrollTop]
  wrapper.append(front, paper)
  if (print) print.scrollTo(...offset)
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

// The moving sheet already contains the complete scan. Keep the outgoing
// ink alive until the turn finishes, then move the canvas onto the new print.
async function go(i, pull) {
  if (turning || i < 0 || i >= dreams.length || i === current) return
  turning = true
  const old = pages.firstElementChild
  const next = makePage(i)
  const reverse = i < current && !(current === dreams.length - 1 && !i)
  await Promise.allSettled(Array.from(next.querySelectorAll('img'), img => img.decode()))
  const scan = next.querySelector('.scan')
  if (scan?.naturalWidth) {
    next.style.setProperty('--aspect', scan.naturalWidth / scan.naturalHeight)
  } else if (scan) {
    next.querySelector('.folio').textContent = 'Couldn’t load this print. Try turning back to it.'
  }
  const restoreFocus = old.contains(document.activeElement) || (!i && document.activeElement === prev)
  old.inert = next.inert = true
  turn.classList.add('turning')
  pages.append(next)
  if (moving) old.prepend(stars.snapshot())
  next.prepend(sky)
  if (moving) await flip(reverse ? next : old, reverse, pull)
  film?.hide()
  old.remove()
  next.inert = false
  current = i
  prev.hidden = !i
  zoom.hidden = !scan?.naturalWidth
  zoom.setAttribute('aria-pressed', 'false')
  find('#contents').ariaLabel = find('#contents span').textContent = i ? 'Contents' : 'About'
  turn.classList.remove('turning')
  turn.ariaLabel = i === dreams.length - 1 ? 'Back to cover' : 'Turn the page'
  if (restoreFocus) (next.querySelector('.action') || turn).focus({preventScroll: true})
  if (film && scan?.naturalWidth && !scan.src.startsWith('file:')) {
    scan.after(ink)
    film.mount(scan, dreams[i].date)
    if (moving) film.show()
  }
  turning = false
  preload()
}

function preload() {
  const next = dreams[(current + 1) % dreams.length]
  new Image().src = asset(next.art + '.webp')
  if (next.date) new Image().src = asset('sundays/' + next.date + '.jpg')
}

pages.append(makePage(0))
pages.firstChild.prepend(sky)
window.addEventListener('load', preload)
turn.onclick = e => {
  if (!e.detail || !draggedCorner) go((current + 1) % dreams.length)
}
prev.onclick = () => go(current - 1)
find('#contents').onclick = () => current ? go(0) : about.showModal()
find('#contents').ariaLabel = 'About'
about.querySelector('.close').onclick = () => about.close()
about.onclick = e => {
  if (e.target !== about) return
  const box = about.getBoundingClientRect()
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) about.close()
}
full.hidden = !document.fullscreenEnabled
full.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
document.onfullscreenchange = () => full.setAttribute('aria-pressed', String(!!document.fullscreenElement))

const stars = starlight(sky, pages)
function setMotion(enabled) {
  moving = enabled
  motion.setAttribute('aria-pressed', moving)
  motion.title = moving ? 'Pause motion' : 'Play motion'
  document.body.classList.toggle('still', !moving)
  stars.animate(moving)
  if (ink.isConnected && ink.parentElement.matches('.picture')) {
    if (moving) film.show()
    else film.hide()
  }
}
setMotion(moving)
motion.onclick = () => setMotion(!moving)

// Magnify the paper under the fingertip without replacing the spread.
function magnify(point) {
  const print = find('.print')
  if (turning || !print) return
  const box = print.getBoundingClientRect()
  const x = point ? point.clientX - box.left : box.width / 2
  const y = point ? point.clientY - box.top : box.height / 2
  const enlarged = print.classList.toggle('zoomed')
  zoom.setAttribute('aria-pressed', enlarged)
  print.scrollTo(x * (print.scrollWidth / box.width - 1), y * (print.scrollHeight / box.height - 1))
}
zoom.onclick = () => magnify()

let touch, draggedCorner = false
stage.addEventListener('pointerdown', e => {
  if (turning || !e.isPrimary || e.button !== 0) return
  const corner = turn.contains(e.target)
  if (!corner && e.target.closest('button')) return
  draggedCorner = false
  const print = e.target.closest('.print')
  touch = {x:e.clientX, y:e.clientY, corner, print, id:e.pointerId}
  if (print?.classList.contains('zoomed')) {
    touch.scroll = [print.scrollLeft, print.scrollTop]
  }
  // Leave taps on the corner to the native button click, including touch.
  const surface = corner ? turn : stage
  surface.setPointerCapture(e.pointerId)
})
stage.addEventListener('pointermove', e => {
  if (touch?.id !== e.pointerId) return
  const dx = touch.x - e.clientX, dy = touch.y - e.clientY
  if (touch.scroll && e.pointerType === 'mouse') {
    touch.print.scrollTo(touch.scroll[0] + dx, touch.scroll[1] + dy)
  }
  if (!touch.corner || !moving) return
  const drag = Math.max(0, dx, dy)
  touch.distance = turn.offsetWidth + drag
  if (!draggedCorner && drag > 8) {
    draggedCorner = true
    go((current + 1) % dreams.length, touch)
  }
})
stage.addEventListener('lostpointercapture', e => {
  if (touch?.id !== e.pointerId) return
  touch.released = true
  touch = null
})
stage.addEventListener('pointerup', e => {
  if (touch?.id !== e.pointerId || touch.corner) return
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y
  if (Math.hypot(dx,dy) <= 9) {
    if (touch.print) magnify(e)
    else stars.sparkle(e.clientX,e.clientY)
  } else if (!touch.scroll && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
    if (dx < 0) turn.click()
    else prev.click()
  }
})
window.addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || about.open || turning) return
  if (e.key === 'Escape' && find('.print.zoomed')) magnify()
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    if (e.key === 'ArrowRight') turn.click()
    else prev.click()
  }
})
