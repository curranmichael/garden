// One-based runs of panels that read together. Keep shared scenery and
// overlapping insets on their original sheet, even on a narrow screen.
const groups =
{
  "1905-10-15": {
    "wide": [[1,3],[4,7],[8,13]],
    "narrow": [[1,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,11],[12,13]]
  },
  "1905-10-22": {
    "wide": [[1,4],[5,12]],
    "narrow": [[1,4],[5,6],[7,7],[8,8],[9,9],[10,10],[11,11],[12,12]]
  },
  "1905-11-05": {
    "wide": [[1,4],[5,10],[11,12],[13,13]],
    "narrow": [[1,4],[5,5],[6,6],[7,7],[8,8],[9,10],[11,11],[12,12],[13,13]]
  },
  "1905-12-03": {
    "wide": [[1,5],[6,10],[11,12],[13,14]],
    "narrow": [[1,5],[6,10],[11,12],[13,14]]
  },
  "1906-03-04": {
    "wide": [[1,6],[7,10]],
    "narrow": [[1,3],[4,4],[5,5],[6,6],[7,7],[8,8],[9,9],[10,10]]
  },
  "1906-07-22": {
    "wide": [[1,2],[3,4],[5,6]],
    "narrow": [[1,2],[3,3],[4,4],[5,6]]
  },
  "1906-08-12": {
    "wide": [[1,4],[5,7]],
    "narrow": [[1,1],[2,2],[3,3],[4,4],[5,5],[6,7]]
  },
  "1908-07-26": {
    "wide": [[1,5],[6,10],[11,16]],
    "narrow": [[1,5],[6,7],[8,8],[9,10],[11,12],[13,14],[15,16]]
  },
  "1905-12-17": {
    "wide": [[1,6],[7,11],[12,13],[14,15]],
    "narrow": [[1,1],[2,3],[4,6],[7,8],[9,9],[10,10],[11,11],[12,13],[14,15]]
  },
  "1905-12-24": {
    "wide": [[1,5],[6,9],[10,14]],
    "narrow": [[1,5],[6,6],[7,7],[8,8],[9,9],[10,10],[11,11],[12,12],[13,14]]
  }
}

function bounds(stops) {
  const left = Math.min(...stops.map(s => s[0]))
  const top = Math.min(...stops.map(s => s[1]))
  const right = Math.max(...stops.map(s => s[2]))
  const bottom = Math.max(...stops.map(s => s[3]))
  return [left < 1 ? 0 : left, top < 1 ? 0 : top, right > 98 ? 100 : right, bottom > 98 ? 100 : bottom]
}

// All three layouts view the same continuous sheet. Only the window and
// the scale change. Coordinates here use the scan percentages in panels.js.
function compose(page, layout, anchor) {
  const {date} = page.dataset
  const stops = panels[date]
  const folio = page.querySelector('.folio')
  const print = page.querySelector('.print')
  const paper = page.querySelector('.paper-size')
  const picture = page.querySelector('.picture')
  const img = picture.firstElementChild
  const w = img.naturalWidth, h = img.naturalHeight
  const width = folio.clientWidth, height = folio.clientHeight
  const guided = layout === 'guided'
  const rows = layout === 'rows'
  const whole = [0,0,100,100]
  const ranges = groups[date][width < height ? 'narrow' : 'wide']
  const frames = guided ? ranges.map(([a,b]) => bounds(stops.slice(a-1,b))) : [whole]
  let step = guided ? Math.max(0, ranges.findIndex(([,b]) => b >= anchor)) : 0
  let enlarged = false, originalY = 0, scale, left, top, fw, fh
  print.className = 'print ' + layout
  picture.style.width = w + 'px'

  function paint(factor) {
    const sw = w*scale*factor, sh = h*scale*factor
    paper.style.width = fw*factor + 'px'
    paper.style.height = (rows ? sh : fh*factor) + 'px'
    picture.style.transform = `translate(${-sw*left/100}px,${-sh*top/100}px) scale(${scale*factor})`
  }
  function fit() {
    const [l,t,r,b] = frames[step]
    left = l
    top = t
    const x = w*(r-l)/100, y = h*(b-t)/100
    scale = rows ? Math.min(width/w, height*1.7/w, 1) : Math.min(width/x, height/y)
    fw = x*scale
    fh = Math.min(height, y*scale)
    print.style.width = fw + 'px'
    print.style.height = fh + 'px'
    paint(1)
  }
  fit()

  // Scroll to the next printed gutter. Where panels span rows (the forest,
  // the moon) overlap the two windows so none of the art can be skipped.
  const offsets = [0]
  if (rows) {
    const end = print.scrollHeight - print.clientHeight
    const gutters = stops.map(p => Math.round(p[1]*scale*h/100)).sort((a,b) => a-b)
    while (end - offsets.at(-1) > 2) {
      const y = offsets.at(-1)
      const next = gutters.findLast(g => g <= y+fh && g > y+fh*.42)
      offsets.push(end <= y+fh ? end : next ?? Math.round(y+fh*.9))
    }
    const [l,t,r,b] = stops[anchor-1]
    if (anchor > 1) step = nearest((t+b)*scale*h/200 - fh/2)
  }
  function nearest(y) {
    return offsets.reduce((best, pos, i) => Math.abs(y-pos) < Math.abs(y-offsets[best]) ? i : best, 0)
  }
  const count = rows ? offsets.length : frames.length
  const marks = find('#marks'), back = find('#back'), ahead = find('#ahead')

  function update() {
    back.disabled = step === 0
    ahead.disabled = step === count-1
    Array.from(marks.children).forEach((el,i) => {
      if (step === i) el.setAttribute('aria-current','step')
      else el.removeAttribute('aria-current')
    })
    zoom.setAttribute('aria-pressed', enlarged)
    find('#steps').hidden = enlarged || count < 2
  }

  function move(i) {
    if (i < 0 || i >= count || enlarged || turning) return
    step = i
    if (guided) {
      print.classList.toggle('gliding', moving)
      fit()
    } else print.scrollTo({top:offsets[i], behavior:moving ? 'smooth' : 'instant'})
    update()
  }

  function mount() {
    print.scrollTo(0, offsets[step] || 0)
    marks.replaceChildren()
    for (let i=0; i<count; i++) {
      const button = document.createElement('button')
      button.ariaLabel = `Part ${i+1} of ${count}`
      button.onclick = () => move(i)
      marks.append(button)
    }
    back.onclick = () => move(step-1)
    ahead.onclick = () => move(step+1)
    print.onscroll = rows ? () => {
      if (enlarged || turning || !print.isConnected) return
      const i = nearest(print.scrollTop)
      if (i !== step) { step = i; update() }
    } : null
    update()
  }
  function magnify(point) {
    if (turning) return
    print.classList.remove('gliding')
    enlarged = !enlarged
    print.classList.toggle('zoomed', enlarged)
    const box = print.getBoundingClientRect()
    const x = point ? point.clientX-box.left : fw/2
    const y = point ? point.clientY-box.top : fh/2
    const factor = Math.max(1.65, Math.min(4, 1650/(w*scale)))
    if (enlarged) originalY = print.scrollTop
    paint(enlarged ? factor : 1)
    if (enlarged) print.scrollTo(x*(factor-1), (y+originalY)*factor-y)
    else print.scrollTo(0,originalY)
    update()
  }
  function position() {
    if (guided) return ranges[step][0]
    if (!rows) return anchor
    const mid = ((enlarged ? originalY : print.scrollTop)+fh/2)*100/(scale*h)
    return Math.max(1, 1+stops.findIndex(([l,t,r,b]) => mid >= t && mid <= b))
  }
  return { mount, magnify, position, get enlarged() { return enlarged } }
}
