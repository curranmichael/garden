// The key is the arriving panel. All artwork and coordinates come from
// the same original scan. A passage can be played or scrubbed either way.
const passages = {
  '1905-10-22': {
    9: [1540, openSheet, [0,35,100,100]],
  },
  '1905-11-05': {
    // Keep the two bedposts still as the bedroom fills with water.
    3: [810, register, [207,728],[832,725]],
    4: [810, register, [832,725],[1444,725]],
  },
  '1905-12-03': {
    9: [1650, openSheet, [0,33.71,100,82.16]],
  },
  '1906-03-04': {
    8: [1230, openSheet, [0,50.13,100,81.88,'M0 50.13H100V81.88H76.58V74.79H0Z']],
  },
  '1906-07-22': {
    4: [1260, openEyes],
    6: [1060, wakeInside],
  },
  '1906-08-12': {
    6: [1270, openSheet, [0,59.3,100,100,'M0 59.3H100V80.7H76.53V100H0Z']],
    7: [1060, wakeInside],
  },
  '1905-12-17': {
    // Nemo's head turns from one group of toys to the next.
    12: [810, register, [1301,1756,.72],[320,2188]],
    13: [670, register, [320,2188],[731,2180,.9]],
    14: [670, register, [731,2180,.9],[1036,2180,.9]],
  },
  '1905-12-24': {
    // Match the fist on the reins, then the bar of the weather vane.
    8: [720, register, [1481,922],[246,1327]],
    13: [790, register, [130,2236],[977,2226]],
  },
}

const ramp = (v,a,b) => smooth(clamp((v-a)/(b-a),0,1))

// A single transparent layer over the strip, used only during a crossing.
// Its buffer stays the same size as the paper opens and closes.
function passageLayer(folio, scan, tiles) {
  const canvas = document.createElement('canvas')
  canvas.className = 'passage'
  canvas.hidden = true
  const ctx = canvas.getContext('2d')
  folio.append(canvas)
  const w = scan.naturalWidth, h = scan.naturalHeight
  let density, width, height

  function frame({left,top,pw,ph,scale}, dx=0, dy=0) {
    const x = (width-pw*scale)/2+dx, y = (height+12-ph*scale)/2+dy
    ctx.setTransform(density,0,0,density,0,0)
    ctx.strokeStyle = '#edc780'
    ctx.lineWidth = 1
    ctx.strokeRect(x-3,y-3,pw*scale+6,ph*scale+6)
    ctx.translate(x,y)
    ctx.scale(scale,scale)
    ctx.translate(-left,-top)
    ctx.beginPath()
    ctx.rect(left,top,pw,ph)
    ctx.clip()
    ctx.drawImage(scan,0,0)
  }

  function shade(path,opacity) {
    if (!path || opacity <= 0) return
    ctx.save()
    ctx.scale(w/100,h/100)
    ctx.globalAlpha = opacity
    ctx.fillStyle = '#06162dda'
    ctx.fill(new Path2D('M0 0H100V100H0Z'+path),'evenodd')
    ctx.restore()
  }

  function area([l,t,r,b,path]) {
    const pw = w*(r-l)/100, ph = h*(b-t)/100
    return {left:l*w/100,top:t*h/100,pw,ph,path,scale:Math.min(width*.91/pw,height/ph)}
  }

  function paint(link,i,t) {
    if (!link) {
      canvas.hidden = true
      return
    }
    if (canvas.hidden) {
      canvas.hidden = false
      width = folio.clientWidth
      height = folio.clientHeight-12
      density = Math.min(devicePixelRatio,2,Math.sqrt(1900000/(width*height)))
      canvas.width = Math.round(width*density)
      canvas.height = Math.round((height+12)*density)
    }
    const [,draw,...args] = link
    const edge = Math.min(t,1-t)
    canvas.style.opacity = ramp(edge,0,.07)
    // Retire the two separate prints while their shared image is on stage.
    tiles[i].print.style.opacity *= 1-ramp(t,0,.08)*ramp(1-t,0,.35)
    tiles[i+1].print.style.opacity *= 1-ramp(1-t,0,.08)*ramp(t,0,.35)
    for (const tile of tiles) {
      if (tile !== tiles[i] && tile !== tiles[i+1]) tile.print.style.opacity *= 1-.66*ramp(edge,.05,.36)
    }
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.save()
    draw({ctx,frame,shade,area,scan,width,height,a:tiles[i],b:tiles[i+1]},clamp((t-.07)/.86,0,1),...args)
    ctx.restore()
  }
  return paint
}

function between(a,b,t) {
  return {left:mix(a.left,b.left,t), top:mix(a.top,b.top,t),
    pw:mix(a.pw,b.pw,t), ph:mix(a.ph,b.ph,t), scale:1/mix(1/a.scale,1/b.scale,t)}
}

// Reunite the pictures on their original sheet, then follow the next one.
function openSheet({a,b,frame,shade,area},t,bounds) {
  const half = t < .5 ? a : b
  const whole = area(bounds)
  const s = ramp(Math.min(t,1-t),0,.41)
  frame(between(half,whole,s))
  shade(half.path,1-s)
  shade(whole.path,s)
}

// The next picture is already in the corner of this one.
function wakeInside({a,b,frame,shade},t) {
  frame(between(a,b,ramp(t,.12,1)))
  shade(a.path,1-ramp(t,0,.32))
}

// Register two drawings about the same landmark. Keep both captions whole
// and change the printed pose in a single frame at the point of contact.
function register({a,b,frame,width,height},t,p,q) {
  function extent({left,top,pw,ph},[x,y,k=1]) {
    return [(x-left)*k,(y-top)*k,(left+pw-x)*k,(top+ph-y)*k]
  }
  const A = extent(a,p), B = extent(b,q)
  const [l,u,r,d] = A.map((v,i) => Math.max(v,B[i]))
  const scale = Math.min(width*.84/(l+r),height/(u+d))
  const [x,y,w,h] = t < .5 ? A : B
  const tile = t < .5 ? a : b
  const s = smooth(1-Math.abs(2*t-1))
  const k = scale*s
  frame({...tile,scale:mix(tile.scale,scale*(w+x)/tile.pw,s)},k*(l-r+w-x)/2,k*(u-d+h-y)/2)
}

// Close the next drawing's eyes with its predecessor's printed lids.
// As the two halves part, the pupils underneath are the original ones.
function openEyes(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[69,1197],[1030,1232])
  if (t < .5 || t >= .9) return
  const opening = ramp(t,.53,.90)
  ctx.clip(new Path2D(cutouts['1906-07-22'][4][0][1]))
  for (const [x,y,px,py,scale] of [[1030,1232,69,1197,.88],[1213,1198,234,1178,.69]]) {
    ctx.save()
    ctx.translate(x,y)
    ctx.beginPath()
    ctx.rect(-60,-60,120,120)
    ctx.ellipse(0,0,58,72*opening,0,0,Math.PI*2)
    ctx.clip('evenodd')
    ctx.drawImage(scan,px-60*scale,py-60*scale,120*scale,120*scale,-60,-60,120,120)
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = '#b4c3b9'
    ctx.fillRect(-60,-60,120,120)
    ctx.restore()
  }
}
