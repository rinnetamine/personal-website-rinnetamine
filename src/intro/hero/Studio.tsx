import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useScroll } from '@react-three/drei';
import * as THREE from 'three';
import { GLSL_GLYPH, glyphAtlas } from '../ascii';
import { camZAt, smooth } from '../journey';
import { LogoParticles } from './LogoParticles';
import { type HeroProps, place } from './place';

// One long road for the camera: a field of drifting ASCII glyphs that settles into a skyline
// of towers, breaks up roughly into a big mark with the name, and ends on a katana standing in
// a fall of sakura petals. The glyph field and the petals are shaders; the sword is modelled
// here from a few simple parts.
const T_CITY: [number, number] = [0.1, 0.3]; // the field settles into towers
const T_BREAK: [number, number] = [0.41, 0.5]; // ...and breaks apart again
const zAt = (t: number) => camZAt(t);

/* ------------------------------------------------------------ glyph field + skyline */

function buildField(n: number) {
  const a = new Float32Array(n * 3); // drifting cloud
  const b = new Float32Array(n * 3); // on the towers
  const seed = new Float32Array(n * 4);
  // towers on both sides of a street running away from the camera
  type Box = { x: number; z: number; w: number; d: number; h: number };
  const boxes: Box[] = [];
  for (const side of [-1, 1]) {
    let z = 4;
    while (z > -20) {
      const w = 1.1 + Math.random() * 1.6;
      const d = 1.2 + Math.random() * 1.2;
      const h = 2.5 + Math.pow(Math.random(), 1.8) * 8;
      boxes.push({ x: side * (3.0 + w / 2 + Math.random() * 1.4), z: z - d / 2, w, d, h });
      z -= d + 0.15 + Math.random() * 0.5;
    }
  }
  const area = boxes.map((q) => q.h * (q.w + q.d) * 2 + q.w * q.d);
  const total = area.reduce((x, y) => x + y, 0);
  const snap = (v: number, s: number) => Math.round(v / s) * s;
  for (let i = 0; i < n; i++) {
    a.set([(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 9, 6 - Math.random() * 16], i * 3);
    let r = Math.random() * total;
    let k = 0;
    while (k < boxes.length - 1 && r > area[k]) r -= area[k++];
    const q = boxes[k];
    const u = Math.random();
    const y = -2.6 + Math.random() * q.h;
    let x = q.x;
    let z = q.z;
    if (u < 0.45) { x = q.x + (q.x > 0 ? -q.w / 2 : q.w / 2); z = q.z + (Math.random() - 0.5) * q.d; } // street face
    else if (u < 0.8) { x = q.x + (Math.random() - 0.5) * q.w; z = q.z + q.d / 2; } // face towards the camera
    else if (u < 0.9) { x = q.x + (Math.random() - 0.5) * q.w; z = q.z - q.d / 2; }
    else { x = q.x + (Math.random() - 0.5) * q.w; z = q.z + (Math.random() - 0.5) * q.d; }
    // snapped to a grid so the faces read as windows
    b.set([snap(x, 0.22), snap(y, 0.34), snap(z, 0.22)], i * 3);
    seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  return { a, b, seed };
}

const fieldVertex = /* glsl */ `
  attribute vec3 aB;
  attribute vec4 aSeed;
  uniform float uTime;
  uniform float uScale;
  uniform float uCity;
  uniform float uBreak;
  uniform vec2 uPointer;
  uniform float uAspect;
  uniform vec3 uTrail[24]; // where the pointer has been: ndc x, ndc y, seconds ago
  uniform vec4 uDrift; // sprung drift of the whole field (xy) and its speed (zw)
  varying float vLevel;
  varying float vMix;
  varying float vA;
  void main() {
    float s = aSeed.x;
    // drifting field: a slow liquid swirl, neighbours move together, each glyph also on its own path
    vec3 p = position;
    float w1 = sin(p.x * 0.45 + uTime * 0.35) + sin(p.y * 0.6 - uTime * 0.28);
    float w2 = cos(p.y * 0.5 + uTime * 0.3) + sin(p.z * 0.4 + p.x * 0.3 - uTime * 0.22);
    p.x += w1 * 0.55 + sin(uTime * 0.2 + s * 40.0) * 0.35;
    p.y += w2 * 0.5 + cos(uTime * 0.17 + aSeed.y * 40.0) * 0.3;
    p.z += sin(uTime * 0.13 + aSeed.z * 40.0) * 0.6 + w1 * 0.25;
    // settle into the towers, each glyph a little late
    float m = smoothstep(0.0, 1.0, clamp(uCity * 1.8 - s * 0.8, 0.0, 1.0));
    vec3 q = mix(p, aB, m);
    q.y += sin(uTime * 0.6 + aSeed.z * 20.0) * 0.03 * m;
    // rough break: glyphs get thrown outwards in a jagged way
    vec3 dir = normalize(vec3(aSeed.y - 0.5, aSeed.z - 0.5, aSeed.w - 0.5) + 1e-3);
    float br = smoothstep(0.0, 1.0, clamp(uBreak * 1.6 - aSeed.w * 0.6, 0.0, 1.0));
    q += dir * br * (4.0 + aSeed.x * 14.0);
    // momentum: the outer glyphs trail behind the pointer on a spring, light ones the most,
    // and stretch a little along the way it is going
    float outer = smoothstep(1.5, 9.0, length(q.xy));
    float light = 0.45 + aSeed.w * 0.9;
    q.xy += (uDrift.xy * 3.2 + uDrift.zw * 0.9) * outer * light * (1.0 - m * 0.7);
    vec4 mv = modelViewMatrix * vec4(q, 1.0);
    vec4 clip = projectionMatrix * mv;
    vec2 ndc = clip.xy / clip.w;
    // the pointer leaves ripples: every point of its trail sends a ring outwards that fades
    // away, and the glyphs ahead of it are shoved aside and spring back
    vec2 push = vec2(0.0);
    float lit = 0.0;
    for (int i = 0; i < 24; i++) {
      vec3 tp = uTrail[i];
      vec2 d = (ndc - tp.xy) * vec2(uAspect, 1.0);
      float dl = length(d) + 1e-4;
      float age = tp.z;
      float life = exp(-age * 1.6) * step(age, 3.5);
      float ring = sin(dl * 22.0 - age * 9.0) * exp(-dl * 2.4) * life;
      float shove = exp(-dl * dl * 26.0) * life;
      push += d / dl * (ring * 0.05 + shove * 0.16);
      lit += abs(ring) * 0.6 + shove;
    }
    clip.xy += push * vec2(1.0 / uAspect, 1.0) * clip.w * (1.0 - br);
    gl_Position = clip;
    float near = smoothstep(0.5, 3.0, -mv.z);
    gl_PointSize = clamp((0.11 + aSeed.y * 0.08) * uScale / -mv.z, 3.0, 17.0);
    vLevel = clamp(0.25 + lit * 0.35 + 0.75 * fract(aSeed.z * 7.0 + uTime * 0.15 * (1.0 - m) + m * (q.y + 3.0) * 0.05), 0.0, 0.999);
    vMix = aSeed.y;
    vA = near * (1.0 - br) * clamp(0.5 + 0.5 * aSeed.z + lit * 0.6, 0.0, 1.4);
  }`;

const fieldFragment = /* glsl */ `
  uniform sampler2D uAtlas;
  uniform vec3 uA;
  uniform vec3 uB;
  varying float vLevel;
  varying float vMix;
  varying float vA;
  ${GLSL_GLYPH}
  void main() {
    float g = glyph(floor(vLevel * 9.0), gl_PointCoord);
    gl_FragColor = vec4(mix(uA, uB, vMix) * 1.25, g * vA);
  }`;

function GlyphField({ narrow, palette, scroll }: { narrow: boolean; palette: HeroProps['palette']; scroll: { offset: number } }) {
  const n = narrow ? 5000 : 10000;
  const { geometry, material } = useMemo(() => {
    const { a, b, seed } = buildField(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    g.setAttribute('aB', new THREE.BufferAttribute(b, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader: fieldVertex,
      fragmentShader: fieldFragment,
      uniforms: {
        uAtlas: { value: glyphAtlas() },
        uTime: { value: 0 },
        uScale: { value: 1 },
        uCity: { value: 0 },
        uBreak: { value: 0 },
        uAspect: { value: 1 },
        uPointer: { value: new THREE.Vector2(9, 9) },
        uDrift: { value: new THREE.Vector4() },
        uTrail: { value: Array.from({ length: 24 }, () => new THREE.Vector3(9, 9, 99)) },
        uA: { value: new THREE.Color() },
        uB: { value: new THREE.Color() },
      },
      transparent: true,
      depthWrite: false,
    });
    return { geometry: g, material: m };
  }, [n]);

  const trail = useMemo(() => ({ last: new THREE.Vector2(9, 9), head: 0, pos: new THREE.Vector2(), vel: new THREE.Vector2() }), []);
  useFrame((state, dt) => {
    const t = scroll.offset;
    const u = material.uniforms;
    // age the pointer trail, and drop a new point whenever the pointer has moved far enough
    const pts = u.uTrail.value as THREE.Vector3[];
    pts.forEach((v) => (v.z += dt));
    // a loose spring: the field follows the pointer late, overshoots a little, and settles
    const step = Math.min(dt, 0.05);
    const px = state.pointer.x < 5 ? state.pointer.x : 0;
    const py = state.pointer.x < 5 ? state.pointer.y : 0;
    trail.vel.x += ((px - trail.pos.x) * 9 - trail.vel.x * 2.6) * step;
    trail.vel.y += ((py - trail.pos.y) * 9 - trail.vel.y * 2.6) * step;
    trail.pos.addScaledVector(trail.vel, step);
    u.uDrift.value.set(trail.pos.x, trail.pos.y, trail.vel.x, trail.vel.y);
    const moved = trail.last.distanceTo(state.pointer);
    if (moved > 0.035 && state.pointer.x < 5) {
      trail.head = (trail.head + 1) % 24;
      pts[trail.head].set(state.pointer.x, state.pointer.y, 0);
      trail.last.copy(state.pointer);
    }
    u.uTime.value = state.clock.elapsedTime;
    u.uCity.value = smooth(T_CITY[0], T_CITY[1], t);
    u.uBreak.value = smooth(T_BREAK[0], T_BREAK[1], t);
    u.uPointer.value.set(state.pointer.x, state.pointer.y);
    u.uAspect.value = state.size.width / state.size.height;
    const cam = state.camera as THREE.PerspectiveCamera;
    u.uScale.value = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2));
    u.uA.value.set(palette.a);
    u.uB.value.set(palette.b);
    material.blending = palette.light ? THREE.NormalBlending : THREE.AdditiveBlending;
  });
  // the glyph field is positioned in world space, so it needs no frustum culling
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

/* ------------------------------------------------------------------------ katana */

function wrapTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#12131a';
  g.fillRect(0, 0, 64, 256);
  g.strokeStyle = '#7d8294';
  g.lineWidth = 3;
  for (let y = -32; y < 288; y += 32) {
    g.beginPath();
    g.moveTo(0, y + 16);
    g.lineTo(32, y);
    g.lineTo(64, y + 16);
    g.lineTo(32, y + 32);
    g.closePath();
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function Katana({ palette }: { palette: HeroProps['palette'] }) {
  const { blade, bladeBack, guard, grip, steel, dark, gold } = useMemo(() => {
    // Blade, seen from the side: a slightly curved back edge and a cutting edge that meets it at the tip.
    const L = 3.1;
    const shape = new THREE.Shape();
    const curve = (y: number) => 0.09 * Math.sin((y / L) * Math.PI) * 0.6; // gentle sori
    const steps = 28;
    shape.moveTo(0, 0);
    for (let i = 1; i <= steps; i++) { const y = (i / steps) * L * 0.94; shape.lineTo(-0.03 + curve(y) * -0.5, y); }
    shape.lineTo(0.0, L); // the tip
    for (let i = steps; i >= 0; i--) { const y = (i / steps) * L * 0.94; shape.lineTo(0.11 + curve(y) * -0.5, y); }
    shape.lineTo(0.11, 0);
    const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2 });
    blade.translate(0, 0, -0.015);
    // the guard: a rounded square plate with a ring cut in its middle
    const g = new THREE.Shape();
    const r = 0.26;
    const rr = 0.08;
    g.moveTo(-r + rr, -r);
    g.lineTo(r - rr, -r); g.quadraticCurveTo(r, -r, r, -r + rr);
    g.lineTo(r, r - rr); g.quadraticCurveTo(r, r, r - rr, r);
    g.lineTo(-r + rr, r); g.quadraticCurveTo(-r, r, -r, r - rr);
    g.lineTo(-r, -r + rr); g.quadraticCurveTo(-r, -r, -r + rr, -r);
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.05, 0, Math.PI * 2, true);
    g.holes.push(hole);
    const guard = new THREE.ExtrudeGeometry(g, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 });
    guard.rotateX(Math.PI / 2);
    guard.translate(0, 0, 0);
    const tex = wrapTexture();
    tex.repeat.set(1, 3.4);
    return {
      blade,
      bladeBack: new THREE.EdgesGeometry(blade, 40),
      guard,
      grip: new THREE.CylinderGeometry(0.052, 0.046, 1.15, 20, 1),
      steel: new THREE.MeshStandardMaterial({ color: '#dfe6ee', metalness: 1, roughness: 0.14, envMapIntensity: 2.4 }),
      dark: new THREE.MeshStandardMaterial({ color: '#ffffff', map: tex, metalness: 0.2, roughness: 0.55 }),
      gold: new THREE.MeshStandardMaterial({ color: palette.light ? '#8a6a2c' : '#c9a14a', metalness: 1, roughness: 0.28, envMapIntensity: 2 }),
    };
  }, [palette.light]);
  void bladeBack;
  // blade up, hilt below the guard
  return (
    <group>
      <mesh geometry={blade} material={steel} position={[0, 0, 0]} />
      <mesh geometry={guard} material={gold} position={[0.01, -0.01, 0]} />
      <mesh geometry={grip} material={dark} position={[0, -0.6, 0]} />
      <mesh position={[0, -1.2, 0]} material={gold} scale={[1, 0.6, 0.8]}>
        <sphereGeometry args={[0.065, 16, 12]} />
      </mesh>
    </group>
  );
}

/* ---------------------------------------------------------------------- sakura */

const petalVertex = /* glsl */ `
  attribute vec3 aBase;
  attribute vec4 aSeed;
  uniform float uTime;
  uniform vec3 uVolume;
  varying vec2 vUv;
  varying float vShade;
  mat3 rot(vec3 a) {
    vec3 c = cos(a), s = sin(a);
    mat3 rx = mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x);
    mat3 ry = mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
    mat3 rz = mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0);
    return rz * ry * rx;
  }
  void main() {
    vec3 v = uVolume;
    float fall = uTime * (0.35 + aSeed.x * 0.45);
    vec3 c = aBase;
    c.y = mod(aBase.y - fall + v.y, 2.0 * v.y) - v.y;
    c.x = mod(aBase.x + uTime * 0.25 + sin(uTime * 0.5 + aSeed.y * 6.28) * 0.7 + v.x, 2.0 * v.x) - v.x;
    c.z += sin(uTime * 0.4 + aSeed.z * 6.28) * 0.6;
    vec3 ang = vec3(uTime * (0.6 + aSeed.x) + aSeed.w * 6.28, uTime * (0.9 + aSeed.y) + aSeed.z * 6.28, aSeed.w * 6.28);
    vec3 p = position;
    p.z += pow(abs(p.x), 2.0) * 3.0 * 0.4; // a little cup, so the petal is not flat
    p = rot(ang) * (p * (0.55 + aSeed.z * 0.45));
    vec4 mv = modelViewMatrix * vec4(c + p, 1.0);
    gl_Position = projectionMatrix * mv;
    vUv = uv;
    vShade = 0.65 + 0.35 * abs((rot(ang) * vec3(0.0, 0.0, 1.0)).z);
  }`;

const petalFragment = /* glsl */ `
  uniform vec3 uPink;
  uniform vec3 uWhite;
  varying vec2 vUv;
  varying float vShade;
  void main() {
    vec3 col = mix(uWhite, uPink, smoothstep(0.0, 0.8, vUv.y));
    gl_FragColor = vec4(col * vShade, 0.92);
  }`;

function Sakura({ narrow, light, group }: { narrow: boolean; light: boolean; group: React.RefObject<THREE.Group> }) {
  const n = narrow ? 120 : 280;
  const { geo, mat } = useMemo(() => {
    // a petal: a rounded leaf with a small notch at the tip
    const s = new THREE.Shape();
    s.moveTo(0, -0.1);
    s.bezierCurveTo(0.12, -0.08, 0.13, 0.1, 0.035, 0.15);
    s.lineTo(0, 0.12);
    s.lineTo(-0.035, 0.15);
    s.bezierCurveTo(-0.13, 0.1, -0.12, -0.08, 0, -0.1);
    const petal = new THREE.ShapeGeometry(s, 6);
    const pos = petal.getAttribute('position');
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getX(i) * 4 + 0.5; uv[i * 2 + 1] = (pos.getY(i) + 0.1) / 0.25; }
    petal.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const g = new THREE.InstancedBufferGeometry().copy(petal as unknown as THREE.InstancedBufferGeometry);
    g.instanceCount = n;
    const base = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      base.set([(Math.random() - 0.5) * 18, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 9], i * 3);
      seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 3));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader: petalVertex,
      fragmentShader: petalFragment,
      uniforms: {
        uTime: { value: 0 },
        uVolume: { value: new THREE.Vector3(9, 6, 4) },
        uPink: { value: new THREE.Color(light ? '#e0708f' : '#ffb7cd') },
        uWhite: { value: new THREE.Color(light ? '#ffd9e4' : '#fff1f5') },
      },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    return { geo: g, mat: m };
  }, [n, light]);
  useFrame((state) => {
    mat.uniforms.uTime.value = state.clock.elapsedTime;
    void group;
  });
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

/* ----------------------------------------------------------------------- scene */

export function Studio({ group, fx, narrow, reduced, palette }: HeroProps) {
  const scroll = useScroll();
  const logo = useRef<THREE.Group>(null!);
  const sword = useRef<THREE.Group>(null!);
  const petals = useRef<THREE.Group>(null!);
  const idle = useRef(0);
  const zLogo = zAt(0.6) - 7;
  const zSword = -37;

  useFrame((state, dt) => {
    place(group.current, state.clock, scroll.offset, fx, narrow, 1);
    if (!reduced) idle.current += dt;
    const t = scroll.offset;
    const camZ = zAt(t);
    // the mark: swells in as the glyphs break up, goes once the camera has passed
    const aheadLogo = camZ - zLogo;
    logo.current.visible = aheadLogo < 11 && aheadLogo > -2;
    logo.current.scale.setScalar(narrow ? 1.2 : 1.9 * smooth(11, 7, aheadLogo) * smooth(2, 5, aheadLogo));
    logo.current.rotation.y = Math.sin(idle.current * 0.3) * 0.25 - state.pointer.x * 0.15;
    // the sword rises into view and then turns slowly
    const aheadSword = camZ - zSword;
    const grow = smooth(22, 14, aheadSword) * smooth(0.5, 2.5, aheadSword);
    sword.current.visible = grow > 0.01;
    sword.current.scale.setScalar(narrow ? 1.0 * grow : 1.6 * grow);
    sword.current.position.set(narrow ? 0 : 1.9, 0.2 + Math.sin(idle.current * 0.6) * 0.06 - (1 - grow) * 1.2, zSword);
    sword.current.rotation.set(0.0, idle.current * 0.35 + 0.6, 0.12 - state.pointer.x * 0.05);
    petals.current.visible = aheadSword < 24;
    petals.current.position.set(0, 0, zSword);
  });

  return (
    <>
      <group ref={group} />
      <GlyphField narrow={narrow} palette={palette} scroll={scroll} />
      <group ref={logo} position={[0, 0, zLogo]} visible={false}>
        <LogoParticles palette={palette} narrow={narrow} scale={1} />
      </group>
      <group ref={sword}>
        <Katana palette={palette} />
      </group>
      <group ref={petals} visible={false}>
        <Sakura narrow={narrow} light={!!palette.light} group={petals} />
      </group>
    </>
  );
}
