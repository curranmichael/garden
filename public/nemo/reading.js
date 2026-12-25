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

// Follow the original reading order. Reframe around the same panel on rotation.
function compose(page, anchor) {
  const {date} = page.dataset
  const stops = panels[date]
  const folio = page.querySelector('.folio')
  const print = page.querySelector('.print')
  const paper = page.querySelector('.paper-size')
  const picture = page.querySelector('.picture')
  const img = picture.firstElementChild
  const w = img.naturalWidth, h = img.naturalHeight
  const width = folio.clientWidth, height = folio.clientHeight
  const narrow = width < height
  const ranges = groups[date][narrow ? 'narrow' : 'wide']
  const frames = ranges.map(([a,b]) => bounds(stops.slice(a-1,b)))
  const count = frames.length
  let step = ranges.findIndex(([,last]) => last >= anchor)
  let enlarged = false, scale
  print.classList.remove('gliding','zoomed')
  picture.style.width = w + 'px'

  const focus = page.querySelector('.focus')
  focus.hidden = !narrow

  function paint(width, height, x, y, size) {
    print.style.width = width + 'px'
    print.style.height = height + 'px'
    paper.style.width = (enlarged ? w*size : width) + 'px'
    paper.style.height = (enlarged ? h*size : height) + 'px'
    picture.style.transform = `translate(${-x}px,${-y}px) scale(${size})`
  }

  function fit() {
    const [l,t,r,b] = frames[step]
    const x = w*(r-l)/100, y = h*(b-t)/100
    scale = Math.min(width/x, height/y)
    const top = t*h*scale/100
    const fh = Math.min(height, (narrow ? h : y)*scale)
    // On a phone the paper continues above and below the chosen panel.
    // Dim the surrounding print lightly, keeping its place in the story.
    const start = narrow ? Math.max(0, Math.min(h*scale-fh, top-(fh-y*scale)/2)) : top
    focus.style.top = (top-start) + 'px'
    focus.style.height = y*scale + 'px'
    paint(x*scale, fh, l*w*scale/100, start, scale)
  }
  fit()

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

  function move(i) {
    if (i < 0 || i >= count || enlarged || turning) return
    step = i
    anchor = ranges[step][0]
    print.classList.toggle('gliding', moving)
    fit()
    update()
  }

  function mount() {
    print.scrollTo(0, 0)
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
  // Grow the viewport along with the drawing. Anchor on the same point
  // of the newspaper, even if it was in a shallow title strip.
  function magnify(point) {
    if (turning) return
    print.classList.remove('gliding')
    enlarged = !enlarged
    print.classList.toggle('zoomed', enlarged)
    if (enlarged) {
      const image = picture.getBoundingClientRect()
      const size = Math.max(scale*1.65, Math.min(1650, width*3.4)/w)
      const fw = Math.min(width,w*size), fh = Math.min(height,h*size)
      const [l,t,r,b] = frames[step]
      const x = point ? (point.clientX-image.x)/image.width : (l+r)/200
      const y = point ? (point.clientY-image.y)/image.height : (t+b)/200
      paint(fw,fh,0,0,size)
      const start = narrow && !point
      print.scrollTo(start ? l*w*size/100 : x*w*size-fw/2, start ? t*h*size/100 : y*h*size-fh/2)
    } else {
      fit()
      print.scrollTo(0,0)
    }
    update()
  }
  return { mount, magnify, get position() { return anchor }, get enlarged() { return enlarged } }
}
