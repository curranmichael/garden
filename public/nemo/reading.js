// Stops include the illustrated masthead. Each pair starts at the given stop.
// Pairs in "joined" share a picture or action even on the narrowest screen.
// A link describes the move INTO that stop, played backwards on the way back.
const sequences = {
  // The challenge, chase and collision occupy one broad frame apiece.
  // Let the four little poses at the foot of the sheet read as two flips.
  '1905-10-15': {
    joined: [10,12],
    links: {4:'return',5:'flight',6:'match',7:'flight',8:'match',9:'fall',10:'return',12:'fall'},
  },
  // The stalks get taller, then the same four columns collapse from the left.
  '1905-10-22': {
    pairs: [3,5,7,9,11],
    links: {5:'return',7:'rise',8:'rise',9:'fall',10:'fall',11:'fall',12:'wake'},
  },
  // Rising water, a single drifting bed, a leap and then the descent.
  '1905-11-05': {
    pairs: [2,6,8,11],
    links: {4:'rise',5:'match',6:'flight',7:'flight',8:'fall',10:'drift',11:'return',13:'wake'},
  },
  // The four corner pictures orbit the moon. Follow the numbered captions
  // through the broken bed, into the round opening, then out across the nose.
  '1905-12-03': {
    pairs: [2,4,11], joined: [13],
    links: {4:'rise',5:'rise',6:'return',7:'drift',8:'return',9:'reveal',10:'drift',11:'return',13:'fall'},
  },
  // Arrival and registration, the procession, then a gallop under the banners.
  '1906-03-04': {
    pairs: [2,5,7],
    links: {4:'return',7:'return',8:'drift',9:'flight',10:'wake'},
  },
  // Trumpets pass across the long panel. The closed and open eyes rhyme.
  '1906-07-22': {
    pairs: [3],
    links: {2:'drift',4:'match',5:'reveal',6:'wake'},
  },
  // Climb the stem. Drop under the umbrella before entering the bedroom inset.
  '1906-08-12': {
    pairs: [3],
    links: {2:'drift',3:'rise',4:'rise',5:'return',6:'reveal',7:'wake'},
  },
  // Feet on the floor, in the street, above the roofs, then caught on a spire.
  '1908-07-26': {
    pairs: [1,4,6,9], joined: [11,13],
    links: {4:'rise',5:'rise',6:'return',7:'rise',8:'drift',9:'flight',10:'flight',11:'return',13:'drift',15:'fall',16:'wake'},
  },
  // Give the palace, vaulted stable and crowd of dolls separate reveals.
  '1905-12-17': {
    pairs: [2,4,7,12], joined: [14],
    links: {6:'drift',7:'return',9:'reveal',10:'return',11:'drift',12:'return',14:'fall'},
  },
  // Follow the reins across each roof. Cut on the word split between 7 and 8.
  '1905-12-24': {
    pairs: [2,4], joined: [13],
    links: {4:'flight',6:'return',7:'drift',8:'match',9:'flight',10:'match',11:'flight',12:'match',13:'fall'},
  },
}

function runs(date, narrow) {
  const {pairs = [], joined = []} = sequences[date]
  const result = []
  for (let first = 1; first <= panels[date].length;) {
    const pair = joined.includes(first) || (!narrow && pairs.includes(first))
    const last = pair ? first+1 : first
    result.push([first,last])
    first = last+1
  }
  return result
}
const groups = Object.fromEntries(Object.keys(sequences).map(date =>
  [date, { wide:runs(date,false), narrow:runs(date,true) }]))

function bounds(stops) {
  const left = Math.min(...stops.map(s => s[0]))
  const top = Math.min(...stops.map(s => s[1]))
  const right = Math.max(...stops.map(s => s[2]))
  const bottom = Math.max(...stops.map(s => s[3]))
  return [left < 1 ? 0 : left, top < 1 ? 0 : top, right > 98 ? 100 : right, bottom > 98 ? 100 : bottom]
}

// The newspaper is the coordinate system. An aperture follows the printed
// borders, including the stepped and circular insets, without moving a word.
const insets = {
  '1905-12-03': {
    6: [0,33.6,50,57.3,'M0 33.6H50V36C31 36 15.9 45 15.9 55.6V57.3H0Z'],
    7: [49.8,33.6,100,57.3,'M49.8 33.6H100V57.3H83.3V55.6C83.3 44.7 68.3 36 49.8 36Z'],
    8: [0,57.2,50,82.2,'M0 57.2H16Q17 67 32.7 72.9L31.9 74.4Q41 77.5 50 77.5V82.2H0Z'],
    9: [15.4,35.7,83.7,78,'M32.6 72.85C22.4 69.4 15.8 63.1 15.8 55.6C15.8 44.9 31 36 49.7 36C68.4 36 83.4 44.7 83.4 55.6C83.4 62.8 77 68.8 67.6 72.3L68.6 74.1Q50 81.1 31.8 74.5Z'],
    10:[50,57.2,100,82.2,'M83.2 57.2H100V82.2H50V77.5Q59 77.5 68.6 74.1L67.6 72.3Q82 67 83.2 57.2Z'],
  },
  '1906-07-22': {5:[0,64.3,100,100,'M0 64.3L100 64.7V81.73H76.41V100H0Z']},
  '1906-08-12': {6:[33.6,59.3,100,100,'M33.6 59.3H100V80.7H76.53V100H33.6Z']},
}

function aperture(date, first, last) {
  const boxes = panels[date].slice(first-1,last)
  const [l,t,r,b] = bounds(boxes)
  let path = `M${l} ${t}H${r}V${b}H${l}Z`
  if (date === '1905-10-22' && first >= 5 && first !== last) {
    const [a,c] = boxes
    path = `M${l} ${a[1]}H${a[2]}V${c[1]}H${r}V${c[3]}H${a[2]}V${a[3]}H${l}Z`
  }
  if (date === '1906-03-04' && last === 8) path = `M${l} 50.13H100V81.88H76.75V74.79H${l}Z`
  return insets[date]?.[first] || [l,t,r,b,path]
}

// For a cut across rows, register the same subject on each side of the cut.
// Coordinates are fractions of the two frames, in reading order.
const matches = {
  '1905-10-15': {6:[.55,.45,.36,.43], 8:[.44,.65,.47,.42]}, // Somnus
  '1905-11-05': {5:[.53,.46,.54,.44]},                       // Nemo on the bed
  '1906-07-22': {4:[.15,.5,.16,.5]},                         // the dragon's eye
  '1905-12-24': {8:[.50,.53,.52,.53], 10:[.22,.43,.3,.36], 12:[.32,.4,.26,.4]},
}
const duration = {pan:510, drift:710, rise:610, flight:560, fall:495, return:780, reveal:870, match:355, wake:325}
const clamp = (v, lo, hi) => Math.max(lo,Math.min(v,hi))
const mix = (a,b,t) => a+(b-a)*t
const smooth = t => t*t*(3-2*t)

// Evaluate the same path in either direction, including when scrubbing by hand.
function travel(a,b,kind,time,points) {
  if (kind === 'match' || kind === 'wake') {
    const before = time < .5
    const f = before ? a : b
    const i = before ? 0 : 2
    const k = smooth(1-Math.abs(2*time-1))
    const push = kind === 'wake' ? .08 : .22
    const x = points ? points[i] : .5, y = points ? points[i+1] : .5
    const dx = points ? (x-points[2-i])/2 : 0, dy = points ? (y-points[3-i])/2 : 0
    const z = 1+push*k
    return {...f, scale:f.scale*z, cx:f.cx+(dx+push*(x-.5))*k*f.width/(z*f.scale),
      cy:f.cy+(dy+push*(y-.5))*k*f.height/(z*f.scale), blend:before ? 0 : 1}
  }

  const t = smooth(kind === 'fall' ? time*time : time)
  const arc = 4*t*(1-t)
  const width = mix(a.width,b.width,t), height = mix(a.height,b.height,t)
  const base = mix(1/a.scale,1/b.scale,t)
  // Pull back far enough to see the path around a row break. A flight
  // follows an arc, while the tall stalks and bed legs carry the eye up.
  const span = Math.max(Math.abs(b.cx-a.cx)/width, Math.abs(b.cy-a.cy)/height)
  const pull = kind === 'return' || kind === 'reveal' ? .22+.48*span/base : .045
  const scale = 1/(base*(1+pull*arc))
  const lift = kind === 'rise' ? .13 : kind === 'flight' ? .09 : 0
  return {width, height, scale, cx:mix(a.cx,b.cx,t), cy:mix(a.cy,b.cy,t)-height*lift*arc/scale, blend:t}
}

function compose(page, anchor) {
  const {date} = page.dataset
  const folio = page.querySelector('.folio')
  const print = page.querySelector('.print')
  const paper = page.querySelector('.paper-size')
  const picture = page.querySelector('.picture')
  const img = picture.firstElementChild
  const w = img.naturalWidth, h = img.naturalHeight
  const width = folio.clientWidth, height = folio.clientHeight
  const narrow = width < height
  const ranges = groups[date][narrow ? 'narrow' : 'wide']
  const count = ranges.length
  let step = ranges.findIndex(([,last]) => last >= anchor)
  let enlarged = false, animation, route
  print.classList.remove('zoomed')
  picture.style.width = w + 'px'
  const shades = picture.querySelectorAll('.focus path')

  function frame([l,t,r,b,path]) {
    const pw = w*(r-l)/100, ph = h*(b-t)/100
    const scale = Math.min(width/pw, height/ph)
    const fw = pw*scale
    const fh = narrow ? Math.min(height, h*scale) : ph*scale
    const cx = clamp(w*(l+r)/200, fw/scale/2, w-fw/scale/2)
    const cy = clamp(h*(t+b)/200, fh/scale/2, h-fh/scale/2)
    return {cx,cy,width:fw,height:fh,scale,path:'M0 0H100V100H0Z'+path}
  }
  const frames = ranges.map(([first,last]) => frame(aperture(date, first, last)))

  function paint({width, height, cx, cy, scale, blend=0}) {
    const fw = Math.min(width,w*scale), fh = Math.min(height,h*scale)
    const x = clamp(cx*scale-fw/2,0,w*scale-fw)
    const y = clamp(cy*scale-fh/2,0,h*scale-fh)
    print.style.width = fw+'px'
    print.style.height = fh+'px'
    paper.style.width = (enlarged ? w*scale : fw)+'px'
    paper.style.height = (enlarged ? h*scale : fh)+'px'
    picture.style.transform = `translate(${enlarged ? 0 : -x}px,${enlarged ? 0 : -y}px) scale(${scale})`
    shades[0].style.opacity = 1-blend
    shades[1].style.opacity = blend
    if (enlarged) print.scrollTo(x,y)
  }
  function settle() {
    cancelAnimationFrame(animation)
    route = null
    if (!page.inert) film?.focus(...ranges[step])
    shades[0].setAttribute('d',frames[step].path)
    if (!enlarged) paint(frames[step])
  }
  settle()
  const marks = find('#marks'), back = find('#back'), ahead = find('#ahead')
  function update() {
    find('#progress').value = `${step+1} / ${count}`
    back.disabled = step === 0
    ahead.title = step === count-1 ? 'Next dream' : 'Read on'
    ahead.ariaLabel = ahead.title
    ahead.querySelector('span').textContent = step === count-1 ? 'next dream' : 'next'
    Array.from(marks.children).forEach((el,i) => {
      if (step === i) el.setAttribute('aria-current','step')
      else el.removeAttribute('aria-current')
    })
    zoom.setAttribute('aria-pressed', enlarged)
    find('#steps').hidden = enlarged
  }

  function connect(i) {
    cancelAnimationFrame(animation)
    if (route && [route.from,route.to].includes(i) && [route.from,route.to].includes(step)) return
    const from = Math.min(step,i), to = Math.max(step,i)
    const next = ranges[to][0]
    const kind = to-from === 1 ? sequences[date].links[next] || 'pan' : 'return'
    route = {from,to,kind,points:matches[date]?.[next],time:step === from ? 0 : 1}
    shades[0].setAttribute('d',frames[from].path)
    shades[1].setAttribute('d',frames[to].path)
  }

  function seek(time) {
    route.time = time
    const {from,to,kind,points} = route
    const camera = travel(frames[from],frames[to],kind,time,points)
    film?.focus(...ranges[camera.blend < .5 ? from : to])
    paint(camera)
  }
  function drag(dx) {
    const next = step + Math.sign(dx)
    if (enlarged || !moving || !ranges[next]) return false
    connect(next)
    const fraction = clamp(Math.abs(dx)/Math.min(490,width*.74),0,1)
    seek(dx > 0 ? fraction : 1-fraction)
    return true
  }
  function move(i) {
    if (i < 0 || i >= count || enlarged || turning) return
    if (i !== step) connect(i)
    step = i
    anchor = ranges[step][0]
    update()
    if (!moving || !route) return settle()
    const end = step === route.to ? 1 : 0
    const start = route.time
    const ms = duration[route.kind] * Math.abs(end-start)
    const now = performance.now()
    function tick(t) {
      const p = Math.max(0,t-now)/ms
      if (!moving || !ms || p >= 1) return settle()
      seek(mix(start,end,p))
      animation = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(animation)
    animation = requestAnimationFrame(tick)
  }

  function mount() {
    print.scrollTo(0,0)
    marks.replaceChildren()
    for (let i=0; i<count; i++) {
      const button = document.createElement('button')
      button.ariaLabel = `Part ${i+1} of ${count}`
      button.onclick = () => move(i)
      marks.append(button)
    }
    back.onclick = () => move(step-1)
    ahead.onclick = () => step === count-1 ? turn.click() : move(step+1)
    update()
  }

  function magnify(point) {
    if (turning) return
    settle()
    enlarged = !enlarged
    print.classList.toggle('zoomed', enlarged)
    if (enlarged) {
      const image = picture.getBoundingClientRect()
      const f = frames[step]
      const scale = Math.max(f.scale*1.65, Math.min(1650,width*3.4)/w)
      const cx = point ? (point.clientX-image.x)*w/image.width : f.cx
      const cy = point ? (point.clientY-image.y)*h/image.height : f.cy
      paint({width,height,cx,cy,scale})
    } else {
      paint(frames[step])
      print.scrollTo(0,0)
    }
    update()
  }
  return { mount, magnify, settle, drag, moveBy: n => move(step+n), get range() { return ranges[step] },
    get position() { return anchor }, get enlarged() { return enlarged } }
}
