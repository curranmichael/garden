// One draw call for the stars, the slow mist and the little showers of sparks.
function starlight(canvas, pages) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false })
  let time = 0, frame = 0, last = 0, active = false
  let x = 0, y = 0, targetX = 0, targetY = 0
  let burst = [0, 0, -10]
  let draw = () => {}

  function prepare() {
    const program = gl.createProgram()
    function shader(type, source) {
      const s = gl.createShader(type)
      gl.shaderSource(s, source)
      gl.compileShader(s)
      gl.attachShader(program, s)
    }
    shader(gl.VERTEX_SHADER, `
      attribute vec4 star;
      uniform vec2 tilt, screen;
      uniform vec3 burst;
      uniform float t, dpr, snow;
      varying float light, kind;
      void main() {
        vec2 p = star.xy;
        float seed = star.z;
        kind = star.w;
        float pulse = .72 + .28*sin(seed*79. + t*(.6 + 2.*seed));
        light = pulse;
        float size = 1.2 + 2.6*seed;
        if (kind == 1.) {
          size = (14. + 32.*seed*seed)*pulse;
        } else if (kind == 2.) {
          p.x = fract(p.x + t*(.004+.005*seed));
          p.y = .45 + .5*p.y + sin(t*.12 + seed*16.)*.06;
          size = 165. + 360.*seed;
          light = .16*pulse;
        } else if (kind == 3.) {
          p.y = fract(p.y + t*(.02+.023*seed)*mix(-1.,1.,snow));
          p.x += .022*sin(t*.43+seed*51.);
          size = (8.+seed*14.)*pulse;
        } else if (kind == 4.) {
          float age = t - burst.z;
          float angle = seed*130.;
          p = burst.xy + (vec2(cos(angle),sin(angle))*sqrt(max(age,0.))*(24.+124.*seed)
            + vec2(0,age*age*54.))/screen;
          size = 12.+30.*seed;
          light = max(0.,1.-age*.85);
        }
        if(kind != 4.) {
          p += tilt*(.008 + .02*seed);
          // Reserve quiet space behind the lettering.
          if (screen.x < .9*screen.y) {
            if (p.y < .5 && p.x > .09 && p.x < .91) light *= .25;
          } else if (p.x < .43 && p.y > .13 && p.y < .76) light *= .32;
          if (p.y < .12 && (p.x < .17 || p.x > .83)) light *= .15;
        }
        gl_Position = vec4(p*vec2(2.,-2.) + vec2(-1.,1.),0.,1.);
        gl_PointSize = size * dpr;
      }
    `)
    shader(gl.FRAGMENT_SHADER, `
      precision mediump float;
      varying float light, kind;
      void main() {
        vec2 a = abs(gl_PointCoord*2.-1.);
        float r = length(a);
        float glow = 1. - smoothstep(0., 1., r);
        float value = glow;
        vec3 ink = vec3(1., .85, .51);
        if (kind == 2.) {
          value = pow(max(0.,1.-length(a*vec2(1.,2.3))),2.);
          ink = vec3(.73,.83,1.);
        } else if (kind == 1. || kind == 4.) {
          float rays = 1. - smoothstep(.43,.54,sqrt(a.x*.3)+sqrt(a.y*.21));
          value = .38*glow*glow + 1.4*rays;
          ink += vec3(0.,.1,.28) * glow;
        } else if(kind == 3.) {
          value = .46*glow*glow + 1.-smoothstep(.04,.22,r);
          ink = vec3(1., .94, .76);
        }
        float alpha = value*light;
        gl_FragColor = vec4(ink*alpha,alpha);
      }
    `)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    const uniform = name => gl.getUniformLocation(program, name)
    const t = uniform('t'), tilt = uniform('tilt'), pop = uniform('burst')
    const dpr = uniform('dpr'), screen = uniform('screen'), snow = uniform('snow')
    const points = []
    const counts = [520, 46, 28, 64, 26]
    counts.forEach((count, type) => {
      for (let i = 0; i < count; i++) points.push(Math.random(), Math.random(), Math.random(), type)
    })
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW)
    const id = gl.getAttribLocation(program, 'star')
    gl.enableVertexAttribArray(id)
    gl.vertexAttribPointer(id, 4, gl.FLOAT, false, 0, 0)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)
    draw = () => {
      const ratio = Math.min(devicePixelRatio, 1.65)
      const w = Math.round(innerWidth*ratio), h = Math.round(innerHeight*ratio)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      gl.uniform1f(dpr, ratio)
      gl.uniform2f(screen, innerWidth, innerHeight)
      gl.uniform1f(snow, canvas.closest('.icicle,.sleigh,.christmas') ? 1 : 0)
      gl.uniform1f(t, time)
      gl.uniform2f(tilt, x, y)
      gl.uniform3fv(pop, burst)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, points.length/4)
    }
    draw()
    canvas.classList.add('lit')
  }

  if (gl) {
    prepare()
    canvas.onwebglcontextlost = e => { e.preventDefault(); canvas.classList.remove('lit') }
    canvas.onwebglcontextrestored = prepare
  }
  function animate(enabled) {
    active = enabled
    cancelAnimationFrame(frame)
    last = 0
    x = y = targetX = targetY = 0
    burst[2] = -10
    pages.style.removeProperty('--x')
    pages.style.removeProperty('--y')
    draw()
    if (enabled) frame = requestAnimationFrame(tick)
  }
  function tick(now) {
    frame = requestAnimationFrame(tick)
    if (now - last < 1000/50) return
    const dt = Math.min(.05, (now-last)/1000)
    last = now
    time += dt
    if (Math.abs(x-targetX) + Math.abs(y-targetY) > .001) {
      x += (targetX-x) * 9*dt
      y += (targetY-y) * 9*dt
      pages.style.setProperty('--x', x.toFixed(4))
      pages.style.setProperty('--y', y.toFixed(4))
    }
    draw()
  }
  window.addEventListener('resize', () => { if (!active) draw() })
  pages.parentElement.addEventListener('pointermove', e => {
    if (!active) return
    targetX = (e.clientX/innerWidth-.5)*2
    targetY = (e.clientY/innerHeight-.5)*2
  })
  pages.parentElement.addEventListener('pointerleave', () => { targetX = targetY = 0 })
  return {
    animate,
    snapshot() {
      const still = document.createElement('canvas')
      still.className = 'snapshot'
      still.width = canvas.width
      still.height = canvas.height
      draw()
      still.getContext('2d').drawImage(canvas, 0, 0)
      return still
    },
    sparkle(px, py) { if (active) burst = [px/innerWidth, py/innerHeight, time] },
  }
}
