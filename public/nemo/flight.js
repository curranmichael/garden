// Keep the rail in place as Somnus steps out of the curtains.
function enterSomnus(scene,t) {
  const {ctx,scan} = scene
  register(scene,t,[394,581],[1256,585],.31)
  if (t < .31 || t >= .97) return
  const u = ramp(t,.31,.97)
  ctx.beginPath()
  ctx.rect(1490,430,232,315)
  ctx.clip()
  ctx.save()
  ctx.clip(new Path2D('M1493 494L1501 455L1556 447L1624 510L1684 554L1719 690L1717 744H1536L1538 704L1540 666L1518 583L1508 545L1493 537Z'))
  for (let y=445;y<714;y+=31) ctx.drawImage(scan,1493,414,228,31,1493,y,228,31)
  ctx.drawImage(scan,673,704,192,39,1534,709,187,37)
  ctx.drawImage(scan,1498,733,40,11,1535,733,177,11)
  ctx.restore()
  ctx.translate(85*(1-u),-8*Math.sin(2*Math.PI*u)**2)
  const parts = cutouts['1905-10-15'][3]
  ctx.clip(new Path2D(parts[1][1]+parts[2][1]),'evenodd')
  ctx.drawImage(scan,0,0)
}

// Keep Somnus and Nemo in the foreground while the next landscape
// arrives behind them. Pin each new drawing at the saddle.
function flight(scene,t,n) {
  const {ctx,frame,scan,poses,a,b,width,height,density} = scene
  if (scan.src.startsWith('file:')) return frame(t < .5 ? a : b)
  const u = ramp(t,.04,.96), beat = Math.sin(Math.PI*u)
  if (!u || u === 1) return frame(u ? b : a)
  const fall = n === 9
  const wide = Math.min(1+.035*beat,height/Math.max(a.height,b.height))
  // When the boy comes free, put the two different-size pictures
  // side by side at the same print scale. Keep both captions visible.
  const open = ramp(t,.04,.34), close = ramp(t,.66,.96)
  const fit = Math.min((width-24)/(a.pw+b.pw),height/Math.max(a.ph,b.ph))
  const sa = mix(a.scale,fit,open), sb = mix(fit,b.scale,close)
  const span = (a.pw*sa+b.pw*sb)/2+9
  const left = -mix((b.pw*sb+9)*open/2,span,close)
  const [from,to] = [a,b].map((tile,i) => {
    const index = n+i
    const pose = racingPose(scan,poses,index)
    const scale = fall ? (i ? sb : sa) : tile.scale*wide
    const dx = fall ? left+i*span : 0
    ctx.save()
    if (fall || !i) {
      if (fall) ctx.globalAlpha = i ? open : 1-close
      frame({...tile,scale},dx)
      // Replace the ink at the opacity of the paper. Applying that fade
      // twice would leave a second Nemo in the dimmer picture.
      ctx.globalCompositeOperation = 'source-atop'
      ctx.globalAlpha = 1
      pose.patch(ctx)
    } else {
      // Roll the new sky across the old one. Change the caption
      // intact at the stride, never splicing two lines together.
      const span = a.width*wide
      const x = width/2+span*1.24*(.5-ramp(t,.11,.89))
      ctx.setTransform(density,0,0,density,0,0)
      ctx.globalCompositeOperation = 'destination-out'
      const wash = ctx.createLinearGradient(x-span*.1,0,x+span*.1,0)
      wash.addColorStop(0,'transparent')
      wash.addColorStop(1,'black')
      ctx.fillStyle = wash
      const rule = height/2+6+a.height*wide*.397
      ctx.fillRect(0,0,width,rule)
      if (u >= .5) ctx.clearRect(0,rule,width,height)
      ctx.globalCompositeOperation = 'destination-over'
      frame({...tile,scale},0,0,pose.patch)
    }
    ctx.restore()
    return {...pose,scale,cx:dx+(pose.x-tile.left-tile.pw/2)*scale,cy:(pose.y-tile.top-tile.ph/2)*scale}
  })
  const pose = u < .5 ? from : to
  const scale = mix(from.scale*from.size,to.scale*to.size,u)/pose.size
  const x = width/2+mix(from.cx,to.cx,u)+scale*beat*(fall ? 0 : 18)
  const y = height/2+6+mix(from.cy,to.cy,u)-beat*scale*from.lift
  ctx.setTransform(density,0,0,density,0,0)
  ctx.translate(x,y)
  ctx.rotate(beat*from.tilt*(u < .5 ? 1 : -.4))
  ctx.scale(scale,scale)
  drawRider(ctx,scan,pose,(u < .5 ? .38 : -.28)*beat**2)
}

// Keep the horse and the boy separate after the collision.
const impact = 8.5

// Prepare one background per idle interval. Dragging straight to a
// drawing also works in browsers without idle callbacks.
function warmRace(scan,poses,anchor) {
  const order = [4,5,6,7,8,impact,9,10,11,12].sort((a,b) => Math.abs(a-anchor)-Math.abs(b-anchor))
  function next() {
    if (!scan.isConnected || !moving) return
    racingPose(scan,poses,order.shift())
    if (order.length) requestIdleCallback(next)
  }
  window.requestIdleCallback?.(next)
}

function racingPose(scan,poses,n) {
  if (poses.has(n)) return poses.get(n)
  if (n === impact) {
    const horse = new Path2D(cutouts['1905-10-15'][9][0][1])
    horse.addPath(new Path2D('M1210 1758Q1406 1690 1420 1717Q1418 1732 1225 1777L1225 1769Q1413 1717 1410 1717Q1387 1705 1213 1767Z'))
    poses.set(n,{horse,patch:patchPaper(scan,horse,[877,1597,556,316],[1438,1721,43,98])})
  } else poses.set(n,n >= 10 ? tumble(scan,n) : rider(scan,n))
  return poses.get(n)
}

// Somnus pitches forward at the star. Nemo keeps going.
function stumble(scene,t) {
  const {ctx,scan,poses} = scene
  const at = .52
  joinFrames(scene,t)
  if (scan.src.startsWith('file:')) return
  const before = t < at
  const start = racingPose(scan,poses,8), end = racingPose(scan,poses,9)
  const pose = before ? start : end
  const s = before ? (t/at)**2 : ((1-t)/(1-at))**2
  if (t > 0) start.patch(ctx)
  const kick = 1-ramp(t,at,.78)
  if (t < 1) end.patch(ctx)
  if (kick) {
    const {horse,patch} = racingPose(scan,poses,impact)
    patch(ctx)
    if (!before) {
      ctx.save()
      ctx.translate(1070-83*kick,1830)
      ctx.rotate(-.26*kick)
      ctx.translate(-1070,-1830)
      ctx.clip(horse)
      ctx.drawImage(scan,0,0)
      end.patch(ctx)
      ctx.restore()
    }
  }
  if (s === 0) return
  ctx.save()
  ctx.translate(pose.x+s*(before ? 447 : -459),pose.y+s*(before ? -2 : -99))
  ctx.rotate(s*(before ? .75 : -.72))
  drawRider(ctx,scan,pose)
  ctx.restore()
  const x = 1003, y = 1851
  const light = ctx.createRadialGradient(x,y,36,x,y,190)
  light.addColorStop(0,'#fffadc')
  light.addColorStop(1,'#ffe99600')
  ctx.globalAlpha = .78*ramp(t,.39,at)*ramp(1-t,.22,1-at)
  ctx.globalCompositeOperation = 'screen'
  ctx.fillStyle = light
  ctx.fillRect(x-190,y-190,380,272)
}

function drawRider(ctx,scan,pose,sway=0) {
  ctx.translate(-pose.x,-pose.y)
  // The tail lifts clear of the caption on takeoff, then streams
  // out behind him. Keep both sides joined at the same strand.
  const pivot = pose.tail
  if (pivot && sway) {
    ctx.save()
    ctx.transform(1,sway,0,1,0,-pivot*sway)
    ctx.clip(pose.path,'evenodd')
    const h = scan.naturalHeight
    ctx.drawImage(scan,0,0,pivot+1,h,0,0,pivot+1,h)
    ctx.restore()
    ctx.beginPath()
    ctx.rect(pivot,0,scan.naturalWidth-pivot,h)
    ctx.clip()
  }
  ctx.clip(pose.path,'evenodd')
  ctx.drawImage(scan,0,0)
  if (pose.reins) {
    ctx.clip(new Path2D('M1279 1739L1329 1720L1340 1729L1287 1748Z'))
    ctx.drawImage(scan,-6,-11)
  }
}

function rider(scan,n) {
  // Pin, relative size, lift, pitch, silhouette bounds, unmarked paper.
  const [x,y,size,lift,tilt,box,sample] = {
    4:[342,965,1,31,-.18,[17,802,497,341],[39,834,109,128]],
    5:[1215,952,1,36,-.16,[882,803,540,325],[917,835,82,99]],
    6:[280,1371,.8,29,-.17,[43,1254,385,279],[49,1232,144,104]],
    7:[1160,1381,.8,28,-.06,[881,1245,430,284],[1096,1242,48,82]],
    8:[458,1745,.71,0,0,[213,1653,402,180],[343,1642,39,44]],
    9:[1342,1789,.93,22,.15,[1232,1670,197,244],[1438,1721,43,98]],
  }[n]
  const path = new Path2D(n === 9
    ? 'M1239 1720Q1262 1699 1268 1700Q1279 1689 1286 1694L1294 1688L1303 1685Q1306 1678 1312 1682Q1311 1699 1320 1708L1352 1751C1361 1759 1365 1786 1380 1797L1387 1798Q1395 1786 1408 1793Q1420 1800 1418 1817Q1417 1832 1392 1841L1379 1839L1378 1865L1375 1869L1376 1902Q1367 1906 1364 1902L1363 1897L1356 1893L1357 1887L1360 1880L1358 1869L1353 1823L1332 1802L1314 1785L1300 1766Q1293 1764 1267 1722Q1263 1720 1245 1723Z'
    : cutouts['1905-10-15'][n][0][1])
  const erase = new Path2D(path)
  if (n === 4) erase.addPath(new Path2D('M105 1138H510'))
  const paper = patchPaper(scan,erase,box,sample)
  const reins = n === 9 && new Path2D('M1231 1755L1280 1740Q1322 1724 1376 1713L1373 1721Q1342 1723 1283 1746L1231 1764Z')
  const patch = ctx => {
    paper(ctx)
    if (!reins) return
    ctx.save()
    ctx.clip(reins)
    ctx.drawImage(scan,0,0)
    ctx.restore()
    // Complete the far side of the loop behind Nemo's pajamas.
    ctx.save()
    ctx.clip(new Path2D('M1284 1753L1347 1735L1348 1746L1286 1763Z'))
    ctx.drawImage(scan,-61,15)
    ctx.restore()
  }
  const tail = n === 4 ? 158 : n === 5 ? 1060 : null
  return {x,y,size,lift,tilt,path,reins,patch,tail}
}

// A silhouette exposes a little of the paper that was never drawn.
// Borrow actual grains just outside it, rejecting foreign ink and stars.
// Sampling is seeded so a slow reverse drag gives exactly the same print.
function patchPaper(scan,path,[x,y,w,h],[sx,sy,sw,sh]) {
  const paper = document.createElement('canvas')
  paper.width = w
  paper.height = h
  const c = paper.getContext('2d',{willReadFrequently:true})
  c.drawImage(scan,sx,sy,sw,sh,0,0,sw,sh)
  const grain = c.getImageData(0,0,sw,sh).data
  const mean = [0,0,0]
  for (let i=0;i<grain.length;i+=4) {
    mean[0]+=grain[i]; mean[1]+=grain[i+1]; mean[2]+=grain[i+2]
  }
  const [r,g,b] = mean.map(sum => sum/(sw*sh))
  c.translate(-x,-y)
  c.drawImage(scan,0,0)
  c.globalCompositeOperation = 'destination-out'
  c.lineWidth = 10
  c.lineJoin = 'round'
  c.fill(path)
  c.stroke(path)
  const src = c.getImageData(0,0,w,h).data
  const patch = c.createImageData(w,h)
  const pixels = new Uint32Array(src.buffer), fill = new Uint32Array(patch.data.buffer)
  const fallback = new Uint32Array(grain.buffer)
  let seed = x
  const jitter = () => ((seed = Math.imul(seed,1664525)+1013904223 | 0)/2147483648)
  for (let i=0;i<w*h;i++) {
    if (src[i*4+3] === 255) continue
    for (let d=9;d<=300;d*=1.46) {
      const u = i%w+Math.round(d*jitter()), v = Math.floor(i/w)+Math.round(d*jitter())
      const j = (v*w+u)*4
      if (u<0 || u>=w || src[j+3] !== 255) continue
      if (Math.abs(src[j]-r)+Math.abs(src[j+1]-g)+Math.abs(src[j+2]-b)>85) continue
      fill[i] = pixels[j/4]
      break
    }
    if (!fill[i]) fill[i] = fallback[Math.floor(Math.abs(jitter())*fallback.length)]
  }
  c.putImageData(patch,0,0)
  return ctx => ctx.drawImage(paper,x,y)
}
