// The key is the arriving panel. All artwork and coordinates come from
// the same original scan. A passage can be played or scrubbed either way.
const passages = {
  '1905-10-15': {
    11: [1380, crossGutter, 10, tumble],
    12: [1350, crossGutter, 11, tumble],
  },
  '1905-10-22': {
    3: [1160, sinkBed, 2, [237,772],[816,770]],
    4: [900, sinkBed, 3, [816,770],[1390,770]],
    9: [1540, openSheet, [0,35,100,100]],
  },
  '1905-11-05': {
    // Keep the two bedposts still as the bedroom fills with water.
    3: [1120, flood, 2, [207,728],[832,725]],
    4: [1140, flood, 3, [832,725],[1444,725]],
  },
  '1905-12-03': {
    3: [1270, liftBed, 2],
    4: [1430, liftBed, 3],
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
    4: [1410, climb],
    6: [1270, openSheet, [0,59.3,100,100,'M0 59.3H100V80.7H76.53V100H0Z']],
    7: [1060, wakeInside],
  },
  '1908-07-26': {
    12: [1480, crossGutter, 11, stride],
    13: [1480, crossGutter, 12, stride],
    14: [1070, openSheet, [40,49.7,79.08,100]],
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
    13: [1250, swing],
    14: [690, register, [1112,2304],[1502,2335]],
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
  const u = ramp(t,.12,.88)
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
  const s = ramp(Math.min(t,1-t),0,.34)
  frame(between(half,whole,s))
  shade(half.path,1-s)
  shade(whole.path,s)
}

// The next picture is already in the corner of this one.
function wakeInside({a,b,frame,shade},t) {
  frame(between(a,b,ramp(t,.12,1)))
  shade(a.path,1-ramp(t,0,.32))
}

// The top of the first stalk meets the foot of the second. Follow
// the vine upward while the two printed borders are touching.
function climb({ctx,frame,a,b,height},t) {
  const joint = ramp(Math.min(t,1-t),0,.44)
  const fit = (height-8)/(a.ph+b.ph)
  const scale = mix(a.scale,fit,joint)
  const distance = (a.ph+b.ph)*scale/2+8
  const u = ramp(t,0,1)
  for (const [tile,stem,y,alpha] of [[a,972,u*distance,1-t],[b,1477,(u-1)*distance,t]]) {
    ctx.save()
    ctx.globalAlpha = ramp(alpha,0,.27)
    frame({...tile,scale},(tile.left+tile.pw/2-stem)*scale*joint,y)
    ctx.restore()
  }
}

// Register two drawings about the same landmark. Keep both captions whole
// and change the printed pose in a single frame at the point of contact.
function register({a,b,frame,width,height},t,p,q,at=.5) {
  function extent({left,top,pw,ph},[x,y,k=1]) {
    return [(x-left)*k,(y-top)*k,(left+pw-x)*k,(top+ph-y)*k]
  }
  const A = extent(a,p), B = extent(b,q)
  const [l,u,r,d] = A.map((v,i) => Math.max(v,B[i]))
  const scale = Math.min(width*.84/(l+r),height/(u+d))
  const [x,y,w,h] = t < at ? A : B
  const tile = t < at ? a : b
  const s = t < at ? ramp(t,0,at) : ramp(1-t,0,1-at)
  const k = scale*s
  frame({...tile,scale:mix(tile.scale,scale*(w+x)/tile.pw,s)},k*(l-r+w-x)/2,k*(u-d+h-y)/2)
}

// Bring the printed water up the bedposts, then let it rock back.
// Each waterline is traced around the feet in the original drawing.
function flood(scene,t,n,p,q) {
  const {ctx,scan} = scene
  register(scene,t,p,q,.61)
  const before = t < .61
  const wave = before ? ramp(t,0,.61) : .2*Math.sin(2*Math.PI*(t-.61)/.39)
  const base = n === 2 && before ? 873 : 870
  ctx.translate(0,base)
  ctx.scale(1,1+(n === 2 ? .32 : .18)*wave)
  ctx.translate(0,-base)
  ctx.clip(new Path2D(atmosphere['1905-11-05'][before ? n : n+1]))
  ctx.drawImage(scan,0,0)
}

// The floor stays put in the Mushroom Forest. Extend the wallpaper
// only where the sinking bed used to be, clear of the speech balloons.
function sinkBed(scene,t,n,p,q) {
  const {ctx,scan} = scene
  const at = .72
  register(scene,t,p,q,at)
  if (t >= at) return
  const first = n === 2
  const dy = (first ? 100 : 32)*ramp(t,0,at)
  const bed = new Path2D(first
    ? 'M17 467H96V501H85L84 531L95 528L125 585L145 554L167 544L175 514L218 522L222 599L299 605L398 611L398 577L389 552H458L444 581V754L454 780H25L23 509Z'
    : 'M603 575H681L675 622L700 666L724 665L731 625Q756 596 794 618L822 645L849 652L860 668L964 668L954 647Q964 639 986 644L1028 660L1028 675L1020 676L1020 772H611Z')
  ctx.save()
  ctx.clip(bed)
  function paper(x,y,w,h,edge) {
    for (let row=y+h;row<edge;row+=h) ctx.drawImage(scan,x,y,w,h,x,row,w,h)
  }
  if (first) {
    paper(15,435,84,32,678)
    paper(99,439,126,74,678)
    paper(225,546,164,50,678)
    paper(389,451,70,95,678)
    for (let x=15;x<445;x+=31) ctx.drawImage(scan,452,673,31,63,x,673,31,63)
  } else {
    paper(603,493,210,82,668)
    paper(813,609,220,27,668)
    for (let x=681;x<1031;x+=80) ctx.drawImage(scan,868,663,80,33,x,663,80,37)
  }
  ctx.restore()
  ctx.beginPath()
  ctx.rect(first ? 15 : 602,460,444,first ? 319 : 310)
  ctx.clip()
  ctx.translate(0,dy)
  ctx.clip(bed)
  ctx.drawImage(scan,0,0)
}

// The rail rises in two drawings. Give the shadow room to lengthen
// below it, keeping the feet attached, the carpet and captions still.
function liftBed(scene,t,n) {
  const {ctx,scan} = scene
  const first = n === 2
  const at = first ? .53 : .46
  // Nemo's head is just below the upper rule. Take the last 47 pixels
  // of the ascent with the camera so he never leaves the picture.
  register(scene,t,first ? [198,760] : [628,760],first ? [628,760] : [1044,713],at)
  if (first && t < at) {
    const dy = 55*ramp(t,0,at)
    ctx.drawImage(scan,12,409+dy,378,340-dy,12,409,378,340-dy)
    ctx.drawImage(scan,12,749,378,13,12,749-dy,378,13+dy)
    ctx.beginPath()
    ctx.moveTo(41,739-dy)
    ctx.lineTo(320,739-dy)
    ctx.lineTo(320-dy,747)
    ctx.lineTo(41,747)
    ctx.clip()
    ctx.drawImage(scan,50,700,250,48,41,739-dy,280,dy+9)
    return
  }
  if (first || t < at) {
    const dy = first ? 23*ramp(1-t,0,1-at) : -24*ramp(t,0,at)
    ctx.beginPath()
    ctx.rect(426,406,396,356)
    ctx.clip()
    if (dy > 0) ctx.drawImage(scan,426,415,396,16,426,406,396,dy+1)
    ctx.drawImage(scan,426,406,396,257,426,406+dy,396,257)
    ctx.drawImage(scan,426,663,396,99,426,663+dy,396,99-dy)
    return
  }
  if (t > .96) return
  // The loose slat pivots away from the bed into the printed position.
  ctx.save()
  ctx.clip(new Path2D('M982 657L1060 540L1091 537L1001 668Z'))
  ctx.drawImage(scan,65,0)
  ctx.restore()
  ctx.beginPath()
  ctx.rect(891,533,300,163)
  ctx.clip()
  ctx.translate(1080,541)
  ctx.rotate(.98*(1-ramp(t,at,.96)))
  ctx.translate(-1080,-541)
  ctx.clip(new Path2D(cutouts['1905-12-03'][4][0][1]))
  ctx.drawImage(scan,0,0)
}

// Match the gold bar, then swing by the knee caught on the arrow.
function swing(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[130,2236],[977,2226],.41)
  if (t < .41 || t >= .96) return
  ctx.translate(858,2050)
  const boy = new Path2D('M80 224L91 211L104 219L121 222Q129 180 142 203L153 214L172 166L193 178Q215 213 242 229Q267 218 275 251Q281 278 240 282L256 334L243 339L230 320L216 323L197 299L191 258L181 248L169 255Q145 270 125 257L104 242L93 259L81 258Z M215 278L222 296L231 304L230 282Z')
  ctx.save()
  // Borrow sky on the right and the exposed stem above his shoes.
  ctx.clip(new Path2D('M76 206H106V216H116L132 188L152 205L170 163L195 170L219 202L247 220L284 225V290H256L264 339H230L187 302L181 257L147 269L129 267L125 257H111L106 265H76Z'))
  ctx.drawImage(scan,1139,2215,88,175,75,165,210,175)
  ctx.drawImage(scan,995,2320,50,69,187,270,80,69)
  ctx.drawImage(scan,971,2234,11,28,113,202,11,56)
  ctx.drawImage(scan,998,2219,25,15,156,169,25,15)
  ctx.restore()
  ctx.translate(172,175)
  ctx.rotate(-.77*(1-ramp(t,.41,.96)))
  ctx.translate(-172,-175)
  ctx.clip(boy,'evenodd')
  ctx.drawImage(scan,-858,-2050)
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
