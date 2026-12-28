import { useEffect, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { Environment, SoftShadows, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { syncBeat } from '../audio';
import { eyes, gaze, on, type Camera } from '../bus';
import * as camcorder from '../devices/camcorder';
import { DEVICES } from '../devices';
import { backlight } from '../devices/control';
import * as cybershot from '../devices/cybershot';
import * as ds3 from '../devices/ds3';
import * as flipper from '../devices/flipper';
import * as psp from '../devices/psp';
import * as switchLite from '../devices/switch';
import { keep } from '../film';
import { CARDS, isLoose, spot as cardSpot } from '../cards';
import { partner } from '../pairs';
import { get, setCyber, subscribe, type CardId, type GadgetId } from '../store';
import { aim, cam, pose, reduced, runFrame, TILT } from '../view';
import { makeCard } from './cards';
import { deskAt, LAMP, LEAN, MODELS, type Model, type Parts } from './models';
import { paintLcd } from './lcd';
import { Lens, room as makeRoom, type Eye } from './lens';
import { plug } from './plugs';
import { rig, toScene, type Hit } from './rig';
import { SCREENS } from './screens';
import { deskMaterial, fuzz, makeMaterial, PRINTED, SHADE, SHADED, type Prints } from './surfaces';

/** The camera hangs far away, as a long lens does, so that shapes keep their proportions. */
const FAR = 1900;
/** How far from the camera a device in hand floats. */
const NEAR = 900;
/** Where light comes from for a device in hand: from the lamp's side, over the shoulder. */
const SUN = new THREE.Vector3(-0.62, 1, -0.5).normalize(), REACH = 400;
/** How high above the desk the lamp's light is thought to start, so that its pool reaches the devices. */
const GLOW = 340;
const rad = THREE.MathUtils.degToRad;
/** How long a device takes to lean towards its partner and back, in milliseconds. */
const HINT = 1500;
const NAMES = [...MODELS.map((m) => m.file), 'lamp'];
/** Which printed sheets belong to a model, by the first letters of their names. */
const SHEETS: Record<string, string> = { po33: 'po33-', camcorder: 'cam-', flipper: 'fl-', switch: 'sw-', cyber: 'cy-', psp: 'psp-', ds3: 'ds-' };
const sheetsOf = (name: string) => [`${name}-ao`, ...PRINTED.filter((p) => p.startsWith(SHEETS[name] ?? '-'))];
/** The desk opens with light copies, which look the same from up here. The full ones come when a device is wanted. */
const FAR_PICTURES = [...new Set(NAMES.flatMap(sheetsOf))];

function prepare(name: string, t: THREE.Texture) {
  t.flipY = false;
  t.anisotropy = 8;
  t.colorSpace = /orm|height|ao|contact/.test(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (name.startsWith('po33-cell')) { t.wrapT = THREE.RepeatWrapping; t.offset.y = 0.25; }
  if (name.endsWith('-ao')) t.channel = 1;
  t.needsUpdate = true;
  return t;
}
async function loadFull(name: string) {
  const pictures = new THREE.TextureLoader(), models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), sheets = sheetsOf(name);
  const [{ scene }, ...made] = await Promise.all([models.loadAsync(`/desk/${name}.glb`), ...sheets.map((n) => pictures.loadAsync(`/desk/${n}.webp`))]);
  return { file: scene, prints: Object.fromEntries(sheets.map((n, i) => [n, prepare(n, made[i])])) as Prints };
}

function mount(name: string, file: THREE.Object3D, prints: Prints, layer: number) {
  const root = file.clone(true);
  const made: Record<string, THREE.Material> = {};
  const parts: Parts = {}, woolly: THREE.Mesh[] = [];
  root.traverse((o) => {
    parts[o.name] ??= o;
    o.userData = { x: o.position.x, y: o.position.y, z: o.position.z };
    o.layers.set(layer);
    if (!(o instanceof THREE.Mesh)) return;
    const from = (o.material as THREE.Material).name;
    o.material = made[from] ??= makeMaterial(from, prints, o.geometry.attributes.uv1 ? prints[`${name}-ao`] : undefined);
    const see = (o.material as THREE.Material).transparent;
    o.castShadow = !see && !o.name.startsWith('head') && o.parent?.name !== 'head';   // the light comes from the lamp's own shade
    o.receiveShadow = true;
    if (see) o.renderOrder = from.startsWith('print') ? 1 : 3;
    if (from === 'felt') woolly.push(o);
  });
  woolly.forEach((o) => o.add(...fuzz(o)));
  return { root, parts, made };
}

interface Body {
  model: Model | null; name: string; layer: number; root: THREE.Object3D; parts: Parts; made: Record<string, THREE.Material>; contact: THREE.Mesh; screens: Screen[];
  /** How it lies on the desk right now: its middle in millimetres, how far it is turned, leans back and is lifted. */
  now: { x: number; z: number; yaw: number; prop: number; lift: number };
  full: boolean;
}
interface Screen { device: string; fps: number; last: number; /** The state that it was last drawn from, for a screen that is drawn again when that changes. */ of?: unknown; paint: (at: number) => void }

/** The part of the state that a screen is drawn from. */
const STATE = { flipper: 'flipper', psp: 'psp', '3ds': 'ds', switch: 'lite' } as const;

const FLAT = 'varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1., 1.); }';
/** Spreads the desk behind a device in hand like an open lens does. Drawn once, whenever that desk changes. */
const BLUR = {
  uniforms: { picture: { value: null }, aspect: { value: 1 }, texel: { value: 1 } }, vertexShader: FLAT,
  fragmentShader: `uniform sampler2D picture; uniform float aspect, texel; varying vec2 at;
    void main() {
      vec3 sum = vec3(0.);
      float reach = .015, lod = max(0., log2(reach / (texel * 5.)));
      for (int i = 0; i < 40; i++) {
        float a = float(i) * 2.39996, r = sqrt((float(i) + .5) / 40.) * reach;
        sum += textureLod(picture, at + vec2(cos(a) / aspect, sin(a)) * r, lod).rgb;
      }
      gl_FragColor = vec4(sum / 40. * .865, 1.);
    }`,
};
const BACKDROP = {
  uniforms: { sharp: { value: null }, soft: { value: null }, amount: { value: 0 } }, vertexShader: FLAT,
  fragmentShader: `uniform sampler2D sharp, soft; uniform float amount; varying vec2 at;
    void main() {
      gl_FragColor = vec4(amount > .99 ? texture2D(soft, at).rgb : mix(textureLod(sharp, at, 0.).rgb, texture2D(soft, at).rgb, amount), 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

/** A small photo studio, drawn as light by direction: wide soft lights that fade out on all sides, so that no reflection has an edge. */
const STUDIO = {
  vertexShader: 'varying vec3 at; void main() { at = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 at;
    float glow(vec3 d, vec3 from, float tight) { return exp(tight * (dot(d, normalize(from)) - 1.)); }
    void main() {
      vec3 d = normalize(at);
      vec3 light = mix(vec3(.13, .125, .14), vec3(.2, .195, .21), smoothstep(-.5, 1., d.y));
      light += vec3(1., .96, .9) * glow(d, vec3(-1., 1., -.55), 9.) * 9.;
      light += vec3(.95, .97, 1.) * glow(d, vec3(1.7, 1., -.1), 11.) * 4.;
      light += vec3(1., .98, .95) * glow(d, vec3(.15, .55, 1.5), 8.) * 1.7;
      light += vec3(.8, .78, .86) * glow(d, vec3(0., -.35, -1.), 3.) * .5;
      gl_FragColor = vec4(light, 1.);
    }`,
};

/** Slow computers do without thin clear coats. */
const level = (b: Body, quality: number) => b.root.traverse((o) => {
  if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshPhysicalMaterial)) return;
  const coat: number = (o.material.userData.coat ??= o.material.clearcoat), now = quality < 2 && coat < 1 ? 0 : coat;
  if (o.material.clearcoat !== now) { o.material.clearcoat = now; o.material.needsUpdate = true; }
});

export function Stage() {
  const { gl, scene } = useThree();
  const [quality, setQuality] = useState(rig.quality);
  const far = useTexture(Object.fromEntries([...FAR_PICTURES.map((n) => [n, `/desk/far/${n}.webp`]), ...NAMES.map((n) => [`${n}-contact`, `/desk/${n}-contact.webp`])])) as Prints;
  const gltf = useGLTF(NAMES.map((n) => `/desk/far/${n}.glb`));

  const [world] = useState(() => {
    Object.entries(far).forEach(([name, t]) => prepare(name, t));
    const picture = (w: number, hgt: number) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = hgt;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
      return { g: c.getContext('2d')!, t };
    };
    const lcd = picture(1224, 498);
    const lenses: Record<Camera, Lens> = { camcorder: new Lens(640, 360), cybershot: new Lens(640, 360), '3ds': new Lens(320, 200) };
    const pictures: Record<string, ReturnType<typeof picture>> = {};
    const display = (part: THREE.Mesh, name: string, w: number, h: number) => {
      const p = (pictures[name] ??= picture(w, h));
      part.material = new THREE.MeshBasicMaterial({ map: p.t, toneMapped: false });
      part.castShadow = false;
      return p;
    };
    const halo = document.createElement('canvas');
    halo.width = halo.height = 64;
    const h = halo.getContext('2d')!, spread = h.createRadialGradient(32, 32, 2, 32, 32, 32);
    spread.addColorStop(0, 'rgba(255,60,30,.75)'); spread.addColorStop(0.25, 'rgba(255,40,20,.28)'); spread.addColorStop(1, 'rgba(255,30,10,0)');
    h.fillStyle = spread; h.fillRect(0, 0, 64, 64);

    /** Gives a freshly loaded model its lights, displays and plugs. */
    const dress = (body: Body) => {
      const { parts, model } = body;
      if (model?.id === 'po33') {
        // lights that shine, and a display with a depth of its own
        const red = new THREE.MeshStandardMaterial({ color: '#5a0a08', emissive: '#ff2a16', emissiveIntensity: 1.9 });
        const pale = new THREE.MeshPhysicalMaterial({ color: '#d8cfc4', roughness: 0.25, clearcoat: 0.6 });
        const clear = new THREE.MeshPhysicalMaterial({ color: '#d8cfc4', roughness: 0.2, transparent: true, opacity: 0.22, depthWrite: false });
        const glow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(halo), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
        for (let i = 0; i < 23; i++) {
          const led = parts[`led-${i}`] as THREE.Mesh;
          led.material = i === 20 || i === 22 ? clear : pale;
          const lit = led.clone();
          lit.material = red;
          const shine = new THREE.Mesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), glow);
          shine.position.copy(led.position).add({ x: 0, y: 0.9, z: 0 } as THREE.Vector3);
          shine.layers.set(1); shine.renderOrder = 2;
          led.parent!.add(lit, shine);
          parts[`lit-${i}`] = lit; parts[`glow-${i}`] = shine;
        }
        // The ink floats above the paper, so it throws a faint second picture on it.
        const ink = parts['lcd-ink'] as THREE.Mesh, under = ink.clone();
        (parts.lcd as THREE.Mesh).material = new THREE.MeshPhysicalMaterial({ color: '#454549', roughness: 0.85, specularIntensity: 0.25, emissive: '#454549', emissiveIntensity: 0.1 });
        under.material = new THREE.MeshBasicMaterial({ map: lcd.t, transparent: true, opacity: 0.28, depthWrite: false });
        under.position.y -= 0.36; under.renderOrder = 1; under.castShadow = false;
        ink.parent!.add(under);
        Object.assign(ink, { material: new THREE.MeshStandardMaterial({ map: lcd.t, transparent: true, depthWrite: false, roughness: 0.6 }), renderOrder: 2, castShadow: false });
      }
      if (model?.id === 'camcorder') {
        const { g, t } = display(parts.display as THREE.Mesh, 'display', 960, 540);
        body.screens.push({ device: 'camcorder', fps: 15, last: -1e9, paint(at) { g.setTransform(2, 0, 0, 2, 0, 0); camcorder.draw(g, get(), lenses.camcorder.picture, at); if (camcorder.powered()) backlight(g, get(), 480, 270); t.needsUpdate = rig.dirty = true; } });
        // The fisheye's coating swallows most of what is behind it.
        const dome = parts.dome as THREE.Mesh, coat = dome.clone();
        coat.material = new THREE.MeshBasicMaterial({ color: '#060a17', transparent: true, opacity: 0.86, depthWrite: false });
        coat.renderOrder = 2; coat.castShadow = false;
        dome.parent!.add(coat);
      }
      if (model?.id === 'cybershot') {
        // The cover is drawn nearer than it is, which must stop where it lies behind the body.
        const front = new THREE.Vector3();
        parts.slide.traverse((o) => { if (o instanceof THREE.Mesh) o.onBeforeRender = (_gl, _scene, camera, _geometry, material) => { if (material.polygonOffsetFactor !== 1) material.polygonOffset = o.parent!.worldToLocal(front.setFromMatrixPosition(camera.matrixWorld)).y > 10; }; });
        const { g, t } = display(parts['screen-cyber'] as THREE.Mesh, 'screen-cyber', 960, 540);
        body.screens.push({ device: 'cybershot', fps: 15, last: -1e9, paint(at) { g.setTransform(3, 0, 0, 3, 0, 0); cybershot.draw(g, get(), lenses.cybershot.picture, at); if (cybershot.powered()) backlight(g, get(), 320, 180); t.needsUpdate = rig.dirty = true; } });
      }
      if (model?.id === '3ds') {
        // The stylus once more, standing on its tip as a hand holds it.
        const pen = new THREE.Group(), copy = parts.stylus.clone(true);
        copy.position.sub(new THREE.Vector3(-25.5, 4.1, 22.1));
        pen.add(copy); pen.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), new THREE.Vector3(0.42, 0.72, 0.5).normalize());
        pen.visible = false; copy.visible = true;
        body.root.add(pen); parts.pen = pen;
      }
      for (const [part, screen] of Object.entries(SCREENS)) if (screen.device === model?.id) {
        const { g, t } = display(parts[part] as THREE.Mesh, part, screen.w, screen.h);
        body.screens.push({ ...screen, of: screen.device in STATE ? null : undefined, last: -1e9, paint(at) { g.setTransform(screen.k, 0, 0, screen.k, 0, 0); screen.draw(g, at / 1000); t.needsUpdate = rig.dirty = true; } });
      }
      (model ? DEVICES[model.id]?.PORTS : undefined)?.forEach((port, i) => { const p = plug(port, body.layer); body.root.add(p); parts[`plug-${i}`] = p; });
      // Rest positions of the pivots, so that a control can be given in the device's own millimetres.
      body.root.position.set(0, 0, 0); body.root.quaternion.identity(); body.root.updateMatrixWorld(true);
      Object.values(parts).forEach((p) => { p.userData.base ??= p.getWorldPosition(new THREE.Vector3()); });
      body.root.traverse((o) => { if (o instanceof THREE.Light) o.layers.enableAll(); });
    };
    const make = (model: Model | null, name: string, i: number): Body => {
      const layer = model ? i + 1 : 0;
      const { root, parts, made } = mount(name, gltf[i].scene, far, layer);
      const [l, r, b, t] = model?.contact ?? [-60, 133.8, -66.4, 60.5];
      const contact = new THREE.Mesh(new THREE.PlaneGeometry(r - l, t - b).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1c1826', alphaMap: far[`${name}-contact`], transparent: true, depthWrite: false }));
      // The picture is light where the desk is open, so what it shows is turned round into cover. It fades out before its own edge.
      (contact.material as THREE.Material).onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', `vec2 rim = min(vAlphaMapUv, 1. - vAlphaMapUv) * vec2(${(r - l).toFixed(1)}, ${(t - b).toFixed(1)}); diffuseColor.a *= pow(1. - texture2D(alphaMap, vec2(vAlphaMapUv.x, 1. - vAlphaMapUv.y)).g, 1.15) * smoothstep(1., 26., rim.x) * smoothstep(1., 26., rim.y);`); };
      (contact.material as THREE.Material).customProgramCacheKey = () => name;
      const [x, z] = model ? deskAt(...get().at[model.id]) : deskAt(LAMP.x, LAMP.y);
      const body: Body = { model, name, layer, root, parts, made, contact, screens: [], now: { x, z, yaw: 0, prop: 0, lift: 0 }, full: false };
      dress(body);
      if (!model) { root.position.set(x, 0, z); contact.position.set(x + (l + r) / 2, 0.05, z - (b + t) / 2); }
      return body;
    };
    const cards = (Object.keys(CARDS) as CardId[]).map((id) => ({ id, root: makeCard(id), now: { x: 0, z: 0, high: 0, turn: 0 }, seen: false }));
    const bodies = [...MODELS.map((m, i) => make(m, m.file, i)), make(null, 'lamp', MODELS.length)];

    // lamp
    const lamp = bodies[MODELS.length].parts;
    const bulb = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff3df', emissiveIntensity: 3 });
    const pilot = new THREE.MeshStandardMaterial({ color: '#3a0d08', emissive: '#e8412c', emissiveIntensity: 1 });
    lamp.bulb && ((lamp.bulb as THREE.Mesh).material = bulb);
    lamp.pilot && ((lamp.pilot as THREE.Mesh).material = pilot);
    [lamp.bulb].forEach((o) => { if (o) o.castShadow = false; });

    const shade = new THREE.WebGLRenderTarget(2048, Math.round((2048 * SHADED[1]) / SHADED[0]), { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
    const surface = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), deskMaterial(shade.texture));
    const uv = surface.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2400, uv.getY(i) * 2400);

    const shaded = (l: THREE.SpotLight, size: number, near: number, far: number) => {
      l.castShadow = true;
      l.shadow.mapSize.setScalar(size);
      Object.assign(l.shadow.camera, { near, far });
      l.shadow.autoUpdate = false;
      l.layers.enableAll();
      return l;
    };
    const [lampX, lampZ] = deskAt(LAMP.x, LAMP.y);
    const deskSun = shaded(new THREE.SpotLight('#ffeacb', 1, 0, 1.12, 0.6, 2), 4096, 250, 1300);
    deskSun.position.set(lampX + 74.7, GLOW, lampZ + 7.3);
    deskSun.target.position.set(lampX + 215, 0, lampZ + 95);
    deskSun.shadow.bias = -0.0004; deskSun.shadow.normalBias = 0.25;
    // Close enough that its light falls off across a device, as it does in a photo.
    const handSun = shaded(new THREE.SpotLight('#fffaf3', 1, 0, 0.42, 0.5, 2), 2048, 150, 900);
    handSun.shadow.bias = -0.0006; handSun.shadow.normalBias = 0.12;
    const fill = new THREE.DirectionalLight('#e4e0ff', 1);
    fill.position.set(1, 0.9, 0.9); fill.layers.enableAll();

    const sheet = (shader: typeof BLUR | typeof BACKDROP | typeof SHADE) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...shader, uniforms: THREE.UniformsUtils.clone(shader.uniforms), depthTest: false, depthWrite: false }));
      mesh.frustumCulled = false;
      return mesh;
    };
    const quad = sheet(BACKDROP), smear = sheet(BLUR), shadows = sheet(SHADE);
    const back = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const soft = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const wide = new THREE.PerspectiveCamera(20, 1, 800, 3200), hand = new THREE.PerspectiveCamera(20, 1, 300, 2600);
    hand.layers.disableAll();
    const behind = makeRoom();
    return { bodies, cards, dress, lenses, behind, lcd, surface, shade, shadows, deskSun, handSun, fill, bulb, pilot, quad, smear, back, soft, wide, hand };
  });

  const lcdSource = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const { bodies, cards, dress, lenses, behind, lcd, shade, shadows, deskSun, handSun, fill, bulb, pilot, quad, smear, back, soft, wide, hand } = world;
    lcdSource.current = document.querySelector('#lcd-source');
    const paintAll = () => bodies.forEach((b) => b.screens.forEach((p) => p.paint(performance.now())));
    paintAll();
    void document.fonts.ready.then(() => { paintAll(); rig.desk = true; });
    let was = get();
    const stopWatching = subscribe(() => {
      const s = get();
      rig.dirty = true;
      if ((s.held !== 'po33' && s.playing) || s.at !== was.at || s.lid !== was.lid || s.open !== was.open || (s.camcorder.light !== was.camcorder.light)) rig.desk = true;
      was = s;
    });
    // What happened to the light: a flash is one soft pulse, and a dim one where movement is not wanted.
    let flashed = -1e9;
    const stopFlashes = on('flash', () => { flashed = performance.now(); rig.dirty = rig.desk = true; });
    const pulse = (now: number) => { const t = now - flashed; return t > 700 ? 0 : (reduced.matches ? 0.18 : 1) * Math.min(1, t / 60) * Math.exp(-Math.max(0, t - 60) / 130); };
    const settings = { hand: 0, zoom: 1, lookX: 0, lookY: 0, size: [60, 123, 26] as number[], pitch: 0, yaw: 0, roll: 0, swayX: 0, swayY: 0, light: 1 };
    const speck = new THREE.WebGLRenderTarget(1, 1);
    let inHand: Body | null = null, wasOpen: unknown = null, lookedFrom = [0, 0], wasView = '', wasOff = '', lastLcd: unknown[] = [], last = performance.now(), stale = false, shadedAt = 0, slow = 0, fast = 0, patience = 90, calm = performance.now() + 2500, sceneOf = '';
    const rest = new THREE.Quaternion(), spot = new THREE.Vector3(), eye = new THREE.Quaternion(), turn = new THREE.Quaternion(), q = new THREE.Quaternion(), v = new THREE.Vector3(), way = new THREE.Vector3(), middle = new THREE.Vector3(), moved = new THREE.Vector3();
    const X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), Z1 = new THREE.Vector3(0, 0, 1), ray = new THREE.Raycaster(), lean = new THREE.Matrix4();
    const uprighted = new THREE.Quaternion().setFromAxisAngle(X1, Math.PI / 2);

    rig.onDevice = (x, y) => {
      if (!inHand) return false;
      ray.layers.set(inHand.layer);
      ray.setFromCamera(new THREE.Vector2((x / cam.w) * 2 - 1, 1 - (y / cam.h) * 2), hand);
      return ray.intersectObject(inHand.root, true).length > 0;
    };

    rig.touch = (x, y, part) => {
      if (!inHand) return null;
      ray.layers.set(inHand.layer);
      ray.setFromCamera(new THREE.Vector2((x / cam.w) * 2 - 1, 1 - (y / cam.h) * 2), hand);
      const at = ray.intersectObject(inHand.parts[part], false)[0]?.uv;
      return at ? [at.x, at.y] : null;
    };

    const place = ({ el, box, faces, device, part }: Hit) => {
      const own = cards.find((c) => c.id === device) ?? bodies.find((b) => (b.model?.id ?? 'lamp') === device)!;
      const held = get().held;
      const pick = el.dataset.place !== undefined || device === 'lamp' || device in CARDS;
      const eyeOf = pick ? wide : hand;
      const node = part && 'parts' in own ? own.parts[part] : own.root;
      let show = pick ? !held && own.root.visible : held === device;
      if (show && faces) {
        v.set(...faces).applyQuaternion(uprighted.clone().invert()).transformDirection(node.matrixWorld);
        node.getWorldPosition(way).sub(eyeOf.position).normalize();
        show = v.dot(way) < -0.3;
      }
      if (show) {
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        for (let i = 0; i < 8; i++) {
          v.copy(toScene(box[0] + box[3] * ((i & 1) - 0.5), box[1] + box[4] * (((i >> 1) & 1) - 0.5), box[2] + box[5] * ((i >> 2) - 0.5)));
          if (part) v.sub(node.userData.base as THREE.Vector3);
          node.localToWorld(v).project(eyeOf);
          const x = ((v.x + 1) / 2) * cam.w, y = ((1 - v.y) / 2) * cam.h;
          x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        }
        const w = Math.max(24, x1 - x0), t = Math.max(24, y1 - y0);
        Object.assign(el.style, { transform: `translate(${(x0 + x1 - w) / 2}px, ${(y0 + y1 - t) / 2}px)`, width: `${w}px`, height: `${t}px` });
      }
      const off = show ? '' : 'none';
      if (el.style.display !== off) el.style.display = off;
    };

    /** Everything that lights the desk. A camera's flash and its video light come from the front. */
    const lights = (burst: number) => {
      const { light } = settings, video = get().camcorder.light && camcorder.powered() ? 0.35 : 0;
      deskSun.intensity = 2.7e5 * light;
      fill.intensity = (inHand ? 0.3 : 0.5) * light + video + burst * 3.2;
      scene.environmentIntensity = 0.03 + 0.5 * light + video * 0.3 + burst * 0.9;
    };
    const shadeDesk = () => {
        // The depth picture is made by drawing anything at all with the lamp on.
        deskSun.visible = true; handSun.visible = false;
        wide.layers.enableAll();
        if (inHand) wide.layers.disable(inHand.layer);
        gl.setRenderTarget(speck); gl.render(scene, wide);
        const u = shadows.material.uniforms, { near, far, fov } = deskSun.shadow.camera as THREE.PerspectiveCamera;
        u.map.value = deskSun.shadow.map!.texture; u.matrix.value.copy(deskSun.shadow.matrix); u.near.value = near; u.far.value = far; u.reach.value = Math.tan(rad(fov / 2));
        gl.setRenderTarget(shade); gl.render(shadows, wide);
        gl.setRenderTarget(null);
    };

    // ---- the two lenses ----
    /** Beside the Switch, the Cyber-shot is after something else on the desk to cut out: whatever lies nearest. */
    const nearby = ({ now: { x, z } }: Body) => bodies.filter((b) => b.model && b.model.id !== 'switch' && b.model.id !== 'cybershot').sort((a, b) => Math.hypot(a.now.x - x, a.now.z - z) - Math.hypot(b.now.x - x, b.now.z - z))[0].model!.id;
    const eyeOf = (body: Body, aside = 0): Eye => {
      const { lens, id } = body.model!, s = get(), { at, way: ahead, up, half, fisheye, height } = lens!;
      const y = toScene(...up), z = toScene(...ahead).negate(), turnIn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
      body.root.updateMatrixWorld(true);
      const point = body.root.localToWorld(toScene(...at));
      // In hand it hovers above its place on the desk, at arm's length.
      if (body === inHand) point.set(body.now.x, height, body.now.z);
      const turn = body.root.getWorldQuaternion(new THREE.Quaternion()).multiply(turnIn);
      if (id === 'camcorder') {
        // Everything on the desk is flat, so the fisheye films as if it were held over the middle of it, or over the device beside it.
        const beside = partner('camcorder'), over = beside && bodyOf(beside).now;
        point.set((over ? over.x * 0.7 : -70) + body.now.x * 0.3, height, (over ? over.z * 0.7 : -10) + body.now.z * 0.3);
        if (body === inHand) turn.multiply(q.setFromAxisAngle(X1, rad(-36))); else turn.setFromAxisAngle(Y1, rad(body.now.yaw)).multiply(q.setFromAxisAngle(X1, rad(-78)));
      }
      // Everything lies flat, below what a lens on the desk can see. So the Cyber-shot looks as if it were held up over what it is turned to: its partner, or the middle of the desk.
      if (id === 'cybershot' && body !== inHand) {
        const beside = partner('cybershot') === 'switch' ? nearby(body) : partner('cybershot'), to = beside ? bodyOf(beside).now : { x: body.now.x * 0.35, z: body.now.z * 0.2 - 10 };
        point.set(to.x + (point.x - to.x) * 0.4, height * (beside ? 0.75 : 1), to.z + (beside ? 90 : 150));
        turn.setFromRotationMatrix(new THREE.Matrix4().lookAt(point, new THREE.Vector3(to.x, 0, to.z), new THREE.Vector3(0, 1, 0)));
      }
      // The outer cameras of the 3DS look down at the desk, its inner one up into the room.
      if (id === '3ds') {
        if (s.ds.inner) turn.setFromAxisAngle(X1, rad(12)); else if (body === inHand) point.set(body.now.x * 0.15, height, body.now.z * 0.15 + 10); else turn.setFromRotationMatrix(new THREE.Matrix4().lookAt(point.set(body.now.x * 0.4, height, body.now.z * 0.4 + 120), new THREE.Vector3(body.now.x * 0.3, 0, 0), new THREE.Vector3(0, 1, 0)));
      }
      if (id === 'cybershot' && s.pairs.includes('3d photo')) aside += s.ds.aside * 7;
      if (aside) point.add(way.set(aside, 0, 0).applyQuaternion(turn));
      return { at: point, turn, half, fisheye, hide: body.layer, zoom: id === 'camcorder' ? 1 + s.camcorder.zoom * 16 : id === 'cybershot' ? 1 + s.cybershot.zoom * 2 : 1, bright: id === 'cybershot' ? 2 ** s.cybershot.ev : 1, night: 1 - settings.light };
    };
    const see = (lens: Lens, eye: Eye, burst: number) => {
      if (deskSun.shadow.needsUpdate) shadeDesk();
      const room = scene.environmentIntensity, sun = [deskSun.visible, handSun.visible];
      lights(burst);
      deskSun.visible = true; handSun.visible = false;
      behind.mesh.visible = true; behind.mesh.position.set(0, -40, 0); behind.material.uniforms.light.value = settings.light + burst * 0.5;
      const lit = Math.max(burst, get().camcorder.light && camcorder.powered() ? 0.6 : 0);
      const done = lens.look(gl, scene, { ...eye, night: eye.night * Math.max(0, 1 - lit) });
      behind.mesh.visible = false;
      [deskSun.visible, handSun.visible] = sun;
      scene.environmentIntensity = room;
      return done;
    };
    const still = new Lens(960, 540);
    let queue: Promise<unknown> = Promise.resolve();
    const photograph = async (eye: Eye, flash: boolean) => {
      await see(still, eye, flash ? 1 : 0);
      const copy = Object.assign(document.createElement('canvas'), { width: 960, height: 540 });
      copy.getContext('2d')!.drawImage(still.picture, 0, 0);
      return copy;
    };
    const bodyOf = (id: GadgetId) => bodies.find((b) => b.model?.id === id)!;
    // One photo after the other, since they share one darkroom.
    eyes.shoot = (camera, flash, aside) => { const next = queue.then(() => photograph(eyeOf(bodyOf(camera), aside), flash)); queue = next.catch(() => null); return next; };
    /** The Cyber-shot has one photo on it from the start: this desk, taken from above. */
    const firstPhoto = async () => {
      const eye = eyeOf(bodyOf('cybershot'));
      const from = new THREE.Vector3(90, 620, 430), to = new THREE.Vector3(12, 0, 6);
      eye.at = from; eye.turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0))); eye.zoom = 1; eye.half = 15.5; eye.hide = 31; eye.bright = 1;
      const id = keep(await photograph(eye, false));
      setCyber({ photos: [id, ...get().cybershot.photos] });
      paintAll();
      rig.desk = rig.dirty = true;
    };
    const dolphin = new THREE.Vector3();
    /** Lets each lens look as often as its screen needs. */
    const lookAround = (now: number, s: ReturnType<typeof get>) => {
      for (const [camera, device] of [['camcorder', camcorder], ['cybershot', cybershot], ['3ds', ds3]] as const) {
        const lens = lenses[camera], own = seenAt[camera];
        if (lens.busy || !device.looking(s) || now - own.at < own.every) continue;
        own.at = now;
        lens.sharp = rig.quality > 1 ? 1 : 0.5;
        void see(lens, eyeOf(bodyOf(camera)), pulse(now)).then(() => {
          if (camera === 'camcorder' && camcorder.hidden.on) { const spot = lens.find(bodyOf('flipper').root.localToWorld(new THREE.Vector3(-49.5, 11, 1))); camcorder.hidden.at = spot && { x: spot.x, y: spot.y, size: Math.min(0.3, 14 / spot.far * (1 + s.camcorder.zoom * 16)) }; }
          // Fifteen pictures a second, or as many as leave the computer time for the rest.
          own.every = Math.max(66, 2.5 * (performance.now() - now));
          device.seen(lens.picture);
          bodyOf(camera).screens.forEach((p) => p.paint(performance.now()));
          if (inHand && s.held !== camera && now - own.back > behindEvery()) { own.back = now; rig.desk = true; }
        });
        if (camera === 'cybershot') {
          const spot = lens.find(bodyOf('flipper').root.localToWorld(dolphin.set(-14, 26, 0)));
          cybershot.face.at = spot && { x: spot.x, y: spot.y, size: Math.min(0.5, 42 / spot.far * (1 + s.cybershot.zoom * 2)) };
        }
      }
    };
    /** The blurred desk behind a device in hand is the most work to draw again. */
    const behindEvery = () => (rig.quality > 1 ? 400 : 3000);
    const behindAt: Record<string, number> = {};
    const seenAt = { camcorder: { at: 0, back: 0, every: 66 }, cybershot: { at: 0, back: 0, every: 66 }, '3ds': { at: 0, back: 0, every: 66 } };

    // ---- full detail ----
    const wanted = new Set<string>();
    /** Fetches a device's full model and pictures once, and swaps them in when they are here. */
    rig.detail = (id) => {
      const body = bodyOf(id);
      if (!body || wanted.has(id)) return;
      wanted.add(id);
      loadFull(body.name).then(({ file, prints }) => {
        const old = body.root, { root, parts, made } = mount(body.name, file, prints, body.layer);
        Object.assign(body, { root, parts, made, screens: [], full: true });
        dress(body);
        if (old.parent) { old.parent.add(root); old.parent.remove(old); }
        level(body, rig.quality);
        body.screens.forEach((p) => p.paint(performance.now()));
        if (body !== inHand) settle(body);
        deskSun.shadow.needsUpdate = rig.dirty = rig.desk = true;
        rig.details.add(id);
      }).catch(() => wanted.delete(id));   // without the network it stays as it is, and the next touch tries again
    };

    const draw = (ms: number) => {
      const s = get();
      const { light } = settings, burst = pulse(performance.now());
      lights(burst);
      handSun.intensity = 2.1 * REACH ** 2 * light;
      bulb.emissiveIntensity = 3 * light;
      pilot.emissiveIntensity = s.lamp ? 0.35 : 2.2;
      if (deskSun.shadow.needsUpdate) shadeDesk();
      const all = !inHand;
      wide.layers.enableAll();
      if (inHand) wide.layers.disable(inHand.layer);
      deskSun.visible = true; handSun.visible = false;
      const room = scene.environmentIntensity;
      if (all) {
        gl.setRenderTarget(null);
        gl.render(scene, wide);
      } else {
        if (rig.desk) {
          const size = gl.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(0.75).round();
          if (back.width !== size.x || back.height !== size.y) { back.setSize(size.x, size.y); soft.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2)); }
          gl.setRenderTarget(back);
          gl.render(scene, wide);
          const u = smear.material.uniforms;
          u.picture.value = back.texture; u.aspect.value = cam.w / cam.h; u.texel.value = 1 / back.height;
          gl.setRenderTarget(soft);
          gl.render(smear, wide);
          gl.setRenderTarget(null);
          rig.desk = false;
        }
        const u = quad.material.uniforms;
        u.sharp.value = back.texture; u.soft.value = soft.texture; u.amount.value = settings.hand;
        gl.autoClear = false;
        gl.clear();
        gl.render(quad, wide);
        gl.clearDepth();
        deskSun.visible = false; handSun.visible = true;
        handSun.shadow.needsUpdate = true;
        // In the hand it is closer to the soft boxes.
        scene.environmentIntensity = room * (1 + 0.7 * settings.hand);
        gl.render(scene, hand);
        scene.environmentIntensity = room;
        gl.autoClear = true;
      }
      rig.frames++;
      rig.dirty = false;
      if (!rig.ready) { rig.ready = true; void firstPhoto(); calm = performance.now() + 1500; dispatchEvent(new Event('desk-ready')); }
      rig.hits.forEach(place);

      // Slow computers lose soft shadows first, then glass, and sharpness last.
      // Frames are not judged while things load, and a level that proved too heavy is tried again ever later.
      if (rig.fixed || ms > 2000 || performance.now() < calm) return;
      slow = ms > 42 ? slow + (ms > 200 ? 5 : 1) : Math.max(0, slow - 2);
      fast = ms < 22 ? fast + 1 : 0;
      const to = slow > 14 && rig.quality > 0 ? (ms > 200 ? 0 : rig.quality - 1) : fast > patience && rig.quality < 3 ? rig.quality + 1 : rig.quality;
      if (to === rig.quality) return;
      if (to < rig.quality) patience = Math.min(patience * 2, 5000);
      slow = fast = 0;
      rig.quality = to;
      setQuality(to);
    };

    let id = requestAnimationFrame(function tick(now) {
      id = requestAnimationFrame(tick);
      const ms = now - last, dt = Math.min(ms, 60);
      last = now;
      syncBeat();
      runFrame(now);
      const s = get();
      let moving = false;
      const step = (from: number, to: number, speed: number, end = 0.0008) => {
        if (from === to) return to;
        const next = reduced.matches ? to : from + (to - from) * (1 - Math.exp(-dt / speed));
        moving = true;
        return Math.abs(next - to) < end ? to : next;
      };

      // who is in hand
      const held = bodies.find((b) => b.model && b.model.id === s.held) ?? null;
      if (held && inHand !== held) {
        if (inHand) settle(inHand);
        inHand = held;
        rig.detail(held.model!.id);
        Object.assign(settings, { hand: 0, zoom: 1, lookX: 0, lookY: 0, pitch: 0, yaw: 0, roll: 0 });
        deskSun.shadow.needsUpdate = rig.desk = true;
      }
      const lidOut = held?.model!.id === 'camcorder' && s.lid > 0;
      if (held && `${s.held}${s.view}${lidOut}` !== wasView) {
        aim(s.view, held.model!.rolls?.[s.view] ?? 0);
        // With its screen out, the camcorder is seen from where you would film.
        if (lidOut && s.view === 'front') { pose.pitch = 55; pose.yaw = 4; }
      }
      wasView = `${s.held}${s.view}${lidOut}`;
      settings.hand = step(settings.hand, held ? 1 : 0, 110);
      if (inHand && !held && settings.hand === 0) { settle(inHand); inHand = null; deskSun.shadow.needsUpdate = true; moving = true; }

      // parts of the devices
      const ease = (part: THREE.Object3D, key: string, to: number, apply: (n: number) => void, speed = 90) => {
        const from = part.userData[key] as number | undefined;
        if (from === to) return;
        const next = from === undefined ? to : step(from, to, speed, Math.max(0.0008, Math.abs(to) * 0.001));
        part.userData[key] = next;
        moving = true;
        apply(next);
      };
      let shifted = false;
      const poseOf = (part: THREE.Object3D, key: string, to: number, apply: (n: number) => void, speed?: number) => { const from = part.userData[key]; ease(part, key, to, apply, speed); if (from !== part.userData[key] && key !== 'press' && key !== 'push') shifted = true; };
      for (const b of bodies) if (b.model) {
        b.model.pose(b.parts, s, poseOf, b.made);
        DEVICES[b.model.id]?.PORTS.forEach((port, i) => { const seen = port.on(s); if (b.parts[`plug-${i}`].visible !== seen) { b.parts[`plug-${i}`].visible = seen; shifted = moving = true; } });
        // to its place on the desk
        const n = b.now, rest = b.model.rest?.(s) ?? { prop: 0, lift: 0 }, hint = rig.hint?.id === b.model.id ? rig.hint : null, sway = hint ? Math.sin(Math.PI * Math.min(1, Math.max(0, now - hint.from) / HINT)) ** 2 : 0, [ax, az] = deskAt(...s.at[b.model.id]), tx = ax + sway * (hint?.x ?? 0), tz = az + sway * (hint?.z ?? 0), mine = s.dragging === b.model.id;
        if (hint && now - hint.from > HINT) rig.hint = null;
        const before = `${n.x}${n.z}${n.yaw}${n.prop}${n.lift}`;
        n.x = mine ? tx : step(n.x, tx, 80, 0.05); n.z = mine ? tz : step(n.z, tz, 80, 0.05);
        n.yaw = step(n.yaw, s.yaw[b.model.id] ?? 0, 150, 0.05); n.prop = step(n.prop, rest.prop, 130, 0.002); n.lift = step(n.lift, rest.lift + (mine ? 14 : sway * 7), 70, 0.05);
        if (before !== `${n.x}${n.z}${n.yaw}${n.prop}${n.lift}`) { shifted = moving = true; if (b !== inHand) settle(b); }
      }
      for (const { id, root, now: n } of cards) {
        // Inside a device that is in hand, a card is there and not on the desk.
        const place = s.cards[id].in, show = isLoose(id) && !(s.held && s.held === (place === 'psp' ? 'psp' : place === 'home' ? CARDS[id].of : null));
        const to = cardSpot(id), [x, z] = deskAt(to.x, to.y), carried = s.carried === id, came = show && !root.visible, before = `${n.x}${n.z}${n.high}${n.turn}${root.visible}`;
        const go = (from: number, end: number, speed: number) => (came || carried ? end : step(from, end, speed, 0.05));
        root.visible = show;
        if (show) { n.x = go(n.x, x, 90); n.z = go(n.z, z, 90); n.turn = go(n.turn, to.turn, 90); n.high = came ? to.z : step(n.high, to.z + (carried ? 16 : 0), 60, 0.05); root.position.set(n.x, n.high + 0.05, n.z); root.rotation.y = rad(n.turn); }
        if (before !== `${n.x}${n.z}${n.high}${n.turn}${show}`) shifted = moving = true;
      }
      if (shifted) { rig.desk = true; stale = true; }
      // Slow computers draw the shadows of a moving device less often.
      if (stale && (rig.quality > 1 || !moving || now - shadedAt > 250)) { stale = false; shadedAt = now; deskSun.shadow.needsUpdate = rig.dirty = true; }
      if (!reduced.matches && inHand?.model!.spin?.(inHand.parts, s, dt)) moving = true;
      const rocker = bodies[bodies.length - 1].parts.rocker;
      ease(rocker, 'tip', s.lamp ? 1 : -1, (n) => { rocker.rotation.x = n * 0.16; }, 30);
      const lit = step(settings.light, s.lamp ? 1 : 0, 45);
      if (lit !== settings.light) { settings.light = lit; rig.desk = true; }

      // the cameras
      const mmHigh = cam.h / (3 * cam.k);
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(mmHigh / 2 / FAR));
      const sceneNow = `${cam.w}.${cam.h}.${cam.x}.${cam.y}.${rig.quality}`;
      if (sceneNow !== sceneOf) { sceneOf = sceneNow; rig.desk = moving = true; }
      settings.swayX = step(settings.swayX, reduced.matches ? 0 : pointer.y * 4, 170, 0.01);
      settings.swayY = step(settings.swayY, reduced.matches ? 0 : pointer.x * 5, 170, 0.01);
      const [tx, tz] = deskAt(-cam.x / cam.k, -cam.y / cam.k);
      eye.setFromAxisAngle(X1, rad(TILT - 90));
      if (!inHand) { q.setFromAxisAngle(Y1, rad(-settings.swayY)); wide.quaternion.copy(q).multiply(eye).multiply(turn.setFromAxisAngle(X1, rad(settings.swayX))); }
      wide.position.set(0, 0, FAR).applyQuaternion(wide.quaternion).add({ x: tx, y: 0, z: tz } as THREE.Vector3);
      if (wide.fov !== fov || wide.aspect !== cam.w / cam.h) { wide.fov = fov; wide.aspect = cam.w / cam.h; wide.updateProjectionMatrix(); }
      wide.updateMatrixWorld();

      if (inHand) {
        const { model, root } = inHand;
        const goal = s.held ? pose : { pitch: 0, yaw: 0, roll: 0 };
        for (const key of ['pitch', 'yaw', 'roll'] as const) settings[key] = step(settings[key], goal[key], 95, 0.02);
        gaze.x = Math.max(-1, Math.min(1, (settings.yaw + settings.swayY * 0.7) / 11)); gaze.y = Math.max(-1, Math.min(1, (settings.pitch + settings.swayX * 0.7) / 14)); gaze.still = reduced.matches;
        const [w, h, d] = model!.size(s);
        const edge = s.view === 'top' || s.view === 'bottom' ? [w, d] : s.view === 'left' || s.view === 'right' ? [d, h] : [w, h];
        const [across, tall] = Math.abs(model!.rolls?.[s.view] ?? 0) === 90 ? edge.slice().reverse() : edge;
        // The side that faces the camera is nearer, so it looks bigger.
        const deep = s.view === 'top' || s.view === 'bottom' ? h : 0;
        const room = model!.bar ? 240 : 150;
        const fit = Math.min((cam.w - 24) / across, (cam.h - room) / tall, 7) / (1 + deep / 2 / NEAR);
        const target = s.held ? (fit * s.zoom * NEAR) / (3 * cam.k * FAR) : 1;
        settings.zoom = Math.exp(step(Math.log(settings.zoom), Math.log(target), 110, 0.0006));
        settings.lookX = step(settings.lookX, s.look?.x ?? 0, 60, 0.01); settings.lookY = step(settings.lookY, s.look?.y ?? 0, 60, 0.01);
        hand.position.copy(wide.position); hand.quaternion.copy(wide.quaternion);
        hand.fov = fov; hand.aspect = wide.aspect; hand.zoom = settings.zoom; hand.updateProjectionMatrix(); hand.updateMatrixWorld();
        hand.layers.set(inHand.layer);
        // from its place on the desk to a point in front of the camera
        const t = settings.hand;
        lie(inHand, spot, rest);
        way.set(settings.lookX, -settings.lookY + ((room - 126) / 2 / fit), -NEAR).applyQuaternion(hand.quaternion).add(hand.position);
        way.lerpVectors(spot, way, t);
        // On screen, a turn is: roll around the line of sight, then pitch, then yaw.
        q.setFromAxisAngle(Z1, -rad(settings.roll)).multiply(turn.setFromAxisAngle(X1, -rad(settings.pitch + settings.swayX * 0.7))).multiply(turn.setFromAxisAngle(Y1, rad(settings.yaw + settings.swayY * 0.7)));
        q.premultiply(hand.quaternion).multiply(uprighted);
        root.quaternion.copy(rest).slerp(q, t);
        const [sx, sy] = model!.shift?.(s) ?? [0, 0];
        moved.copy(toScene(sx, sy, 0));
        if (moved.distanceTo(middle) > 0.1) moving = true;
        middle.lerp(moved, reduced.matches ? 1 : 1 - Math.exp(-dt / 170));
        v.copy(toScene(...model!.middle)).addScaledVector(middle, t);
        root.position.copy(way).sub(v.applyQuaternion(root.quaternion));
        handSun.target.position.copy(way); handSun.position.copy(SUN).multiplyScalar(REACH).add(way);
        handSun.target.updateMatrixWorld(); handSun.updateMatrixWorld();
      }
      for (const b of bodies) if (b.model) {
        const there = b === inHand ? 1 - settings.hand : 1;
        (b.contact.material as THREE.Material).opacity = 0.8 * there * (0.4 + 0.6 * settings.light);
        const { contact: [left, right, low, high], middle: [mx, my], squash } = b.model, k = squash?.(s) ?? 1, { now: n } = b;
        // Standing up, it touches the desk along one edge only.
        (b.contact.material as THREE.Material).opacity *= (1 - 0.75 * n.prop) * Math.max(0, 1 - n.lift / 30);
        b.contact.scale.z = k; b.contact.rotation.y = rad(n.yaw);
        b.contact.position.set((left + right) / 2 - mx, 0.05, my - low - ((high - low) * k) / 2).applyAxisAngle(Y1, rad(n.yaw)).add({ x: n.x, y: 0, z: n.z } as THREE.Vector3);
        b.contact.visible = there > 0.01 && b !== inHand;
      }

      // pictures on the displays
      const { power, playing, beat, hold, readout, write, armed, fx, page, slot, pattern, patterns, bpm, tabBroken, recording } = s;
      const minute = Math.floor(Date.now() / 20000);
      const nowLcd = [power, playing, beat, hold, readout, write, armed, fx, page, slot, pattern, patterns, bpm, tabBroken, recording, minute, document.fonts.status];
      if (nowLcd.some((n, i) => n !== lastLcd[i]) && lcdSource.current) {
        lastLcd = nowLcd;
        // The SVG is redrawn by React first.
        requestAnimationFrame(() => { paintLcd(lcdSource.current!, lcd.g, get().power); lcd.t.needsUpdate = true; rig.dirty = true; });
      }
      // Only screens that are on and seen are drawn. The two cameras' screens also run on the desk.
      let turned = false;
      for (const b of bodies) for (const p of b.screens) {
        const camera = p.device === 'camcorder' ? camcorder.powered(s) : p.device === 'cybershot' ? cybershot.powered(s) && (s.held === p.device || b.now.prop > 0) : false;
        // Flipper, the PSP, the 3DS and the Switch also go on while a pair uses them, and what someone started moves even where movement is not wanted.
        const works = p.device === 'flipper' ? (s.held === 'flipper' || s.pairs.length > 0) && flipper.lively(s, now) && (!reduced.matches || s.flipper.page !== 'home') : p.device === 'psp' ? (s.held === 'psp' || s.pairs.length > 0) && (psp.lively(s) || (s.held === 'psp' && !reduced.matches)) : p.device === '3ds' ? (s.held === '3ds' || s.pairs.length > 0) && ds3.lively(s) && (!reduced.matches || s.ds.page !== 'home') : p.device === 'switch' ? (s.held === 'switch' || s.pairs.length > 0) && switchLite.lively(s) && (!reduced.matches || s.lite.page !== 'home') : false;
        const changed = p.of !== undefined && (p.of !== s[STATE[p.device as keyof typeof STATE]] || (p.device === '3ds' && (s.open !== wasOpen || (s.held === '3ds' && (Math.abs(gaze.x - lookedFrom[0]) > 0.02 || Math.abs(gaze.y - lookedFrom[1]) > 0.02)))));
        if (now - p.last < 1000 / p.fps || !(camera || works || changed)) continue;
        if (changed) p.of = s[STATE[p.device as keyof typeof STATE]];
        p.last = now; p.paint(now); turned ||= p.device === '3ds';
        if (inHand && p.device !== s.held && now - (behindAt[p.device] ?? 0) > behindEvery()) { behindAt[p.device] = now; rig.desk = true; }
      }
      if (turned) lookedFrom = [gaze.x, gaze.y];
      wasOpen = s.open;
      const off = `${s.lamp}${s.held}${camcorder.powered(s)}${cybershot.powered(s)}${s.cybershot.play}${s.cybershot.at}${s.cybershot.home}${s.cybershot.usb}`;
      if (off !== wasOff) { wasOff = off; for (const id of ['camcorder', 'cybershot'] as const) bodyOf(id).screens.forEach((p) => p.paint(now)); }
      if (pulse(now) > 0 || now - flashed < 900) { moving = true; rig.desk = true; }
      if (rig.ready) lookAround(now, s);
      if (moving || rig.dirty) draw(ms);
    });

    /** Where the middle of a device is while it lies on the desk, and how it is turned there. */
    function lie(b: Body, at: THREE.Vector3, turned: THREE.Quaternion) {
      const { x, z, yaw, prop, lift } = b.now, [w, h, d] = b.model!.size(get()), mz = b.model!.middle[2], c = Math.cos(rad(LEAN)), n = Math.sin(rad(LEAN));
      turned.setFromAxisAngle(Y1, rad(yaw));
      if (prop > 0) turned.multiply(q.identity().slerp(turn.setFromRotationMatrix(lean.makeBasis(v.set(-1, 0, 0), way.set(0, -n, -c), moved.set(0, -c, n))), prop));
      at.set(x, mz + (w * Math.sin(Math.PI * prop)) / 2 * (1 - prop) + ((h / 2) * c + (d / 2) * n - mz) * prop + lift, z);
    }
    function settle(b: Body) {
      lie(b, spot, b.root.quaternion);
      b.root.position.copy(spot).sub(v.copy(toScene(...b.model!.middle)).applyQuaternion(b.root.quaternion));
    }
    bodies.forEach((b) => { if (b.model) settle(b); });
    scene.traverse((o) => { if (o instanceof THREE.Light) o.layers.enableAll(); });
    deskSun.shadow.needsUpdate = true;
    rig.dirty = rig.desk = true;
    return () => { cancelAnimationFrame(id); stopWatching(); stopFlashes(); };
  }, [world, gl, scene]);

  useEffect(() => {
    // Sheets of dots only matter for the soft version of the shadows.
    gl.setPixelRatio(quality === 0 ? 0.75 : Math.min(devicePixelRatio, 2));
    world.deskSun.shadow.mapSize.setScalar(quality > 1 ? 4096 : 2048);
    world.deskSun.shadow.map?.dispose(); world.deskSun.shadow.map = null;
    world.shade.setSize(quality > 1 ? 2048 : 1024, Math.round(((quality > 1 ? 2048 : 1024) * SHADED[1]) / SHADED[0]));
    world.bodies.forEach((b) => level(b, quality));
    world.deskSun.shadow.needsUpdate = rig.dirty = rig.desk = true;
  }, [quality, gl, world]);

  return (
    <>
      {quality > 2 && <SoftShadows size={45} samples={16} focus={0.3} />}
      <Environment resolution={256} frames={1}>
        <mesh scale={50}><sphereGeometry args={[1, 64, 48]} /><shaderMaterial {...STUDIO} side={THREE.BackSide} toneMapped={false} /></mesh>
      </Environment>
      <primitive object={world.surface} /><primitive object={world.behind.mesh} />
      {world.cards.map((c) => <primitive key={c.id} object={c.root} />)}
      {world.bodies.map((b) => <group key={b.layer}><primitive object={b.contact} /><primitive object={b.root} /></group>)}
      <primitive object={world.deskSun} /><primitive object={world.deskSun.target} /><primitive object={world.handSun} /><primitive object={world.handSun.target} /><primitive object={world.fill} />
    </>
  );
}

/** Where the mouse is, from -1 to 1 across the window. */
export const pointer = { x: 0, y: 0 };
