import { createContext, useContext, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, events, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Line, Lightformer, OrbitControls, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as Controls } from 'three-stdlib';
import { career } from '../data/characterSheet';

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
    const g = new THREE.PlaneGeometry(7.2, 10.2, 64, 96); const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i); const y = a.getY(i); const edgeX = Math.pow(Math.abs(x) / 3.6, 12); const edgeY = Math.pow(Math.abs(y) / 5.1, 14); a.setZ(i, .02 + edgeX * (.12 + .13 * Math.sin(y * 2)) + edgeY * (.13 + .11 * Math.cos(x * 1.5))); if (Math.abs(x) > 3.52) a.setX(i, x + Math.sin(y * 36) * .017); if (Math.abs(y) > 5.05) a.setY(i, y + Math.sin(x * 41) * .018); } g.computeVertexNormals(); return g;
  }, []);
  useEffect(() => () => { wood.dispose(); paper.dispose(); geometry.dispose(); }, [wood, paper, geometry]);
  return <>
    {Array.from({ length: 9 }, (_, i) => <mesh key={i} receiveShadow position={[0, -.25, (i - 3) * 1.7]}><boxGeometry args={[24, .5, 1.67]}/><meshStandardMaterial map={wood} roughness={.82} color={i % 3 === 0 ? '#ae9274' : '#c0a58b'} bumpMap={wood} bumpScale={.035}/></mesh>)}
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, .07, 0]} receiveShadow castShadow><meshStandardMaterial map={paper} roughness={.96} side={THREE.DoubleSide} bumpMap={paper} bumpScale={.018}/></mesh>
  </>;
}

/** A far-away tavern painted at eye level on a huge card placed ~80 units behind and below the table, facing the default
 *  camera. It sits in the world, so it moves with the scene when you orbit, and shows past the table's far edge. */
const BACKDROP = { distance: 80, width: 230, height: 65, angle: Math.PI / 4 }; // angle: from straight down, toward the back
function tavernBackdropTexture() {
  return canvasTexture(4096, 1024, (c, random) => {
    const glow = (x: number, y: number, r: number, color: string, alpha: number) => {
      const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, color.replace('A', String(alpha))); g.addColorStop(1, color.replace('A', '0'));
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
    };
    const floorY = 125, vp = [1024, 70];
    const room = (hearth: boolean) => {
      // back wall: planks, beams
      for (let x = 0; x < 2048; x += 22) { const l = 30 + random() * 12; c.fillStyle = `rgb(${l + 16},${l},${l * .6})`; c.fillRect(x, -200, 21, floorY + 200); }
      c.fillStyle = '#150d07'; c.fillRect(0, 6, 2048, 10); c.fillRect(0, 60, 2048, 5);
      // floor with boards running toward the vanishing point
      const fg = c.createLinearGradient(0, floorY, 0, 600); fg.addColorStop(0, '#2a1a0e'); fg.addColorStop(1, '#120b06'); c.fillStyle = fg; c.fillRect(0, floorY, 2048, 900);
      c.save(); c.beginPath(); c.rect(0, floorY, 2048, 900); c.clip(); c.strokeStyle = '#0c0704'; c.lineWidth = 1.5;
      for (let x = -3000; x < 5000; x += 140) { c.beginPath(); c.moveTo(vp[0], vp[1]); c.lineTo(x, 1024); c.stroke(); }
      c.restore();
      if (hearth) {
        c.fillStyle = '#3a332c'; c.fillRect(560, 28, 120, floorY - 28);
        for (let y = 28; y < floorY; y += 9) for (let x = 560 + (y / 9 % 2) * 7; x < 680; x += 15) { const l = 46 + random() * 18; c.fillStyle = `rgb(${l + 6},${l},${l - 6})`; c.fillRect(x, y, 14, 8); }
        c.fillStyle = '#1b0f08'; c.fillRect(550, 34, 140, 8);
        c.fillStyle = '#050302'; c.beginPath(); c.moveTo(585, floorY); c.lineTo(585, 78); c.quadraticCurveTo(620, 58, 655, 78); c.lineTo(655, floorY); c.fill();
        glow(620, 115, 46, 'rgba(255,120,30,A)', .95); glow(618, 110, 20, 'rgba(255,210,110,A)', .95); glow(620, 100, 150, 'rgba(255,110,30,A)', .3);
      }
      // bar with bottle shelves
      for (const sy of [48, 78]) {
        c.fillStyle = '#1e130b'; c.fillRect(860, sy, 330, 3);
        for (let x = 864; x < 1185; x += 6 + random() * 5) { const h = 9 + random() * 7; c.fillStyle = ['#2f5a34', '#7a4a1a', '#4d2e18', '#2d415a', '#8a5a1c', '#5e2228'][Math.floor(random() * 6)]; c.fillRect(x, sy - h, 4, h); c.fillRect(x + 1.2, sy - h - 4, 1.6, 4); }
      }
      c.fillStyle = '#2a190d'; c.fillRect(840, 92, 370, floorY - 92); c.fillStyle = '#4a2e18'; c.fillRect(834, 89, 382, 5);
      // window with moonlight
      c.fillStyle = '#120b06'; c.fillRect(1392, 24, 76, 62);
      c.fillStyle = '#3a4d68'; for (const [x, y] of [[1397, 29], [1432, 29], [1397, 57], [1432, 57]]) c.fillRect(x, y, 31, 25);
      glow(1430, 55, 110, 'rgba(110,140,190,A)', .22);
      // barrels against the wall
      for (const [x, y] of [[1590, 108], [1628, 110], [1609, 86], [380, 108]]) { c.fillStyle = '#4a2d16'; c.beginPath(); c.ellipse(x, y, 17, 20, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#1a120a'; c.lineWidth = 2; for (const dy of [-10, 10]) { c.beginPath(); c.ellipse(x, y + dy, 15, 4, 0, 0, Math.PI * 2); c.stroke(); } }
      // hanging lanterns
      for (const x of [300, 470, 760, 1030, 1290, 1540, 1780]) { const y = 22 + random() * 10; c.strokeStyle = '#0a0604'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, -100); c.lineTo(x, y); c.stroke(); c.fillStyle = '#1a120a'; c.fillRect(x - 4, y, 8, 10); glow(x, y + 5, 55, 'rgba(255,165,60,A)', .5); glow(x, y + 5, 8, 'rgba(255,225,150,A)', .95); }
      // tables with candles, bigger as they come closer
      for (let i = 0; i < 14; i++) {
        const d = random(), y = floorY + 12 + d * 300, s = .35 + d * 1.6, x = 120 + random() * 1800;
        c.fillStyle = '#1c1008'; c.fillRect(x - 6 * s, y, 3 * s, 22 * s); c.fillRect(x + 3 * s, y, 3 * s, 22 * s);
        c.fillStyle = '#3a2413'; c.beginPath(); c.ellipse(x, y, 30 * s, 8 * s, 0, 0, Math.PI * 2); c.fill();
        glow(x, y - 4 * s, 30 * s, 'rgba(255,170,70,A)', .7); glow(x, y - 4 * s, 4 * s, 'rgba(255,230,160,A)', .95);
      }
    };
    c.fillStyle = '#0a0705'; c.fillRect(0, 0, 4096, 1024);
    // the room is painted small (far away) and repeated along the card, with one hearth in the middle;
    // its floor line sits just above the table's far edge as seen from the default camera
    for (let k = -2; k <= 2; k++) { c.save(); c.translate(2048 + k * 922, 610); c.scale(.45, .45); c.translate(-620, -floorY); room(k === 0); c.restore(); }
    // distance: soften, haze, and fade every edge of the card into the dark
    c.filter = 'blur(2.5px)'; c.drawImage(c.canvas, 0, 0); c.filter = 'none';
    c.fillStyle = 'rgba(60,36,18,.18)'; c.fillRect(0, 0, 4096, 1024);
    const v = c.createLinearGradient(0, 0, 0, 1024); v.addColorStop(0, '#100c09'); v.addColorStop(.35, '#100c0900'); v.addColorStop(.75, '#100c0900'); v.addColorStop(1, '#100c09'); c.fillStyle = v; c.fillRect(0, 0, 4096, 1024);
    const h = c.createLinearGradient(0, 0, 4096, 0); h.addColorStop(0, '#100c09'); h.addColorStop(.15, '#100c0900'); h.addColorStop(.85, '#100c0900'); h.addColorStop(1, '#100c09'); c.fillStyle = h; c.fillRect(0, 0, 4096, 1024);
  }, 33);
}

function TavernBackdrop() {
  const tex = useMemo(() => tavernBackdropTexture(), []);
  const card = useRef<THREE.Mesh>(null);
  const material = useRef<THREE.MeshBasicMaterial>(null);
  useEffect(() => () => tex.dispose(), [tex]);
  useEffect(() => {
    const camera = new THREE.Vector3(0, 14.7, 6.5);
    card.current?.position.copy(camera).add(new THREE.Vector3(0, -Math.cos(BACKDROP.angle), -Math.sin(BACKDROP.angle)).multiplyScalar(BACKDROP.distance));
    card.current?.lookAt(camera);
  }, []);
  useFrame(({ clock }) => { const t = clock.elapsedTime; material.current?.color.setScalar(.85 + Math.sin(t * 7.3) * .03 + Math.sin(t * 12.1) * .02); });
  return <mesh ref={card}><planeGeometry args={[BACKDROP.width, BACKDROP.height]}/><meshBasicMaterial ref={material} map={tex} fog={false} toneMapped={false}/></mesh>;
}

function Candle({ position, scale = 1 }: { position: [number, number, number]; scale?: number }) {
  const [lit, setLit] = useState(true);
  const flame = useRef<THREE.Mesh>(null); const light = useRef<THREE.PointLight>(null);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useFrame(({ clock }) => { if (reduced) return; const t = clock.elapsedTime; const f = Math.sin(t * 6 + position[0]) * .05 + Math.sin(t * 11) * .025; if (flame.current) { flame.current.scale.y = .24 * (1 + f); flame.current.rotation.z = f; } if (light.current) light.current.intensity = lit ? 24 + f * 35 : 0; });
  return <group position={position} scale={scale} onClick={e => { e.stopPropagation(); setLit(v => !v); }}>
    <mesh castShadow receiveShadow position={[0, .08, 0]}><cylinderGeometry args={[.65, .51, .15, 40]}/><meshStandardMaterial color="#806132" metalness={.75} roughness={.35}/></mesh>
    <mesh castShadow position={[0, .25, 0]}><cylinderGeometry args={[.24, .37, .3, 32]}/><meshStandardMaterial color="#92713a" metalness={.75} roughness={.4}/></mesh>
    <mesh castShadow position={[0, .85, 0]}><cylinderGeometry args={[.31, .35, 1.1, 40]}/><meshStandardMaterial color="#e8cf95" roughness={.9}/></mesh>
    <mesh position={[0, 1.405, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[.08, .31, 32]}/><meshStandardMaterial color="#f4e0ac" roughness={.9}/></mesh>
    {[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[Math.sin(i * 1.2) * .3, 1.18 - (i % 2) * .16, Math.cos(i * 1.2) * .3]} scale={[.07, .23 + (i % 2) * .15, .07]}><sphereGeometry args={[1, 12, 12]}/><meshStandardMaterial color="#ecd9aa" roughness={.8}/></mesh>)}
    <mesh position={[0, 1.44, 0]}><cylinderGeometry args={[.018, .02, .14, 8]}/><meshStandardMaterial color="#21150a"/></mesh>
    <mesh visible={lit} ref={flame} position={[0, 1.64, 0]} scale={[.095, .24, .095]}><sphereGeometry args={[1, 16, 16]}/><meshBasicMaterial color="#fff0ae" toneMapped={false}/></mesh>
    <mesh visible={lit} position={[0, 1.59, 0]} scale={[.13, .26, .13]}><sphereGeometry args={[1, 16, 16]}/><meshBasicMaterial color="#ffb12a" transparent opacity={.25} depthWrite={false} toneMapped={false}/></mesh>
    <pointLight ref={light} position={[0, 1.8, 0]} color="#ffbf68" intensity={lit ? 24 : 0} distance={14} decay={2}/>
  </group>;
}

// A torn note with the about-me text, pinned to the table with a knife.
function noteTexture() {
  const canvas = document.createElement('canvas'); canvas.width = 1024; canvas.height = 740;
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 8;
  const draw = () => {
    const c = canvas.getContext('2d')!; const random = seeded(19);
    c.clearRect(0, 0, 1024, 740);
    c.beginPath(); c.moveTo(18, 30);
    for (let x = 18; x <= 1006; x += 22) c.lineTo(x, 22 + random() * 18);
    for (let y = 30; y <= 712; y += 22) c.lineTo(1000 + random() * 14, y);
    for (let x = 1006; x >= 18; x -= 22) c.lineTo(x, 704 + random() * 22);
    for (let y = 712; y >= 30; y -= 22) c.lineTo(14 + random() * 12, y);
    c.closePath();
    const g = c.createRadialGradient(512, 370, 120, 512, 370, 620); g.addColorStop(0, '#efdcb0'); g.addColorStop(1, '#c9a86d');
    c.fillStyle = g; c.fill();
    for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${random() > .5 ? '255,244,210' : '110,74,34'},${random() * .12})`; c.fillRect(30 + random() * 960, 40 + random() * 650, random() * 4, random() * 2); }
    c.fillStyle = '#2a1a0e'; c.beginPath(); c.ellipse(140, 92, 40, 7, -.3, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2b1a0e'; c.textBaseline = 'alphabetic';
    c.font = "500 104px Caveat, 'Bradley Hand', 'Segoe Print', cursive";
    career.note.forEach((line, i) => { const fit = Math.min(1, 840 / c.measureText(line).width); c.save(); c.translate(95 + (i % 2) * 14, 235 + i * 128); c.rotate(-.02 + (i % 3) * .012); c.scale(fit, fit); c.fillText(line, 0, 0); c.restore(); });
    texture.needsUpdate = true;
  };
  draw();
  document.fonts?.load("500 104px Caveat").then(draw).catch(() => {});
  return texture;
}

// Easter eggs for favourite games, hidden around the table as real 3D models (credits in the corner). No hints on purpose.
function canvasTexture(width: number, height: number, draw: (c: CanvasRenderingContext2D, random: () => number) => void, seed: number) {
  const canvas = document.createElement('canvas'); canvas.width = width; canvas.height = height;
  draw(canvas.getContext('2d')!, seeded(seed));
  const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}

/** Worn steel: brushed base, scratches, grime and rust specks. */
function wornMetal(base: string, seed: number, rust = true) {
  return canvasTexture(512, 512, (c, random) => {
    c.fillStyle = base; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4000; i++) { c.fillStyle = `rgba(${random() > .5 ? '255,255,255' : '0,0,0'},${random() * .06})`; c.fillRect(random() * 512, random() * 512, 1 + random() * 30, 1); }
    for (let i = 0; i < 90; i++) { const x = random() * 512, y = random() * 512, a = random() * Math.PI, l = 8 + random() * 40; c.strokeStyle = `rgba(${random() > .4 ? '230,230,230' : '20,20,20'},${.25 + random() * .35})`; c.lineWidth = .6 + random(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
    for (let i = 0; i < 40; i++) { const x = random() * 512, y = random() * 512, r = 6 + random() * 40; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(25,20,15,.35)'); g.addColorStop(1, 'rgba(25,20,15,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    if (rust) for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${110 + random() * 40},${55 + random() * 25},25,${.2 + random() * .4})`; c.beginPath(); c.arc(random() * 512, random() * 512, .5 + random() * 2.5, 0, Math.PI * 2); c.fill(); }
  }, seed);
}

/** Loads a GLB from /models, clones it and lets the caller restyle its meshes. */
function ModelProp({ url, restyle, ...props }: { url: string; restyle?: (mesh: THREE.Mesh) => void } & JSX.IntrinsicElements['group']) {
  const { scene } = useGLTF(url);
  const object = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse(child => { const mesh = child as THREE.Mesh; if (!mesh.isMesh) return; mesh.castShadow = true; mesh.receiveShadow = true; restyle?.(mesh); });
    return copy;
  }, [scene, restyle]);
  return <group {...props}><primitive object={object}/></group>;
}

type DragHandlers = { resetToken: number; footprintsRef: React.MutableRefObject<PropFootprint[]>; onDragChange: (dragging: boolean) => void; onHoverChange: (hovered: boolean) => void };

/** Lets a model be picked up and slid around the table, like the coins. */
function DraggableProp({ index, position, rotationY = 0, radius, resetToken, footprintsRef, onDragChange, onHoverChange, children }: DragHandlers & { index: number; position: [number, number]; rotationY?: number; radius: number; children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const target = useRef(new THREE.Vector3(position[0], 0, position[1]));
  const dragOffset = useRef(new THREE.Vector3());
  const dragging = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  useEffect(() => { if (resetToken > 0) target.current.set(position[0], 0, position[1]); }, [resetToken]);
  useEffect(() => {
    if (!hovered && !isDragging) return;
    document.body.style.cursor = isDragging ? 'grabbing' : 'grab';
    return () => { document.body.style.cursor = ''; };
  }, [hovered, isDragging]);
  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    g.position.x = THREE.MathUtils.damp(g.position.x, target.current.x, 14, dt);
    g.position.z = THREE.MathUtils.damp(g.position.z, target.current.z, 14, dt);
    const restY = getTableOrPaperY(g.position.x, g.position.z, radius);
    g.position.y = THREE.MathUtils.damp(g.position.y, restY + (dragging.current ? .35 : 0), 14, dt);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, dragging.current ? (target.current.z - g.position.z) * .4 : 0, 12, dt);
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, dragging.current ? -(target.current.x - g.position.x) * .4 : 0, 12, dt);
    footprintsRef.current[index] = { x: g.position.x, y: g.position.y, z: g.position.z, r: radius, object: g };
  });
  const moveTo = (e: ThreeEvent<PointerEvent>, start: boolean) => {
    DRAG_PLANE.constant = -(group.current?.position.y ?? 0);
    if (!e.ray.intersectPlane(DRAG_PLANE, HIT_POINT) || !group.current?.parent) return;
    group.current.parent.worldToLocal(HIT_POINT);
    if (start) dragOffset.current.set(target.current.x - HIT_POINT.x, 0, target.current.z - HIT_POINT.z);
    else {
      target.current.x = THREE.MathUtils.clamp(HIT_POINT.x + dragOffset.current.x, -9.5, 9.5);
      target.current.z = THREE.MathUtils.clamp(HIT_POINT.z + dragOffset.current.z, -5.5, 6.2);
    }
  };
  const stop = () => { if (!dragging.current) return; dragging.current = false; setIsDragging(false); onDragChange(false); };
  return (
    <group ref={group} position={[position[0], 0, position[1]]} rotation={[0, rotationY, 0]}
      onPointerOver={e => { e.stopPropagation(); setHovered(true); onHoverChange(true); }}
      onPointerOut={() => { setHovered(false); onHoverChange(false); }}
      onPointerDown={e => { e.stopPropagation(); (e.target as Element & { setPointerCapture?: (id: number) => void })?.setPointerCapture?.(e.pointerId); dragging.current = true; setIsDragging(true); onDragChange(true); moveTo(e, true); }}
      onPointerMove={e => { if (!dragging.current) return; e.stopPropagation(); moveTo(e, false); }}
      onPointerUp={e => { if (!dragging.current) return; e.stopPropagation(); (e.target as Element & { releasePointerCapture?: (id: number) => void })?.releasePointerCapture?.(e.pointerId); stop(); }}
      onPointerCancel={stop}>
      {children}
    </group>
  );
}

/** Skyrim: iron helmet. Steel and horn get worn textures. */
function HornedHelmet(drag: DragHandlers) {
  const restyle = useMemo(() => {
    const steel = new THREE.MeshStandardMaterial({ map: wornMetal('#b9bcbf', 7), metalness: .6, roughness: .42 });
    steel.roughnessMap = steel.map; steel.bumpMap = steel.map; steel.bumpScale = .003;
    const horn = new THREE.MeshStandardMaterial({ color: '#8a6a3c', roughness: .7 });
    return (mesh: THREE.Mesh) => { mesh.material = (mesh.material as THREE.Material).name === 'horn' ? horn : steel; };
  }, []);
  return <DraggableProp {...drag} index={40} position={[-7.15, -.65]} rotationY={.65} radius={.9}><ModelProp url="/models/helmet.glb" restyle={restyle} scale={.95}/></DraggableProp>;
}

/** The Witcher: wolf medallion (its own PBR textures), lying face up, its chain in a loose loop beside it. */
function WolfMedallion(drag: DragHandlers) {
  return <DraggableProp {...drag} index={41} position={[7.5, 1.7]} rotationY={-2.2} radius={.6}><ModelProp url="/models/medallion.glb" scale={1.6}/></DraggableProp>;
}

/** The Binding of Isaac: the Brimstone sigil, cast in blood-red enamel. */
function BrimstoneSigil(drag: DragHandlers) {
  const restyle = useMemo(() => {
    const enamel = new THREE.MeshPhysicalMaterial({ color: '#7a0d0b', roughness: .3, metalness: .1, clearcoat: .8, clearcoatRoughness: .15 });
    return (mesh: THREE.Mesh) => { mesh.material = enamel; };
  }, []);
  return <DraggableProp {...drag} index={43} position={[-6.95, 4.95]} rotationY={.35} radius={.6}><ModelProp url="/models/brimstone.glb" restyle={restyle} scale={.55}/></DraggableProp>;
}

/** Terraria: Eye of Cthulhu, peering up from beside the big candle. */
function EyeOfCthulhu(drag: DragHandlers) {
  return <DraggableProp {...drag} index={42} position={[4.3, -2.95]} rotationY={-.35} radius={.7}><ModelProp url="/models/eye.glb" position={[0, .02, 0]} rotation={[-.45, 0, 0]} scale={.85}/></DraggableProp>;
}

/** Dishonored: the Outsider's mark, inlaid in charred iron at the bottom of the mug. */
function OutsiderMarkInlay() {
  const restyle = useMemo(() => {
    const iron = new THREE.MeshStandardMaterial({ color: '#1b120c', metalness: .6, roughness: .55, emissive: '#3a1204', emissiveIntensity: .35 });
    return (mesh: THREE.Mesh) => { mesh.material = iron; };
  }, []);
  return <ModelProp url="/models/mark.glb" restyle={restyle} position={[0, .19, .43]} rotation={[-Math.PI / 2, 0, 0]} scale={.95}/>;
}

/** Real scanned hand for the barkeep, palm up. */
function HandModel() {
  const restyle = useMemo(() => {
    const skin = new THREE.MeshPhysicalMaterial({ color: '#c8977a', roughness: .55, sheen: .5, sheenColor: new THREE.Color('#ffb59a'), sheenRoughness: .6 });
    return (mesh: THREE.Mesh) => { mesh.material = skin; };
  }, []);
  return <group position={[-.15, -.12, 0]} rotation={[0, Math.PI / 2, 0]} scale={1.9}><group rotation={[0, 0, Math.PI]} position={[0, .26, 0]}><ModelProp url="/models/hand.glb" restyle={restyle}/></group></group>;
}

// World-space centre of the note (the scene group is turned by -0.04 rad).
const NOTE_FOCUS = new THREE.Vector3(5.58, 0, 4.38);

function PinnedNote({ onOpen }: { onOpen: () => void }) {
  const texture = useMemo(noteTexture, []);
  useEffect(() => () => texture.dispose(), [texture]);
  return <group position={[5.75, 0, 4.15]} rotation={[0, .16, 0]} onClick={e => { e.stopPropagation(); onOpen(); }} onPointerOver={() => { document.body.style.cursor = 'pointer'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, .012, 0]} receiveShadow><planeGeometry args={[2.6, 1.88]}/><meshStandardMaterial map={texture} transparent alphaTest={.5} roughness={.95} side={THREE.DoubleSide}/></mesh>
    <group position={[-.95, 0, -.72]} rotation={[-.6, 0, .5]}>
      <mesh castShadow position={[0, .32, 0]}><boxGeometry args={[.2, .64, .025]}/><meshStandardMaterial color="#b9bcc0" metalness={.9} roughness={.28}/></mesh>
      <mesh castShadow position={[0, .68, 0]}><boxGeometry args={[.46, .07, .1]}/><meshStandardMaterial color="#806132" metalness={.75} roughness={.35}/></mesh>
      <mesh castShadow position={[0, 1.07, 0]}><cylinderGeometry args={[.07, .08, .72, 16]}/><meshStandardMaterial color="#3a2414" roughness={.7}/></mesh>
      {[.86, 1.07, 1.28].map(y => <mesh key={y} position={[0, y, 0]}><torusGeometry args={[.078, .012, 8, 20]} /><meshStandardMaterial color="#806132" metalness={.75} roughness={.35}/></mesh>)}
      <mesh castShadow position={[0, 1.47, 0]}><sphereGeometry args={[.1, 16, 16]}/><meshStandardMaterial color="#806132" metalness={.75} roughness={.35}/></mesh>
    </group>
  </group>;
}

const BeerContext = createContext({ empty: false, pay: () => {} });
function BeerCameraEffect({ token }: { token: number }) {
  const start = useRef<number | null>(null);
  const effect = useRef(0);
  useEffect(() => { start.current = null; effect.current = Math.floor(Math.random() * 3); }, [token]);
  useFrame(({camera, clock}) => {
    if (!token || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (start.current === null) start.current = clock.elapsedTime;
    const t = clock.elapsedTime - start.current;
    const strength = t < 4 ? Math.sin(t / 4 * Math.PI) : 0;
    if (effect.current !== 1) camera.rotation.z += Math.sin(t * (effect.current === 2 ? 4 : 2)) * .025 * strength;
    if (camera instanceof THREE.PerspectiveCamera) { camera.fov = 44 + (effect.current === 0 ? 0 : Math.sin(t * 3) * 2 * strength); camera.updateProjectionMatrix(); }
  });
  return null;
}
function RefillHand() {
  const hand = useRef<THREE.Group>(null);
  const arrival = useRef(0);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useFrame(({ clock }, dt) => {
    arrival.current = Math.min(1, arrival.current + dt / 1.1);
    const x = arrival.current - 1; const progress = reduced ? 1 : 1 + 2.2 * x * x * x + 1.2 * x * x;
    if (!hand.current) return;
    const t = clock.elapsedTime;
    hand.current.position.x = 5.7 + (1 - progress) * 9;
    hand.current.position.y = .38 + (reduced ? 0 : Math.sin(t * 1.6) * .025);
    hand.current.rotation.z = reduced ? 0 : Math.sin(t * 1.1) * .03;
    hand.current.rotation.x = reduced ? 0 : Math.sin(t * .8) * .02;
  });
  const skinTex = useMemo(() => canvasTexture(256, 256, (c, random) => {
    c.fillStyle = '#c99a78'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(${random() > .5 ? '150,85,65' : '235,200,175'},${random() * .12})`; c.beginPath(); c.arc(random() * 256, random() * 256, random() * 1.6, 0, Math.PI * 2); c.fill(); }
    for (let i = 0; i < 12; i++) { const x = random() * 256, y = random() * 256, r = 20 + random() * 40; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(200,110,95,.18)'); g.addColorStop(1, 'rgba(200,110,95,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  }, 41), []);
  const cloth = useMemo(() => canvasTexture(256, 256, (c, random) => {
    c.fillStyle = '#4a4436'; c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 256; i += 3) { c.fillStyle = `rgba(0,0,0,${.12 + random() * .1})`; c.fillRect(0, i, 256, 1); c.fillStyle = `rgba(255,240,200,${.04 + random() * .04})`; c.fillRect(i, 0, 1, 256); }
  }, 43), []);
  useEffect(() => () => { skinTex.dispose(); cloth.dispose(); }, [skinTex, cloth]);
  const skin = '#ffffff';
  return <group ref={hand} position={[14.7, .38, .3]}>
    <mesh position={[2.3,-.04,0]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.36,.48,3.8,32]}/><meshStandardMaterial map={cloth} bumpMap={cloth} bumpScale={.01} roughness={.95}/></mesh>
    <mesh position={[.85,-.025,0]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.29,.36,.9,32]}/><meshStandardMaterial map={skinTex} color={skin} roughness={.8}/></mesh>
    <mesh position={[1.1,-.02,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.37,.37,.22,32]}/><meshStandardMaterial map={cloth} color="#b9a27c" roughness={.9}/></mesh>
    <mesh position={[1.22,-.02,0]} rotation={[0,Math.PI/2,0]} castShadow><torusGeometry args={[.39,.05,10,32]}/><meshStandardMaterial map={cloth} color="#b9a27c" roughness={.9}/></mesh>
    <HandModel/>
    <Html position={[0,1.1,0]} center style={{pointerEvents:'none',whiteSpace:'nowrap',color:'#2b1a0e',background:'#e9d3a3',padding:'6px 12px',border:'1px solid #6e5232',font:"500 20px Caveat, 'Bradley Hand', cursive",transform:'rotate(-3deg)',boxShadow:'0 4px 10px #0008'}}>Toss a coin into my palm to refill</Html>
  </group>;
}

const SIP_TIME = 2.6;
function Mug({ sips, drink, footprintsRef }: { sips: number; drink: () => void; footprintsRef: React.MutableRefObject<PropFootprint[]> }) {
  const mug = useRef<THREE.Group>(null);
  const sipUntil = useRef(0);
  const sipStart = useRef(-10);
  const cameraTarget = useMemo(() => new THREE.Vector3(), []);
  const cameraForward = useMemo(() => new THREE.Vector3(), []);
  const home = useMemo(() => new THREE.Vector3(6.4, 0, -1.75), []);
  const level = useRef(0); const beer = useRef<THREE.Group>(null); const foam = useRef<THREE.Group>(null);
  useFrame(({ clock, camera }, delta) => {
    if (!mug.current) return;
    sipUntil.current = clock.elapsedTime;
    const elapsed = clock.elapsedTime - sipStart.current;
    const ease = (a: number, b: number) => THREE.MathUtils.smoothstep(elapsed, a, b);
    const sipping = elapsed >= 0 && elapsed < SIP_TIME;
    const progress = sipping ? ease(0, .8) * (1 - ease(2, SIP_TIME)) : 0;
    const tilt = sipping ? ease(.55, 1.15) * (1 - ease(1.75, 2.25)) : 0;
    const gulp = tilt > .9 ? Math.sin((elapsed - 1.15) * 16) * .025 : 0;
    level.current = THREE.MathUtils.damp(level.current, sips >= 5 ? 1.32 : sips * .22, tilt > .5 ? 3 : 1.5, delta);
    if (beer.current) { beer.current.position.y = -level.current; beer.current.visible = level.current < 1.28; }
    if (foam.current) foam.current.scale.y = Math.max(.3, 1 - level.current * .45);
    camera.getWorldDirection(cameraForward);
    cameraTarget.copy(camera.position).addScaledVector(cameraForward, 4.5);
    cameraTarget.add(new THREE.Vector3(0, -.9, 0).applyQuaternion(camera.quaternion));
    mug.current.parent?.worldToLocal(cameraTarget);
    mug.current.position.lerpVectors(home, cameraTarget, progress);
    mug.current.rotation.x = .85 * tilt + gulp;
    mug.current.rotation.z = -.18 * progress;
    mug.current.updateMatrixWorld(true);
    [[0,.3,0,.85],[0,.85,0,.9],[0,1.5,0,1],[1,.8,0,.55]].forEach(([x,y,z,r],i) => {
      const center = new THREE.Vector3(x,y,z).applyMatrix4(mug.current!.matrixWorld);
      mug.current!.parent?.worldToLocal(center);
      footprintsRef.current[11+i] = { x:center.x, y:center.y, z:center.z, r };
    });
  });
  const wood = useMemo(() => surfaceTexture('wood'), []);
  const foamPuffs = useMemo(() => {
    const r = seeded(99);
    return Array.from({ length: 26 }, (_, i) => {
      const ring = i < 10 ? 0.48 : i < 20 ? 0.28 : 0.08;
      const angle = (i * 2.39996) + r() * 0.25;
      const dist = ring * (0.82 + r() * 0.28);
      return {
        pos: [Math.cos(angle) * dist, 1.48 + (1 - ring) * 0.14 + r() * 0.05, Math.sin(angle) * dist] as [number, number, number],
        scale: [0.17 + r() * 0.09, 0.12 + r() * 0.07, 0.17 + r() * 0.09] as [number, number, number],
        tint: i % 3 === 0 ? '#fffdf7' : i % 2 === 0 ? '#f9edd2' : '#f2dfb8',
      };
    });
  }, []);
  useEffect(() => () => wood.dispose(), [wood]);

  return (
    <group ref={mug} position={[6.4, 0, -1.75]} rotation={[0, -0.45, 0]} scale={1.38} onClick={e => { e.stopPropagation(); if (sips >= 5 || sipUntil.current - sipStart.current < SIP_TIME) return; sipStart.current = sipUntil.current; drink(); }} >
      {/* Solid wooden tankard base */}
      <mesh castShadow receiveShadow position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.72, 0.78, 0.18, 28]} />
        <meshStandardMaterial map={wood} color="#8a5a32" roughness={0.78} />
      </mesh>

      {/* The Outsider's mark, branded into the inside bottom; seen once the beer is gone */}
      <OutsiderMarkInlay />

      {/* Thick oak stave outer body */}
      <mesh castShadow receiveShadow position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.74, 0.68, 1.48, 24, 1, true]} />
        <meshStandardMaterial map={wood} color="#b58046" roughness={0.68} bumpMap={wood} bumpScale={0.03} side={THREE.DoubleSide} />
      </mesh>

      {/* Inner wooden wall (stops below the beer surface so nothing clips inside) */}
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.63, 0.59, 1.46, 24, 1, true]} />
        <meshStandardMaterial map={wood} color="#5e3c1e" roughness={0.85} side={THREE.BackSide} />
      </mesh>

      {/* Thick bevelled wooden rim at the top */}
      <mesh castShadow position={[0, 1.54, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.685, 0.06, 16, 36]} />
        <meshStandardMaterial map={wood} color="#a4723c" roughness={0.6} />
      </mesh>

      {/* Wrought-iron barrel hoops + brass rivets */}
      {[0.24, 0.82, 1.36].map((y, idx) => {
        const radius = 0.695 + idx * 0.022;
        return (
          <group key={y} position={[0, y, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[radius + 0.015, radius + 0.01, 0.11, 32, 1, true]} />
              <meshStandardMaterial color="#2b2621" metalness={0.78} roughness={0.38} side={THREE.DoubleSide} />
            </mesh>
            {Array.from({ length: 8 }, (_, rIdx) => {
              const a = (rIdx / 8) * Math.PI * 2;
              return (
                <mesh key={rIdx} position={[Math.cos(a) * (radius + 0.02), 0, Math.sin(a) * (radius + 0.02)]}>
                  <sphereGeometry args={[0.024, 8, 8]} />
                  <meshStandardMaterial color="#cfa34e" metalness={0.85} roughness={0.28} />
                </mesh>
              );
            })}
          </group>
        );
      })}

      <group ref={beer}>
      {/* Golden-amber beer liquid surface near the brim */}
      <mesh position={[0, 1.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.64, 36]} />
        <meshStandardMaterial color="#d98218" roughness={0.14} metalness={0.08} />
      </mesh>

      <group ref={foam} position={[0, 1.46, 0]}><group position={[0, -1.46, 0]}>
      {/* Creamy frothy beer foam base layer */}
      <mesh castShadow position={[0, 1.49, 0]} scale={[1, 0.22, 1]}>
        <sphereGeometry args={[0.65, 28, 16]} />
        <meshStandardMaterial color="#f8ecd1" roughness={0.88} />
      </mesh>

      {/* Billowing 3D frothy beer foam head puffs */}
      {foamPuffs.map((p, i) => (
        <mesh key={i} castShadow position={p.pos} scale={p.scale}>
          <sphereGeometry args={[1, 14, 14]} />
          <meshStandardMaterial color={p.tint} roughness={0.9} />
        </mesh>
      ))}

      {/* Foam drips spilling over the front-left rim of the tankard */}
      <mesh position={[-0.58, 1.42, 0.42]} scale={[0.085, 0.22, 0.085]}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshStandardMaterial color="#fbf1da" roughness={0.88} />
      </mesh>
      <mesh position={[-0.64, 1.28, 0.36]} scale={[0.06, 0.16, 0.06]}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshStandardMaterial color="#f7e8c8" roughness={0.9} />
      </mesh>

      </group></group>
      </group>
      {/* Exterior D-shaped handle mounted strictly to the outer wall (never inside the cup) */}
      <group position={[0.71, 0.82, 0]}>
        {/* Upper and lower iron handle brackets attached to the outer wall */}
        <mesh castShadow position={[0.08, 0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.085, 0.2, 16]} />
          <meshStandardMaterial color="#2b2621" metalness={0.75} roughness={0.4} />
        </mesh>
        <mesh castShadow position={[0.08, -0.42, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.075, 0.085, 0.2, 16]} />
          <meshStandardMaterial color="#2b2621" metalness={0.75} roughness={0.4} />
        </mesh>
        {/* Outer half-torus wooden/iron handle arch (Math.PI arc curving strictly outward toward +X) */}
        <mesh castShadow position={[0.06, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <torusGeometry args={[0.42, 0.095, 16, 32, Math.PI]} />
          <meshStandardMaterial map={wood} color="#6b4423" roughness={0.58} />
        </mesh>
      </group>
    </group>
  );
}

const DRAG_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const HIT_POINT = new THREE.Vector3();
const TEMP_CAM = new THREE.Vector3();

/**
 * Returns the exact top surface Y of either the curved 3D parchment sheet
 * (when within [-4.58..4.58, -4.1..4.1]) or the wooden tavern table (y = 0).
 * Samples across the object's footprint radius so coins/dice never clip into curled edges.
 */
function getTableOrPaperY(x: number, z: number, radius = 0.32): number {
  const clampedX = THREE.MathUtils.clamp(x, -3.6, 3.6);
  const clampedZ = THREE.MathUtils.clamp(z, -5.1, 5.1);
  if (Math.abs(x - clampedX) <= radius && Math.abs(z - clampedZ) <= radius) {
    const sample = (sx: number, sz: number) => {
      const px = THREE.MathUtils.clamp(sx, -3.6, 3.6);
      const py = THREE.MathUtils.clamp(-sz, -5.1, 5.1);
      const edgeX = Math.pow(Math.abs(px) / 3.6, 12);
      const edgeY = Math.pow(Math.abs(py) / 5.1, 14);
      return (
        0.095 +
        edgeX * (0.12 + 0.13 * Math.sin(py * 2)) +
        edgeY * (0.13 + 0.11 * Math.cos(px * 1.5))
      );
    };
    return Math.max(
      sample(x, z),
      sample(x - radius * 0.75, z),
      sample(x + radius * 0.75, z),
      sample(x, z - radius * 0.75),
      sample(x, z + radius * 0.75),
    );
  }
  return 0;
}

interface PropFootprint {
  x: number;
  y: number;
  z: number;
  r: number;
  /** When set, the mask follows this object's real outline instead of a circle. */
  object?: THREE.Object3D;
}

const TEMP_POINT = new THREE.Vector3();
const TEMP_MATRIX = new THREE.Matrix4();
type OutlineSample = { points: Float32Array; dots: boolean };
const outlineSamples = new WeakMap<THREE.Object3D, OutlineSample[]>();

/** Up to 400 vertices per mesh, in the object's own space. Chains are kept as dots so the inside of the loop stays readable. */
function outlineSamplesFor(object: THREE.Object3D): OutlineSample[] {
  const cached = outlineSamples.get(object);
  if (cached) return cached;
  object.updateWorldMatrix(true, true);
  const toObject = TEMP_MATRIX.copy(object.matrixWorld).invert();
  const samples: OutlineSample[] = [];
  object.traverse(child => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const position = mesh.geometry.attributes.position;
    const step = Math.max(1, Math.floor(position.count / 400));
    const points = new Float32Array(Math.ceil(position.count / step) * 3);
    const toLocal = new THREE.Matrix4().multiplyMatrices(toObject, mesh.matrixWorld);
    for (let i = 0, j = 0; i < position.count; i += step, j += 3) {
      TEMP_POINT.fromBufferAttribute(position, i).applyMatrix4(toLocal).toArray(points, j);
    }
    samples.push({ points, dots: /chain/i.test(mesh.name) });
  });
  if (samples.length) outlineSamples.set(object, samples);
  return samples;
}

/** Convex hull (monotone chain) of 2D points. */
function hull(points: [number, number][]) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [], upper: [number, number][] = [];
  for (const p of points) { while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop(); lower.push(p); }
  for (let i = points.length - 1; i >= 0; i--) { const p = points[i]; while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop(); upper.push(p); }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

function SheetOcclusionMask({
  footprintsRef,
  sceneGroupRef,
}: {
  footprintsRef: React.MutableRefObject<PropFootprint[]>;
  sceneGroupRef: React.RefObject<THREE.Group>;
}) {
  const lastMask = useRef('');
  useFrame(({ camera }) => {
    const sheetEl = document.querySelector('.physical-sheet') as HTMLElement | null;
    if (!sheetEl || !sceneGroupRef.current) return;

    TEMP_CAM.copy(camera.position);
    sceneGroupRef.current.worldToLocal(TEMP_CAM);

    // Project a point from the camera onto the Html plane (y = 0.13): 700x990 px centred at (0, 0), 100 px per unit
    const project = (x: number, y: number, z: number): [number, number] => {
      const denom = y - TEMP_CAM.y;
      const t = Math.abs(denom) > 0.001 ? (0.13 - TEMP_CAM.y) / denom : 1;
      return [Math.round((350 + (TEMP_CAM.x + (x - TEMP_CAM.x) * t) * 100) * 10) / 10, Math.round((495 + (TEMP_CAM.z + (z - TEMP_CAM.z) * t) * 100) * 10) / 10];
    };
    const holes: string[] = [];
    const list = footprintsRef.current;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p) continue;
      const [cx, cy] = project(p.x, p.y, p.z);
      // skip props nowhere near the sheet
      if (cx < -150 || cx > 850 || cy < -150 || cy > 1140) continue;
      if (!p.object) {
        holes.push(`<circle cx="${cx}" cy="${cy}" r="${Math.round(p.r * 100 * 10) / 10}"/>`);
        continue;
      }
      const toScene = TEMP_MATRIX.copy(sceneGroupRef.current.matrixWorld).invert().multiply(p.object.matrixWorld);
      for (const sample of outlineSamplesFor(p.object)) {
        const pts: [number, number][] = [];
        for (let j = 0; j < sample.points.length; j += 3) {
          TEMP_POINT.fromArray(sample.points, j).applyMatrix4(toScene);
          pts.push(project(TEMP_POINT.x, TEMP_POINT.y, TEMP_POINT.z));
        }
        if (sample.dots) holes.push(...pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`));
        else if (pts.length > 2) holes.push(`<polygon points="${hull(pts).join(' ')}"/>`);
      }
    }

    const nextMask = holes.length ? `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="700" height="990"><mask id="m"><rect width="700" height="990" fill="white"/><g fill="black">${holes.join('')}</g></mask><rect width="700" height="990" mask="url(#m)"/></svg>`)}")` : '';
    if (nextMask !== lastMask.current) {
      lastMask.current = nextMask;
      sheetEl.style.webkitMaskImage = nextMask;
      sheetEl.style.maskImage = nextMask;
      sheetEl.style.webkitMaskSize = nextMask ? '700px 990px' : '';
      sheetEl.style.maskSize = nextMask ? '700px 990px' : '';
    }
  });
  return null;
}

function DraggableCoin({
  index,
  color = '#b48a37',
  initialPosition,
  initialRotationY,
  resetToken,
  footprintsRef,
  onDragChange,
  onHoverChange,
}: {
  index: number;
  color?: string;
  initialPosition: [number, number, number];
  initialRotationY: number;
  resetToken: number;
  footprintsRef: React.MutableRefObject<PropFootprint[]>;
  onDragChange: (dragging: boolean) => void;
  onHoverChange: (hovered: boolean) => void;
}) {
  const metal = useMemo(() => new THREE.Color(color), [color]);
  const rim = useMemo(() => metal.clone().lerp(new THREE.Color('#ffffff'), .22), [metal]);
  const highlight = useMemo(() => metal.clone().lerp(new THREE.Color('#ffffff'), .12), [metal]);
  const beer = useContext(BeerContext);
  const [paid, setPaid] = useState(false);
  const group = useRef<THREE.Group>(null);
  const target = useRef(new THREE.Vector3(...initialPosition));
  const dragOffset = useRef(new THREE.Vector3());
  const dragging = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (resetToken > 0) {
      target.current.set(...initialPosition);
    }
  }, [resetToken, initialPosition]);

  useEffect(() => {
    document.body.style.cursor = isDragging ? 'grabbing' : hovered ? 'grab' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered, isDragging]);

  useFrame((_, dt) => {
    if (!group.current) return;
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, target.current.x, 18, dt);
    group.current.position.z = THREE.MathUtils.damp(group.current.position.z, target.current.z, 18, dt);

    const surfaceY = getTableOrPaperY(group.current.position.x, group.current.position.z, 0.34);
    const restY = Math.max(initialPosition[1], surfaceY + 0.042);
    const liftY = restY + (dragging.current ? 0.28 : 0);
    group.current.position.y = THREE.MathUtils.damp(group.current.position.y, liftY, 16, dt);

    const tiltX = dragging.current ? (target.current.z - group.current.position.z) * 0.6 : 0;
    const tiltZ = dragging.current ? -(target.current.x - group.current.position.x) * 0.6 : 0;
    group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, tiltX, 14, dt);
    group.current.rotation.z = THREE.MathUtils.damp(group.current.rotation.z, tiltZ, 14, dt);

    footprintsRef.current[index] = {
      x: group.current.position.x,
      y: group.current.position.y,
      z: group.current.position.z,
      r: 0.33,
      object: group.current,
    };
  });

  return (
    <group
      visible={!paid}
      ref={group}
      position={initialPosition}
      rotation={[0, initialRotationY, 0]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        onHoverChange(true);
      }}
      onPointerOut={() => {
        setHovered(false);
        onHoverChange(false);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.target as Element & { setPointerCapture?: (id: number) => void })?.setPointerCapture?.(e.pointerId);
        dragging.current = true;
        setIsDragging(true);
        onDragChange(true);
        DRAG_PLANE.constant = -(group.current?.position.y ?? initialPosition[1]);
        if (e.ray.intersectPlane(DRAG_PLANE, HIT_POINT) && group.current?.parent) {
          group.current.parent.worldToLocal(HIT_POINT);
          dragOffset.current.set(target.current.x - HIT_POINT.x, 0, target.current.z - HIT_POINT.z);
        }
      }}
      onPointerMove={(e) => {
        if (!dragging.current) return;
        e.stopPropagation();
        DRAG_PLANE.constant = -(group.current?.position.y ?? initialPosition[1]);
        if (e.ray.intersectPlane(DRAG_PLANE, HIT_POINT) && group.current?.parent) {
          group.current.parent.worldToLocal(HIT_POINT);
          target.current.x = THREE.MathUtils.clamp(HIT_POINT.x + dragOffset.current.x, -9.5, 9.5);
          target.current.z = THREE.MathUtils.clamp(HIT_POINT.z + dragOffset.current.z, -5.5, 6.2);
        }
      }}
      onPointerUp={(e) => {
        if (!dragging.current) return;
        e.stopPropagation();
        (e.target as Element & { releasePointerCapture?: (id: number) => void })?.releasePointerCapture?.(e.pointerId);
        dragging.current = false;
        setIsDragging(false);
        onDragChange(false);
        if (beer.empty && Math.hypot(target.current.x - 5.7, target.current.z - .3) < 1.25) { setPaid(true); beer.pay(); }
      }}
      onPointerCancel={() => {
        if (!dragging.current) return;
        dragging.current = false;
        setIsDragging(false);
        onDragChange(false);
      }}
    >
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[0.31, 0.31, 0.065, 36]} />
        <meshStandardMaterial color={hovered || isDragging ? highlight : metal} metalness={0.65} roughness={0.38} emissive={metal} emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.25, 0.018, 8, 32]} />
        <meshStandardMaterial color={rim} metalness={0.65} roughness={0.35} emissive={rim} emissiveIntensity={0.12} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.12, 5]} />
        <meshStandardMaterial color={rim} metalness={0.65} roughness={0.4} emissive={rim} emissiveIntensity={0.12} />
      </mesh>
    </group>
  );
}

function CoinsAndQuill({
  resetToken,
  footprintsRef,
  onDragChange,
  onHoverChange,
  onPickQuill,
  quillHeld,
}: {
  onPickQuill: () => void;
  quillHeld: boolean;
  resetToken: number;
  footprintsRef: React.MutableRefObject<PropFootprint[]>;
  onDragChange: (dragging: boolean) => void;
  onHoverChange: (hovered: boolean) => void;
}) {
  const feather = useMemo(() => { const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(-.5, .4, -.65, 1.5, 0, 2.6); shape.bezierCurveTo(.5, 1.7, .55, .8, 0, 0); return new THREE.ShapeGeometry(shape); }, []);
  const coins = useMemo(
    () =>
      [0, 1, 2, 3, 4, 5, 6].map((i) => ({
        pos: [
          5.65 + Math.sin(i * 4) * 0.6,
          0.045 + (i % 3) * 0.03,
          1.85 + Math.cos(i * 3) * 0.65,
        ] as [number, number, number],
        rotY: i,
        // same bronze / silver / gold as the coins the sheet's buttons spawn
        color: ['#e6b528', '#d5e4f5', '#a85529'][i % 3],
      })),
    [],
  );
  useEffect(() => () => feather.dispose(), [feather]);
  return <>
    {coins.map((c, i) => (
      <DraggableCoin
        key={i}
        index={i}
        color={c.color}
        initialPosition={c.pos}
        initialRotationY={c.rotY}
        resetToken={resetToken}
        footprintsRef={footprintsRef}
        onDragChange={onDragChange}
        onHoverChange={onHoverChange}
      />
    ))}
    <group position={[-5.5, 0, -2.1]} onClick={e => { e.stopPropagation(); onPickQuill(); }}>
      <mesh castShadow position={[0, .3, 0]}><cylinderGeometry args={[.31, .46, .6, 8]}/><meshStandardMaterial color="#17231f" roughness={.25} metalness={.3}/></mesh>
      <mesh position={[0, .64, 0]}><cylinderGeometry args={[.23, .23, .12, 24]}/><meshStandardMaterial color="#977b42" metalness={.8} roughness={.4}/></mesh>
      <group visible={!quillHeld} position={[0, .65, 0]} rotation={[.15, 0, .5]}>
        <mesh position={[0, .9, 0]}><cylinderGeometry args={[.012, .028, 2.4, 8]}/><meshStandardMaterial color="#cfb989" roughness={.9}/></mesh>
        <mesh geometry={feather} position={[0, .3, 0]}><meshStandardMaterial color="#c7bea4" side={THREE.DoubleSide} roughness={1}/></mesh>
        {Array.from({ length: 17 }, (_, i) => <mesh key={i} position={[0, .5 + i * .12, .012]} rotation={[0, 0, -.55]}><boxGeometry args={[.64 * Math.sin((i + 2) / 20 * Math.PI), .008, .009]}/><meshStandardMaterial color="#968b6f" roughness={1}/></mesh>)}
      </group>
    </group>
  </>;
}

function NumberedDie({
  footprintIndex,
  position,
  sides,
  color,
  resetToken,
  footprintsRef,
  onDragChange,
  onHoverChange,
}: {
  footprintIndex: number;
  position: [number, number, number];
  sides: 8 | 12 | 20;
  color: string;
  resetToken: number;
  footprintsRef: React.MutableRefObject<PropFootprint[]>;
  onDragChange: (dragging: boolean) => void;
  onHoverChange: (hovered: boolean) => void;
}) {
  const [rolling, setRolling] = useState(false);
  const [result, setResult] = useState<number | null>(null);
  const rollTimer = useRef<number>();
  const busy = useRef(false);
  useEffect(() => () => window.clearTimeout(rollTimer.current), []);
  const onRoll = () => {
    if (busy.current) return;
    busy.current = true;
    setRolling(true);
    rollTimer.current = window.setTimeout(() => {
      setResult(Math.floor(Math.random() * sides) + 1);
      setRolling(false);
      busy.current = false;
    }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650);
  };
  const group = useRef<THREE.Group>(null);
  const spin = useRef(0);
  const target = useRef(new THREE.Vector3(...position));
  const dragStart = useRef(new THREE.Vector3());
  const dragOffset = useRef(new THREE.Vector3());
  const dragging = useRef(false);
  const movedFar = useRef(false);
  const [hover, setHover] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (resetToken > 0) {
      target.current.set(...position);
    }
  }, [resetToken, position]);

  useEffect(() => {
    document.body.style.cursor = isDragging ? 'grabbing' : hover ? 'grab' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hover, isDragging]);

  const geometry = useMemo(() => {
    const source =
      sides === 20
        ? new THREE.IcosahedronGeometry(0.5)
        : sides === 12
          ? new THREE.DodecahedronGeometry(0.46)
          : new THREE.OctahedronGeometry(0.42);
    return source.index ? source.toNonIndexed() : source;
  }, [sides]);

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

  const dieRadius = sides === 20 ? 0.5 : sides === 12 ? 0.46 : 0.4;

  useFrame((_, dt) => {
    if (!group.current) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prevX = group.current.position.x;
    const prevZ = group.current.position.z;
    group.current.position.x = THREE.MathUtils.damp(group.current.position.x, target.current.x, 18, dt);
    group.current.position.z = THREE.MathUtils.damp(group.current.position.z, target.current.z, 18, dt);

    const surfaceY = getTableOrPaperY(group.current.position.x, group.current.position.z, dieRadius);
    const restY = surfaceY + dieRadius * 0.88;

    if (rolling && !reduced) {
      spin.current += dt * 12;
      group.current.rotation.set(spin.current, spin.current * 0.7, spin.current * 0.4);
      group.current.position.y = restY + Math.abs(Math.sin(spin.current)) * 0.5;
    } else if (dragging.current) {
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, restY + 0.38, 16, dt);
      if (!reduced) {
        const vx = group.current.position.x - prevX;
        const vz = group.current.position.z - prevZ;
        group.current.rotation.z -= vx * 2.2;
        group.current.rotation.x += vz * 2.2;
      }
    } else {
      group.current.position.y = THREE.MathUtils.damp(group.current.position.y, restY, 14, dt);
    }

    footprintsRef.current[footprintIndex] = {
      x: group.current.position.x,
      y: group.current.position.y,
      z: group.current.position.z,
      r: dieRadius * 0.96,
      object: group.current,
    };
  });

  useEffect(() => { if (!rolling && result && group.current) { const face = faces.find(f => f.n === Math.min(result, sides)); if (face) { const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(face.quaternion); group.current.quaternion.setFromUnitVectors(normal, new THREE.Vector3(0, 1, 0)); } } }, [result, rolling, faces, sides]);

  const planeSize = sides === 20 ? 0.25 : sides === 12 ? 0.28 : 0.26;

  return (
    <group
      ref={group}
      position={position}
      rotation={[0.2, 0.4, 0.15]}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        onHoverChange(true);
      }}
      onPointerOut={() => {
        setHover(false);
        onHoverChange(false);
      }}
      onPointerDown={(e) => {
        e.stopPropagation();
        (e.target as Element & { setPointerCapture?: (id: number) => void })?.setPointerCapture?.(e.pointerId);
        dragging.current = true;
        movedFar.current = false;
        setIsDragging(true);
        onDragChange(true);
        dragStart.current.copy(target.current);
        DRAG_PLANE.constant = -(group.current?.position.y ?? position[1]);
        if (e.ray.intersectPlane(DRAG_PLANE, HIT_POINT) && group.current?.parent) {
          group.current.parent.worldToLocal(HIT_POINT);
          dragOffset.current.set(target.current.x - HIT_POINT.x, 0, target.current.z - HIT_POINT.z);
        }
      }}
      onPointerMove={(e) => {
        if (!dragging.current) return;
        e.stopPropagation();
        DRAG_PLANE.constant = -(group.current?.position.y ?? position[1]);
        if (e.ray.intersectPlane(DRAG_PLANE, HIT_POINT) && group.current?.parent) {
          group.current.parent.worldToLocal(HIT_POINT);
          target.current.x = THREE.MathUtils.clamp(HIT_POINT.x + dragOffset.current.x, -9.5, 9.5);
          target.current.z = THREE.MathUtils.clamp(HIT_POINT.z + dragOffset.current.z, -5.5, 6.2);
          if (target.current.distanceTo(dragStart.current) > 0.12) {
            movedFar.current = true;
          }
        }
      }}
      onPointerUp={(e) => {
        if (!dragging.current) return;
        e.stopPropagation();
        (e.target as Element & { releasePointerCapture?: (id: number) => void })?.releasePointerCapture?.(e.pointerId);
        const wasClick = !movedFar.current;
        dragging.current = false;
        setIsDragging(false);
        onDragChange(false);
        if (wasClick) onRoll();
      }}
      onPointerCancel={() => {
        if (!dragging.current) return;
        dragging.current = false;
        setIsDragging(false);
        onDragChange(false);
      }}
    >
      <mesh geometry={geometry} castShadow receiveShadow>
        <meshStandardMaterial color={hover || isDragging ? '#bc873c' : color} metalness={0.4} roughness={0.33} />
      </mesh>
      {/* edges skip raycasting: a line's default 1-unit pick threshold grabbed nearby props */}
      <lineSegments raycast={() => null}>
        <edgesGeometry args={[geometry]} />
        <lineBasicMaterial color="#dbb869" transparent opacity={0.65} />
      </lineSegments>
      {faces.map((face, i) => (
        <mesh key={i} position={face.center} quaternion={face.quaternion}>
          <planeGeometry args={[planeSize, planeSize]} />
          <meshBasicMaterial map={textures[i]} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
        </mesh>
      ))}
    </group>
  );
}

function CameraControls({ readMode, resetToken, enabled, wheelTarget, focus }: { readMode: boolean; resetToken: number; enabled: boolean; wheelTarget: React.RefObject<HTMLDivElement>; focus: THREE.Vector3 | null }) {
  const controls = useRef<Controls>(null); const { camera, size } = useThree(); const settling = useRef(true);
  useEffect(() => { settling.current = true; }, [readMode, resetToken, size.width, size.height, focus]);
  useEffect(() => {
    const element = wheelTarget.current;
    if (!readMode || !enabled || !element) return;
    const zoom = (event: WheelEvent) => {
      if (!controls.current) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      settling.current = false;
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? size.height : 1);
      const offset = camera.position.clone().sub(controls.current.target);
      const distance = THREE.MathUtils.clamp(offset.length() * Math.exp(THREE.MathUtils.clamp(delta, -200, 200) * .002), 7, 25);
      camera.position.copy(controls.current.target).add(offset.setLength(distance));
      controls.current.update();
    };
    element.addEventListener('wheel', zoom, { capture: true, passive: false });
    return () => element.removeEventListener('wheel', zoom, true);
  }, [readMode, enabled, camera, size.height, wheelTarget]);
  useFrame((_, dt) => { if (!controls.current || !settling.current) return; const narrow = size.width / size.height < 1; const fitDistance = Math.max(11.4, 7.8 / (size.width / size.height)) / (2 * Math.tan(22 * Math.PI / 180)); const dest = focus ? focus.clone().add(new THREE.Vector3(0, 4.2, 1.3)) : readMode ? new THREE.Vector3(0, fitDistance, .04) : new THREE.Vector3(0, narrow ? 21 : 14.7, narrow ? 6 : 6.5); const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; camera.position.lerp(dest, reduced ? 1 : 1 - Math.exp(-4 * dt)); const aim = focus ?? new THREE.Vector3(0, 0, 0); controls.current.target.lerp(aim, focus ? (reduced ? 1 : 1 - Math.exp(-4 * dt)) : .12); controls.current.update(); if (camera.position.distanceTo(dest) < .01 && controls.current.target.distanceTo(aim) < .01) settling.current = false; });
  return <OrbitControls ref={controls} makeDefault enabled={enabled} enableRotate={!readMode} enableZoom enableDamping dampingFactor={.08} minDistance={focus ? 3 : 7} maxDistance={25} minPolarAngle={.03} maxPolarAngle={.95} enablePan={false} onStart={() => { settling.current = false; }}/ >;
}

type InkPoint = [number, number, number];
function SurfaceInk({ strokes, projectRef, sceneGroupRef }: { strokes: InkPoint[][]; projectRef: React.MutableRefObject<((x: number, y: number) => InkPoint | null) | null>; sceneGroupRef: React.RefObject<THREE.Group> }) {
  const { camera, gl } = useThree();
  const ray = useMemo(() => new THREE.Raycaster(), []);
  useEffect(() => {
    projectRef.current = (x, y) => {
      const rect = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2((x-rect.left)/rect.width*2-1, -(y-rect.top)/rect.height*2+1), camera);
      const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0), -.13), new THREE.Vector3());
      if (!hit || !sceneGroupRef.current) return null;
      sceneGroupRef.current.worldToLocal(hit);
      return [hit.x, getTableOrPaperY(hit.x,hit.z,0) + .025, hit.z];
    };
    return () => { projectRef.current = null; };
  }, [camera, gl, ray, projectRef, sceneGroupRef]);
  return <>{strokes.map((points,i) => points.length > 1 && <Line key={i} points={points} color="#24160d" lineWidth={2} depthWrite={false} polygonOffset polygonOffsetFactor={-2}/>)}</>;
}

export function TavernScene({ spawnedCoins, children, rolling, result, onRoll, active }: { spawnedCoins: string[]; children: ReactNode; rolling: boolean; result: number | null; onRoll: () => void; active: boolean }) {
  const [readMode, setReadMode] = useState(false); const [reset, setReset] = useState(0); const [ready, setReady] = useState(false);
  const [sips, setSips] = useState(0);
  const [drinkToken, setDrinkToken] = useState(0);
  const [quill, setQuill] = useState(false);
  const [noteFocus, setNoteFocus] = useState(false);
  const [ink, setInk] = useState<InkPoint[][]>([]);
  const [tip, setTip] = useState({x: 0, y: 0});
  const drawing = useRef(false);
  const inkProject = useRef<((x:number,y:number) => InkPoint | null) | null>(null);
  const [draggingProp, setDraggingProp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneGroupRef = useRef<THREE.Group>(null);
  const footprintsRef = useRef<PropFootprint[]>([]);
  const hoveredPropCount = useRef(0);
  const onHoverChange = useMemo(
    () => (hovered: boolean) => {
      hoveredPropCount.current = Math.max(0, hoveredPropCount.current + (hovered ? 1 : -1));
    },
    [],
  );
  const propDrag = { resetToken: reset, footprintsRef, onDragChange: setDraggingProp, onHoverChange };
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const [readerZoom, setReaderZoom] = useState(() => Math.min(1.5, (window.innerWidth - 24) / 700));
  useEffect(() => { const update = () => setReaderZoom(Math.min(1.5, (window.innerWidth - 24) / 700)); window.addEventListener('resize', update); return () => window.removeEventListener('resize', update); }, []);
  useEffect(() => { const mq = window.matchMedia('(max-width: 760px)'); const update = () => setNarrow(mq.matches); mq.addEventListener('change', update); return () => mq.removeEventListener('change', update); }, []);
  return <div ref={containerRef} style={{ position: 'absolute', inset: 0 }}>
    <div className="tavern-scene-label"><span>THE WAYFARER’S REST</span><small>A player, between sessions.</small></div>
    <Canvas eventSource={containerRef as React.MutableRefObject<HTMLElement>} events={(state) => ({ ...events(state), compute: (event, current) => { const rect = current.gl.domElement.getBoundingClientRect(); current.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1); current.raycaster.setFromCamera(current.pointer, current.camera); } })} shadows dpr={[1, 1.25]} frameloop={active ? 'always' : 'never'} camera={{ position: [0, 14.7, 6.5], fov: 44, near: .1, far: 150 }} gl={{ antialias: true, alpha: false }} onCreated={({ gl }) => { gl.setClearColor('#100c09'); setReady(true); }}>
      <color attach="background" args={['#100c09']}/><TavernBackdrop/><fog attach="fog" args={['#100c09', 22, 40]}/>
      <ambientLight intensity={.55} color="#d6c9b0"/><directionalLight position={[-2, 8, 2]} intensity={1.6} color="#f8e3b8" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-.001}/>
      <Suspense fallback={null}>
        <Environment resolution={128} frames={1}><Lightformer intensity={1.2} color="#e7c493" position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 14, 1]}/><Lightformer intensity={.5} color="#7595aa" position={[-8, 4, -4]} scale={[3, 6, 1]}/></Environment>
        <group ref={sceneGroupRef} rotation={[0, -.04, 0]}>
          <SurfaceInk strokes={ink} projectRef={inkProject} sceneGroupRef={sceneGroupRef}/><TableAndPaper/><Candle position={[-5.8, 0, -4.1]}/><Candle position={[4.8, 0, -4.6]} scale={1.25}/><Candle position={[6, 0, -4]} scale={.7}/><HornedHelmet {...propDrag}/><WolfMedallion {...propDrag}/><BrimstoneSigil {...propDrag}/><EyeOfCthulhu {...propDrag}/><PinnedNote onOpen={() => { setReadMode(false); setNoteFocus(true); }}/>
          <Mug footprintsRef={footprintsRef} sips={sips} drink={() => { setSips(v => Math.min(5, v + 1)); setDrinkToken(v => v + 1); }}/>{sips >= 5 && <RefillHand/>}<BeerContext.Provider value={{empty: sips >= 5, pay: () => setSips(0)}}><CoinsAndQuill quillHeld={quill} onPickQuill={() => setQuill(true)} resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>{spawnedCoins.map((color,i) => <DraggableCoin key={`spawn-${i}`} index={20+i} color={color} initialPosition={[4.4 + (i % 5)*.38,.05, .4 + (Math.floor(i/5)%6)*.4]} initialRotationY={i} resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>)}</BeerContext.Provider>
          <NumberedDie footprintIndex={7} position={[-5.5, .5, .4]} sides={20} color="#33564e" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <NumberedDie footprintIndex={8} position={[-6.1, .46, 1.8]} sides={12} color="#5b2b2b" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <NumberedDie footprintIndex={9} position={[-5.2, .5, 2.8]} sides={20} color="#876025" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <NumberedDie footprintIndex={10} position={[-6.4, .38, 4.3]} sides={8} color="#334052" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <SheetOcclusionMask footprintsRef={footprintsRef} sceneGroupRef={sceneGroupRef} />
          {<Html portal={containerRef as React.MutableRefObject<HTMLElement>} transform rotation={[-Math.PI / 2, 0, 0]} position={[0, .13, 0]} distanceFactor={4} zIndexRange={[3, 1]} className="physical-sheet" style={{ width: '700px', height: '990px' }}>
            <div className="physical-sheet-scroll" style={{ pointerEvents: draggingProp ? 'none' : 'auto' }} onClickCapture={() => { if (noteFocus) { setNoteFocus(false); setReset(n => n + 1); } }} onPointerDown={e => { if (hoveredPropCount.current === 0 && !draggingProp) e.stopPropagation(); }} onWheel={e => { if (!readMode) e.stopPropagation(); }}>{children}<svg className="sheet-ink-overlay" viewBox="0 0 700 990" aria-hidden="true">{ink.map((points, index) => <polyline key={index} points={points.map(([x,,z]) => `${350 + x * 100},${495 + z * 100}`).join(' ')} fill="none" stroke="#24160d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>)}</svg></div>
          </Html>}
        </group>
        <ContactShadows position={[0, .005, 0]} opacity={.55} scale={25} blur={1.7} far={3} resolution={512} frames={1} color="#100803"/>
      </Suspense>
      <CameraControls wheelTarget={containerRef} readMode={readMode} resetToken={reset} enabled={!draggingProp && !quill} focus={noteFocus ? NOTE_FOCUS : null}/>
      <BeerCameraEffect token={drinkToken}/>
    </Canvas>


    {quill && <div className="quill-drawing" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const r = e.currentTarget.getBoundingClientRect(); const point = inkProject.current?.(e.clientX,e.clientY); if(point) setInk(v => [...v, [point]]); }} onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); const x=e.clientX-r.left, y=e.clientY-r.top; setTip({x,y}); if(drawing.current) { const point = inkProject.current?.(e.clientX,e.clientY); if(point) setInk(v => v.map((d,i) => i===v.length-1 ? [...d, point] : d)); } }} onPointerUp={() => { drawing.current=false; }} onPointerCancel={() => { drawing.current=false; }}><span style={{position:'absolute',left:tip.x,top:tip.y,transform:'translate(-5px,-90%) rotate(20deg)',fontSize:55,pointerEvents:'none'}}>🪶</span></div>}
    {quill && <div className="quill-tools"><button onClick={() => setQuill(false)}>Put quill down</button><button onClick={() => setInk([])}>Clear ink</button></div>}
    <details className="tavern-credits"><summary>3D credits</summary><ul>
      <li><a href="https://sketchfab.com/3d-models/skyrim-iron-helmet-5559599f390443b8ac4ea308b39b144b" target="_blank" rel="noreferrer">Skyrim Iron Helmet</a> by leonsavelind</li>
      <li><a href="https://sketchfab.com/3d-models/witcher-medalion-ab9ac0c114e74cd3b4e2c8895de46f80" target="_blank" rel="noreferrer">Witcher Medalion</a> by polish_farmer</li>
      <li><a href="https://sketchfab.com/3d-models/eye-of-cthulhu-rig-06664c90cf3e4d24a74a43dc771ae74f" target="_blank" rel="noreferrer">Eye of Cthulhu Rig</a> by NO.DONT.EAT.ME.CASEOH</li>
      <li><a href="https://sketchfab.com/3d-models/human-hand-with-peel-3d-fda46140e38747f3b69d4ad08f039c94" target="_blank" rel="noreferrer">Human hand</a> by peel-3d.com</li>
      <li>Licensed <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>, resized and restyled.</li>
    </ul></details>
    {!ready && <div className="scene-loading">Lighting the candles…</div>}
    <div className="tavern-scene-controls"><p>{readMode ? 'Reading mode · Camera locked' : 'Drag to look around · Scroll outside the sheet to zoom'}</p><div><button onClick={() => { setReadMode(false); setNoteFocus(false); setReset(n => n + 1); }} aria-label="Reset tavern camera">↺</button></div></div>
  </div>;
}
