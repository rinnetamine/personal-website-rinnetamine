import * as THREE from 'three';

// The Studio intro is a row of separate worlds, each its own scene with its own camera and
// background. Inside a world the scroll moves its camera; between two worlds both are drawn, kept
// as images, and put together by one full-screen pass: the next world rises from below along a
// slanted cut, and around the cut a band of rippled glass bends both pictures, so the edge reads
// as a thick pane between them.

export interface WorldView {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  ink: boolean; // the ASCII water is drawn under this world
  bg: THREE.Color | null; // null: see-through, the page background shows
}

// Which world each scroll stop belongs to (six stops: water, city, city, mark, sword, sword).
export const WORLD_COUNT = 4;
export const worldOf = (stop: number, last: number) => {
  const u = stop / last;
  return u < 0.1 ? 0 : u < 0.5 ? 1 : u < 0.7 ? 2 : 3;
};

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }`;

const fragment = /* glsl */ `
  uniform sampler2D tA;
  uniform sampler2D tB;
  uniform vec3 uBg;
  uniform float uAspect;
  uniform float uCut;
  uniform float uSlope;
  uniform float uS;
  uniform float uTime;
  uniform float uVel;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
  }
  // rippled glass: a few octaves of noise, stretched along the cut like drawn glass
  float glass(vec2 p) {
    return noise(p) * 0.55 + noise(p * 2.3 + 7.1) * 0.3 + noise(p * 5.7 - 3.3) * 0.15;
  }
  vec3 pick(sampler2D t, vec2 uv) {
    vec4 c = texture2D(t, clamp(uv, 0.001, 0.999));
    return c.rgb + uBg * (1.0 - c.a); // the canvas is see-through, the page behind is the bg
  }
  void main() {
    vec2 uv = vUv;
    vec2 q = vec2((uv.x - 0.5) * uAspect, uv.y);
    // height above the slanted cut; < 0: the next scene
    float h = q.y + q.x * uSlope - uCut;

    // the glass slides with the cut and drifts a little on its own
    vec2 g = vec2(q.x * 2.2 + h * 0.6, h * 5.0 - uS * 4.0 + uTime * 0.12);
    float e = 0.004;
    vec2 n = vec2(glass(g + vec2(e, 0.0)) - glass(g - vec2(e, 0.0)), glass(g + vec2(0.0, e)) - glass(g - vec2(0.0, e))) / (2.0 * e);
    float band = smoothstep(0.16, 0.0, abs(h)) * (0.7 + 0.3 * smoothstep(0.0, 0.6, uVel));
    vec2 bend = n * 0.014 * band;

    // a little chromatic split inside the pane
    float side = smoothstep(-0.0025, 0.0025, h); // 1: the stop being left (above the cut)
    vec2 ca = bend * 0.1;
    vec3 colA = vec3(pick(tA, uv + bend + ca).r, pick(tA, uv + bend).g, pick(tA, uv + bend - ca).b);
    vec3 colB = vec3(pick(tB, uv + bend + ca).r, pick(tB, uv + bend).g, pick(tB, uv + bend - ca).b);
    vec3 col = mix(colB, colA, side);

    // light catches the ripples a little, and the pane is a touch darker than open air
    col *= 1.0 - 0.05 * band;
    col += (n.x + n.y) * 0.0175 * band;
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Split {
  /** The worlds, registered by the scene that builds them. */
  readonly worlds: (WorldView | undefined)[] = [];
  /** For each world, the scroll stop (fractional) its camera should show. Set by Rig. */
  readonly x: number[] = Array(WORLD_COUNT).fill(0);
  /** The world being left and the next one; equal when inside one world. */
  a = 0;
  b = 0;
  /** 0: world a fills the screen, 1: world b does. */
  progress = 0;
  /** Which way the cut leans, flipped on every other stop. */
  side = 1;
  /** Scroll speed, 0..1: a fast scroll bends the glass more. */
  velocity = 0;
  // Shared camera feel, set by Rig: pointer parallax, the beat shake, roll from scroll speed,
  // field of view and the dive when leaving.
  readonly parallax = new THREE.Vector2();
  readonly shake = new THREE.Vector2();
  roll = 0;
  fov = 34;
  dive = 0;
  aspect = 1;

  private readonly rtA = Split.target();
  private readonly rtB = Split.target();
  private readonly size = new THREE.Vector2();

  // An off-screen picture that holds exactly what the screen would: three.js writes sRGB into it
  // like it does for the canvas (it does that for XR targets), so the sword and the shader-drawn
  // glyphs come out the same as on screen.
  private static target() {
    const rt = new THREE.WebGLRenderTarget(2, 2, { depthBuffer: true, colorSpace: THREE.SRGBColorSpace });
    (rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
    return rt;
  }
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;

  constructor() {
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        tA: { value: null },
        tB: { value: null },
        uBg: { value: new THREE.Color() },
        uAspect: { value: 1 },
        uCut: { value: 0 },
        uSlope: { value: 0 },
        uS: { value: 0 },
        uTime: { value: 0 },
        uVel: { value: 0 },
      },
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.mesh.frustumCulled = false;
    this.scene.add(this.mesh);
  }

  get active() {
    return this.a !== this.b && this.progress > 0.0005 && this.progress < 0.9995;
  }

  /** The world filling the screen when no change is under way. */
  get shown() {
    return this.progress < 0.5 ? this.a : this.b;
  }

  /** Point a world's camera, with the shared feel on top. */
  aim(cam: THREE.PerspectiveCamera, pos: THREE.Vector3, look: THREE.Vector3, roll = 0) {
    const p = this.parallax;
    const z = this.dive * 4.5;
    cam.position.set(pos.x + p.x * 0.28 + this.shake.x, pos.y + p.y * 0.16 + this.shake.y, pos.z - z);
    cam.lookAt(look.x + p.x * 0.08, look.y + p.y * 0.05, look.z - z);
    cam.rotateZ(roll + this.roll);
    if (Math.abs(cam.fov - this.fov) > 0.01 || cam.aspect !== this.aspect) {
      cam.fov = this.fov;
      cam.aspect = this.aspect;
      cam.updateProjectionMatrix();
    }
  }

  /** Where to draw the stop being left (a) or the next one (b), sized to the canvas. */
  target(gl: THREE.WebGLRenderer, which: 'a' | 'b') {
    const rt = which === 'a' ? this.rtA : this.rtB;
    gl.getDrawingBufferSize(this.size);
    if (rt.width !== this.size.x || rt.height !== this.size.y) rt.setSize(this.size.x, this.size.y);
    return rt;
  }

  /** Put the two pictures together over the whole screen. */
  draw(gl: THREE.WebGLRenderer, aspect: number, bg: string, time: number) {
    const u = this.material.uniforms;
    const slope = 0.2 * this.side;
    // the cut must start below the lowest corner and end above the highest one, glass band included
    const reach = Math.abs(slope) * aspect * 0.5 + 0.17;
    u.tA.value = this.rtA.texture;
    u.tB.value = this.rtB.texture;
    u.uBg.value.set(bg).convertLinearToSRGB();
    u.uAspect.value = aspect;
    u.uSlope.value = slope;
    u.uCut.value = THREE.MathUtils.lerp(-reach, 1 + reach, this.progress);
    u.uS.value = this.progress;
    u.uTime.value = time;
    u.uVel.value = this.velocity;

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
