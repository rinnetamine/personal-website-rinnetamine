import { useEffect, useRef, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { Environment, SoftShadows, useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { syncBeat } from '../audio';
import { get, subscribe } from '../store';
import { aim, cam, pose, reduced, runFrame, TILT } from '../view';
import { deskAt, LAMP, MODELS, type Model, type Parts } from './models';
import { paintLcd } from './lcd';
import { rig, toScene, type Hit } from './rig';
import { drawStandby } from './standby';
import { SCREENS } from './screens';
import { deskMaterial, fuzz, makeMaterial, PRINTED, type Prints } from './surfaces';

/** The camera hangs far away, as a long lens does, so that shapes keep their proportions. */
const FAR = 1900;
/** How far from the camera a device in hand floats. */
const NEAR = 900;
/** Where light comes from for a device in hand: from the lamp's side, over the shoulder. */
const SUN = new THREE.Vector3(-0.62, 1, -0.5).normalize(), REACH = 400;
/** How high above the desk the lamp's light is thought to start, so that its pool reaches the devices. */
const GLOW = 340;
const rad = THREE.MathUtils.degToRad;
const files = (name: string) => `/desk/${name}.glb`;
const PICTURES = ['cam-view', ...PRINTED, ...[...MODELS.map((m) => m.file), 'lamp'].flatMap((n) => [`${n}-ao`, `${n}-contact`])];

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

interface Body { model: Model | null; layer: number; root: THREE.Object3D; parts: Parts; contact: THREE.Mesh }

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

export function Stage() {
  const { gl, scene } = useThree();
  const [quality, setQuality] = useState(rig.quality);
  const prints = useTexture(Object.fromEntries(PICTURES.map((n) => [n, `/desk/${n}.webp`]))) as Prints;
  const gltf = useGLTF([...MODELS.map((m) => files(m.file)), files('lamp')]);

  const [world] = useState(() => {
    for (const [name, t] of Object.entries(prints)) {
      t.flipY = false;
      t.anisotropy = 8;
      t.colorSpace = /orm|height|ao|contact/.test(name) ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      if (name.startsWith('po33-cell')) { t.wrapT = THREE.RepeatWrapping; t.offset.y = 0.25; }
      if (name.endsWith('-ao')) t.channel = 1;
      t.needsUpdate = true;
    }
    const make = (model: Model | null, name: string, x: number, y: number, i: number): Body => {
      const layer = model ? i + 1 : 0;
      const { root, parts } = mount(name, gltf[i].scene, prints, layer);
      const [l, r, b, t] = model?.contact ?? [-60, 133.8, -66.4, 60.5];
      const contact = new THREE.Mesh(new THREE.PlaneGeometry(r - l, t - b).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#1c1826', alphaMap: prints[`${name}-contact`], transparent: true, depthWrite: false }));
      // The picture is light where the desk is open, so what it shows is turned round into cover. It fades out before its own edge.
      (contact.material as THREE.Material).onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <alphamap_fragment>', `vec2 rim = min(vAlphaMapUv, 1. - vAlphaMapUv) * vec2(${(r - l).toFixed(1)}, ${(t - b).toFixed(1)}); diffuseColor.a *= pow(1. - texture2D(alphaMap, vec2(vAlphaMapUv.x, 1. - vAlphaMapUv.y)).g, 1.15) * smoothstep(1., 26., rim.x) * smoothstep(1., 26., rim.y);`); };
      (contact.material as THREE.Material).customProgramCacheKey = () => name;
      const [dx, dz] = deskAt(x, y), [mx, my] = model?.middle ?? [0, 0];
      contact.position.set(dx - mx + (l + r) / 2, 0.05, dz + my - (b + t) / 2);
      root.position.set(dx - mx, 0, dz + my);
      return { model, layer, root, parts, contact };
    };
    const bodies = [...MODELS.map((m, i) => make(m, m.file, m.x, m.y, i)), make(null, 'lamp', LAMP.x, LAMP.y, MODELS.length)];

    // PO-33: lights that shine, and a display with a depth of its own
    const po = bodies[0].parts;
    const red = new THREE.MeshStandardMaterial({ color: '#5a0a08', emissive: '#ff2a16', emissiveIntensity: 1.9 });
    const pale = new THREE.MeshPhysicalMaterial({ color: '#d8cfc4', roughness: 0.25, clearcoat: 0.6 });
    const clear = new THREE.MeshPhysicalMaterial({ color: '#d8cfc4', roughness: 0.2, transparent: true, opacity: 0.22, depthWrite: false });
    const halo = document.createElement('canvas');
    halo.width = halo.height = 64;
    const h = halo.getContext('2d')!, spread = h.createRadialGradient(32, 32, 2, 32, 32, 32);
    spread.addColorStop(0, 'rgba(255,60,30,.75)'); spread.addColorStop(0.25, 'rgba(255,40,20,.28)'); spread.addColorStop(1, 'rgba(255,30,10,0)');
    h.fillStyle = spread; h.fillRect(0, 0, 64, 64);
    const glow = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(halo), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (let i = 0; i < 23; i++) {
      const led = po[`led-${i}`] as THREE.Mesh;
      led.material = i === 20 || i === 22 ? clear : pale;
      const lit = led.clone();
      lit.material = red;
      const shine = new THREE.Mesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), glow);
      shine.position.copy(led.position).add({ x: 0, y: 0.9, z: 0 } as THREE.Vector3);
      shine.layers.set(1); shine.renderOrder = 2;
      led.parent!.add(lit, shine);
      po[`lit-${i}`] = lit; po[`glow-${i}`] = shine;
    }
    const picture = (w: number, hgt: number) => {
      const c = document.createElement('canvas');
      c.width = w; c.height = hgt;
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8;
      return { g: c.getContext('2d')!, t };
    };
    const lcd = picture(1224, 498), view = picture(960, 540);
    const paper = new THREE.MeshPhysicalMaterial({ color: '#454549', roughness: 0.85, specularIntensity: 0.25, emissive: '#454549', emissiveIntensity: 0.1 });
    // The ink floats above the paper, so it throws a faint second picture on it.
    paper.map = null;
    const shadow = new THREE.MeshBasicMaterial({ map: lcd.t, transparent: true, opacity: 0.28, depthWrite: false });
    (po.lcd as THREE.Mesh).material = paper;
    const under = (po['lcd-ink'] as THREE.Mesh).clone();
    under.material = shadow; under.position.y -= 0.36; under.renderOrder = 1; under.castShadow = false;
    po['lcd-ink'].parent!.add(under);
    Object.assign(po['lcd-ink'], { material: new THREE.MeshStandardMaterial({ map: lcd.t, transparent: true, depthWrite: false, roughness: 0.6 }), renderOrder: 2, castShadow: false });
    const show = bodies[1].parts.display as THREE.Mesh;
    show.material = new THREE.MeshBasicMaterial({ map: view.t, toneMapped: false });
    show.castShadow = false;

    // The fisheye's coating swallows most of what is behind it.
    const dome = bodies[1].parts.dome as THREE.Mesh, coat = dome.clone();
    coat.material = new THREE.MeshBasicMaterial({ color: '#060a17', transparent: true, opacity: 0.86, depthWrite: false });
    coat.renderOrder = 2; coat.castShadow = false;
    dome.parent!.add(coat);

    const screens = Object.entries(SCREENS).flatMap(([part, screen]) => {
      const own = bodies.find((b) => b.model?.id === screen.device)?.parts[part] as THREE.Mesh | undefined;
      if (!own) return [];
      const { g, t } = picture(screen.w, screen.h);
      own.material = new THREE.MeshBasicMaterial({ map: t, toneMapped: false });
      own.castShadow = false;
      return { ...screen, last: -1e9, paint(at: number) { g.setTransform(screen.k, 0, 0, screen.k, 0, 0); screen.draw(g, at); t.needsUpdate = rig.dirty = true; } };
    });

    // lamp
    const lamp = bodies[MODELS.length].parts;
    const bulb = new THREE.MeshStandardMaterial({ color: '#fff', emissive: '#fff3df', emissiveIntensity: 3 });
    const pilot = new THREE.MeshStandardMaterial({ color: '#3a0d08', emissive: '#e8412c', emissiveIntensity: 1 });
    lamp.bulb && ((lamp.bulb as THREE.Mesh).material = bulb);
    lamp.pilot && ((lamp.pilot as THREE.Mesh).material = pilot);
    [lamp.bulb].forEach((o) => { if (o) o.castShadow = false; });

    const surface = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), deskMaterial());
    const uv = surface.geometry.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2400, uv.getY(i) * 2400);
    surface.receiveShadow = true;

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

    const sheet = (shader: typeof BLUR | typeof BACKDROP) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...shader, uniforms: THREE.UniformsUtils.clone(shader.uniforms), depthTest: false, depthWrite: false }));
      mesh.frustumCulled = false;
      return mesh;
    };
    const quad = sheet(BACKDROP), smear = sheet(BLUR);
    const back = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
    const soft = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
    const wide = new THREE.PerspectiveCamera(20, 1, 800, 3200), hand = new THREE.PerspectiveCamera(20, 1, 300, 2600);
    hand.layers.disableAll();
    return { bodies, screens, lcd, view, surface, deskSun, handSun, fill, bulb, pilot, quad, smear, back, soft, wide, hand };
  });

  const lcdSource = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    const { bodies, screens, lcd, view, deskSun, handSun, fill, bulb, pilot, quad, smear, back, soft, wide, hand } = world;
    lcdSource.current = document.querySelector('#lcd-source');
    const paintAll = () => screens.forEach((p) => p.paint(0));
    paintAll();
    void document.fonts.ready.then(() => { paintAll(); rig.desk = true; });
    const stopWatching = subscribe(() => { rig.dirty = true; if (get().held !== 'po33' && get().playing) rig.desk = true; });
    const settings = { hand: 0, zoom: 1, lookX: 0, lookY: 0, size: [60, 123, 26] as number[], pitch: 0, yaw: 0, roll: 0, swayX: 0, swayY: 0, light: 1 };
    let inHand: Body | null = null, wasView = '', wasLid = '', lastLcd: unknown[] = [], last = performance.now(), live = 0, clock = 0, slow = 0, fast = 0, patience = 90, calm = performance.now() + 2500, sceneOf = '';
    const spot = new THREE.Vector3(), eye = new THREE.Quaternion(), turn = new THREE.Quaternion(), q = new THREE.Quaternion(), v = new THREE.Vector3(), way = new THREE.Vector3(), middle = new THREE.Vector3(), moved = new THREE.Vector3();
    const X1 = new THREE.Vector3(1, 0, 0), Y1 = new THREE.Vector3(0, 1, 0), Z1 = new THREE.Vector3(0, 0, 1), ray = new THREE.Raycaster();
    const uprighted = new THREE.Quaternion().setFromAxisAngle(X1, Math.PI / 2);

    rig.onDevice = (x, y) => {
      if (!inHand) return false;
      ray.layers.set(inHand.layer);
      ray.setFromCamera(new THREE.Vector2((x / cam.w) * 2 - 1, 1 - (y / cam.h) * 2), hand);
      return ray.intersectObject(inHand.root, true).length > 0;
    };

    const place = ({ el, box, faces, device, part }: Hit) => {
      const own = bodies.find((b) => (b.model?.id ?? 'lamp') === device)!;
      const held = get().held;
      const pick = el.dataset.place !== undefined || device === 'lamp';
      const eyeOf = pick ? wide : hand;
      const node = part ? own.parts[part] : own.root;
      let show = pick ? !held : held === device;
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

    const draw = (ms: number) => {
      const s = get();
      const { light } = settings;
      deskSun.intensity = 2.7e5 * light;
      handSun.intensity = 2.1 * REACH ** 2 * light;
      fill.intensity = (inHand ? 0.3 : 0.5) * light;
      scene.environmentIntensity = 0.03 + 0.5 * light;
      bulb.emissiveIntensity = 3 * light;
      pilot.emissiveIntensity = s.lamp ? 0.35 : 2.2;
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
      if (!rig.ready) { rig.ready = true; calm = performance.now() + 1500; dispatchEvent(new Event('desk-ready')); }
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
      const wanted = bodies.find((b) => b.model && b.model.id === s.held) ?? null;
      if (wanted && inHand !== wanted) {
        if (inHand) settle(inHand);
        inHand = wanted;
        const [x, y] = [wanted.model!.x, wanted.model!.y], [dx, dz] = deskAt(x, y);
        spot.set(dx, wanted.model!.middle[2], dz);
        Object.assign(settings, { hand: 0, zoom: 1, lookX: 0, lookY: 0, pitch: 0, yaw: 0, roll: 0 });
        deskSun.shadow.needsUpdate = rig.desk = true;
      }
      if (wanted && `${s.held}${s.view}` !== wasView) aim(s.view, wanted.model!.rolls?.[s.view] ?? 0);
      if (wanted?.model!.id === 'camcorder' && s.lid && `${s.held}${s.lid}` !== wasLid) aim('front', 0), pose.pitch = 55, pose.yaw = 4;
      wasLid = `${s.held}${s.lid}`;
      wasView = `${s.held}${s.view}`;
      settings.hand = step(settings.hand, wanted ? 1 : 0, 110);
      if (inHand && !wanted && settings.hand === 0) { settle(inHand); inHand = null; deskSun.shadow.needsUpdate = true; moving = true; }

      // parts of the devices
      const ease = (part: THREE.Object3D, key: string, to: number, apply: (n: number) => void, speed = 90) => {
        const from = part.userData[key] as number | undefined;
        if (from === to) return;
        const next = from === undefined ? to : step(from, to, speed, Math.max(0.0008, Math.abs(to) * 0.001));
        part.userData[key] = next;
        moving = true;
        apply(next);
      };
      for (const b of bodies) b.model?.pose(b.parts, s, ease);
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
        way.set(settings.lookX, -settings.lookY + ((room - 126) / 2 / fit), -NEAR).applyQuaternion(hand.quaternion).add(hand.position);
        way.lerpVectors(spot, way, t);
        // On screen, a turn is: roll around the line of sight, then pitch, then yaw.
        q.setFromAxisAngle(Z1, -rad(settings.roll)).multiply(turn.setFromAxisAngle(X1, -rad(settings.pitch + settings.swayX * 0.7))).multiply(turn.setFromAxisAngle(Y1, rad(settings.yaw + settings.swayY * 0.7)));
        q.premultiply(hand.quaternion).multiply(uprighted);
        root.quaternion.identity().slerp(q, t);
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
        const { contact: [, , low, high], middle: [, my], squash } = b.model, k = squash?.(s) ?? 1;
        b.contact.scale.z = k;
        b.contact.position.z = deskAt(b.model.x, b.model.y)[1] + my - low - ((high - low) * k) / 2;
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
      if (s.lid > 0 && (live === 0 || (s.held === 'camcorder' && !reduced.matches && now - live > 50))) {
        live = now; clock += 0.05;
        drawStandby(view.g, clock, prints['cam-view'].image as CanvasImageSource);
        view.t.needsUpdate = true;
        moving = true;
      }
      if (!reduced.matches) for (const p of screens) if (p.device === s.held && now - p.last > 1000 / p.fps) { p.last = now; p.paint(now / 1000); }
      if (moving || rig.dirty) draw(ms);
    });

    function settle(b: Body) {
      const [dx, dz] = deskAt(b.model!.x, b.model!.y), [mx, my] = b.model!.middle;
      b.root.position.set(dx - mx, 0, dz + my);
      b.root.quaternion.identity();
    }
    // Rest positions of the pivots, so that a control can be given in the device's own millimetres.
    for (const b of bodies) {
      b.root.updateMatrixWorld(true);
      Object.values(b.parts).forEach((p) => { p.userData.base ??= b.root.worldToLocal(p.getWorldPosition(new THREE.Vector3())); });
    }
    scene.traverse((o) => { if (o instanceof THREE.Light) o.layers.enableAll(); });
    deskSun.shadow.needsUpdate = true;
    rig.dirty = rig.desk = true;
    return () => { cancelAnimationFrame(id); stopWatching(); };
  }, [world, gl, scene]);

  useEffect(() => {
    // Sheets of dots only matter for the soft version of the shadows.
    gl.setPixelRatio(quality === 0 ? 0.75 : Math.min(devicePixelRatio, 2));
    world.deskSun.shadow.mapSize.setScalar(quality > 1 ? 4096 : 2048);
    world.deskSun.shadow.map?.dispose(); world.deskSun.shadow.map = null;
    for (const b of world.bodies) b.root.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshPhysicalMaterial)) return;
      const coat: number = (o.material.userData.coat ??= o.material.clearcoat), now = quality < 2 && coat < 1 ? 0 : coat;
      if (o.material.clearcoat !== now) { o.material.clearcoat = now; o.material.needsUpdate = true; }
    });
    world.deskSun.shadow.needsUpdate = rig.dirty = rig.desk = true;
  }, [quality, gl, world]);

  return (
    <>
      {quality > 2 && <SoftShadows size={45} samples={16} focus={0.3} />}
      <Environment resolution={256} frames={1}>
        <mesh scale={50}><sphereGeometry args={[1, 64, 48]} /><shaderMaterial {...STUDIO} side={THREE.BackSide} toneMapped={false} /></mesh>
      </Environment>
      <primitive object={world.surface} />
      {world.bodies.map((b) => <group key={b.layer}><primitive object={b.contact} /><primitive object={b.root} /></group>)}
      <primitive object={world.deskSun} /><primitive object={world.deskSun.target} /><primitive object={world.handSun} /><primitive object={world.handSun.target} /><primitive object={world.fill} />
    </>
  );
}

/** Where the mouse is, from -1 to 1 across the window. */
export const pointer = { x: 0, y: 0 };
