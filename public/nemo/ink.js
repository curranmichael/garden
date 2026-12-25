// Paper cutouts, measured in pixels of the original newspaper scan.
// The page stays under the transparent canvas, including every word and gutter.
function inkTheater(canvas, surface) {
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
    uniform float time, strength;
    uniform int walk, effect;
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

    // The fourth matte channel holds only the original sky, sea or wings.
    float background(vec4 mask) {
      return max(0., mask.a - dot(mask.rgb,vec3(1.)));
    }
    vec4 scenery(vec2 uv, vec4 mask, vec4 base) {
      float amount = background(mask);
      if (effect == 1) {
        float glow = .5 + .5*sin(2.5*time - pixel.x*.018 + pixel.y*.007);
        return base + vec4(.47,.36,.17,0.) * glow*glow*amount;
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
        return base + vec4(.08,.12,.15,0.)*glint;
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
      vec2 source = uv - delta/size;
      if (effect == 4) amount = max(amount,background(texture(masks,source)));
      else amount *= background(texture(masks,source));
      return mix(base,texture(original,source),amount);
    }
    void main() {
      vec2 uv = pixel / size;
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
        vec2 offset = m.xy + vec2(local.y, -local.x)*m.z;
        offset.y += local.y*m.w;
        if (walk >= 10) offset = stride(walk,i,pixel,offset,time);
        from[i] = uv - offset*edge/size;
        vec2 p = from[i]*size;
        float mask = texture(masks, from[i])[i];
        bool inside = all(greaterThan(p,panel.xy)) && all(lessThan(p,panel.zw));
        coverage[i] = inside ? mask : 0.;
      }
      if (effect != 4 && mask.a + dot(coverage,vec3(1.)) < .002) discard;
      // At a vacated edge the inverse motion lands just outside the old
      // silhouette. Extend that adjacent patch of print into the narrow gap.
      color = texture(original, uv);
      if (effect != 0) color = scenery(uv,mask,color);
      for(int i=0; i<3; i++) {
        vec4 ink = texture(original, from[i]);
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
  const walk = uniform('walk'), effect = uniform('effect'), strength = uniform('strength')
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

  let picture, view, w, h, walking, lastView
  let scenes = [], frame, time = 0, last = 0
  let x = 0, y = 0, aimX = 0, aimY = 0
  surface.addEventListener('pointermove', e => {
    aimX = 2 * e.clientX / innerWidth - 1
    aimY = 2 * e.clientY / innerHeight - 1
  })
  surface.addEventListener('pointerleave', () => { aimX = aimY = 0 })

  function mount(image, date) {
    scenes = []
    picture = image.parentElement
    view = image.closest('.print, .masthead')
    walking = date === '1908-07-26'
    const rows = cutouts[date]
    if (!rows) return
    const matte = document.createElement('canvas')
    w = matte.width = image.naturalWidth
    h = matte.height = image.naturalHeight
    const ctx = matte.getContext('2d')
    // Include the ink on both sides of the tracing so the old outline
    // doesn't remain on the paper when a character moves.
    ctx.lineJoin = 'round'
    ctx.lineWidth = 6
    const outline = document.createElementNS('http://www.w3.org/2000/svg','path')
    document.querySelector('.symbols').append(outline)
    for (const [key, paths] of Object.entries(rows)) {
      if (key !== '1' && view.matches('.masthead')) continue
      const [l,t,r,b] = panels[date][key-1]
      let left = w, top = h, right = 0, bottom = 0
      const pivots = new Float32Array(6)
      const roles = []
      paths.forEach(([role,d], i) => {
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
        layer = date === '1905-10-15' ? 1 : date === '1905-11-05' ? 2 : stop ? 3 : 4
        if (layer === 1) {
          // Stop each halo at the rule above the printed caption.
          const sky = [1540,1540,1936,1936,2316,2316][stop-5]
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
      scenes.push({ stop, rect, pivots, roles, layer, moves: new Float32Array(12) })
    }
    outline.remove()
    gl.uniform2f(uniform('size'), w, h)
    upload(0, image)
    upload(1, matte)
  }

  function draw(now) {
    frame = requestAnimationFrame(draw)
    if (now-last < 16) return
    const dt = Math.min(.05, (now-last)*.001)
    last = now
    time += dt
    x += (aimX-x)*dt*7
    y += (aimY-y)*dt*7
    // The texture stays in original coordinates. Only draw the part on
    // screen, even when a single panel has been enlarged four times.
    const box = view.getBoundingClientRect()
    const sheet = picture.getBoundingClientRect()
    if (!box.width || !box.height) return
    const u = (box.x-sheet.x)*w/sheet.width, v = (box.y-sheet.y)*h/sheet.height
    const width = box.width*w/sheet.width, height = box.height*h/sheet.height
    const density = Math.min(2,devicePixelRatio,Math.sqrt(1950000/(box.width*box.height)))
    const cw = Math.round(box.width*density), ch = Math.round(box.height*density)
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw
      canvas.height = ch
      gl.viewport(0,0,cw,ch)
    }
    const css = `left:${100*u/w}%;top:${100*v/h}%;width:${100*width/w}%;height:${100*height/h}%`
    if (lastView !== css) canvas.style.cssText = lastView = css
    gl.uniform4f(windowRect,u,v,width,height)
    gl.uniform1f(clock,time)
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const shot of scenes) {
      const [l,t,r,b] = shot.rect
      if (r<u || b<v || l>u+width || t>v+height) continue
      const moves = shot.moves
      shot.roles.forEach((role, i) => {
        const phase = time + shot.stop*.55 + shot.roles.indexOf(role)*.7
        const [dx,dy,rotation=0,squash=0,depth=1] = perform(role, phase)
        moves.set([dx+x*depth*8, dy+y*depth*5, rotation, squash], i*4)
      })
      gl.uniform1i(walk, walking ? shot.stop : -1)
      gl.uniform1i(effect, shot.layer)
      if (shot.layer === 2) gl.uniform1f(strength, shot.stop >= 4 && shot.stop <= 6 ? 1.5 : .65)
      gl.uniform4fv(panel, shot.rect)
      gl.uniform2fv(center, shot.pivots)
      gl.uniform4fv(pose, moves)
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
    }
  }

  function hide() {
    cancelAnimationFrame(frame)
    canvas.hidden = true
  }
  function show() {
    hide()
    if (!scenes.length || gl.isContextLost()) return
    canvas.hidden = false
    last = 0
    draw(performance.now())
  }
  canvas.onwebglcontextlost = hide
  return { mount, show, hide }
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
