/** What a camera on the desk sees. Both cameras use this: the scene is drawn once more from the lens, bent if the lens is a fisheye, and copied to a canvas. */
import * as THREE from 'three';

export interface Eye {
  at: THREE.Vector3; turn: THREE.Quaternion;
  /** Half of the picture's height, in degrees, before zooming. */
  half: number;
  zoom: number;
  fisheye: boolean;
  /** The layer of the camera itself, which never sees itself. */
  hide: number;
  /** 1 is as bright as it is. */
  bright: number;
  /** How dark it is, 0 to 1. In the dark a camera turns itself up, and its picture gets grainy. */
  night: number;
}

const DEVELOP = {
  uniforms: { raw: { value: null }, bright: { value: 1 }, fisheye: { value: 0 }, reach: { value: 1 }, wide: { value: 1 }, aspect: { value: 1 }, seed: { value: 0 }, night: { value: 0 }, toneMappingExposure: { value: 1 } },
  vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader: `#include <common>
    #include <tonemapping_pars_fragment>
    uniform sampler2D raw; uniform float bright, fisheye, reach, wide, aspect, seed, night; varying vec2 at;
    void main() {
      // Rows go from top to bottom, as a canvas wants them.
      vec2 p = vec2(at.x, 1. - at.y) * 2. - 1.;
      vec2 from = p;
      float rim = 1.;
      if (fisheye > .5) {
        // The angle grows evenly from the middle, and the glass ends at 68 degrees.
        p.x *= aspect;
        float r = length(p), angle = r * reach;
        from = r > 0. ? p / r * tan(min(angle, 1.25)) / tan(wide) : p;
        from.x /= aspect;
        rim = 1. - smoothstep(1.08, 1.19, angle);
      }
      vec3 light = texture2D(raw, from * .5 + .5).rgb * bright * rim;
      // Turned up, dark things come out and bright screens do not burn.
      float gain = 1. + 9. * night;
      light *= gain / (1. + (gain - 1.) * luminance(light));
      light = NeutralToneMapping(light);
      light += (rand(gl_FragCoord.xy * .37 + seed) - .5) * (.035 + .05 * night) * (1. - luminance(light)) * rim;
      gl_FragColor = vec4(pow(max(light, 0.), vec3(1. / 2.2)), 1.);
    }`,
};

export class Lens {
  readonly picture: HTMLCanvasElement;
  busy = false;
  /** How many pixels the scene is drawn with, for each one of the picture. */
  sharp = 1;
  private readonly raw = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
  private readonly out: THREE.WebGLRenderTarget;
  private readonly camera = new THREE.PerspectiveCamera(50, 1, 4, 6000);
  private readonly develop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...DEVELOP, uniforms: THREE.UniformsUtils.clone(DEVELOP.uniforms), depthTest: false, depthWrite: false }));
  constructor(width: number, height: number) {
    this.picture = Object.assign(document.createElement('canvas'), { width, height });
    this.out = new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
    this.develop.frustumCulled = false;
  }
  /** Draws what the eye sees, and hands the picture over as soon as the graphics card has it. */
  async look(gl: THREE.WebGLRenderer, scene: THREE.Scene, eye: Eye) {
    const { width, height } = this.picture, { camera, raw, out, develop } = this, u = develop.material.uniforms;
    this.busy = true;
    const aspect = width / height, half = THREE.MathUtils.degToRad(eye.half) / eye.zoom;
    // A fisheye needs a flat picture that is wide enough for its corners.
    const wide = eye.fisheye ? Math.min(1.25, half * Math.hypot(1, aspect)) : half;
    const h = Math.round(height * this.sharp * (eye.fisheye ? 2.2 : 1)), w = Math.round(h * aspect);
    if (raw.width !== w) raw.setSize(w, h);
    camera.position.copy(eye.at); camera.quaternion.copy(eye.turn);
    camera.fov = THREE.MathUtils.radToDeg(wide * 2); camera.aspect = aspect;
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    camera.layers.enableAll(); camera.layers.disable(eye.hide);
    Object.assign(u.raw, { value: raw.texture }); u.bright.value = eye.bright; u.fisheye.value = eye.fisheye ? 1 : 0; u.reach.value = half; u.wide.value = wide; u.aspect.value = aspect; u.seed.value = Math.random(); u.night.value = eye.night;
    gl.setRenderTarget(raw); gl.clear(); gl.render(scene, camera);
    gl.setRenderTarget(out); gl.render(develop, camera);
    gl.setRenderTarget(null);
    const bytes = new Uint8ClampedArray(width * height * 4);
    try {
      await gl.readRenderTargetPixelsAsync(out, 0, 0, width, height, bytes);
      this.picture.getContext('2d')!.putImageData(new ImageData(bytes, width, height), 0, 0);
    } finally { this.busy = false; }
  }
  /** Where a point of the scene lies in the last picture, from 0 to 1, or null outside it. */
  find(point: THREE.Vector3) {
    const u = this.develop.material.uniforms;
    if (u.fisheye.value) {
      const p = point.clone().applyMatrix4(this.camera.matrixWorldInverse), out = Math.hypot(p.x, p.y) || 1, angle = Math.atan2(out, -p.z), r = angle / u.reach.value, x = (p.x / out) * r / u.aspect.value, y = (p.y / out) * r;
      return angle < 1.1 && Math.abs(x) < 0.94 && Math.abs(y) < 0.94 ? { x: (x + 1) / 2, y: (1 - y) / 2, far: p.length() } : null;
    }
    const p = point.clone().project(this.camera);
    return p.z < 1 && Math.abs(p.x) < 0.92 && Math.abs(p.y) < 0.92 ? { x: (p.x + 1) / 2, y: (1 - p.y) / 2, far: point.distanceTo(this.camera.position) } : null;
  }
}

/** The room behind the desk, that only a lens can see: a dim wall that catches the lamp. */
export function room() {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { light: { value: 1 } },
    vertexShader: 'varying vec3 way; void main() { way = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 way; uniform float light;
      void main() {
        vec3 d = normalize(way);
        vec3 wall = mix(vec3(.19, .17, .23), vec3(.075, .068, .1), smoothstep(-.02, .75, d.y));
        wall += vec3(.55, .45, .33) * exp(9. * (dot(d, normalize(vec3(-.62, .22, -.75))) - 1.));
        gl_FragColor = vec4(wall * (.05 + .95 * light), 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), material);
  mesh.renderOrder = -10; mesh.visible = false; mesh.frustumCulled = false;
  return { mesh, material };
}
