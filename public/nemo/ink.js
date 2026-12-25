// Paper cutouts, measured in pixels of the original newspaper scan.
// The untouched sheet stays under the canvas. Pausing uncovers the original.
function inkTheater(canvas, surface, schedule) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false })
  if (!gl) return

  const program = gl.createProgram()
  function shader(type, source) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n' + source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  shader(gl.VERTEX_SHADER, `
    uniform vec4 panel;
    uniform vec4 windowRect;
    out vec2 pixel;
    void main() {
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      pixel = mix(panel.xy, panel.zw, corner);
      vec2 p = (pixel-windowRect.xy) / windowRect.zw;
      gl_Position = vec4(p * vec2(2.,-2.) + vec2(-1.,1.),0.,1.);
    }
  `)
  shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D original, masks;
    uniform vec4 panel;
    uniform vec2 size, center[3];
    uniform vec4 pose[3];
    in vec2 pixel;
    out vec4 color;
    uniform float time, strength, presence, fading;
    uniform highp int sunday;
    uniform int stopIndex, effect;

    // Recover density on faded newsprint without whitening the paper.
    // Compare two mip levels so only strong edges regain a little definition.
    vec4 paper(vec2 uv) {
      vec3 rgb = texture(original, uv).rgb;
      vec3 soft = texture(original, uv, 1.15).rgb;
      const vec3 weights = vec3(.299,.587,.114);
      float shadow = 1. - dot(rgb, weights);
      float edge = dot(rgb-soft, weights);
      rgb *= 1. - fading*shadow*shadow;
      rgb += clamp(edge*.32,-.055,.03)*smoothstep(.025,.12,abs(edge));
      return vec4(rgb,1.);
    }
    // Somnus reaches, loads the leading hoof and tucks it on the backswing.
    vec2 gallop(int stop, int i, vec2 p, vec2 offset, float time) {
      if (stop == 8 && i < 2) {
        // The hoof catches on the star. Keep the reins together as Nemo sails over.
        float t = mod(time,4.5);
        float tip = smoothstep(.28,.8,t) - smoothstep(1.4,3.8,t);
        vec2 pivot = vec2(1826.-p.y,p.x-1066.);
        vec2 spill = pivot*(.049*tip-.015)*smoothstep(890.,980.,p.x);
        if (i == 1) spill += vec2(7.,3.)*smoothstep(1290.,1370.,p.x)*smoothstep(.55,1.,t)*(1.-smoothstep(1.7,3.8,t));
        return spill;
      }
      if (i != 0 || stop < 4 || stop > 7) return offset;
      vec2 joint = stop == 4 ? vec2(1230.,1010.) : stop == 5 ? vec2(330.,1415.) :
                   stop == 6 ? vec2(1220.,1393.) : vec2(501.,1770.);
      vec2 leg = p-joint;
      float beat = time*(3.9+.55*float(stop-4));
      float reach = sin(beat), load = -cos(beat);
      float hoof = smoothstep(-6.,stop == 5 ? 84. : 49.,leg.y);
      float lead = smoothstep(-86.,-18.,leg.x);
      vec2 ride = .29*offset + vec2(1.5*reach,3.3*load);
      return ride + hoof*vec2(mix(-5.,9.,lead)*reach,mix(1.8,4.3,lead)*load-1.);
    }

    // Lead zebra and following riders. Roll the footfall back through the herd.
    vec2 stampede(int i, vec2 p, vec2 offset, float time) {
      if (i == 1) return offset;
      float beat = 5.25*time + 1.3 - (i == 0 ? 0. : (800. - p.x)*.007);
      vec2 spring = .17*offset + vec2(3.*sin(beat),-4.5*cos(beat-.28));
      float toe = smoothstep(2110.,2220.,p.y);
      float shin = p.x-.5*(p.y-2240.);
      float stride = beat + (i == 0 ? -1.6*smoothstep(895.,945.,shin) : sin(.026*shin+2.3));
      float lift = smoothstep(-.65,.95,cos(stride));
      vec2 hoof = vec2(-9.*sin(stride),-7.*lift)*lift;
      float pin = smoothstep(i == 0 ? 1870. : 1920.,1995.,p.y)*smoothstep(24.,85.,p.x);
      return pin*(i == 0 ? 1. : .72)*mix(spring,hoof,toe);
    }

    // The three running poses share a footfall, staggered left to right.
    vec2 stride(int stop, int i, vec2 p, vec2 offset, float time) {
      if (stop < 10 || stop > 13 || i == 0 || (stop == 13 && i != 2)) return offset;
      float beat = 3.1*time - .95*float(stop-10);
      float swing = sin(beat), load = cos(beat);
      float lift = max(load, 0.);
      if (stop == 13) return smoothstep(1410.,1770.,p.y)*vec2(8.*swing,-13.*lift*lift);

      // Drop briefly into each step. The folded knees swing clear of the planted feet.
      vec2 bed = .2*offset + vec2(4.*swing, 10.*load*load*load*load - 4.);
      bed *= .55 + .45*smoothstep(1240.,1320.,p.y);
      if (i == 2) {
        float fold = smoothstep(1505.,stop == 10 ? 1700. : 1590.,p.y);
        float toe = smoothstep(stop == 10 ? 1740. : 1620.,stop == 10 ? 1910. : 1760.,p.y);
        float reach = mix(-9., stop == 10 ? -5. : 6., toe);
        return mix(bed, vec2(reach*swing,-10.*lift*lift),fold);
      }
      float mid = stop == 10 ? 165. : stop == 11 ? 558. : 885.;
      float side = smoothstep(mid-36.,mid+36.,p.x);
      float floorY = stop == 10 ? 2070. : stop == 11 ? mix(2210.,1800.,side) : 1850.;
      float leg = smoothstep(1460.,floorY,p.y);
      float bend = mix(-1.,.65,side)*(.9*swing+.4*load);
      vec2 motion = (1.-leg)*bed + vec2(43.*leg*(1.-leg)*bend,0.);
      if (stop == 12) {
        motion.x *= 1. - .86*side*smoothstep(1430.,1540.,p.y)*(1.-smoothstep(1550.,1660.,p.y));
        motion += smoothstep(1840.,1950.,p.y)*vec2(-9.*bend,-8.*lift*lift);
      }
      return motion;
    }

    // The stalk bends at the two printed breaks, then the loose caps come down in sequence.
    vec2 mushrooms(int stop, int i, vec2 p, vec2 offset, float time) {
      if (i == 0 || stop < 6 || stop > 10) return offset;
      if (stop == 6) {
        if (i != 2) return offset;
        vec2 sway = vec2(p.y-1240.,1130.-p.x)*.013*sin(1.45*time);
        return smoothstep(0.,85.,1240.-p.y)*(sway + .15*offset);
      }
      float lag = stop > 7 && i == 2 ? .18 : 0.;
      float beat = mod(time - .62*float(stop-7) - lag, 4.8);
      float fall = min(beat/.62,1.);
      float drop = fall*fall*(1.-smoothstep(.68,2.7,beat));
      if (stop == 7) {
        vec2 bend = .023*vec2(p.y-1595.,1575.-p.x);
        bend += .058*vec2(1275.-p.y,p.x-1480.)*smoothstep(0.,40.,1275.-p.y);
        return smoothstep(0.,65.,1595.-p.y)*(drop*bend + .12*offset);
      }
      vec2 arm = p-center[i];
      vec2 tumble = vec2(arm.y,-arm.x)*(i == 1 ? .03 : -.03);
      return .2*offset + drop*(tumble + vec2(0.,stop == 10 ? 6. : 12.));
    }

    // Flying team. Each pair of hooves sweeps back, tucks up, then reaches ahead.
    vec2 sleigh(int stop, int i, vec2 p, vec2 offset, float time) {
      if (stop == 3 && i == 0) {
        float trot = 4.4*time + p.x*.091;
        float hoof = smoothstep(510.,545.,p.y)*(1.-smoothstep(1070.,1115.,p.x));
        return .55*offset + vec2(3.6*sin(trot)*hoof,1.6*cos(trot));
      }
      if (stop != 8 && !(stop == 10 && i == 2) && !(stop == 11 && i < 2)) return offset;
      float beat = time*4.4;
      float pull = beat + p.x*.007;
      vec2 ride = .2*offset + vec2(1.5*cos(pull),3.4*sin(pull));
      if (i > 0) {
        float joint = stop == 8 ? 1364. + .11*(p.x-1110.) : stop == 10 ? 1870. : 2265.;
        float gait = beat + .021*p.x;
        float tuck = .5 + .5*cos(gait);
        ride += vec2(9.*sin(gait),-7.*tuck*tuck)*smoothstep(joint,joint+93.,p.y);
        ride += vec2(3.8*cos(pull),2.*sin(pull))*(1.-smoothstep(joint-140.,joint-56.,p.y));
      }
      if (stop == 8) ride *= 1.-smoothstep(1460.,1521.,p.y)*(1.-smoothstep(1490.,1550.,p.x));
      if (stop == 10) ride *= vec2(1.,1.-smoothstep(1970.,2002.,p.y))*(1.-smoothstep(1530.,1595.,p.x));
      if (stop == 11) ride *= (1.-smoothstep(615.,687.,p.x))*(1.-smoothstep(2348.,2380.,p.y));
      return ride;
    }

    // The fourth matte channel holds only the original sky, sea or wings.
    float background(vec4 mask) {
      return max(0., mask.a - dot(mask.rgb,vec3(1.)));
    }
    vec4 scenery(vec2 uv, vec4 mask, vec4 base) {
      float amount = background(mask);
      if (effect == 1) {
        float glow = .5 + .5*sin(2.5*time - pixel.x*.018 + pixel.y*.007);
        return base + vec4(.47,.36,.17,0.) * glow*glow*amount*presence;
      }
      vec2 delta;
      if (effect == 2) {
        float a = sin(.051*pixel.y - time*1.6 + pixel.x*.011);
        float b = sin(.026*pixel.x + time*2.3 + pixel.y*.012);
        delta = strength * vec2(3.*a, 2.7*b + 1.25*a);
      } else if (effect == 3) {
        // A wash of light follows the angle of the printed rain.
        float streak = sin(pixel.x*.077 + pixel.y*.041 - time*9.);
        float glint = pow(.5+.5*streak, 6.) * amount;
        return base + vec4(.08,.12,.15,0.)*glint*presence;
      } else {
        bool left = pixel.x < 900.;
        vec2 pivot = left ? vec2(491.,407.) : vec2(1331.,317.);
        vec2 arm = pixel-pivot;
        float beat = mod(time + (left ? .1 : 0.), 4.8);
        float wave = sin(beat*6.)*sin(beat*6.)*(1.-smoothstep(.68,1.22,beat));
        float hinge = left ? smoothstep(418.,452.,pixel.y) : smoothstep(223.,278.,pixel.y);
        vec2 balloon = max(abs(pixel-vec2(657.,217.))-vec2(52.,43.),0.);
        float pin = smoothstep(93.,143.,pixel.y)*(1.-hinge)*smoothstep(8.,25.,length(balloon));
        delta = vec2(arm.y,-arm.x)*(left ? -.013 : .016)*wave*pin;
      }
      vec2 source = uv - delta*presence/size;
      if (effect == 4) amount = max(amount,background(texture(masks,source)));
      else amount *= background(texture(masks,source));
      return mix(base,paper(source),amount);
    }
    void main() {
      vec2 uv = pixel / size;
      if (stopIndex == -1) {
        color = paper(uv);
        return;
      }
      // The umbrella's rain stops at the L-shaped edge of the waking inset.
      if (effect == 3 && uv.x >= .764 && uv.y >= .805) discard;
      vec4 mask = texture(masks, uv);
      vec3 below = mask.rgb;
      vec2 border = min(pixel-panel.xy,panel.zw-pixel);
      float edge = smoothstep(1.,18.,min(border.x,border.y));
      vec3 coverage;
      vec2 from[3];
      for(int i=0; i<3; i++) {
        vec4 m = pose[i];
        vec2 local = pixel - center[i];
        // Both eyes are on one tracing. Close each lid on its own pupil.
        if (sunday == 19051203 && stopIndex == 8 && i == 2) {
          float y = pixel.y - (pixel.x < 800. ? 1152. : 1169.);
          float lid = max(0., 1.-abs(y)/32.);
          local.y = y*lid*lid;
        }
        vec2 offset = m.xy + vec2(local.y, -local.x)*m.z;
        offset.y += local.y*m.w;
        if (sunday == 19051015) offset = gallop(stopIndex,i,pixel,offset,time);
        if (sunday == 19060304 && stopIndex == 8) offset = stampede(i,pixel,offset,time);
        if (sunday == 19080726) offset = stride(stopIndex,i,pixel,offset,time);
        if (sunday == 19051022) offset = mushrooms(stopIndex,i,pixel,offset,time);
        if (sunday == 19051224) offset = sleigh(stopIndex,i,pixel,offset,time);
        if (sunday == 19060722 && stopIndex == 4 && i == 1) {
          vec2 arm = pixel-vec2(280.,1940.);
          float hinge = smoothstep(20.,260.,-arm.y);
          offset = hinge*(.3*offset + vec2(arm.y,-arm.x)*.021*sin(time*1.7));
        }
        from[i] = uv - offset*edge*presence/size;
        vec2 p = from[i]*size;
        float mask = texture(masks, from[i])[i];
        bool inside = all(greaterThan(p,panel.xy)) && all(lessThan(p,panel.zw));
        coverage[i] = inside ? mask : 0.;
      }
      if (effect != 4 && mask.a + dot(coverage,vec3(1.)) < .002) discard;
      // At a vacated edge the inverse motion lands just outside the old
      // silhouette. Extend that adjacent patch of print into the narrow gap.
      color = paper(uv);
      if (effect != 0) color = scenery(uv,mask,color);
      for(int i=0; i<3; i++) {
        vec4 ink = paper(from[i]);
        color = mix(color, ink, coverage[i] + below[i]*max(0.,1.-dot(coverage,vec3(1.))));
      }
    }
  `)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)
  const uniform = name => gl.getUniformLocation(program, name)
  const panel = uniform('panel'), pose = uniform('pose'), center = uniform('center')
  const windowRect = uniform('windowRect'), clock = uniform('time')
  const presence = uniform('presence')
  const stopIndex = uniform('stopIndex'), effect = uniform('effect'), strength = uniform('strength')
  const textures = [gl.createTexture(), gl.createTexture()]
  gl.uniform1i(uniform('masks'), 1)
  function upload(slot, source) {
    gl.activeTexture(gl.TEXTURE0 + slot)
    gl.bindTexture(gl.TEXTURE_2D, textures[slot])
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, slot === 1)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.generateMipmap(gl.TEXTURE_2D)
  }

  let picture, view, w, h, lastView
  let scenes = [], time = 0, last = 0
  let x = 0, y = 0, aimX = 0, aimY = 0
  surface.addEventListener('pointermove', e => {
    aimX = 2 * e.clientX / innerWidth - 1
    aimY = 2 * e.clientY / innerHeight - 1
  })
  surface.addEventListener('pointerleave', () => { aimX = aimY = 0 })

  function mount(image, date) {
    scenes = []
    time = 0
    picture = image.parentElement
    view = image.closest('.print, .masthead')
    gl.uniform1i(uniform('sunday'), Number(date.replaceAll('-','')))
    // The darkest half-percent of the bed and gate scans measures 59
    // and 54 out of 255. Leave the strong blacks of the earlier sheets alone.
    const fading = {'1908-07-26':.69, '1906-03-04':.61, '1905-12-03':.21, '1905-12-17':.17}
    gl.uniform1f(uniform('fading'), fading[date] || 0)
    const rows = cutouts[date]
    if (!rows) return
    const matte = document.createElement('canvas')
    w = matte.width = image.naturalWidth
    h = matte.height = image.naturalHeight
    const ctx = matte.getContext('2d')
    // Include the ink on both sides of the tracing so the old outline
    // doesn't remain on the paper when a character moves.
    ctx.lineJoin = 'round'
    const outline = document.createElementNS('http://www.w3.org/2000/svg','path')
    document.querySelector('.symbols').append(outline)
    for (const [key, paths] of Object.entries(rows)) {
      if (key !== '1' && view.matches('.masthead')) continue
      const [l,t,r,b] = panels[date][key-1]
      let left = w, top = h, right = 0, bottom = 0
      const pivots = new Float32Array(6)
      const roles = []
      paths.forEach(([role,d], i) => {
        // Somnus's reins and leading shin extend a few pixels past the tracing.
        ctx.lineWidth = date === '1905-10-15' && (role === 'race' || role === 'tumble') ? 11 : 6
        ctx.strokeStyle = ctx.fillStyle = ['#f00','#0f0','#00f'][i]
        const path = new Path2D(d)
        ctx.stroke(path)
        ctx.fill(path, 'evenodd')
        outline.setAttribute('d', d)
        const box = outline.getBBox()
        left = Math.min(left, box.x)
        top = Math.min(top, box.y)
        right = Math.max(right, box.x + box.width)
        bottom = Math.max(bottom, box.y + box.height)
        pivots.set([box.x + box.width/2, box.y + box.height/2], i*2)
        roles.push(role)
      })
      // The moon's circular inset shares space with four other panels. Keep
      // only enough margin for each cast to move inside its own frame.
      const rect = [
        Math.max(w*l/100, left-24), Math.max(h*t/100, top-24),
        Math.min(w*r/100, right+24), Math.min(h*b/100, bottom+24),
      ]
      // Opaque black behind the actors gives us one more independent mask
      // in the alpha channel of the same texture.
      const stop = Number(key)-1
      const extra = atmosphere[date]?.[key]
      let layer = 0
      if (extra) {
        ctx.save()
        ctx.globalCompositeOperation = 'destination-over'
        ctx.fillStyle = 'black'
        layer = Array.isArray(extra) ? 1 : date === '1905-11-05' ? 2 : stop ? 3 : 4
        if (layer === 1) {
          // Stop each halo at the rule above the printed caption.
          const sky = date === '1905-10-15' ? [1540,1540,1936,1936,2316,2316][stop-5] : b*h/100
          for (const [x,y,radius] of extra) {
            const d = Math.min(2*radius + 6, sky-y, x-w*l/100, w*r/100-x)
            const glow = ctx.createRadialGradient(x,y,0,x,y,d)
            glow.addColorStop(0,'black')
            glow.addColorStop(1,'transparent')
            ctx.fillStyle = glow
            ctx.fillRect(x-d,y-d,d*2,d*2)
          }
        } else ctx.fill(new Path2D(extra), 'evenodd')
        ctx.restore()
        // The rain wraps above the final inset.
        rect.splice(0,4,w*l/100,h*t/100,layer === 3 && stop === 5 ? w : w*r/100,h*b/100)
      }
      scenes.push({stop, rect, pivots, roles, layer, moves:new Float32Array(12), weight:0})
    }
    outline.remove()
    gl.uniform2f(uniform('size'), w, h)
    upload(0, image)
    upload(1, matte)
  }

  // Slide the canvas to the lit crop without uploading another texture.
  function focus(index) {
    picture = canvas.parentElement
    view = picture.closest('.print, .masthead')
    lastView = null
    for (const shot of scenes) {
      const active = shot.stop+1 === index
      if (active && !shot.active) shot.start = time
      shot.active = active
    }
  }

  function draw(now) {
    // The texture stays in original coordinates. Only draw the part on
    // screen, even when a single panel has been enlarged four times.
    const box = view.getBoundingClientRect()
    const sheet = picture.getBoundingClientRect()
    if (!box.width || !box.height) return
    const u = (box.x-sheet.x)*w/sheet.width, v = (box.y-sheet.y)*h/sheet.height
    const width = box.width*w/sheet.width, height = box.height*h/sheet.height
    const crop = [u,v,width,height]
    const same = lastView && crop.every((n,i) => Math.abs(n-lastView[i]) < .001)
    if (same && now-last < 16) return
    if (!same) {
      lastView = crop
      Object.assign(canvas.style, {
        left:100*u/w+'%', top:100*v/h+'%', width:100*width/w+'%', height:100*height/h+'%',
      })
    }
    const dt = Math.min(.05, (now-last)*.001)
    last = now
    time += dt
    x += (aimX-x)*dt*7
    y += (aimY-y)*dt*7
    // A neighboring print scales up as it slides into focus. Keep the
    // backing store at its resting size throughout that transform.
    const vw = view.clientWidth, vh = view.clientHeight
    const density = Math.min(2,devicePixelRatio,Math.sqrt(1950000/(vw*vh)))
    const cw = Math.round(vw*density), ch = Math.round(vh*density)
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw
      canvas.height = ch
      gl.viewport(0,0,cw,ch)
    }
    gl.uniform4f(windowRect,u,v,width,height)
    gl.uniform4f(panel,u,v,u+width,v+height)
    gl.uniform1i(stopIndex,-1)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    for (const shot of scenes) {
      const elapsed = time-shot.start
      if (shot.active && elapsed >= 0) shot.weight = Math.min(1,shot.weight+dt*3)
      else shot.weight = Math.max(0,shot.weight-dt*5)
      if (!shot.weight) continue
      const [l,t,r,b] = shot.rect
      if (r<u || b<v || l>u+width || t>v+height) continue
      const moves = shot.moves
      shot.roles.forEach((role, i) => {
        const phase = elapsed - shot.roles.indexOf(role)*.7
        const [dx,dy,rotation=0,squash=0,depth=1] = perform(role, phase)
        moves.set([dx+x*depth*8, dy+y*depth*5, rotation, squash], i*4)
      })
      gl.uniform1f(presence,shot.weight)
      gl.uniform1f(clock,elapsed)
      gl.uniform1i(stopIndex, shot.stop)
      gl.uniform1i(effect, shot.layer)
      if (shot.layer === 2) gl.uniform1f(strength, shot.stop >= 4 && shot.stop <= 6 ? 1.5 : .65)
      gl.uniform4fv(panel, shot.rect)
      gl.uniform2fv(center, shot.pivots)
      gl.uniform4fv(pose, moves)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }

  function hide() {
    canvas.hidden = true
  }
  function show() {
    hide()
    if (!scenes.length || gl.isContextLost()) return
    canvas.hidden = false
    last = 0
    schedule()
  }
  canvas.onwebglcontextlost = hide
  return { mount, focus, draw, show, hide }
}

// The last parameter sets the parallax depth. Layers closer to the reader
// travel further. Fixed lettering and uncut pieces stay on the paper.
function perform(role, t) {
  const s = Math.sin(t), c = Math.cos(t)
  switch (role) {
    case 'step': return [3*s, -4*Math.sin(t*2), .008*s, 0, .45]
    case 'walk': return [7*s, 1.2*Math.sin(t*5), .009*c, 0, .2]
    case 'sleigh': return [6*c, 4*s, 0, 0, .75]
    case 'ice': return [2*s, 3*c, 0, 0, .55]
    case 'race': return [9*s, -5*Math.sin(2.6*t), .026*Math.cos(2.6*t)]
    case 'leap': return [-7*c, 6*s, .035*c, 0, -.35]
    case 'tumble': return [3*s, 5*c, .022*s, 0, .6]
    case 'fall': return [6*c, 8*s, .09*c]
    case 'rock': return [5*c, 5*s, .029*c, 0, .6]
    case 'drift': return [3*s, -2*c, 0, 0, -.3]
    case 'dart': return [10*c, 6*s, .035*s, 0, -.35]
    case 'dive': return [-4*c, -5*s, .045*c, 0, .65]
    case 'sway': return [3*s, 1.5*c, .023*c, 0, .4]
    case 'lean': return [2*s, 0, .013*s, 0, .25]
    case 'nod': return [0, 1.4*c, .018*s, 0, .18]
    case 'sleep': return [0, .8*s, 0, .025*c, .09]
    case 'tap': return [s, -2*Math.max(0, c), .024*c, 0, .28]
    case 'bow': return [-1.5*c, 2*c, .019*c, 0, .32]
    case 'brass': return [s, 1.5*c, .014*c, 0, .18]
    case 'feather': return [2*s, 0, .052*c, 0, .22]
    case 'beckon': return [s, 3*c, .036*s, 0, .45]
    case 'jaw': return [s, 2*c, .01*c, 0, .18]
    case 'breathe': return [0, s, 0, .045*c, .08]
    case 'blink': return [0, 0, 0, -1.45*Math.pow(Math.max(0, Math.cos(t*1.56)),135), .02]
    case 'far': return [-1.5*c, s, 0, 0, -.5]
    case 'flutter': return [5*s, 6*Math.sin(2*t), .045*c]
    case 'glide': return [9*c, 5*s, .012*s]
    case 'rise': return [2*s, 5*c, .014*s]
    default: return [2*s, 1.5*c, .006*s, 0, .6]
  }
}
