// The student: a still picture in which only he moves. His eyes go slowly down to the notebook
// and up again, and the writing hand with its pencil, a cut-out layer of its own, goes along
// line after line. The room, the desk and the notebook never move. Plain WebGL, no 3D library.

/** The part of the picture to show: how much of it, and around which point (0 to 1). */
export interface View { size: number; x: number; y: number; calm?: boolean }

export interface StudentScene {
  setDark: (dark: boolean) => void
  dispose: () => void
}

const VERT = `attribute vec2 p; varying vec2 v; void main() { v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`

// Picture coordinates run from 0,0 (top left) to 1,1 (bottom right).
const FRAG = `
precision highp float;
varying vec2 v;
uniform sampler2D pic, hand; // hand: above, the picture without the hand; below, the hand's shape
uniform vec2 span, centre, write;
uniform float dark, blink, gaze;
const vec4 HAND = vec4(.06, .5733333, .3333333, .3333333); // where that piece belongs: x, y, width, height

// A curve along the eyelid, x running from -1 to 1 across the eye.
float curve(vec3 a, vec3 b, float x) { return a.x + x * (a.y + x * (a.z + x * (b.x + x * (b.y + x * b.z)))); }

// One eye, in units of 1/1000 of the picture around its centre c. lid lowers the upper lid
// (1 = shut), gaze moves the iris down to the notebook. The lashes ride on the lid's edge.
vec3 eye(vec3 col, vec2 at, vec2 c, vec3 ua, vec3 ub, vec3 la, vec3 lb, vec2 range, float lid, float gaze) {
  const float S = .18885889, C = .98200424; // the head is tilted by 0.19
  vec2 d = (at - c) * 1000., e = vec2(C * d.x + S * d.y, C * d.y - S * d.x);
  float side = smoothstep(range.x, range.x + 5., e.x) * (1. - smoothstep(range.y - 7., range.y, e.x));
  if (side <= 0. || abs(e.y) > 60.) return col;
  float x = e.x / 45., up = curve(ua, ub, x), low = curve(la, lb, x), open = max(low - up, 0.);
  float drop = lid * open, edge = up + drop;
  #define PIC(p) texture2D(pic, c + vec2(C * (p).x - S * (p).y, S * (p).x + C * (p).y) / 1000.).rgb
  vec3 o = col;
  // iris and white, seen between the lids
  float inside = smoothstep(up - 1., up + 1., e.y) * (1. - smoothstep(low - 2., low - .5, e.y));
  vec2 look = vec2(-5., 11.) * gaze * smoothstep(4., 26., open);
  o = mix(o, PIC(vec2(e.x, max(e.y - look.y, up + 1.)) - vec2(look.x, 0.)) * (1. - .22 * gaze * (1. - smoothstep(0., 9., e.y - edge))), inside * step(.001, gaze));
  // skin of the lid, from its crease down to the edge
  float crease = up - 14., t = clamp((e.y - crease) / max(edge - crease, 1.), 0., 1.);
  vec3 skin = PIC(vec2(e.x * .8, up - 21.)) * (.97 + .13 * sin(3.14 * t) * (1. - .7 * abs(x))) * vec3(.97, 1.02, 1.06);
  o = mix(o, skin, smoothstep(crease - 1., crease + 5., e.y) * (1. - smoothstep(edge - 2., edge, e.y)) * smoothstep(2., 12., drop));
  // lashes
  vec3 lash = PIC(vec2(e.x, e.y - drop));
  float black = 1. - smoothstep(.10, .34, max(lash.r, lash.b));
  o = mix(o, mix(o, lash, black), smoothstep(edge - 13., edge - 11., e.y) * (1. - smoothstep(edge - .6, edge + .6, e.y)) * smoothstep(0., 2., drop));
  return mix(col, o, side);
}

void main() {
  vec2 at = centre + (vec2(v.x, 1. - v.y) - .5) * span;
  vec3 c = texture2D(pic, at).rgb;
  // under the moving hand lies the picture without it, then the hand on top, a little further on;
  // the elbow rests on the desk, so the forearm moves less and less towards it
  vec2 r = (at - HAND.xy) / HAND.zw;
  if (r.x > 0. && r.y > 0. && r.x < 1. && r.y < 1.) {
    vec2 rim = smoothstep(0., .03, r) * (1. - smoothstep(.97, 1., r));
    float free = mix(1., smoothstep(.15, .235, at.x), smoothstep(.70, .74, at.y));
    c = mix(c, texture2D(hand, vec2(r.x, r.y * .5)).rgb, rim.x * rim.y * smoothstep(0., .15, free));
    vec2 from = at - write * free;
    vec2 s = clamp((from - HAND.xy) / HAND.zw, .003, .997);
    c = mix(c, texture2D(pic, from).rgb, texture2D(hand, vec2(s.x, .5 + s.y * .5)).r);
  }
  float lid = max(blink, .34 * gaze);
  if (lid > 0.) {
    c = eye(c, at, vec2(.4265, .4430), vec3(-26.18, -0.64, 8.82), vec3(18.43, 18.34, -9.22), vec3(30.39, 2.98, -12.05), vec3(1.35, -10.92, 11.12), vec2(-44., 43.), lid, gaze);
    c = eye(c, at, vec2(.5975, .4730), vec3(-26.72, 3.32, 2.32), vec3(-16.84, 28.87, 6.04), vec3(25.91, -4.17, -5.02), vec3(2.32, -20.11, -8.81), vec2(-43., 41.), lid, gaze);
  }
  // evening: the room goes dim and a lamp lights the desk and the face
  float lamp = 1. - smoothstep(.12, .62, distance(at * vec2(1., .85), vec2(.5, .5)));
  vec3 night = c * mix(vec3(.24, .24, .36), vec3(.95, .87, .78), lamp);
  gl_FragColor = vec4(mix(c, night, dark), 1.);
}`

const ease = (t: number) => t * t * (3 - 2 * t)
const ramp = (t: number, from: number, to: number) => ease(Math.max(0, Math.min(1, (t - from) / (to - from))))

/** Where he looks, 0 = up at you, 1 = down at the notebook. t in seconds. */
function gazeAt(t: number) {
  const c = t % 11.5
  return ramp(c, 1.2, 3.6) - ramp(c, 8.6, 11)
}

/** How far the writing hand is from its place in the picture. Words of small up and down
    strokes go along the line, then the hand lifts and comes back for the next line. */
function handAt(t: number): [number, number] {
  const LINE = 4.6, c = t % LINE, back = ramp(c, 3.8, LINE)
  const word = Math.max(0, Math.sin((c / 0.95) * Math.PI)) ** 0.5 * (c < 3.8 ? 1 : 0)
  const x = -0.01 + 0.026 * (Math.min(c, 3.8) / 3.8) * (1 - back)
  const y = 0.0045 * word * Math.sin(t * 17) - 0.009 * Math.sin(Math.PI * back)
  return [x + 0.002 * word * Math.cos(t * 17), y]
}

export function createStudentScene(canvas: HTMLCanvasElement, pic: HTMLImageElement, hand: HTMLImageElement, startDark: boolean, still: boolean, view: View): StudentScene {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false })
  if (!gl) throw new Error('No WebGL')

  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'shader')
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const corner = gl.getAttribLocation(program, 'p')
  gl.enableVertexAttribArray(corner)
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)

  const at = (name: string) => gl.getUniformLocation(program, name)
  const u = { span: at('span'), centre: at('centre'), write: at('write'), dark: at('dark'), blink: at('blink'), gaze: at('gaze') }
  ;[pic, hand].forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.uniform1i(at(i ? 'hand' : 'pic'), i)
  })

  let dark = startDark ? 1 : 0, darkAim = dark
  let frame = 0
  const start = performance.now()
  let nextBlink = start + 1800

  const draw = (now: number) => {
    const ratio = Math.min(devicePixelRatio, 2)
    const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio)
    if (!w || !h) return
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h) }

    if (still) dark = darkAim
    dark += (darkAim - dark) * 0.08

    let blink = 0, gaze = 0, pen: [number, number] = [0, 0]
    if (!still) {
      const seconds = (now - start) / 1000
      gaze = gazeAt(seconds)
      pen = handAt(seconds)
      const t = (now - nextBlink) / 260
      if (t >= 0) blink = Math.min(1, 1.25 * Math.sin(Math.PI * Math.min(1, t)))
      if (t >= 1) nextBlink = now + 2600 + Math.random() * 2600
    }

    // fill the frame and keep the face in it
    const aspect = w / h, size = view.size
    const sx = size * Math.min(1, aspect), sy = size * Math.min(1, 1 / aspect)
    const inside = (c: number, half: number) => Math.min(0.985 - half, Math.max(0.015 + half, c))
    gl.uniform2f(u.span, sx, sy)
    gl.uniform2f(u.centre, inside(view.x, sx / 2), inside(view.y, sy / 2))
    gl.uniform1f(u.dark, dark)
    gl.uniform1f(u.blink, blink)
    gl.uniform1f(u.gaze, gaze)
    gl.uniform2f(u.write, pen[0], pen[1])
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }

  let drawn = 0
  const loop = (now: number) => {
    // behind the open book half the frames are enough, which spares the battery
    // while the book is closed over it, only the first one, so that it is ready at once later
    if ((!view.calm || now - drawn > 30) && (!drawn || !canvas.closest('.closed'))) { drawn = now; draw(now) }
    frame = requestAnimationFrame(loop)
  }
  const redraw = () => draw(performance.now())

  if (still) { redraw(); addEventListener('resize', redraw) } else {
    frame = requestAnimationFrame(loop)
  }

  return {
    setDark(next) { darkAim = next ? 1 : 0; if (still) redraw() },
    dispose() {
      cancelAnimationFrame(frame)
      removeEventListener('resize', redraw)
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
