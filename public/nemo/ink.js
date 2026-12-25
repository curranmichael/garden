// Rigid paper cutouts, measured in pixels of the original newspaper scan.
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
    uniform vec4 panel, camera;
    out vec2 pixel;
    void main() {
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      pixel = mix(panel.xy, panel.zw, corner);
      vec2 p = (pixel - camera.xy) / camera.zw;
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
    void main() {
      vec2 uv = pixel / size;
      vec3 below = texture(masks, uv).rgb;
      vec2 border = min(pixel-panel.xy,panel.zw-pixel);
      float edge = smoothstep(1.,18.,min(border.x,border.y));
      vec3 coverage;
      vec2 from[3];
      for(int i=0; i<3; i++) {
        vec4 m = pose[i];
        vec2 local = pixel - center[i];
        vec2 offset = m.xy + vec2(local.y, -local.x)*m.z;
        offset.y += local.y*m.w;
        from[i] = uv - offset*edge/size;
        vec2 p = from[i]*size;
        float mask = texture(masks, from[i])[i];
        bool inside = all(greaterThan(p,panel.xy)) && all(lessThan(p,panel.zw));
        coverage[i] = inside ? mask : 0.;
      }
      if (dot(below + coverage, vec3(1.)) < .002) discard;
      // At a vacated edge the inverse motion lands just outside the old
      // silhouette. Extend that adjacent patch of print into the narrow gap.
      color = texture(original, uv);
      for(int i=0; i<3; i++) {
        vec4 ink = texture(original, from[i]);
        color = mix(color, ink, max(coverage[i], below[i]*(1.-dot(coverage,vec3(1.)))));
      }
    }
  `)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
  gl.useProgram(program)
  const uniform = name => gl.getUniformLocation(program, name)
  const panel = uniform('panel'), pose = uniform('pose'), center = uniform('center')
  const camera = uniform('camera'), size = uniform('size')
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

  let scenes = [], visible = [], frame, time = 0, last = 0
  let x = 0, y = 0, aimX = 0, aimY = 0
  surface.addEventListener('pointermove', e => {
    aimX = 2 * e.clientX / innerWidth - 1
    aimY = 2 * e.clientY / innerHeight - 1
  })
  surface.addEventListener('pointerleave', () => { aimX = aimY = 0 })

  function mount(image, date) {
    scenes = []
    const rows = cutouts[date]
    if (!rows) return
    const matte = document.createElement('canvas')
    const w = matte.width = image.naturalWidth
    const h = matte.height = image.naturalHeight
    const ctx = matte.getContext('2d')
    // Include the ink on both sides of the tracing so the old outline
    // doesn't remain on the paper when a character moves.
    ctx.lineJoin = 'round'
    ctx.lineWidth = 6
    const outline = document.createElementNS('http://www.w3.org/2000/svg','path')
    document.querySelector('.symbols').append(outline)
    for (const [key, paths] of Object.entries(rows)) {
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
      scenes.push({ stop: Number(key)-1, rect, pivots, roles, moves: new Float32Array(12) })
    }
    outline.remove()
    gl.uniform2f(size, w, h)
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
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const shot of visible) {
      const moves = shot.moves
      shot.roles.forEach((role, i) => {
        const phase = time + shot.stop*.55 + shot.roles.indexOf(role)*.7
        const [dx,dy,rotation=0,squash=0,depth=1] = perform(role, phase)
        moves.set([dx+x*depth*8, dy+y*depth*5, rotation, squash], i*4)
      })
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
  function show(index, rect, scale) {
    hide()
    const [l,t,w,h] = rect
    visible = scenes.filter(shot => {
      if (index >= 0) return shot.stop === index
      const [x,y,r,b] = shot.rect
      return r > l && b > t && x < l+w && y < t+h
    })
    if (!visible.length || gl.isContextLost()) return
    const pixelRatio = Math.min(1.5, scale * devicePixelRatio)
    canvas.width = Math.round(rect[2] * pixelRatio)
    canvas.height = Math.round(rect[3] * pixelRatio)
    gl.viewport(0, 0, canvas.width, canvas.height)
    gl.uniform4fv(camera, rect)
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
