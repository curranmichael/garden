// Each number marks the arrival at a panel, counting the illustrated title.
// Keep the same rhythm on the way back through the strip.
const sequences = {
  // The challenge, chase and collision occupy one broad frame apiece.
  // The four little poses at the foot of the sheet flip past in quick succession.
  '1905-10-15': {4:'return',5:'flight',6:'match',7:'flight',8:'match',9:'fall',10:'return',11:'fall',12:'fall',13:'wake'},
  // The stalks get taller, then the same four columns collapse from the left.
  '1905-10-22': {5:'return',7:'rise',8:'rise',9:'collapse',10:'fall',11:'fall',12:'wake'},
  // Rising water, a single drifting bed, a leap and then the descent.
  '1905-11-05': {4:'rise',5:'match',6:'flight',7:'flight',8:'fall',10:'drift',11:'return',13:'wake'},
  // The four corner pictures orbit the moon. Follow the numbered captions
  // through the broken bed, into the round opening, then out across the nose.
  '1905-12-03': {4:'rise',5:'rise',6:'return',7:'drift',8:'match',9:'drift',10:'drift',11:'return',13:'fall',14:'wake'},
  // Arrival and registration, the procession, then a gallop under the banners.
  '1906-03-04': {4:'return',7:'return',8:'drift',9:'flight',10:'wake'},
  // Trumpets pass across the long panel. The closed and open eyes rhyme.
  '1906-07-22': {2:'drift',4:'match',5:'reveal',6:'wake'},
  // Climb the stem. Drop under the umbrella before entering the bedroom inset.
  '1906-08-12': {2:'drift',3:'rise',4:'rise',5:'return',6:'reveal',7:'wake'},
  // Feet on the floor, in the street, above the roofs, then caught on a spire.
  '1908-07-26': {4:'rise',5:'rise',6:'return',7:'rise',8:'drift',9:'flight',10:'flight',11:'return',13:'drift',15:'fall',16:'wake'},
  // Give the palace, vaulted stable and crowd of dolls separate reveals.
  '1905-12-17': {6:'drift',7:'return',9:'reveal',10:'return',11:'drift',12:'return',14:'fall',15:'wake'},
  // Follow the reins across each roof. Cut on the word split between 7 and 8.
  '1905-12-24': {4:'flight',6:'return',7:'drift',8:'match',9:'flight',10:'match',11:'flight',12:'match',13:'fall',14:'wake'},
}

// The newspaper is the coordinate system. An aperture follows the printed
// borders, including the stepped and circular insets, without moving a word.
const insets = {
  '1905-12-03': {
    6: [0,33.8,31.5,57.3,'M0 33.8H50V36C31 36 15.9 45 15.9 55.6V57.3H0Z'],
    7: [65,33.6,100,57.3,'M49.8 33.6H100V57.3H83.3V55.6C83.3 44.7 68.3 36 49.8 36Z'],
    8: [0,57.2,50.35,82.2,'M0 57.2H16Q17 67 32.7 72.9L31.9 74.4Q41 77.5 50.35 77.5V82.2H0Z'],
    9: [15.4,35.7,83.7,78,'M32.6 72.85C22.4 69.4 15.8 63.1 15.8 55.6C15.8 44.9 31 36 49.7 36C68.4 36 83.4 44.7 83.4 55.6C83.4 62.8 77 68.8 67.6 72.3L68.6 74.1Q50 81.1 31.8 74.5Z'],
    10:[50.35,57.2,100,82.2,'M83.2 57.2H100V82.2H50.35V77.5Q59 77.5 68.6 74.1L67.6 72.3Q82 67 83.2 57.2Z'],
  },
  '1906-07-22': {5:[0,64.3,100,100,'M0 64.3L100 64.7V81.73H76.41V100H0Z']},
  '1906-08-12': {6:[33.6,59.3,100,100,'M33.6 59.3H100V80.7H76.53V100H33.6Z']},
}

// Where McCay drew through the gutters, adjacent pieces share a scale
// and meet at the same source pixel, even when the focus crosses a seam.
function aperture(date, n) {
  if (date === '1908-07-26') {
    const title = [0,20.86,40.63,60.34,80,100]
    const skyline = [0,20.29,40,59.54,79.08]
    if (n <= 5) return [title[n-1],0,title[n],20,'M0 0H100V19.96L0 19.35Z','title']
    if (n >= 11 && n <= 14) return [skyline[n-11],49.7,skyline[n-10],100,null,'skyline']
  }
  if (date === '1906-03-04' && n === 8) {
    return [50.45,50.13,100,81.88,'M50.45 50.13H100V81.88H76.58V74.79H50.45Z']
  }
  const special = insets[date]?.[n]
  if (special) return special
  const [l,t,r,b] = panels[date][n-1]
  return [l < 1 ? 0 : l,t < 1 ? 0 : t,r > 98 ? 100 : r,b > 98 ? 100 : b]
}

const duration = {pan:440, drift:650, rise:530, flight:430, fall:390, return:540, reveal:680, match:360, wake:320, collapse:630}
const clamp = (v,lo,hi) => Math.max(lo, Math.min(v,hi))
const mix = (a,b,t) => a+(b-a)*t
const smooth = t => t*t*(3-2*t)

function compose(page, anchor) {
  const {date} = page.dataset
  const folio = page.querySelector('.folio')
  const original = folio.querySelector('.scan')
  const label = original.alt
  const w = original.naturalWidth, h = original.naturalHeight
  const template = folio.firstElementChild
  const tiles = panels[date].map((_,i) => {
    const [l,t,r,b,path,join] = aperture(date,i+1)
    const print = i ? template.cloneNode(true) : template
    const picture = print.querySelector('.picture')
    const scan = picture.querySelector('.scan')
    print.dataset.index = i
    print.setAttribute('aria-hidden','true')
    if (i) folio.append(print)
    scan.alt = `${label}, panel ${i+1} of ${panels[date].length}`
    picture.style.width = w+'px'
    picture.style.height = h+'px'
    print.querySelector('path').setAttribute('d',path ? 'M0 0H100V100H0Z'+path : '')
    return {print,picture,scan,join,path,left:l*w/100,top:t*h/100,pw:(r-l)*w/100,ph:(b-t)*h/100}
  })
  const count = tiles.length
  const links = passages[date] || {}
  const crossing = passageLayer(folio,original,tiles,date,anchor)
  let skipping = false
  const marks = find('#marks'), back = find('#back'), ahead = find('#ahead')
  let step = anchor-1, active, offset, grab, animate, width, height
  let wheelTimer, wheelDistance = 0, opening
  let enlarged = false, zoomLevel = 1, finishZoom

  function size(tile, z = 1) {
    const {print,picture,left,top} = tile
    const scale = tile.scale*z
    print.style.width = Math.min(width-16,tile.width*z)+'px'
    print.style.height = Math.min(height,tile.height*z)+'px'
    const paper = picture.parentElement
    paper.style.width = tile.width*z+'px'
    paper.style.height = tile.height*z+'px'
    picture.style.transform = `scale(${scale}) translate(${-left}px,${-top}px)`
  }

  function layout() {
    width = folio.clientWidth
    height = folio.clientHeight-12
    const gap = clamp(Math.min(width,height)*.026,8,20)
    const limit = width*(width < height ? .755 : .705)
    let end = 0
    tiles.forEach((tile,i) => {
      // A shared run uses the widest panel to determine one common scale.
      const pw = tile.join ? Math.max(...tiles.filter(t => t.join === tile.join).map(t => t.pw)) : tile.pw
      tile.scale = Math.min(limit/pw,height/tile.ph)
      tile.width = tile.pw*tile.scale
      tile.height = tile.ph*tile.scale
      tile.gap = i && (!tile.join || tile.join !== tiles[i-1].join) ? gap : 0
      end += tile.gap
      tile.center = end+tile.width/2
      end += tile.width
      size(tile)
    })
    settle()
  }

  // Keep a single WebGL drawing surface. The neighboring crops all refer
  // to the same decoded newspaper image and stay still on either side.
  function light(i) {
    if (active === i) return
    const tile = tiles[i]
    if (active != null) tiles[active].print.classList.remove('current')
    active = i
    tile.print.classList.add('current')
    if (!page.inert) {
      tile.scan.after(ink)
      film?.focus(i+1)
    }
  }

  function show(x, intro = 0) {
    offset = x
    let nearest = 0
    for (let i=1;i<count;i++) {
      if (x >= (tiles[i-1].center+tiles[i].center)/2) nearest = i
    }
    light(nearest)
    const lead = tiles[nearest], direction = x < lead.center ? -1 : 1
    const side = tiles[nearest+direction] || lead
    const fraction = lead === side ? 0 : Math.abs((x-lead.center)/(side.center-lead.center))
    const first = direction < 0 ? nearest-1 : nearest
    const passage = fraction && !intro && !skipping && moving && links[first+2]
    const part = passage ? fraction*ramp(fraction,.07,.26) : fraction
    const at = nearest + direction*part
    const maxHeight = mix(lead.height,side.height,smooth(part))
    const scale = intro ? mix(1,Math.min(1,width*.87/(tiles[4].center+tiles[4].width/2)),intro) : 1
    let edge = 0
    for (const [i,tile] of tiles.entries()) {
      const distance = Math.abs(at-i)
      const focus = smooth(Math.max(0,1-distance))
      const title = tile.join === 'title' ? intro : 0
      const opacity = .32+.31*clamp(2-distance,0,1)+.37*focus
      const factor = tile.join ? 1 : .85+.15*focus
      tile.factor = factor*Math.min(1,maxHeight/tile.height)*scale
      const span = tile.width*tile.factor
      tile.x = edge+tile.gap*scale+span/2
      edge = tile.x+span/2
      tile.print.style.opacity = mix(opacity,1,title)
      tile.print.style.setProperty('--focus',focus*(1-title))
    }
    const center = mix(lead.x,side.x,part)
    for (const tile of tiles) {
      const x = tile.x-center
      tile.print.style.transform = `translateX(${x}px) scale(${tile.factor})`
      // Let a sliver at the edge show the middle of the drawing. Slide
      // it back into register as the panel comes fully into the window.
      const hidden = Math.abs(x)+tile.width*tile.factor/2-width/2
      tile.picture.style.translate = !tile.join && hidden > 0 && hidden < tile.width*tile.factor
        ? -Math.sign(x)*hidden/(2*tile.factor)+'px' : ''
    }
    crossing(passage,first,direction < 0 ? 1-fraction : fraction)
    if (!page.inert) ink.style.opacity = passage ? 1-ramp(fraction,0,.07) : 1-smooth(part*2)
  }

  function settle() {
    clearTimeout(wheelTimer)
    wheelDistance = 0
    opening = false
    animate = grab = null
    skipping = false
    show(tiles[step].center)
    if (finishZoom) {
      finishZoom()
      finishZoom = null
    }
  }

  function tween(ms,render,delay=0) {
    if (!moving || ms < 1) return settle()
    const start = performance.now()+delay
    animate = t => {
      if (t >= start+ms) return settle()
      if (t > start) {
        const progress = (t-start)/ms
        render(smooth(progress),progress)
      }
    }
    schedule()
  }

  function update() {
    find('#progress').value = `${step+1} / ${count}`
    back.disabled = step === 0
    ahead.title = step === count-1 ? 'Next dream' : 'Read on'
    ahead.ariaLabel = ahead.title
    ahead.querySelector('span').textContent = step === count-1 ? 'next dream' : 'next'
    Array.from(marks.children).forEach((el,i) => {
      if (step === i) el.setAttribute('aria-current','step')
      else el.removeAttribute('aria-current')
      tiles[i].print.setAttribute('aria-hidden',i !== step)
    })
    zoom.setAttribute('aria-pressed',enlarged)
    find('#steps').hidden = enlarged
  }

  function move(i) {
    if (i < 0 || i >= count || turning || enlarged) return
    if (finishZoom || opening) settle()
    clearTimeout(wheelTimer)
    wheelDistance = 0
    grab = null
    const start = offset, end = tiles[i].center
    const link = sequences[date][Math.max(i,step)+1] || 'pan'
    // A second keypress can arrive before a long jump has landed.
    // Don't replay unrelated pairs on the way to the new destination.
    skipping ||= Math.abs(i-step) > 1 || Math.abs(i-active) > 1
    const passage = !skipping && i !== step && links[Math.max(i,step)+1]
    const ms = i === step ? 260 : skipping ? 660 : passage?.[0] || duration[link]
    // Let a fall gather speed and a climb slow down near the top.
    const bias = Math.sign(i-step)*({fall:-.55, collapse:-.4, rise:.45, flight:.3}[link] || 0)
    step = i
    update()
    const remaining = Math.min(1,Math.abs(end-start)/Math.min(width*.45,tiles[i].width))
    // Passages ease their own movements. A second easing curve would
    // hurry the crossing and leave the book waiting at either end.
    tween(ms*remaining,(t,progress) => show(mix(start,end,passage ? progress : t+bias*t*(1-t))))
  }

  function drag(dx) {
    if (enlarged || !moving || turning) return false
    if (finishZoom || opening) settle()
    if (grab == null && ((dx < 0 && !step) || (dx > 0 && step === count-1))) return false
    clearTimeout(wheelTimer)
    animate = null
    skipping = false
    grab ??= offset
    show(clamp(grab+dx,tiles[0].center,tiles[count-1].center))
    return true
  }

  function release(direction) {
    if (!direction) return move(step)
    const next = direction > 0 ? Math.max(step+1,active) : Math.min(step-1,active)
    if (tiles[next]) move(next)
    else { settle(); follow(direction) }
  }

  function closeZoom() {
    const tile = tiles[step]
    zoomLevel = 1
    tile.print.classList.remove('zoomed')
    folio.classList.remove('magnified')
    size(tile)
    tile.print.scrollTo(0,0)
  }

  function magnify(point) {
    if (turning) return
    settle()
    const tile = tiles[step], print = tile.print
    const box = print.getBoundingClientRect()
    const x = (print.scrollLeft+(point ? point.clientX-box.x : box.width/2))/zoomLevel
    const y = (print.scrollTop+(point ? point.clientY-box.y : box.height/2))/zoomLevel
    const start = zoomLevel
    enlarged = !enlarged
    const end = enlarged ? (width < height ? 2.65 : 1.85) : 1
    print.classList.add('zoomed')
    folio.classList.add('magnified')
    update()
    const glide = t => {
      zoomLevel = mix(start,end,t)
      size(tile,zoomLevel)
      print.scrollTo(x*zoomLevel-print.clientWidth/2,y*zoomLevel-print.clientHeight/2)
    }
    finishZoom = () => enlarged ? glide(1) : closeZoom()
    tween(310,glide)
  }

  function mount() {
    marks.replaceChildren()
    tiles.forEach((tile,i) => {
      const button = document.createElement('button')
      button.ariaLabel = `Panel ${i+1} of ${count}`
      button.onclick = () => move(i)
      marks.append(button)
    })
    back.onclick = () => move(step-1)
    ahead.onclick = () => step === count-1 ? turn.click() : move(step+1)
    update()
    if (opening) tween(900,t => show(mix(tiles[2].center,tiles[0].center,t),1-t),1000)
  }
  layout()
  opening = moving && date === '1908-07-26' && !step
  if (opening) show(tiles[2].center,1)

  return {
    mount,settle,drag,release,magnify,moveBy:n => move(step+n),
    select(print,point) {
      const i = Number(print.dataset.index)
      if (i === step) magnify(point)
      else move(i)
    },
    wheel(dx) {
      if (enlarged || turning) return
      if (opening || finishZoom) settle()
      clearTimeout(wheelTimer)
      wheelDistance += dx
      if (moving) drag(wheelDistance)
      wheelTimer = setTimeout(() => {
        const direction = Math.abs(wheelDistance) > 36 ? Math.sign(wheelDistance) : 0
        release(tiles[step+direction] ? direction : 0)
      },110)
    },
    resize() {
      settle()
      enlarged = false
      closeZoom()
      layout()
      update()
    },
    get fits() { return width === folio.clientWidth && height === folio.clientHeight-12 },
    get scan() { return tiles[active].scan },
    get position() { return active+1 },
    get animate() { return animate },
    get enlarged() { return enlarged },
  }
}
