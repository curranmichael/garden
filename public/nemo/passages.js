// The key is the arriving panel. All artwork and coordinates come from
// the same original scan. A passage can be played or scrubbed either way.
const passages = {
  '1905-10-15': {
    3: [1140, enterSomnus],
    5: [1370, flight, 4],
    6: [1090, flight, 5],
    7: [1140, flight, 6],
    8: [1140, flight, 7],
    9: [1370, stumble],
    10: [1390, flight, 9],
    11: [1380, crossGutter, 10, tumble],
    12: [1350, crossGutter, 11, tumble],
  },
  '1905-10-22': {
    3: [1160, sinkBed, 2, [237,772],[816,770]],
    4: [900, sinkBed, 3, [816,770],[1390,770]],
    8: [1560, relay, 7, forestWalk, 10, .063, 5],
    9: [1540, openSheet, [0,35,100,100]],
    10: [1380, turnCap],
    11: [1390, relay, 10, tipCap, 34, -.43, 1, .43],
  },
  '1905-11-05': {
    // Keep the two bedposts still as the bedroom fills with water.
    3: [1120, flood, 2, [207,728],[832,725]],
    4: [1140, flood, 3, [832,725],[1444,725]],
    7: [1440, relay, 6, stepOff, 4, .21],
    8: [1540, dive],
    9: [1430, crossGutter, 8, castOff],
    10: [1580, relay, 9, sweptAway, -39, -.13],
  },
  '1905-12-03': {
    3: [1270, liftBed, 2],
    4: [1430, liftBed, 3],
    6: [1630, relay, 5, bank, 14, .18, 1, -.72],
    7: [1460, orbit],
    9: [1650, openSheet, [0,33.71,100,82.16]],
    13: [1390, crossGutter, 12, escapeMoon],
  },
  '1906-03-04': {
    3: [1600, crossGutter, 2, enterGates],
    5: [1490, crossGutter, 4, enterGates],
    8: [1230, openSheet, [0,50.13,100,81.88,'M0 50.13H100V81.88H76.58V74.79H0Z']],
    9: [1280, banners],
  },
  '1906-07-22': {
    3: [1620, procession],
    4: [1260, openEyes],
    5: [1320, openJaw],
    6: [1060, wakeInside],
  },
  '1906-08-12': {
    3: [1620, crossGutter, 2, firstLeaf],
    4: [1410, climb],
    5: [1320, unfurl],
    6: [1270, openSheet, [0,59.3,100,100,'M0 59.3H100V80.7H76.53V100H0Z']],
    7: [1060, wakeInside],
  },
  '1908-07-26': {
    2: [980, growBed, 1],
    3: [980, growBed, 2],
    4: [1080, growBed, 3],
    5: [1170, firstStep],
    9: [1040, upend, [877,690],[1164,686],true],
    10: [1040, upend, [1164,686],[1629,658],false],
    12: [1480, crossGutter, 11, stride],
    13: [1480, crossGutter, 12, stride],
    14: [1070, openSheet, [40,49.7,79.08,100]],
  },
  '1905-12-17': {
    4: [1450, crossGutter, 3, snowshoe],
    6: [1450, iceFloe],
    9: [1390, city],
    // Nemo's head turns from one group of toys to the next.
    12: [810, register, [1301,1756,.72],[320,2188]],
    13: [670, register, [320,2188],[731,2180,.9]],
    14: [670, register, [731,2180,.9],[1036,2180,.9]],
  },
  '1905-12-24': {
    4: [1470, arrivals],
    7: [1250, chimney],
    // Match the fist on the reins, then the bar of the weather vane.
    8: [720, register, [1481,922],[246,1327]],
    9: [1570, crossGutter, 8, roofRun],
    11: [1630, spillOver],
    12: [1330, reins],
    13: [1250, swing],
    14: [690, register, [1112,2304],[1502,2335]],
  },
}

const ramp = (v,a,b) => smooth(clamp((v-a)/(b-a),0,1))

// A single transparent layer over the strip, used only during a crossing.
// Its buffer stays the same size as the paper opens and closes.
function passageLayer(folio, scan, tiles, date, anchor) {
  const canvas = document.createElement('canvas')
  canvas.className = 'passage'
  canvas.hidden = true
  const ctx = canvas.getContext('2d')
  folio.append(canvas)
  const w = scan.naturalWidth, h = scan.naturalHeight
  const poses = new Map()
  if (moving && !scan.src.startsWith('file:')) {
    if (date === '1905-10-15') warm([4,5,6,7,8,impact,9,10,11,12],n => racingPose(scan,poses,n))
    if (date === '1905-12-03') warm([5,6],n => poses.set(n,bank(scan,n)))
  }
  let density, width, height

  // Prepare one sky per idle interval, nearest the reader first.
  // A drag can also request the same repair before its turn arrives.
  function warm(order,prepare) {
    order.sort((a,b) => Math.abs(a-anchor)-Math.abs(b-anchor))
    function next() {
      if (!scan.isConnected || !moving) return
      const n = order.shift()
      if (!poses.has(n)) prepare(n)
      if (order.length) requestIdleCallback(next)
    }
    window.requestIdleCallback?.(next)
  }

  function frame({left,top,pw,ph,scale}, dx=0, dy=0, underlay) {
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
    underlay?.(ctx)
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
    draw({ctx,frame,shade,area,scan,poses,width,height,density,a:tiles[i],b:tiles[i+1]},clamp((t-.07)/.86,0,1),...args)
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
function joinFrames({frame,width,height,a,b},t) {
  const pw = b.left+b.pw-a.left, top = Math.min(a.top,b.top)
  const ph = Math.max(a.top+a.ph,b.top+b.ph)-top
  const spread = {left:a.left,top,pw,ph,scale:Math.min(width*.94/pw,height/ph)}
  frame(between(t < .5 ? a : b,spread,ramp(Math.min(t,1-t),0,.30)))
}

function crossGutter(scene,t,n,prepare) {
  const {ctx,scan,poses} = scene
  joinFrames(scene,t)
  // An unpacked file: scan can't be sampled for the star-field grain.
  if (prepare === tumble && scan.src.startsWith('file:')) return
  const u = ramp(t,.12,.88)
  const [start,end] = [n,n+1].map(i => {
    if (i === n ? u === 0 : u === 1) return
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
  const scale = 1-(u < .5 ? start.tuck : start.exit ?? start.tuck)*lift
  ctx.scale(scale,scale)
  ctx.translate(-pose.x,-pose.y)
  ctx.clip(pose.path,'evenodd')
  ctx.drawImage(scan,0,0)
  ctx.restore()
  if (start.foreground) {
    ctx.clip(start.foreground)
    ctx.drawImage(scan,0,0)
  }
}

// The last three stages of the fall share the same sky repair as
// the release from the reins, so changing direction reuses the pose.

function tumble(scan,n) {
  const [x,y,lift,turn,tuck] = {
    10:[197,2118,65,1.23,.34], 11:[620,2184,33,1.76,.24], 12:[1061,2195],
  }[n]
  const path = new Path2D(cutouts['1905-10-15'][n][0][1])
  const balloon = n === 10 && new Path2D('M322 2217L304 2211L323 2210Q319 2172 350 2178L390 2178Q421 2183 418 2215L415 2270Q413 2295 389 2294L347 2294Q320 2290 322 2260Z')
  const box = [[14,1988,405,326],[445,1988,405,326],[878,1988,405,326]][n-10]
  const sample = [[177,2250,48,37],[640,2024,44,55],[917,2040,58,94]][n-10]
  return {x,y,lift,turn,tuck,path,foreground:balloon,size:1,patch:patchPaper(scan,path,box,sample)}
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
  const box = first ? [15,465,455,279] : [602,573,434,134]
  reveal(scene,n,bed,box,ctx => {
    ctx.drawImage(scan,0,0)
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
  })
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
  // Borrow sky on the right and the exposed stem above his shoes.
  reveal(scene,13,boy,[70,164,217,176],ctx => {
    ctx.drawImage(scan,1139,2214,88,176,70,164,217,176)
    ctx.drawImage(scan,995,2320,50,69,187,270,80,69)
    ctx.drawImage(scan,963,2307,25,17,105,257,25,17)
    ctx.drawImage(scan,971,2234,11,28,113,191,11,67)
    ctx.drawImage(scan,984,2219,34,15,124,169,59,15)
  })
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

// The slippers stay on the rug. Raise the rail and the sleepers together,
// feeding more post and shadow out from under the bed. The notches in
// the moving edge leave McCay's hand lettering in place.
function growBed({ctx,scan,frame,a,b},t,n) {
  const [l,r,post,rail,rise,ceiling,edge] = [
    [32,330,317,373,33,211,''],
    [378,684,673,340,43,107,'H535V143L539 148H559V164'],
    [714,1026,1010,297,28,85,'H916V129L902 135L916 142V179L926 186'],
  ][n-1]
  const at = .67
  const dy = rise*ramp(t,.04,at)
  frame(t < at ? a : b)
  if (t >= at || !dy) return
  const foot = 405
  ctx.drawImage(scan,l,rail,post-l,foot-rail,l,rail-dy-1,post-l,foot-rail+1+dy)
  ctx.clip(new Path2D(`M${l} ${ceiling}${edge}H${r}V290H${post}V${rail}H${l}Z`))
  ctx.drawImage(scan,l,ceiling+dy,r-l,rail-ceiling-dy,l,ceiling,r-l,rail-ceiling-dy)
  if (n === 2) {
    // Nemo leans back from his balloon as the mattress lifts.
    ctx.beginPath()
    ctx.rect(469,107,102,99)
    ctx.clip()
    const lean = dy*.0045
    ctx.transform(1,0,lean,1,-(206+dy)*lean,-dy)
    ctx.clip(new Path2D('M463 106H534V147H553V166H570V258H463Z'))
    ctx.drawImage(scan,0,0)
  }
}

// Plant the first walking leg just behind the slippers.
function firstStep({ctx,scan,frame,a,b},t) {
  const at = .29
  frame(t < at ? a : b)
  if (t < at || t >= .95) return
  const u = ramp(t,at,.95)
  const leg = new Path2D('M1459 269L1476 264Q1517 348 1548 393Q1576 403 1534 422L1523 395Z')
  ctx.save()
  ctx.clip(new Path2D('M1448 259H1479L1502 316L1572 398L1539 425L1517 428L1511 396Z'))
  ctx.drawImage(scan,1443,223,40,36,1447,258,60,31)
  ctx.drawImage(scan,1543,342,69,37,1448,289,108,71)
  ctx.drawImage(scan,1566,360,59,69,1490,360,83,69)
  ctx.restore()
  ctx.translate(1467,267)
  ctx.rotate(.5*(1-u))
  ctx.scale(1,.92+.08*u)
  ctx.translate(-1467,-267)
  ctx.clip(leg)
  ctx.drawImage(scan,0,0)
}

// The moon holds its place while the bed tips from side to side.
// The striped pajamas swing about the shoulder, clear of the lettering.
function upend(scene,t,p,q,arriving) {
  const {ctx,scan} = scene
  register(scene,t,p,q)
  if (arriving !== (t >= .5)) return
  const shear = arriving ? .22*smooth(2-2*t) : -.12*smooth(2*t)
  ctx.beginPath()
  ctx.rect(1263,551,116,87)
  ctx.clip()
  ctx.save()
  ctx.clip(new Path2D('M1267 553H1369V598L1329 607L1311 639L1272 624L1282 598L1267 574Z'))
  for (let x=1262;x<1370;x+=32) ctx.drawImage(scan,1060,498,32,54,x,551,32,91)
  ctx.restore()
  ctx.transform(1,0,shear,1,-638*shear,0)
  ctx.clip(new Path2D(cutouts['1908-07-26'][9][0][1]))
  ctx.drawImage(scan,0,0)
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
      leg(204,149,1795,reach,2-.42*reach)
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
  if (n === 12) c.clip(new Path2D('M359 1160H689V1339L654 1374V1400H689V2290H359Z'))
  c.fill(path,'evenodd')
  c.stroke(path)
  // Feather the mask only within blank sky, away from the lettering.
  c.save()
  c.beginPath()
  c.rect(x+16,1285,n === 11 ? 223 : 262,n === 12 ? 218 : 408)
  if (n === 11) c.rect(35,1693,114,52)
  c.clip()
  c.shadowColor = '#000'
  c.shadowBlur = 38
  c.fill(path,'evenodd')
  c.restore()
  if (n === 11) c.fill(new Path2D('M94 1771L200 1714L245 1679V2078L222 2091V2168L111 2164L92 2088Z'))
  if (n === 13) c.fillRect(800,1827,170,133)
  c.globalCompositeOperation = 'source-atop'
  function patch(dx,dy,w,h,sx,sy,sw=w,sh=h,slant=0) {
    c.save()
    c.transform(1,slant,0,1,dx,dy)
    c.drawImage(image,sx,sy,sw,sh,0,0,w,h)
    c.restore()
  }
  function sky(sx,sy,w,h) {
    for (let i=x;i<x+353;i+=w) for (let j=y-(i*7%h);j<2320;j+=h) patch(i,j,w,h,sx,sy)
  }
  function moon(cx,cy) {
    c.save()
    c.beginPath()
    c.ellipse(cx,cy,73,76,0,0,7)
    c.clip()
    c.globalCompositeOperation = 'source-over'
    // Reflect the unbroken lower arc of panel 8 above the horizon.
    c.translate(cx,cy)
    for (let side=0;side<2;side++) {
      patch(-73,-1,146,77,804,689,146,76)
      c.scale(1,-1)
    }
    c.restore()
  }
  if (n === 11) sky(24,1687,40,48)
  else sky(625,1230,59,63)
  if (n === 11) {
    moon(95,1617)
    for (let i=0;i<3;i++) patch(90+i*50,1770-i*25,50,130,786,1804,41,109,-.39)
    // Taper the borrowed facade to match this side of the street.
    for (let i=0;i<54;i++) {
      const t = i/54, u = i%27/27
      patch(85+i*3,1848-168*t,3,256+124*t,534+119*u,1835-48*u,4.45,310+56*u,-.18)
    }
    for (let i=0;i<5;i++) patch(100+i*29,2082-i*4,29,91+i*5,224,2065,24,120,-.1)
  } else if (n === 12) {
    moon(572,1465)
    for (let x=493;x<660;x+=42) patch(x,1550,42,299,532,1553,42,243)
    patch(660,1421,11,229,660,1635,11,122)
    patch(438,1601,57,264,416,1632,35,270,-.57)
    patch(429,1563,42,77,407,1587)
    patch(466,1847,105,374,539,1826,116,377,-.065)
    patch(465,2145,71,61,543,2157,71,62,.02)
    patch(438,2206,98,47,536,2228)
    patch(437,2253,96,22,384,2253,49,19)
    patch(563,1806,62,30,629,1777,30,30,-.22)
  } else {
    patch(819,1788,60,56,785,1796,46,56,-.06)
    for (let x=899;x<966;x+=17) patch(x,1795,17,42,943,1799)
    for (let y=1826;y<1990;y+=67) for (let x=780;x<970;x+=45)
      patch(x,y,45,67,x < 870 ? 790 : 933,1828,x < 870 ? 46 : 35,67)
    patch(773,1937,27,57,738,1937)
  }
  return ctx => ctx.drawImage(layer,x,y)
}

function reveal({ctx,poses},key,path,box,paint) {
  if (!poses.has(key)) poses.set(key,backing(path,box,paint))
  poses.get(key)(ctx)
}

// Prepare a soft-edged repair, with a few pixels of solid coverage
// beyond the outline to hide the printed ink under the moving cutout.
function backing(path,[x,y,w,h],paint) {
  const layer = document.createElement('canvas')
  layer.width = w
  layer.height = h
  const c = layer.getContext('2d')
  c.translate(-x,-y)
  c.lineJoin = 'round'
  c.lineWidth = 11
  c.shadowBlur = 21
  c.shadowColor = 'black'
  c.fill(path)
  c.stroke(path)
  c.shadowColor = 'transparent'
  c.globalCompositeOperation = 'source-atop'
  paint(c)
  return ctx => ctx.drawImage(layer,x,y)
}

// Carry the adjacent horizontal lines across Nemo's old position,
// then put the diagonal of the whale's back in front of them.
function castOff(scan,n) {
  const path = new Path2D(cutouts['1905-11-05'][n][0][1])
  const first = n === 8
  const patch = backing(path,first ? [186,1553,213,210] : [627,1574,320,192],ctx => {
    ctx.drawImage(scan,0,0)
    if (first) {
      ctx.drawImage(scan,192,1568,105,39,290,1567,100,39)
      ctx.drawImage(scan,323,1492,126,73,188,1607,204,78)
      ctx.drawImage(scan,152,1682,49,77,192,1684,100,77)
      ctx.clip(new Path2D('M190 1764Q245 1701 335 1664V1764H190Z'))
      ctx.transform(1,-.18,0,1,195,1725)
      ctx.drawImage(scan,330,1600,112,101,0,-67,150,122)
    } else {
      for (let y=1580;y<1760;y+=41) {
        ctx.drawImage(scan,667,1558,111,41,636,y,140,41)
        ctx.save()
        ctx.transform(-1,0,0,1,1552,0)
        ctx.drawImage(scan,667,1558,111,41,606,y,170,41)
        ctx.restore()
      }
    }
  })
  return {x:first ? 274 : 766,y:first ? 1660 : 1670,lift:71,turn:.44,tuck:.06,exit:.29,path,patch}
}

// Continue the Moon's curved rim from a neighboring arc of the same circle.
function escapeMoon(scan,n) {
  const first = n === 12
  const path = new Path2D(cutouts['1905-12-03'][n][first ? 0 : 1][1])
  const patch = backing(path,first ? [615,1960,156,126] : [986,2096,254,206],ctx => {
    ctx.drawImage(scan,0,0)
    if (first) {
      ctx.transform(1,-.204,0,1,0,127)
      for (let x=615;x<770;x+=42) ctx.drawImage(scan,593,1961,32,132,x,1961,42,150)
    } else {
      ctx.save()
      ctx.translate(720,2737)
      ctx.rotate(.22)
      ctx.drawImage(scan,-720,-2737)
      ctx.rotate(-.085)
      ctx.drawImage(scan,1011,2029,91,105,291,-708,91,105)
      ctx.restore()
      ctx.drawImage(scan,920,2143,80,132,1034,2205,114,95)
    }
  })
  return {x:first ? 692 : 1111,y:first ? 2027 : 2196,lift:-53,turn:.35,tuck:-.16,exit:.25,path,patch}
}

// Match the large white fang. The lip clears it just before the carriage is revealed.
function openJaw(scene,t) {
  const {ctx,scan,shade,b} = scene
  const at = .62
  register(scene,t,[1260,1462],[540,2195],at)
  if (t >= at) return shade(b.path,1)
  const open = ramp(t,.16,at)
  if (!open) return
  const lip = new Path2D('M981 1279H1353L1370 1291L1404 1326L1410 1398L1406 1417L1365 1416Q1341 1391 1320 1429Q1298 1448 1274 1451L1225 1466Q1200 1471 1141 1448Q1056 1458 985 1418Z')
  ctx.clip(lip)
  ctx.clip(new Path2D('M900 1250H1460V1479H900Z M973 1420Q974 1408 995 1397Q997 1422 1015 1426V1444H971Z M1114 1454Q1122 1430 1126 1416Q1153 1434 1146 1466H1114Z M1223 1463Q1263 1432 1260 1381Q1293 1399 1288 1453L1250 1477Z'),'evenodd')
  ctx.drawImage(scan,378,1985,281,178,950,1335,478,139)
  ctx.translate(0,1280)
  ctx.scale(1,1-.31*open)
  ctx.translate(0,-1280)
  ctx.clip(lip)
  ctx.drawImage(scan,0,0)
  ctx.drawImage(scan,1060,1378,44,72,1108,1412,43,51)
  ctx.drawImage(scan,1168,1388,44,65,1225,1382,67,88)
}

// The tumbling cap shows its top, turns edge on, then shows its gills.
function turnCap(scene,t) {
  const {ctx,scan} = scene
  const first = t < .5
  const a = [175,1814], b = [579,1810]
  register(scene,t,a,b)
  if (t === 0 || t === 1) return
  const cap = new Path2D(cutouts['1905-10-22'][first ? 9 : 10][1][1])
  ctx.save()
  if (first) {
    ctx.clip(new Path2D('M45 1912Q63 1716 185 1725L296 1732Q328 1787 256 1857V1925H220L190 1903Q68 1942 45 1912Z'))
    for (let y=1923;y>=1716;y-=13) ctx.drawImage(scan,8,1926,308,13,8+.18*(1923-y),y,308,14)
  } else {
    ctx.clip(new Path2D('M460 1882Q463 1731 564 1718Q689 1675 706 1761L661 1855L682 1887L643 1927H615L596 1893Q476 1950 460 1882Z'))
    for (let x=455;x<710;x+=133) ctx.drawImage(scan,726,1634,133,244,x,1691,133,244)
  }
  ctx.restore()
  const [x,y] = first ? a : b
  ctx.translate(x,y)
  ctx.rotate(-.48)
  ctx.scale(1,.21+.79*Math.abs(Math.cos(Math.PI*t)))
  ctx.rotate(.48)
  ctx.translate(-x,-y)
  ctx.clip(cap)
  ctx.drawImage(scan,0,0)
}

// The wind catches the six standards in succession. Follow the N
// from the palace steps to its windblown twin over the galloping zebras.
function banners(scene,t) {
  const {ctx,scan,shade,a} = scene
  const at = .62
  register(scene,t,[1353,1244],[301,1815],at)
  if (t >= at) return
  shade(a.path,1)
  const s = t/at
  for (const [i,x] of [1139,1247,1352,1474,1608,1719].entries()) {
    const wave = (.031*Math.sin(9*s-i*.86)+.048)*ramp(s,.04*i,.62+.04*i)
    ctx.save()
    ctx.transform(1,0,wave,1,-1194*wave,0)
    ctx.drawImage(scan,x-46,1194,85,124,x-46,1194,85,124)
    ctx.restore()
  }
}

// The ribbed shelter opens from the stalk beneath Nemo's feet.
function unfurl(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[1481,876],[312,1988],.29)
  if (t < .29 || t > .95) return
  const u = ramp(t,.29,.8)
  const fold = 1-u-.07*Math.sin(Math.PI*ramp(t,.8,.95))
  const leaf = new Path2D('M58 2033Q88 1973 270 1978L390 1978Q544 1978 582 2037L543 2050L514 2064L459 2069L383 2075H236L125 2057Z')
  for (const [l,r,pivot,s] of [[54,250,250,-1],[380,584,380,1]]) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(l,1971,r-l,105)
    ctx.clip()
    ctx.save()
    ctx.clip(leaf)
    ctx.drawImage(scan,55,2080,180,96,l,1975,r-l,105)
    ctx.restore()
    ctx.translate(pivot,0)
    ctx.transform(1-.67*fold,.09*s*fold,0,1,0,0)
    ctx.translate(-pivot,0)
    ctx.clip(leaf)
    ctx.drawImage(scan,0,0)
    ctx.restore()
  }
}

// The floe rocks in front of a still horizon.
function iceFloe(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[1244,631],[1498,624],.29)
  if (t < .29 || t > .97) return
  const u = ramp(t,.29,.97), wave = Math.sin(2*Math.PI*u)
  ctx.beginPath()
  ctx.rect(1357,388,300,324)
  ctx.clip()
  ctx.save()
  ctx.clip(new Path2D('M1355 634L1399 628L1415 625L1440 623V501L1471 448L1537 407L1620 388H1658V673L1618 688L1576 701L1554 706H1355Z'))
  for (let x=1439;x<1660;x+=46) for (let y=390;y<536;y+=73) ctx.drawImage(scan,1606,459,46,73,x,y,46,73)
  for (let x=1354;x<1660;x+=61) for (let y=536;y<705;y+=54) ctx.drawImage(scan,1589,541,61,54,x,y,61,54)
  ctx.drawImage(scan,1370,704,274,10,1355,693,305,13)
  ctx.restore()
  ctx.translate(1500-54*(1-u),650+8*(1-u)+7*wave)
  ctx.rotate(-.026*wave)
  ctx.translate(-1500,-650)
  ctx.clip(new Path2D('M1356 654L1363 650V642L1410 630L1458 627Q1444 630 1446 614L1447 572L1459 523L1478 514L1483 505Q1467 462 1515 446L1536 431L1551 427L1558 417L1614 402L1632 391L1652 391L1653 398L1647 406L1634 404L1633 399L1591 430Q1606 439 1587 472L1570 497L1566 549L1585 571L1581 579L1573 576L1569 577L1564 569L1559 573L1552 556L1546 516L1535 525L1532 543L1521 592L1527 610L1516 619L1525 631Q1577 616 1647 637V641L1658 646L1657 663L1644 671L1641 681L1582 697L1554 700L1511 702L1451 701L1411 697L1379 699L1356 693Z'))
  ctx.drawImage(scan,0,0)
}

// The team clears the roofs as Nemo emerges from the hatch.
function arrivals(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[625,500],[1163,648],.26)
  if (t < .26 || t > .95) return
  const u = ramp(t,.26,.95), k = .54+.46*u
  ctx.beginPath()
  ctx.rect(871,397,419,155)
  ctx.clip()
  ctx.save()
  ctx.clip(new Path2D('M925 521V431H1088L1190 447V540L1098 544L1070 541L1041 544L1010 545L990 549H932V523Z'))
  for (let y=431;y<550;y+=30) ctx.drawImage(scan,921,403,271,30,921,y,271,30)
  ctx.restore()
  ctx.translate(1057+242*(1-u),493-49*(1-u)-10*Math.sin(Math.PI*u))
  ctx.rotate(-.12*Math.sin(Math.PI*u))
  ctx.scale(k,k)
  ctx.translate(-1057,-493)
  ctx.clip(new Path2D(cutouts['1905-12-24'][4][0][1]),'evenodd')
  ctx.drawImage(scan,0,0)
}

// Santa ducks behind the rim of the chimney.
function chimney(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[673,1025,.8],[1489,1037],.32)
  if (t < .32 || t > .94) return
  const drop = 1-ramp(t,.32,.94)
  ctx.translate(0,1095)
  ctx.scale(1,1+.22*drop)
  ctx.translate(0,-1095)
  ctx.clip(new Path2D('M1473 1095L1474 1064Q1489 1034 1504 1040L1525 1035L1527 1026L1532 1008L1522 994Q1506 978 1529 966Q1546 966 1541 988L1610 995Q1628 1021 1638 1063L1631 1095Z'))
  ctx.drawImage(scan,0,0)
}

// The two roofs catch the light in turn.
function city(scene,t) {
  const {ctx} = scene
  register(scene,t,[615,950],[1023,1283],.27)
  if (t < .27 || t > .98) return
  const roofs = cutouts['1905-12-17'][9]
  ctx.clip(new Path2D(roofs[0][1]+roofs[1][1]),'evenodd')
  const k = 1140+760*(t-.27)
  const light = ctx.createLinearGradient(k-70,1171,k+70,1129)
  light.addColorStop(0,'#fffbc800')
  light.addColorStop(.5,'#fffbc898')
  light.addColorStop(1,'#fffbc800')
  ctx.globalCompositeOperation = 'screen'
  ctx.fillStyle = light
  ctx.fillRect(1160,764,482,679)
}

// Swing from the reins before they catch on the weather vane.
function reins(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[888,1704],[266,2198],.32)
  if (t < .32 || t > .96) return
  const drop = 1-ramp(t,.32,.96)
  ctx.beginPath()
  ctx.rect(6,2056,265,262)
  ctx.clip()
  ctx.save()
  ctx.clip(new Path2D('M45 2060H109L151 2114L177 2136L190 2124L227 2131L226 2166L276 2183V2229H183L159 2200L142 2194L110 2192L40 2170L4 2151V2121L82 2147L70 2121L39 2112Z'))
  ctx.translate(275,0)
  ctx.scale(-1,1)
  ctx.drawImage(scan,313,2057,205,113,0,2056,275,174)
  for (let w=96; w>52; w-=9) {
    ctx.globalAlpha = (110-w)/100
    ctx.drawImage(scan,8,2057,42,69,275-w,2057,w,69)
  }
  ctx.restore()
  ctx.translate(269,2198)
  ctx.rotate(-.42*drop)
  ctx.translate(-269,-2198)
  ctx.clip(new Path2D(cutouts['1905-12-24'][12][0][1]),'evenodd')
  ctx.drawImage(scan,0,0)
}
