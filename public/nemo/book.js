const find = (selector) => document.querySelector(selector)
const pages = find('#pages')
const about = find('#about')
const stage = find('#stage')
const zoom = find('#zoom')
const ink = find('#ink')
const film = inkTheater(ink, stage, schedule)
const turn = find('#turn')
const prev = find('#previous')
const motion = find('#motion')
const full = find('#full')
const asset = name => window.bookFiles?.[name] || 'nemo/' + name
const icon = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`

const dreams = [
  { title: 'Little Nemo in Slumberland' },
  { title: 'The Star Race', date: '1905-10-15' },
  { title: 'The Mushroom Forest', date: '1905-10-22' },
  { title: 'A Bed at Sea', date: '1905-11-05' },
  { title: 'The Man in the Moon', date: '1905-12-03' },
  { title: 'The Gates of Slumberland', date: '1906-03-04' },
  { title: 'The Dragon Carriage', date: '1906-07-22' },
  { title: 'The Umbrella Tree', date: '1906-08-12' },
  { title: 'The Walking Bed', date: '1908-07-26' },
  { title: 'The Palace of Gold', date: '1905-12-17' },
  { title: 'Santa’s Sleigh', date: '1905-12-24' },
  { title: 'Merry Christmas!' },
]
const numerals = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X']
const dateLabel = date => new Date(date + 'T12:00:00').toLocaleDateString('en-US', { dateStyle: 'long' })
let current = -1
let turning = false
let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches

// Reflect the departing sheet across x + y = width + height − fold.
// CSS clips both faces on that same moving diagonal.
function flip(front, reverse, pull) {
  const wrapper = document.createElement('div')
  wrapper.className = 'turning-page'
  const paper = document.createElement('div')
  paper.className = 'fold'
  pages.append(wrapper)
  // Reparenting a sheet resets its scroll position in Chrome.
  const print = front.querySelector('.print.zoomed')
  const offset = print && [print.scrollLeft, print.scrollTop]
  wrapper.append(front, paper)
  if (print) print.scrollTo(...offset)
  const distance = stage.clientWidth + stage.clientHeight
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

// Move the camera before sampling the visible paper, even on a match cut.
// When motion is paused and the camera is at rest, no frames are requested.
let reader, page, pending
function schedule() {
  pending ??= requestAnimationFrame(now => {
    pending = null
    reader?.animate?.(now)
    if (!ink.hidden && ink.style.opacity !== '0') film.draw(now)
    if (reader?.animate || !ink.hidden) schedule()
  })
}

function menu() {
  return `<p class="byline"><i>by</i> Winsor McCay</p>
    <nav aria-label="Contents">${dreams.map(({title,date}, i) => date ?
      `<button data-index="${i}"><small>${numerals[i]}</small>${title}<i></i><time datetime="${date}">${dateLabel(date)}</time></button>` : '').join('')}
    </nav>`
}

async function makePage(i) {
  const {title,date} = dreams[i]
  const article = document.createElement('article')
  article.className = 'page ' + (date ? 'comic' : i ? 'ending' : 'cover')
  article.setAttribute('aria-label', title)
  article.inert = true
  const source = date || dreams[i ? 10 : 7].date
  const scan = new Image()
  scan.draggable = false
  scan.alt = date ? `${title}, ${dateLabel(date)}, by Winsor McCay` : 'Little Nemo in Slumberland'
  scan.src = asset('sundays/' + source + '.jpg')
  try { await scan.decode() } catch { return }
  if (date) {
    article.dataset.date = date
    article.innerHTML = '<div class="folio"><div class="print"><div class="paper-size"><div class="picture"><svg class="focus" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path/></svg></div></div></div></div>'
  } else {
    const ratio = scan.naturalWidth / (scan.naturalHeight * (i ? .157 : .201))
    article.innerHTML = `<div class="bookplate">
      <div class="masthead" style="--banner:${ratio}"><div class="picture"></div></div>
      ${i ? '<h2>Merry Christmas!</h2>' : menu()}
      <button class="begin">${i ? 'Dream again' : 'Begin'} ${icon('arrow')}</button>
    </div>`
    article.querySelector('.begin').onclick = () => go(i ? 0 : 1)
    for (const button of article.querySelectorAll('nav button')) {
      button.onclick = () => go(Number(button.dataset.index))
    }
  }
  scan.className = 'scan'
  article.querySelector('.picture').prepend(scan)
  return {article, source, scan}
}

async function go(i, pull, anchor = 1) {
  if (turning || !dreams[i] || i === current) return
  turning = true
  const incoming = await makePage(i)
  if (!incoming) {
    turning = false
    find('#edition').textContent = 'page unavailable'
    find('#edition').hidden = false
    return
  }
  const {article, source, scan} = incoming
  pages.append(article)
  const next = article.dataset.date && compose(article, anchor)
  if (page) {
    reader?.settle()
    page.inert = true
    turn.classList.add('turning')
    if (moving) await flip(i < current ? article : page, i < current, pull)
    film?.hide()
    page.remove()
  }
  current = i
  page = article
  // A phone can rotate while the incoming page is still under the fold.
  reader = next
  if (reader && !reader.fits) reader.resize()
  page.inert = false
  turn.classList.remove('turning')
  prev.hidden = !i
  turn.title = i < dreams.length-1 ? 'Turn to ' + dreams[i+1].title : 'Return to contents'
  zoom.hidden = !reader
  const label = i ? 'Contents' : 'About'
  find('#contents span').textContent = find('#contents').ariaLabel = label
  find('#edition').hidden = !reader
  find('#steps').hidden = true
  if (reader) {
    find('#edition').textContent = dateLabel(source)
    reader.mount()
  }
  turning = false
  const focus = reader?.scan || scan
  focus.after(ink)
  ink.style.opacity = 1
  if (film && !scan.src.startsWith('file:')) {
    film.mount(scan, source)
    film.focus(reader?.position || 1)
    if (moving) film.show()
  }
}

window.addEventListener('resize', () => {
  if (!reader || turning) return
  reader.resize()
})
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

function setMotion(enabled) {
  moving = enabled
  motion.setAttribute('aria-pressed', enabled)
  motion.title = enabled ? 'Pause motion' : 'Play motion'
  document.body.classList.toggle('still', !enabled)
  if (enabled) film?.show()
  else { reader?.settle(); film?.hide() }
}
setMotion(moving)
motion.onclick = () => setMotion(!moving)
zoom.onclick = () => reader?.magnify()
let touch, draggedCorner = false
const inPassage = () => reader && !find('.passage').hidden
stage.addEventListener('pointerdown', e => {
  if (turning || !e.isPrimary || e.button !== 0) return
  const corner = turn.contains(e.target)
  if (!corner && e.target.closest('button')) return
  draggedCorner = false
  const print = e.target.closest('.print')
  touch = {x:e.clientX, y:e.clientY, corner, print, id:e.pointerId, passage:inPassage()}
  if (print && reader?.enlarged) {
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
  if (reader && !touch.corner && !touch.scroll && Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
    if (reader.drag(dx)) touch.scrub = true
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
  if (touch.scrub) reader.release(0)
  touch.released = true
  touch = null
})
stage.addEventListener('pointerup', e => {
  if (touch?.id !== e.pointerId || touch.corner) return
  const dx = e.clientX - touch.x, dy = e.clientY - touch.y
  if (touch.scrub) {
    touch.scrub = false
    reader.release(Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy) ? -Math.sign(dx) : 0)
  } else if (Math.hypot(dx,dy) <= 9) {
    if (touch.passage || inPassage()) reader?.settle()
    else if (touch.print) reader?.select(touch.print,e)
  } else if (!reader?.enlarged && Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) {
    follow(dx < 0 ? 1 : -1)
  }
})
stage.addEventListener('wheel', e => {
  if (!reader || reader.enlarged || e.ctrlKey) return
  const dx = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX
  if (!dx || (!e.shiftKey && Math.abs(dx) < Math.abs(e.deltaY))) return
  e.preventDefault()
  reader.wheel(dx)
}, {passive:false})
function follow(direction) {
  if (reader?.enlarged) return
  const button = find(direction > 0 ? '#ahead' : '#back')
  if (!find('#steps').hidden && !button.disabled) button.click()
  else if (direction > 0) turn.click()
  else go(current-1, null, panels[dreams[current-1]?.date]?.length)
}
window.addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || about.open || turning) return
  if (reader?.enlarged) {
    if (e.key === 'Escape') reader.magnify()
    return
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    follow(e.key === 'ArrowRight' ? 1 : -1)
  }
  if (find('#steps').hidden || (e.key === ' ' && e.target.closest('button'))) return
  if (['ArrowUp','ArrowDown',' '].includes(e.key)) {
    e.preventDefault()
    find(e.key === 'ArrowUp' || e.shiftKey ? '#back' : '#ahead').click()
  }
})
// The original comparison link opened on the Walking Bed skyline.
const query = new URLSearchParams(location.search)
const preview = query.has('compare') && !query.has('comic')
const initial = Number(query.get('comic')) || (preview ? 8 : 0)
const focusPanel = Number(query.get('panel')) || (preview ? 13 : 1)
go(dreams[initial] ? initial : 0, null, panels[dreams[initial]?.date]?.[focusPanel-1] ? focusPanel : 1)
