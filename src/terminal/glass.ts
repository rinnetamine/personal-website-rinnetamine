/** How much the glass bends. */
const bend = 0.034;

export interface Glass { width: number; height: number; bend: number; half: [number, number]; zoom: [number, number] }

/** The size of the glass inside its frame, and how the page fits on it. A flat glass keeps every point of the page in place. */
export function glassOf(width: number, height: number, flat: boolean): Glass {
  if (flat) {
    const half: [number, number] = [width / 2 - 4, height / 2 - 4];
    return { width, height, bend: 0, half, zoom: [half[0] / (width / 2), half[1] / (height / 2)] };
  }
  const half: [number, number] = [width / 2 - 26, height / 2 - 24];
  const ratio = half[0] / half[1] / (width / height);
  return { width, height, bend, half, zoom: [1.02 * Math.max(ratio, 1), 1.02 * Math.max(1 / ratio, 1)] };
}

/** The point of the flat page that the glass shows at a point of the window. Same curve as `warp` in the shader. */
export function pageAt({ width, height, bend: k, half, zoom }: Glass, x: number, y: number): [number, number] {
  const p = [(x - width / 2) / half[0], (y - height / 2) / half[1]];
  const round = k * 0.45 * (p[0] ** 2 + p[1] ** 2);
  const at = [p[0] * (1 + k * 0.8 * p[1] ** 2 + round), p[1] * (1 + k * p[0] ** 2 + round)];
  return [(at[0] * zoom[0] / 2 + 0.5) * width, (at[1] * zoom[1] / 2 + 0.5) * height];
}

const vertex = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3 : -1, gl_VertexID == 2 ? 3 : -1, 0, 1); }`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D now, old; // the page, and the panel that fades out
uniform vec2 size, halfSize, zoom;
uniform float dpr, bend, edge, time, ghost;
out vec4 color;

vec2 warp(vec2 p) { return p * (1. + bend * p.yx * p.yx * vec2(.8, 1.) + bend * .45 * dot(p, p)); }
vec2 page(vec2 p) { return p * zoom * vec2(.5, -.5) + .5; }
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float box(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }

// One phosphor: only the brightness of the page's colours is left. Light spills over the lower and upper edge, strokes do not.
vec3 light(sampler2D s, vec2 u, float blur) {
  float over = max(max(-u.y, u.y - 1.), 0.);
  float seen = blur < 1. ? step(over, 0.) : exp(-over * over * 200.);
  vec3 c = textureLod(s, vec2(clamp(u.x, .001, .999), u.y), blur + log2(dpr * .5)).rgb;
  return vec3(.20, 1., .44) * pow(max(dot(c, vec3(.25, .62, .13)) - .075, 0.) * 1.08, 1.6) * 1.75 * seen;
}
vec3 beam(sampler2D s, vec2 u) {
  vec2 x = vec2((bend == 0. || dpr < 1.5 ? .35 : .75) * dpr / size.x, 0); // small letters and coarse screens need less blur
  return light(s, u, .6) * .44 + (light(s, u - x, .6) + light(s, u + x, .6)) * .28;
}
vec3 halo(sampler2D s, vec2 u) {
  vec3 sum = vec3(0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * .7854;
    vec2 d = vec2(cos(a), sin(a)) * .5 * dpr / size;
    sum += light(s, u + d * 7., 2.2) * .075 + light(s, u + d * 22., 4.) * .060 + light(s, u + d * 80., 6.) * .055;
  }
  return sum;
}

void main() {
  vec2 at = gl_FragCoord.xy, c = at - size * .5, p = c / halfSize, w = warp(p);
  float d = box(w / (1. + bend * 1.05) * halfSize, halfSize, 20. * dpr * sqrt(edge)); // distance to the frame
  vec3 glass = vec3(0), frame = vec3(0);
  if (d < dpr) {
    vec2 u = page(w);
    vec3 t = beam(now, u), g = halo(now, u);
    if (ghost > 0.) { t = max(t, beam(old, u) * ghost * .8); g += halo(old, u) * ghost * .6; }
    float lum = max(t.r, max(t.g, t.b));
    float lines = min(330., halfSize.y * 2. / (3. * max(dpr, 1.)));
    float s = .5 + .5 * cos(6.28318 * (w.y * .5 + .5) * lines);
    float scan = mix(mix(bend == 0. || dpr < 1.5 ? .8 : .66, 1.26, s), mix(.80, 1.14, s), smoothstep(.2, 1., lum));
    // the tube glows a little by itself, and a slow band rolls down it
    float b = fract(w.y * .5 + .5 + time * .045), band = smoothstep(0., .012, b) * (1. - smoothstep(0., .62, b));
    vec3 base = vec3(.0034, .0135, .0062) * (1.12 - .34 * dot(p, p)) * (1. + .42 * band);
    glass = (base + t * 2.3 + g * .60) * scan;
    glass *= .86 + .28 * hash(floor(at / max(dpr * .75, 1.)) + floor(time * 24.) * 17.);
    glass *= 1. + .05 * band;
    glass += smoothstep(.75, 2.1, glass.g) * vec3(.22, .12, .18); // the brightest strokes burn towards white
    glass *= mix(.22, 1., smoothstep(0., 34. * dpr * edge, -d)) * .35 + .65 * smoothstep(-6. * dpr * edge, 40. * dpr * edge, -d);
    vec2 room = (p - vec2(-.5, .75)) * vec2(.8, 1.2);
    glass += vec3(.30, .55, .42) * .010 * exp(-2.2 * dot(room, room));
    glass = 1. - exp(-glass * 1.15);
  }
  if (d > -dpr) {
    vec2 e = (size * .5 - abs(c)) / dpr;
    float side = e.y < e.x ? (c.y > 0. ? 1.18 : .80) : .95;
    frame = vec3(.034, .043, .037) * side * mix(.55, 1., smoothstep(0., 7., min(e.x, e.y))) * mix(.10, 1., smoothstep(dpr, 20. * dpr * edge, d));
    frame *= .93 + .14 * hash(floor(at / dpr));
    frame += halo(now, page(clamp(w, -.97, .97))) * .10 * exp(-max(d, 0.) / (12. * dpr));
  }
  color = vec4(sqrt(mix(frame, glass, 1. - smoothstep(-dpr, dpr, d))), 1);
}`;

/** Shows a page through the glass. Gives null where the browser has no WebGL2. */
export function createTube(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false });
  if (!gl) return null;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = Object.fromEntries(['size', 'halfSize', 'zoom', 'dpr', 'bend', 'edge', 'time', 'ghost'].map((n) => [n, uniform(n)]));
  gl.uniform1i(uniform('old'), 1);
  let textures = [0, 1].map(() => {
    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    return texture;
  });
  return {
    /** Keeps the last page as the one that fades out. */
    keep() { textures = [textures[1], textures[0]]; },
    load(page: HTMLCanvasElement) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, textures[0]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, page);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, textures[1]);
    },
    draw({ bend: k, half, zoom }: Glass, dpr: number, time: number, ghost: number) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.size, canvas.width, canvas.height);
      gl.uniform2f(at.halfSize, half[0] * dpr, half[1] * dpr);
      gl.uniform2f(at.zoom, zoom[0], zoom[1]);
      gl.uniform1f(at.dpr, dpr);
      gl.uniform1f(at.bend, k);
      gl.uniform1f(at.edge, k ? 1 : 0.2);
      gl.uniform1f(at.time, time);
      gl.uniform1f(at.ghost, ghost);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
