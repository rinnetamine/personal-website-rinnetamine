import * as THREE from 'three';

// Every scroll stop is its own world: its own camera, tint and state of the die and cards.
// Between two stops the page is drawn twice, once as each stop sees it, into off-screen
// pictures, and one full-screen pass joins them. Usually the next stop rises from below along a
// slanted cut; out of the sword it opens as a portal from the tip of the blade. Either way a
// band of rippled glass along the edge bends both pictures, so it reads as a thick pane.

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const fragment = /* glsl */ `
  uniform sampler2D tA;
  uniform sampler2D tB;
  uniform float uAspect;
  uniform float uCut;
  uniform float uSlope;
  uniform float uS;
  uniform float uTime;
  uniform float uVel;
  uniform float uPortal; // 0: slanted cut, 1: portal
  uniform vec2 uCenter; // portal centre, in uv
  uniform float uRadius;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  // rippled glass: a few octaves of noise, stretched along the edge like drawn glass
  float glass(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.3 + 7.1) * 0.3 + noise(p * 5.7 - 3.3) * 0.15;
  }
  // the pictures are premultiplied, see-through where the page shows
  vec4 pick(sampler2D t, vec2 uv) { return texture2D(t, clamp(uv, 0.001, 0.999)); }
  void main() {
    vec2 uv = vUv;
    vec2 q = vec2((uv.x - 0.5) * uAspect, uv.y);
    // distance to the edge, < 0 on the next stop's side; and a coordinate along the edge
    float h;
    vec2 g;
    if (uPortal > 0.5) {
      vec2 d = q - vec2((uCenter.x - 0.5) * uAspect, uCenter.y);
      h = length(d) - uRadius;
      float a = atan(d.y, d.x);
      g = vec2(a * 3.0 + uTime * 0.4, h * 9.0 - uTime * 0.3); // the ring swirls slowly
    } else {
      h = q.y + q.x * uSlope - uCut;
      g = vec2(q.x * 2.2 + h * 0.6, h * 5.0 - uS * 4.0 + uTime * 0.12);
    }
    float e = 0.004;
    vec2 n = vec2(glass(g + vec2(e, 0.0)) - glass(g - vec2(e, 0.0)), glass(g + vec2(0.0, e)) - glass(g - vec2(0.0, e))) / (2.0 * e);
    float width = uPortal > 0.5 ? 0.06 + 0.08 * uS : 0.16;
    float band = smoothstep(width, 0.0, abs(h)) * (0.7 + 0.3 * smoothstep(0.0, 0.6, uVel));
    vec2 bend = n * 0.014 * band;

    float side = smoothstep(-0.0025, 0.0025, h); // 1: the stop being left
    vec2 ca = bend * 0.1;
    vec4 a = vec4(pick(tA, uv + bend + ca).r, pick(tA, uv + bend).g, pick(tA, uv + bend - ca).b, pick(tA, uv + bend).a);
    vec4 b = vec4(pick(tB, uv + bend + ca).r, pick(tB, uv + bend).g, pick(tB, uv + bend - ca).b, pick(tB, uv + bend).a);
    vec4 col = mix(b, a, side);
    // light catches the ripples a little
    col.rgb *= 1.0 - 0.05 * band;
    col.rgb += (n.x + n.y) * 0.0175 * band * col.a;
    gl_FragColor = col;
  }`;

export class Split {
  /** The camera the stop being left is seen from. Rig places it every frame. */
  readonly camA = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  /** The scroll positions the two cameras show. */
  tA = 0;
  tB = 0;
  /** 0: the stop being left fills the screen, 1: the next one does. */
  progress = 0;
  /** Which way the cut leans, flipped on every other stop. */
  side = 1;
  /** Scroll speed, 0..1: a fast scroll bends the glass more. */
  velocity = 0;
  /** Open the next stop as a portal at this point (in uv) instead of the slanted cut. */
  portal: THREE.Vector2 | null = null;

  private readonly rtA = Split.target();
  private readonly rtB = Split.target();
  private readonly size = new THREE.Vector2();
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;

  // An off-screen picture that holds exactly what the screen would: three.js writes sRGB into it
  // like it does for the canvas (it does that for XR targets), so lit models and the shader-drawn
  // glyphs come out the same as on screen.
  private static target() {
    const rt = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: true, colorSpace: THREE.SRGBColorSpace });
    (rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    return rt;
  }

  constructor() {
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        tA: { value: this.rtA.texture },
        tB: { value: this.rtB.texture },
        uAspect: { value: 1 },
        uCut: { value: 0 },
        uSlope: { value: 0 },
        uS: { value: 0 },
        uTime: { value: 0 },
        uVel: { value: 0 },
        uPortal: { value: 0 },
        uCenter: { value: new THREE.Vector2(0.5, 0.5) },
        uRadius: { value: 0 },
      },
      blending: THREE.NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  get active() {
    return this.progress > 0.0005 && this.progress < 0.9995;
  }

  /** Where to draw the stop being left (a) or the next one (b), sized to the canvas. */
  target(gl: THREE.WebGLRenderer, which: 'a' | 'b') {
    const rt = which === 'a' ? this.rtA : this.rtB;
    gl.getDrawingBufferSize(this.size);
    if (rt.width !== this.size.x || rt.height !== this.size.y) rt.setSize(this.size.x, this.size.y);
    return rt;
  }

  /** Join the two pictures over the whole screen. */
  draw(gl: THREE.WebGLRenderer, aspect: number, time: number) {
    const u = this.material.uniforms;
    const s = this.progress;
    u.uAspect.value = aspect;
    u.uS.value = s;
    u.uTime.value = time;
    u.uVel.value = this.velocity;
    if (this.portal) {
      // grows from a point at the tip until it covers the farthest corner
      const c = this.portal;
      const far = Math.max(...[[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => Math.hypot((x - c.x) * aspect, y - c.y)));
      u.uPortal.value = 1;
      u.uCenter.value.copy(c);
      u.uRadius.value = Math.pow(s, 1.6) * (far + 0.2);
    } else {
      const slope = 0.2 * this.side;
      // the cut starts below the lowest corner and ends above the highest one, glass band included
      const reach = Math.abs(slope) * aspect * 0.5 + 0.17;
      u.uPortal.value = 0;
      u.uSlope.value = slope;
      u.uCut.value = THREE.MathUtils.lerp(-reach, 1 + reach, s);
    }
    gl.setRenderTarget(null);
    gl.render(this.scene, this.cam);
  }

  dispose() {
    this.rtA.dispose();
    this.rtB.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
