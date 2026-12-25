// The key is the arriving panel. All artwork and coordinates come from
// the same original scan. A passage can be played or scrubbed either way.
const passages = {
  '1905-10-15': {
    11: [1380, crossGutter, 10, tumble],
    12: [1350, crossGutter, 11, tumble],
  },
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
  '1908-07-26': {
    12: [1480, crossGutter, 11, stride],
    13: [1480, crossGutter, 12, stride],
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
  const poses = new Map()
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
      const cw = Math.round(width*density), ch = Math.round((height+12)*density)
      if (canvas.width !== cw) canvas.width = cw
      if (canvas.height !== ch) canvas.height = ch
    }
    const [,draw,...args] = link
    const edge = Math.min(t,1-t)
    canvas.style.opacity = ramp(edge,0,.07)
    // Retire the two separate prints while their shared image is on stage.
    tiles[i].print.style.opacity *= 1-ramp(t,.07,.11)*ramp(1-t,0,.35)
    tiles[i+1].print.style.opacity *= 1-ramp(1-t,.07,.11)*ramp(t,0,.35)
    for (const tile of tiles) {
      if (tile !== tiles[i] && tile !== tiles[i+1]) tile.print.style.opacity *= 1-.66*ramp(edge,.05,.36)
    }
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.save()
    draw({ctx,frame,shade,area,scan,poses,width,height,a:tiles[i],b:tiles[i+1]},clamp((t-.07)/.86,0,1),...args)
    ctx.restore()
  }
  return paint
}

function between(a,b,t) {
  return {left:mix(a.left,b.left,t), top:mix(a.top,b.top,t),
    pw:mix(a.pw,b.pw,t), ph:mix(a.ph,b.ph,t), scale:1/mix(1/a.scale,1/b.scale,t)}
}

// Open the paper across the gutter, carry one piece of ink through
// both drawings, and settle on the next printed pose. Cache just the
// silhouette and its backing, never a separate copy of the whole page.
function crossGutter(scene,t,n,prepare) {
  const {ctx,frame,scan,poses,width,height,a,b} = scene
  const pw = b.left+b.pw-a.left, top = Math.min(a.top,b.top)
  const ph = Math.max(a.top+a.ph,b.top+b.ph)-top
  const spread = {left:a.left,top,pw,ph,scale:Math.min(width*.94/pw,height/ph)}
  frame(between(t < .5 ? a : b,spread,ramp(Math.min(t,1-t),0,.30)))
  // An unpacked file: scan can't be sampled for the star-field grain.
  if (prepare === tumble && scan.src.startsWith('file:')) return
  const u = ramp(t,.16,.84)
  const [start,end] = [n,n+1].map(i => {
    if (i === n+u) return
    if (!poses.has(i)) poses.set(i,prepare(scan,i))
    const pose = poses.get(i)
    pose.patch(ctx)
    return pose
  })
  if (u === 0 || u === 1) return
  const pose = u < .5 ? start : end
  if (pose.step) return pose.step(ctx,start,end,u)
  const lift = Math.sin(Math.PI*u)
  ctx.save()
  ctx.translate(mix(start.x,end.x,u),mix(start.y,end.y,u)-start.lift*lift)
  ctx.rotate(start.turn*(u < .5 ? u : u-1))
  const scale = 1-start.tuck*lift
  ctx.scale(scale,scale)
  ctx.translate(-pose.x,-pose.y)
  ctx.clip(pose.path,'evenodd')
  ctx.drawImage(scan,0,0)
  ctx.restore()
  if (start.balloon) {
    ctx.clip(start.balloon)
    ctx.drawImage(scan,0,0)
  }
}

// Fill the silhouette once using nearby grains from the same star field.
// Ignore bright stars and the cutout itself when looking for a donor.
function nightSky(scan,n,path) {
  const sky = document.createElement('canvas')
  const w = sky.width = 405, h = sky.height = 326
  const x = [14,445,878][n-10], y = 1988
  const c = sky.getContext('2d',{willReadFrequently:true})
  c.translate(-x,-y)
  c.drawImage(scan,0,0)
  c.globalCompositeOperation = 'destination-out'
  c.lineWidth = 11
  c.lineJoin = 'round'
  c.fill(path)
  c.stroke(path)
  const src = c.getImageData(0,0,w,h).data
  const patch = c.createImageData(w,h)
  const pixels = new Uint32Array(src.buffer), fill = new Uint32Array(patch.data.buffer)
  const ceiling = [42,90,105][n-10]
  let seed = n
  const jitter = () => ((seed = Math.imul(seed,1664525)+1013904223 | 0)/2147483648)
  for (let i=0;i<w*h;i++) {
    if (src[i*4+3] === 255) continue
    for (let r=6; r<180; r+=3) {
      const u = i%w+Math.round(r*jitter()), v = Math.floor(i/w)+Math.round(r*.7*jitter())
      const j = (v*w+u)*4
      if (u<0 || u>=w || src[j+3] !== 255 || src[j+1]>ceiling) continue
      fill[i] = pixels[j/4]
      break
    }
  }
  c.putImageData(patch,0,0)
  return ctx => ctx.drawImage(sky,x,y)
}

function tumble(scan,n) {
  const [x,y,lift,turn,tuck] = {
    10:[197,2118,65,1.23,.34], 11:[620,2184,33,1.76,.24], 12:[1061,2195],
  }[n]
  const path = new Path2D(cutouts['1905-10-15'][n][0][1])
  const balloon = n === 10 && new Path2D('M322 2217L304 2211L323 2210Q319 2172 350 2178L390 2178Q421 2183 418 2215L415 2270Q413 2295 389 2294L347 2294Q320 2290 322 2260Z')
  return {x,y,lift,turn,tuck,path,balloon,patch:nightSky(scan,n,path)}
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

function stride(scan,n) {
  const [x,y,foot,floor] = [[164,1325,158,2153],[552,1255,482,2243],[922,1311,867,1957]][n-11]
  const pieces = cutouts['1908-07-26'][n].slice(1)
  const path = new Path2D(pieces.map(([,d]) => d).join(' '))
  const left = [0,353,696][n-11]
  const bed = document.createElement('canvas')
  bed.width = 353
  bed.height = 1167
  const paper = bed.getContext('2d')
  paper.translate(-left,-1153)
  paper.clip(path,'evenodd')
  paper.drawImage(scan,0,0)

  // Keep the riders together. The long legs bow under them while one
  // foot bears the weight. The short leg disappears behind the roof.
  function step(ctx,a,b,t) {
    const dx = mix(a.x,b.x,t)-x
    const dy = mix(a.y,b.y,t)-y+a.dip*Math.sin(Math.PI*t)
    const plant = ramp(t,.24,.79)
    const heel = mix(a.foot,b.foot,plant)-foot
    const lift = mix(a.floor,b.floor,plant)-floor-90*Math.sin(Math.PI*plant)
    ctx.drawImage(bed,0,0,353,417,left+dx,1153+dy,353,417)
    function leg(col,width,end,tx,ty) {
      let px = dx, py = dy
      for (let row=1568;row<2290;row+=24) {
        const u = Math.min(1,(row+24-1568)/(end-1568))
        const f = smooth(u)
        const x = mix(dx,tx,f)+64*f*(1-f)*Math.sin(2*Math.PI*t)
        const y = mix(dy,ty,col ? u : f)
        ctx.save()
        ctx.transform(1,0,(x-px)/24,1+(y-py)/24,left+col+px,row+py)
        ctx.drawImage(bed,col,row-1153,width,24,0,0,width,25.4)
        ctx.restore()
        px=x; py=y
      }
    }
    if (n === 12) {
      leg(0,204,2210,heel,lift)
      const reach = clamp(dx*.4,-65,39)
      leg(204,149,1795,reach,5-.42*reach)
    } else leg(0,353,floor-35,heel,lift)
  }
  return {x,y,foot,floor,dip:n === 11 ? 90 : 61,step,patch:skyline(scan,n,path)}
}

// The beds temporarily leave their panels. Reuse blank sky, the undivided
// part of the moon and the nearest repeated windows underneath the cutouts.
function skyline(image,n,path) {
  const x = [0,353,696][n-11], y = 1153
  const layer = document.createElement('canvas')
  layer.width = 353
  layer.height = 1167
  const c = layer.getContext('2d')
  c.translate(-x,-y)
  c.lineJoin = 'round'
  c.lineWidth = 10
  // The raised corner of panel 12 reaches all the way to the gutter.
  c.beginPath()
  c.rect(x+7,1160,336,1138)
  c.clip()
  c.fill(path,'evenodd')
  c.stroke(path)
  c.globalCompositeOperation = 'source-atop'
  function patch(dx,dy,w,h,sx,sy,sw=w,sh=h,slant=0) {
    c.save()
    c.transform(1,slant,0,1,dx,dy)
    c.drawImage(image,sx,sy,sw,sh,0,0,w,h)
    c.restore()
  }
  function sky(sx,sy,w,h) {
    for(let i=x;i<x+353;i+=w) for(let j=y;j<2320;j+=h) patch(i,j,w,h,sx,sy)
  }
  function moon(cx,cy) {
    c.save()
    c.beginPath()
    c.ellipse(cx,cy,73,76,0,0,7)
    c.clip()
    c.globalCompositeOperation = 'source-over'
    c.translate(cx,cy)
    patch(-14,-75,28,150,1041,1480,28,159)
    for(let i=0;i<2;i++) {
      patch(-70,-75,58,150,974,1480,55,159)
      c.scale(-1,1)
    }
    c.restore()
  }
  if (n === 11) {
    sky(20,1388,37,85)
    moon(95,1617)
    patch(86,1785,168,150,534,1817,121,177,-.41)
    patch(84,1906,175,203,533,1971,126,178,-.19)
    patch(95,2088,144,93,542,2144,117,95,-.04)
  } else if (n === 12) {
    sky(625,1230,59,63)
    moon(572,1465)
    for(let x=491;x<=655;x+=44) patch(x,1543,44,318,530,1560,42,239)
    patch(495,1541,145,21,547,1547,30,14)
    patch(417,1611,78,251,419,1650,32,248,-.65)
    patch(466,1847,105,374,539,1826,116,377,-.065)
    patch(439,2192,100,79,539,2214,100,70)
  } else {
    sky(1001,1267,25,197)
    patch(819,1792,65,54,796,1794,38,54,-.02)
    for(let x=886;x<966;x+=21) patch(x,1794,21,61,944,1797,19,61)
    for(let y=1826;y<1990;y+=66) for(let x=770;x<960;x+=47)
      patch(x,y,47,66,787,1826,48,65)
  }
  return ctx => ctx.drawImage(layer,x,y)
}
