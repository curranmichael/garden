// One-based runs of panels that read together. Keep shared scenery and
// overlapping insets on their original sheet, even on a narrow screen.
const groups = {
  "1905-10-15": {
    wide: [[1,3],[4,7],[8,13]],
    narrow: [[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,11],[12,13]]
  },
  "1905-10-22": {
    wide: [[1,4],[5,12]],
    narrow: [[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10],[11,11],[12,12]]
  },
  "1905-11-05": {
    wide: [[1,4],[5,10],[11,12],[13,13]],
    narrow: [[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10],[11,11],[12,12],[13,13]]
  },
  "1905-12-03": {
    wide: [[1,5],[6,10],[11,12],[13,14]],
    narrow: [[1,1],[2,3],[4,5],[6,10],[11,12],[13,14]]
  },
  "1906-03-04": {
    wide: [[1,6],[7,10]],
    narrow: [[1,1],[2,2],[3,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]
  },
  "1906-07-22": {
    wide: [[1,2],[3,4],[5,6]],
    narrow: [[1,1],[2,2],[3,3],[4,4],[5,6]]
  },
  "1906-08-12": {
    wide: [[1,4],[5,7]],
    narrow: [[1,1],[2,2],[3,3],[4,4],[5,5],[6,7]]
  },
  "1908-07-26": {
    wide: [[1,10],[11,16]],
    narrow: [[1,5],[6,7],[8,8],[9,10],[11,12],[13,14],[15,16]]
  },
  "1905-12-17": {
    wide: [[1,6],[7,11],[12,13],[14,15]],
    narrow: [[1,1],[2,3],[4,6],[7,8],[9,9],[10,10],[11,11],[12,13],[14,15]]
  },
  "1905-12-24": {
    wide: [[1,5],[6,9],[10,14]],
    narrow: [[1,1],[2,3],[4,5],[6,6],[7,7],[8,8],[9,9],[10,10],[11,11],[12,12],[13,14]]
  }
}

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
