import * as THREE from 'three';

// Scene change as two live views of the world. Between two stops the screen is divided along a
// diagonal: the stop being left is drawn from its own camera, captured and printed on a slab
// that hinges away into the depth, and the next stop is already live behind it, so for a moment
// both scenes are on screen at once, each in its own 3D frame.

const FOV = 30;
const DIST = 2;

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const fragment = /* glsl */ `
  uniform sampler2D uTex;
  uniform vec3 uBg;
  uniform float uAspect;
  uniform vec2 uN;
  uniform float uK;
  uniform float uS;
  uniform vec3 uRim;
  varying vec2 vUv;
  void main() {
    vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = dot(q, uN) - uK; // > 0: past the cut, where the next scene shows
    if (d > 0.0) {
      // the slab's shadow falls on the next scene, softer as it pulls away
      float sh = exp(-d * 22.0) * 0.45 * (1.0 - uS * 0.5);
      gl_FragColor = vec4(0.0, 0.0, 0.0, sh);
      return;
    }
    vec4 t = texture2D(uTex, vUv);
    vec3 col = t.rgb + uBg * (1.0 - t.a); // the canvas is see-through, the page behind is the bg
    // the cut edge: a thin, darker face so the slab reads as having thickness
    float face = smoothstep(-0.014, -0.004, d);
    col = mix(col, col * 0.3 + uBg * 0.4, face);
    // turning away from the light
    col *= 1.0 - uS * 0.35;
    // a hairline in the palette colour along the slab's edges, so its shape reads on dark scenes
    vec2 e2 = min(vUv, 1.0 - vUv) * vec2(uAspect, 1.0);
    float px = fwidth(q.y) * 1.2;
    float rim = max(smoothstep(px, 0.0, min(e2.x, e2.y)), smoothstep(px, 0.0, abs(d + 0.002)));
    col = mix(col, uRim, rim * 0.55 * smoothstep(0.0, 0.15, uS));
    gl_FragColor = vec4(col, 1.0);
  }`;

export class Split {
  /** The camera the outgoing stop is seen from. Rig places it every frame. */
  readonly camA = new THREE.PerspectiveCamera(34, 1, 0.1, 200);
  /** 0: the outgoing stop fills the screen, 1: the slab has gone. */
  progress = 0;
  /** Which way the cut runs, flipped on every other stop. */
  side = 1;

  private tex: THREE.FramebufferTexture | null = null;
  private readonly size = new THREE.Vector2();
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 10);
  private readonly outer = new THREE.Group();
  private readonly pivot = new THREE.Group();
  private readonly mesh: THREE.Mesh;
  private readonly material: THREE.ShaderMaterial;
  private readonly axis = new THREE.Vector3();

  constructor() {
    this.material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: {
        uTex: { value: null },
        uBg: { value: new THREE.Color() },
        uAspect: { value: 1 },
        uN: { value: new THREE.Vector2(1, 0) },
        uK: { value: 0 },
        uS: { value: 0 },
        uRim: { value: new THREE.Color() },
      },
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 1), this.material);
    this.mesh.frustumCulled = false;
    this.pivot.add(this.mesh);
    this.outer.add(this.pivot);
    this.scene.add(this.outer);
  }

  get active() {
    return this.progress > 0.0005 && this.progress < 0.9995;
  }

  /** Copy what was just drawn (the outgoing stop) for the slab. */
  capture(gl: THREE.WebGLRenderer) {
    gl.getDrawingBufferSize(this.size);
    const w = Math.floor(this.size.x);
    const h = Math.floor(this.size.y);
    if (!this.tex || this.tex.image.width !== w || this.tex.image.height !== h) {
      this.tex?.dispose();
      this.tex = new THREE.FramebufferTexture(w, h);
      this.tex.minFilter = THREE.LinearFilter;
      this.tex.magFilter = THREE.LinearFilter;
    }
    gl.copyFramebufferToTexture(this.tex);
  }

  /** Draw the slab over the next stop, which is already on screen. */
  draw(gl: THREE.WebGLRenderer, aspect: number, bg: string, rim: string) {
    const s = this.progress;
    const u = this.material.uniforms;
    // the cut runs a little off vertical; n points at the side the next scene comes from
    const n = new THREE.Vector2(Math.cos(0.24) * this.side, Math.sin(0.24));
    const reach = 0.5 * (aspect * Math.abs(n.x) + Math.abs(n.y)) + 0.03; // corners along n
    const sweep = THREE.MathUtils.smootherstep(s, 0, 1);
    u.uTex.value = this.tex;
    u.uBg.value.set(bg).convertLinearToSRGB();
    u.uRim.value.set(rim).convertLinearToSRGB();
    u.uAspect.value = aspect;
    u.uN.value.copy(n);
    u.uK.value = reach * (1 - 2 * sweep);
    u.uS.value = s;

    // a plane that exactly fills the view, hinged on the far edge: the cut side swings into the depth
    this.cam.aspect = aspect;
    this.cam.updateProjectionMatrix();
    const hh = DIST * Math.tan(THREE.MathUtils.degToRad(FOV / 2)); // half height in world units
    const k = 2 * hh; // q units to world units
    const hinge = new THREE.Vector3(-n.x * reach * k, -n.y * reach * k, 0);
    this.axis.set(-n.y, n.x, 0).normalize();
    const turn = 0.85 * THREE.MathUtils.smoothstep(s, 0, 0.75);
    this.outer.position.set(0, 0, -DIST - s * 0.5);
    this.pivot.position.copy(hinge);
    this.pivot.quaternion.setFromAxisAngle(this.axis, turn);
    this.mesh.position.copy(hinge).negate();
    this.mesh.scale.set(k * aspect, k, 1);

    const auto = gl.autoClear;
    gl.autoClear = false;
    gl.render(this.scene, this.cam);
    gl.autoClear = auto;
  }

  dispose() {
    this.tex?.dispose();
    this.material.dispose();
    this.mesh.geometry.dispose();
  }
}
