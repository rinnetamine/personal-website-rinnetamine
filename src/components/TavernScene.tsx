import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Lightformer, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as Controls } from 'three-stdlib';

function seeded(seed: number) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }
function surfaceTexture(kind: 'wood' | 'paper') {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 1024;
  const c = canvas.getContext('2d')!; const random = seeded(kind === 'wood' ? 54 : 71);
  c.fillStyle = kind === 'wood' ? '#5f3c25' : '#dfc38d'; c.fillRect(0, 0, 1024, 1024);
  if (kind === 'wood') {
    for (let i = 0; i < 1600; i++) {
      const y = random() * 1024; c.strokeStyle = `rgba(${random() > .5 ? '15,7,2' : '186,133,71'},${random() * .24})`; c.lineWidth = random() * 3;
      c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= 1024; x += 24) c.lineTo(x, y + Math.sin(x * .008 + y) * (3 + random() * 4)); c.stroke();
    }
    for (let i = 0; i < 8; i++) { const x = random() * 1024; const y = random() * 1024; for (let r = 5; r < 55; r += 4) { c.strokeStyle = '#20100835'; c.lineWidth = 1.3; c.beginPath(); c.ellipse(x, y, r * 2.7, r * .3, 0, 0, Math.PI * 2); c.stroke(); } }
  } else {
    for (let i = 0; i < 45000; i++) { c.fillStyle = `rgba(${random() > .5 ? '255,242,201' : '96,63,28'},${random() * .14})`; c.fillRect(random() * 1024, random() * 1024, random() * 4, random() * 2); }
    for (let i = 0; i < 350; i++) { c.strokeStyle = '#70502d0b'; c.beginPath(); const x = random() * 1024; c.moveTo(x, 0); c.lineTo(x + 30 * random(), 1024); c.stroke(); }
    const edge = c.createRadialGradient(512, 512, 220, 512, 512, 650); edge.addColorStop(0, '#8a4d1300'); edge.addColorStop(.8, '#9a5f2033'); edge.addColorStop(1, '#4d2706bb'); c.fillStyle = edge; c.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 35; i++) { const x = random() * 1024; const y = random() > .5 ? random() * 35 : 990 + random() * 35; const g = c.createRadialGradient(x, y, 0, x, y, 35 + random() * 30); g.addColorStop(0, '#78421344'); g.addColorStop(1, '#78421300'); c.fillStyle = g; c.fillRect(x - 70, y - 70, 140, 140); }
  }
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8; return texture;
}

function TableAndPaper() {
  const wood = useMemo(() => surfaceTexture('wood'), []);
  const paper = useMemo(() => surfaceTexture('paper'), []);
  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(9.15, 8.2, 64, 64); const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i); const y = a.getY(i); const edgeX = Math.pow(Math.abs(x) / 4.575, 12); const edgeY = Math.pow(Math.abs(y) / 4.1, 14); a.setZ(i, .02 + edgeX * (.12 + .13 * Math.sin(y * 2)) + edgeY * (.13 + .11 * Math.cos(x * 1.5))); if (Math.abs(x) > 4.5) a.setX(i, x + Math.sin(y * 36) * .017); if (Math.abs(y) > 4.05) a.setY(i, y + Math.sin(x * 41) * .018); } g.computeVertexNormals(); return g;
  }, []);
  useEffect(() => () => { wood.dispose(); paper.dispose(); geometry.dispose(); }, [wood, paper, geometry]);
  return <>
    {Array.from({ length: 11 }, (_, i) => <mesh key={i} receiveShadow position={[0, -.25, (i - 5) * 1.7]}><boxGeometry args={[24, .5, 1.67]}/><meshStandardMaterial map={wood} roughness={.82} color={i % 3 === 0 ? '#ae9274' : '#c0a58b'} bumpMap={wood} bumpScale={.035}/></mesh>)}
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, .07, 0]} receiveShadow castShadow><meshStandardMaterial map={paper} roughness={.96} side={THREE.DoubleSide} bumpMap={paper} bumpScale={.018}/></mesh>
    {[-1, 1].map(side => <mesh key={side} position={[0, .12, side * 4.03]} rotation={[0, 0, Math.PI / 2]} castShadow><cylinderGeometry args={[.095, .11, 9.02, 20, 1, true, 0, Math.PI * 1.3]}/><meshStandardMaterial map={paper} roughness={1} side={THREE.DoubleSide}/></mesh>)}
  </>;
}

function Candle({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const flame = useRef<THREE.Mesh>(null); const light = useRef<THREE.PointLight>(null);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useFrame(({ clock }) => { if (reduced) return; const t = clock.elapsedTime; const f = Math.sin(t * 6 + position[0]) * .05 + Math.sin(t * 11) * .025; if (flame.current) { flame.current.scale.y = .24 * (1 + f); flame.current.rotation.z = f; } if (light.current) light.current.intensity = 24 + f * 35; });
  return <group position={position} scale={scale}>
    <mesh castShadow receiveShadow position={[0, .08, 0]}><cylinderGeometry args={[.65, .51, .15, 40]}/><meshStandardMaterial color="#806132" metalness={.75} roughness={.35}/></mesh>
    <mesh castShadow position={[0, .25, 0]}><cylinderGeometry args={[.24, .37, .3, 32]}/><meshStandardMaterial color="#92713a" metalness={.75} roughness={.4}/></mesh>
    <mesh castShadow position={[0, .85, 0]}><cylinderGeometry args={[.31, .35, 1.1, 40]}/><meshStandardMaterial color="#e8cf95" roughness={.9}/></mesh>
    <mesh position={[0, 1.405, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.08, .31, 32]}/><meshStandardMaterial color="#f4e0ac" roughness={.9}/></mesh>
    {[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[Math.sin(i * 1.2) * .3, 1.18 - (i % 2) * .16, Math.cos(i * 1.2) * .3]} scale={[.07, .23 + (i % 2) * .15, .07]}><sphereGeometry args={[1, 12, 12]}/><meshStandardMaterial color="#ecd9aa" roughness={.8}/></mesh>)}
    <mesh position={[0, 1.44, 0]}><cylinderGeometry args={[.018, .02, .14, 8]}/><meshStandardMaterial color="#21150a"/></mesh>
    <mesh ref={flame} position={[0, 1.64, 0]} scale={[.095, .24, .095]}><sphereGeometry args={[1, 16, 16]}/><meshBasicMaterial color="#fff0ae" toneMapped={false}/></mesh>
    <mesh position={[0, 1.59, 0]} scale={[.13, .26, .13]}><sphereGeometry args={[1, 16, 16]}/><meshBasicMaterial color="#ffb12a" transparent opacity={.25} depthWrite={false} toneMapped={false}/></mesh>
    <pointLight ref={light} position={[0, 1.8, 0]} color="#ffbf68" intensity={24} distance={14} decay={2} castShadow shadow-mapSize={[512, 512]} shadow-bias={-.002}/>
  </group>;
}

function Mug() {
  const wood = useMemo(() => surfaceTexture('wood'), []); useEffect(() => () => wood.dispose(), [wood]);
  return <group position={[6.1, 0, -1.9]} rotation={[0, -.35, 0]}>
    <mesh castShadow receiveShadow position={[0, .73, 0]}><cylinderGeometry args={[.71, .6, 1.45, 20, 1, true]}/><meshStandardMaterial map={wood} color="#ba8b56" roughness={.7} side={THREE.DoubleSide}/></mesh>
    <mesh position={[0, 1.4, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[.67, .065, 12, 40]}/><meshStandardMaterial color="#af8b50" roughness={.55}/></mesh>
    <mesh position={[0, 1.25, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.65, 40]}/><meshStandardMaterial color="#402511" roughness={.16} metalness={.1}/></mesh>
    {[.22, 1.1].map(y => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[y === .22 ? .64 : .7, y === .22 ? .63 : .69, .1, 32, 1, true]}/><meshStandardMaterial color="#342c20" metalness={.7} roughness={.45} side={THREE.DoubleSide}/></mesh>)}
    <mesh castShadow position={[.75, .8, 0]}><torusGeometry args={[.5, .12, 12, 32]}/><meshStandardMaterial color="#745031" roughness={.6}/></mesh>
    {Array.from({ length: 16 }, (_, i) => <mesh key={i} position={[Math.cos(i * 2.4) * (.3 + (i % 3) * .1), 1.263, Math.sin(i * 2.4) * (.3 + (i % 3) * .1)]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.025, .04 + (i % 3) * .015, 12]}/><meshStandardMaterial color="#b79a65" roughness={.7}/></mesh>)}
  </group>;
}

function CoinsAndQuill() {
  const feather = useMemo(() => { const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(-.5, .4, -.65, 1.5, 0, 2.6); shape.bezierCurveTo(.5, 1.7, .55, .8, 0, 0); return new THREE.ShapeGeometry(shape); }, []);
  useEffect(() => () => feather.dispose(), [feather]);
  return <>
    {[0, 1, 2, 3, 4, 5, 6].map(i => <group key={i} position={[5.2 + Math.sin(i * 4) * .65, .05 + (i % 3) * .035, 1.8 + Math.cos(i * 3) * .65]} rotation={[0, i, 0]}>
      <mesh castShadow><cylinderGeometry args={[.31, .31, .065, 36]}/><meshStandardMaterial color="#b48a37" metalness={.82} roughness={.35}/></mesh>
      <mesh position={[0, .04, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[.25, .018, 8, 32]}/><meshStandardMaterial color="#dfba59" metalness={.8} roughness={.3}/></mesh>
      <mesh position={[0, .05, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[.12, 5]}/><meshStandardMaterial color="#dcc06c" metalness={.75} roughness={.45}/></mesh>
    </group>)}
    <group position={[-5.5, 0, -2.1]}>
      <mesh castShadow position={[0, .3, 0]}><cylinderGeometry args={[.31, .46, .6, 8]}/><meshStandardMaterial color="#17231f" roughness={.25} metalness={.3}/></mesh>
      <mesh position={[0, .64, 0]}><cylinderGeometry args={[.23, .23, .12, 24]}/><meshStandardMaterial color="#977b42" metalness={.8} roughness={.4}/></mesh>
      <group position={[0, .65, 0]} rotation={[.15, 0, .5]}>
        <mesh position={[0, .9, 0]}><cylinderGeometry args={[.012, .028, 2.4, 8]}/><meshStandardMaterial color="#cfb989" roughness={.9}/></mesh>
        <mesh geometry={feather} position={[0, .3, 0]}><meshStandardMaterial color="#c7bea4" side={THREE.DoubleSide} roughness={1}/></mesh>
        {Array.from({ length: 17 }, (_, i) => <mesh key={i} position={[0, .5 + i * .12, .012]} rotation={[0, 0, -.55]}><boxGeometry args={[.64 * Math.sin((i + 2) / 20 * Math.PI), .008, .009]}/><meshStandardMaterial color="#968b6f" roughness={1}/></mesh>)}
      </group>
    </group>
  </>;
}

function NumberedDie({ position, sides, color, rolling, result, onRoll }: { position: [number, number, number]; sides: 12 | 20; color: string; rolling: boolean; result: number | null; onRoll: () => void }) {
  const group = useRef<THREE.Group>(null); const spin = useRef(0); const [hover, setHover] = useState(false);
  const geometry = useMemo(() => { const source = sides === 20 ? new THREE.IcosahedronGeometry(.5) : new THREE.DodecahedronGeometry(.46); return source.index ? source.toNonIndexed() : source; }, [sides]);
  const faces = useMemo(() => {
    const pos = geometry.attributes.position; const norm = geometry.attributes.normal; const seen: THREE.Vector3[] = []; const list: { center: THREE.Vector3; quaternion: THREE.Quaternion; n: number }[] = [];
    for (let i = 0; i < pos.count; i += 3) {
      const normal = new THREE.Vector3().fromBufferAttribute(norm, i).normalize();
      if (seen.some(n => n.dot(normal) > .999)) continue;
      seen.push(normal); const center = new THREE.Vector3(); let count = 0;
      for (let j = 0; j < pos.count; j++) { const n = new THREE.Vector3().fromBufferAttribute(norm, j).normalize(); if (n.dot(normal) > .999) { center.add(new THREE.Vector3().fromBufferAttribute(pos, j)); count++; } }
      center.divideScalar(count).addScaledVector(normal, .004);
      list.push({ center, quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal), n: list.length + 1 });
    } return list;
  }, [geometry]);
  const textures = useMemo(() => faces.map(f => { const c = document.createElement('canvas'); c.width = c.height = 128; const ctx = c.getContext('2d')!; ctx.font = 'bold 74px Georgia'; ctx.fillStyle = '#f2d89c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(f.n), 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }), [faces]);
  useEffect(() => () => { geometry.dispose(); textures.forEach(t => t.dispose()); }, [geometry, textures]);
  useFrame((_, dt) => {
    if (!group.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (rolling && !reduced) { spin.current += dt * 12; group.current.rotation.set(spin.current, spin.current * .7, spin.current * .4); group.current.position.y = position[1] + Math.abs(Math.sin(spin.current)) * .5; }
    else { group.current.position.y = THREE.MathUtils.damp(group.current.position.y, position[1], 12, dt); }
  });
  useEffect(() => { if (!rolling && result && group.current) { const face = faces.find(f => f.n === Math.min(result, sides)); if (face) { const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(face.quaternion); group.current.quaternion.setFromUnitVectors(normal, new THREE.Vector3(0, 1, 0)); } } }, [result, rolling, faces, sides]);
  return <group ref={group} position={position} rotation={[.2, .4, .15]} onClick={e => { e.stopPropagation(); onRoll(); }} onPointerOver={e => { e.stopPropagation(); setHover(true); }} onPointerOut={() => setHover(false)}>
    <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={hover ? '#bc873c' : color} metalness={.4} roughness={.33}/></mesh>
    <lineSegments><edgesGeometry args={[geometry]}/><lineBasicMaterial color="#dbb869" transparent opacity={.65}/></lineSegments>
    {faces.map((face, i) => <mesh key={i} position={face.center} quaternion={face.quaternion}><planeGeometry args={[sides === 20 ? .25 : .28, sides === 20 ? .25 : .28]}/><meshBasicMaterial map={textures[i]} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1}/></mesh>)}
  </group>;
}

function CameraControls({ readMode, resetToken }: { readMode: boolean; resetToken: number }) {
  const controls = useRef<Controls>(null); const { camera, size } = useThree(); const settling = useRef(true);
  useEffect(() => { settling.current = true; }, [readMode, resetToken, size.width, size.height]);
  useFrame((_, dt) => { if (!controls.current || !settling.current) return; const narrow = size.width / size.height < 1; const dest = new THREE.Vector3(readMode ? 0 : .4, readMode ? 11.6 : narrow ? 19 : 13.3, readMode ? .5 : narrow ? 10 : 7.6); const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; camera.position.lerp(dest, reduced ? 1 : 1 - Math.exp(-4 * dt)); controls.current.target.lerp(new THREE.Vector3(0, 0, 0), .12); controls.current.update(); if (camera.position.distanceTo(dest) < .01) settling.current = false; });
  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={.08} minDistance={7} maxDistance={25} minPolarAngle={.03} maxPolarAngle={.95} enablePan={false} onStart={() => { settling.current = false; }}/ >;
}

export function TavernScene({ children, rolling, result, onRoll, active }: { children: ReactNode; rolling: boolean; result: number | null; onRoll: () => void; active: boolean }) {
  const [readMode, setReadMode] = useState(false); const [reset, setReset] = useState(0); const [ready, setReady] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  useEffect(() => { const mq = window.matchMedia('(max-width: 760px)'); const update = () => setNarrow(mq.matches); mq.addEventListener('change', update); return () => mq.removeEventListener('change', update); }, []);
  return <>
    <div className="tavern-scene-label"><span>THE WAYFARER’S REST</span><small>A character, between quests.</small></div>
    <Canvas shadows dpr={[1, 1.5]} frameloop={active ? 'always' : 'never'} camera={{ position: [.4, 13.3, 7.6], fov: 44, near: .1, far: 60 }} gl={{ antialias: true, alpha: false }} onCreated={({ gl }) => { gl.setClearColor('#100c09'); setReady(true); }}>
      <color attach="background" args={['#100c09']}/><fog attach="fog" args={['#100c09', 22, 40]}/>
      <ambientLight intensity={.55} color="#d6c9b0"/><directionalLight position={[-2, 8, 2]} intensity={1.6} color="#f8e3b8" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-.001}/>
      <Suspense fallback={null}>
        <Environment resolution={128} frames={1}><Lightformer intensity={1.2} color="#e7c493" position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 14, 1]}/><Lightformer intensity={.5} color="#7595aa" position={[-8, 4, -4]} scale={[3, 6, 1]}/></Environment>
        <group rotation={[0, -.04, 0]}>
          <TableAndPaper/><Candle position={[-5.8, 0, -4.1]}/><Candle position={[4.8, 0, -4.6]} scale={1.25}/><Candle position={[6, 0, -4]} scale={.7}/>
          <Mug/><CoinsAndQuill/>
          <NumberedDie position={[-5.5, .5, .4]} sides={20} color="#33564e" rolling={rolling} result={result} onRoll={onRoll}/>
          <NumberedDie position={[-6.1, .46, 1.8]} sides={12} color="#5b2b2b" rolling={false} result={null} onRoll={onRoll}/>
          <NumberedDie position={[-5.2, .5, 2.8]} sides={20} color="#876025" rolling={rolling} result={result} onRoll={onRoll}/>
          <mesh position={[-6.3, .32, 3.2]} rotation={[.1, .5, .1]} castShadow><octahedronGeometry args={[.38]}/><meshStandardMaterial color="#334052" metalness={.4} roughness={.3}/></mesh>
          {!(narrow && readMode) && <Html transform rotation={[-Math.PI / 2, 0, 0]} position={[0, .13, 0]} distanceFactor={4} zIndexRange={[3, 1]} className="physical-sheet" style={{ width: '850px', height: '740px' }}>
            <div className="physical-sheet-scroll" onPointerDown={e => e.stopPropagation()} onWheel={e => e.stopPropagation()}>{children}</div>
          </Html>}
        </group>
        <ContactShadows position={[0, .005, 0]} opacity={.55} scale={25} blur={1.7} far={3} resolution={512} frames={1} color="#100803"/>
      </Suspense>
      <CameraControls readMode={readMode} resetToken={reset}/>
    </Canvas>
    {narrow && readMode && <div className="mobile-sheet-reader" aria-label="Character sheet reading view"><button className="reader-close" onClick={() => setReadMode(false)}>← Back to the tavern</button>{children}</div>}
    {!ready && <div className="scene-loading">Lighting the candles…</div>}
    <div className="tavern-scene-controls"><p>Drag the table to look around <span>·</span> Scroll outside the sheet to zoom</p><div><button onClick={() => setReadMode(!readMode)} aria-pressed={readMode}>{readMode ? '↗ Table view' : '↓ Read character sheet'}</button><button onClick={() => { setReadMode(false); setReset(n => n + 1); }} aria-label="Reset tavern camera">↺</button><button onClick={onRoll} disabled={rolling}>{rolling ? 'Rolling…' : 'Roll the dice'}</button></div></div>
  </>;
}
