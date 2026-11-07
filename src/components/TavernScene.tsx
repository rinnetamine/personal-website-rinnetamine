import { createContext, useContext, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, events, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, Line, Lightformer, OrbitControls } from '@react-three/drei';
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
    const g = new THREE.PlaneGeometry(7.2, 10.2, 64, 96); const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i); const y = a.getY(i); const edgeX = Math.pow(Math.abs(x) / 3.6, 12); const edgeY = Math.pow(Math.abs(y) / 5.1, 14); a.setZ(i, .02 + edgeX * (.12 + .13 * Math.sin(y * 2)) + edgeY * (.13 + .11 * Math.cos(x * 1.5))); if (Math.abs(x) > 3.52) a.setX(i, x + Math.sin(y * 36) * .017); if (Math.abs(y) > 5.05) a.setY(i, y + Math.sin(x * 41) * .018); } g.computeVertexNormals(); return g;
  }, []);
  useEffect(() => () => { wood.dispose(); paper.dispose(); geometry.dispose(); }, [wood, paper, geometry]);
  return <>
    {Array.from({ length: 11 }, (_, i) => <mesh key={i} receiveShadow position={[0, -.25, (i - 5) * 1.7]}><boxGeometry args={[24, .5, 1.67]}/><meshStandardMaterial map={wood} roughness={.82} color={i % 3 === 0 ? '#ae9274' : '#c0a58b'} bumpMap={wood} bumpScale={.035}/></mesh>)}
    <mesh geometry={geometry} rotation={[-Math.PI / 2, 0, 0]} position={[0, .07, 0]} receiveShadow castShadow><meshStandardMaterial map={paper} roughness={.96} side={THREE.DoubleSide} bumpMap={paper} bumpScale={.018}/></mesh>
  </>;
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
    <pointLight ref={light} position={[0, 1.8, 0]} color="#ffbf68" intensity={lit ? 24 : 0} distance={14} decay={2} castShadow shadow-mapSize={[512, 512]} shadow-bias={-.002}/>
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
  useFrame((_, dt) => {
    arrival.current = Math.min(1, arrival.current + dt / .85);
    const progress = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 1 - Math.pow(1 - arrival.current, 3);
    if (hand.current) hand.current.position.x = 5.7 + (1 - progress) * 9;
  });
  const skin = '#c69877';
  return <group ref={hand} position={[14.7, .38, 3.6]}>
    <mesh position={[2.3,-.04,0]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.36,.48,3.8,32]}/><meshStandardMaterial color="#4c493c" roughness={.95}/></mesh>
    <mesh position={[.85,-.025,0]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.29,.36,.9,32]}/><meshStandardMaterial color={skin} roughness={.8}/></mesh>
    <mesh position={[1.1,-.02,0]} rotation={[0,0,Math.PI/2]}><cylinderGeometry args={[.37,.37,.22,32]}/><meshStandardMaterial color="#79674d" roughness={.9}/></mesh>
    <mesh position={[.12,0,0]} scale={[.73,.19,.52]} castShadow><sphereGeometry args={[1,40,28]}/><meshStandardMaterial color={skin} roughness={.85}/></mesh>
    <mesh position={[.25,.07,.27]} scale={[.42,.15,.27]} castShadow><sphereGeometry args={[1,28,20]}/><meshStandardMaterial color="#cfa384" roughness={.85}/></mesh>
    {[{z:-.39,l:.78,r:.105},{z:-.14,l:1.03,r:.12},{z:.12,l:.95,r:.115},{z:.35,l:.73,r:.1}].map((finger,i)=><group key={i} position={[-.37,.01,finger.z]} rotation={[0,(i-1.5)*-.055,0]}>
      <mesh position={[-finger.l*.27,.025,0]} rotation={[0,0,Math.PI/2-.08]} castShadow><capsuleGeometry args={[finger.r,finger.l*.48,8,20]}/><meshStandardMaterial color={skin} roughness={.82}/></mesh>
      <mesh position={[-finger.l*.67,.09,0]} rotation={[0,0,Math.PI/2-.27]} castShadow><capsuleGeometry args={[finger.r*.9,finger.l*.29,8,20]}/><meshStandardMaterial color="#d0a081" roughness={.82}/></mesh>
      <mesh position={[-finger.l*.87,.145,0]} scale={[finger.r*1.1,finger.r*.8,finger.r*.88]} castShadow><sphereGeometry args={[1,20,16]}/><meshStandardMaterial color="#d5a98c" roughness={.8}/></mesh>
      <mesh position={[-finger.l*.49,.13,0]} rotation={[Math.PI/2,0,Math.PI/2]}><torusGeometry args={[finger.r*.8,.006,5,20,Math.PI]}/><meshStandardMaterial color="#9e6e56" roughness={1}/></mesh>
    </group>)}
    <group position={[.15,.03,.43]} rotation={[0,-.65,0]}>
      <mesh position={[-.18,.02,.16]} rotation={[.8,0,Math.PI/2]} castShadow><capsuleGeometry args={[.15,.35,8,24]}/><meshStandardMaterial color={skin} roughness={.85}/></mesh>
      <mesh position={[-.47,.11,.27]} rotation={[0,0,Math.PI/2-.4]} castShadow><capsuleGeometry args={[.12,.26,8,24]}/><meshStandardMaterial color="#d0a081" roughness={.8}/></mesh>
    </group>
    {[-.1,.08].map((z,i)=><mesh key={i} position={[.02,.183,z]} rotation={[-Math.PI/2,0,.35+i*.4]}><torusGeometry args={[.27+i*.07,.007,5,32,Math.PI*.85]}/><meshStandardMaterial color="#a4775d" roughness={1}/></mesh>)}
    <Html position={[0,1.1,0]} center style={{pointerEvents:'none',whiteSpace:'nowrap',color:'#f5db9b',background:'#2c211b',padding:'8px',borderRadius:'5px',fontSize:'12px'}}>Toss a coin into my palm to refill</Html>
  </group>;
}

function Mug({ sips, drink, footprintsRef }: { sips: number; drink: () => void; footprintsRef: React.MutableRefObject<PropFootprint[]> }) {
  const mug = useRef<THREE.Group>(null);
  const sipUntil = useRef(0);
  const sipStart = useRef(-10);
  const cameraTarget = useMemo(() => new THREE.Vector3(), []);
  const cameraForward = useMemo(() => new THREE.Vector3(), []);
  const home = useMemo(() => new THREE.Vector3(6.4, 0, -1.75), []);
  useFrame(({ clock, camera }) => {
    if (!mug.current) return;
    sipUntil.current = clock.elapsedTime;
    const elapsed = clock.elapsedTime - sipStart.current;
    const progress = elapsed >= 0 && elapsed < 2.4 ? Math.sin(Math.PI * elapsed / 2.4) : 0;
    camera.getWorldDirection(cameraForward);
    cameraTarget.copy(camera.position).addScaledVector(cameraForward, 4.5);
    cameraTarget.add(new THREE.Vector3(0, -.9, 0).applyQuaternion(camera.quaternion));
    mug.current.parent?.worldToLocal(cameraTarget);
    mug.current.position.lerpVectors(home, cameraTarget, progress);
    mug.current.rotation.z = -.65 * progress;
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
    <group ref={mug} position={[6.4, 0, -1.75]} rotation={[0, -0.45, 0]} scale={1.38} onClick={e => { e.stopPropagation(); if (sips >= 5 || sipUntil.current - sipStart.current < 2.4) return; sipStart.current = sipUntil.current; drink(); }} >
      {/* Solid wooden tankard base */}
      <mesh castShadow receiveShadow position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.72, 0.78, 0.18, 28]} />
        <meshStandardMaterial map={wood} color="#8a5a32" roughness={0.78} />
      </mesh>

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

      <group visible={sips < 5} position={[0, -sips * .22, 0]}>
      {/* Golden-amber beer liquid surface near the brim */}
      <mesh position={[0, 1.44, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.64, 36]} />
        <meshStandardMaterial color="#d98218" roughness={0.14} metalness={0.08} />
      </mesh>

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

    const gradients: string[] = [];
    const list = footprintsRef.current;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p) continue;
      // Project from camera through the 3D prop center onto the Html plane (y = 0.13)
      const denom = p.y - TEMP_CAM.y;
      const t = Math.abs(denom) > 0.001 ? (0.13 - TEMP_CAM.y) / denom : 1;
      const projX = TEMP_CAM.x + (p.x - TEMP_CAM.x) * t;
      const projZ = TEMP_CAM.z + (p.z - TEMP_CAM.z) * t;

      // Html plane is 700x990 centered at (0, 0) with 100px per 3D unit
      if (Math.abs(projX) < 3.9 && Math.abs(projZ) < 5.4) {
        const px = Math.round((350 + projX * 100) * 10) / 10;
        const py = Math.round((495 + projZ * 100) * 10) / 10;
        const rPx = Math.round(p.r * 100 * Math.max(0.95, t) * 10) / 10;
        gradients.push(
          `radial-gradient(circle at ${px}px ${py}px, transparent 0 ${rPx - 1}px, #000 ${rPx + 1.5}px)`,
        );
      }
    }

    const nextMask = gradients.join(', ');
    if (nextMask !== lastMask.current) {
      lastMask.current = nextMask;
      if ( gradients.length > 0 ) {
        sheetEl.style.webkitMaskImage = nextMask;
        sheetEl.style.maskImage = nextMask;
        sheetEl.style.webkitMaskComposite = ' destination-in';
        sheetEl.style.maskComposite = 'intersect';
      } else {
        sheetEl.style.webkitMaskImage = '';
        sheetEl.style.maskImage = '';
        sheetEl.style.webkitMaskComposite = '';
        sheetEl.style.maskComposite = '';
      }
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
          target.current.z = THREE.MathUtils.clamp(HIT_POINT.z + dragOffset.current.z, -6.2, 6.2);
        }
      }}
      onPointerUp={(e) => {
        if (!dragging.current) return;
        e.stopPropagation();
        (e.target as Element & { releasePointerCapture?: (id: number) => void })?.releasePointerCapture?.(e.pointerId);
        dragging.current = false;
        setIsDragging(false);
        onDragChange(false);
        if (beer.empty && Math.hypot(target.current.x - 5.7, target.current.z - 3.6) < 1.25) { setPaid(true); beer.pay(); }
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
      })),
    [],
  );
  useEffect(() => () => feather.dispose(), [feather]);
  return <>
    {coins.map((c, i) => (
      <DraggableCoin
        key={i}
        index={i}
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
          target.current.z = THREE.MathUtils.clamp(HIT_POINT.z + dragOffset.current.z, -6.2, 6.2);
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
      <lineSegments>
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

function CameraControls({ readMode, resetToken, enabled, wheelTarget }: { readMode: boolean; resetToken: number; enabled: boolean; wheelTarget: React.RefObject<HTMLDivElement> }) {
  const controls = useRef<Controls>(null); const { camera, size } = useThree(); const settling = useRef(true);
  useEffect(() => { settling.current = true; }, [readMode, resetToken, size.width, size.height]);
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
  useFrame((_, dt) => { if (!controls.current || !settling.current) return; const narrow = size.width / size.height < 1; const fitDistance = Math.max(11.4, 7.8 / (size.width / size.height)) / (2 * Math.tan(22 * Math.PI / 180)); const dest = readMode ? new THREE.Vector3(0, fitDistance, .04) : new THREE.Vector3(0, narrow ? 21 : 15.2, narrow ? 6 : 5.2); const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; camera.position.lerp(dest, reduced ? 1 : 1 - Math.exp(-4 * dt)); controls.current.target.lerp(new THREE.Vector3(0, 0, 0), .12); controls.current.update(); if (camera.position.distanceTo(dest) < .01) settling.current = false; });
  return <OrbitControls ref={controls} makeDefault enabled={enabled} enableRotate={!readMode} enableZoom enableDamping dampingFactor={.08} minDistance={7} maxDistance={25} minPolarAngle={.03} maxPolarAngle={.95} enablePan={false} onStart={() => { settling.current = false; }}/ >;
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
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches);
  const [readerZoom, setReaderZoom] = useState(() => Math.min(1.5, (window.innerWidth - 24) / 700));
  useEffect(() => { const update = () => setReaderZoom(Math.min(1.5, (window.innerWidth - 24) / 700)); window.addEventListener('resize', update); return () => window.removeEventListener('resize', update); }, []);
  useEffect(() => { const mq = window.matchMedia('(max-width: 760px)'); const update = () => setNarrow(mq.matches); mq.addEventListener('change', update); return () => mq.removeEventListener('change', update); }, []);
  return <div ref={containerRef} style={{ position: 'absolute', inset: 0 }}>
    <div className="tavern-scene-label"><span>THE WAYFARER’S REST</span><small>A character, between quests.</small></div>
    <Canvas eventSource={containerRef as React.MutableRefObject<HTMLElement>} events={(state) => ({ ...events(state), compute: (event, current) => { const rect = current.gl.domElement.getBoundingClientRect(); current.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1); current.raycaster.setFromCamera(current.pointer, current.camera); } })} shadows dpr={[1, 1.5]} frameloop={active ? 'always' : 'never'} camera={{ position: [0, 15.2, 5.2], fov: 44, near: .1, far: 60 }} gl={{ antialias: true, alpha: false }} onCreated={({ gl }) => { gl.setClearColor('#100c09'); setReady(true); }}>
      <color attach="background" args={['#100c09']}/><fog attach="fog" args={['#100c09', 22, 40]}/>
      <ambientLight intensity={.55} color="#d6c9b0"/><directionalLight position={[-2, 8, 2]} intensity={1.6} color="#f8e3b8" castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-.001}/>
      <Suspense fallback={null}>
        <Environment resolution={128} frames={1}><Lightformer intensity={1.2} color="#e7c493" position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[14, 14, 1]}/><Lightformer intensity={.5} color="#7595aa" position={[-8, 4, -4]} scale={[3, 6, 1]}/></Environment>
        <group ref={sceneGroupRef} rotation={[0, -.04, 0]}>
          <SurfaceInk strokes={ink} projectRef={inkProject} sceneGroupRef={sceneGroupRef}/><TableAndPaper/><Candle position={[-5.8, 0, -4.1]}/><Candle position={[4.8, 0, -4.6]} scale={1.25}/><Candle position={[6, 0, -4]} scale={.7}/>
          <Mug footprintsRef={footprintsRef} sips={sips} drink={() => { setSips(v => Math.min(5, v + 1)); setDrinkToken(v => v + 1); }}/>{sips >= 5 && <RefillHand/>}<BeerContext.Provider value={{empty: sips >= 5, pay: () => setSips(0)}}><CoinsAndQuill quillHeld={quill} onPickQuill={() => setQuill(true)} resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>{spawnedCoins.map((color,i) => <DraggableCoin key={`spawn-${i}`} index={20+i} color={color} initialPosition={[4.4 + (i % 5)*.38,.05, .4 + (Math.floor(i/5)%6)*.4]} initialRotationY={i} resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>)}</BeerContext.Provider>
          <NumberedDie footprintIndex={7} position={[-5.5, .5, .4]} sides={20} color="#33564e" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <NumberedDie footprintIndex={8} position={[-6.1, .46, 1.8]} sides={12} color="#5b2b2b" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <NumberedDie footprintIndex={9} position={[-5.2, .5, 2.8]} sides={20} color="#876025" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <NumberedDie footprintIndex={10} position={[-6.4, .38, 4.3]} sides={8} color="#334052" resetToken={reset} footprintsRef={footprintsRef} onDragChange={setDraggingProp} onHoverChange={onHoverChange}/>
          <SheetOcclusionMask footprintsRef={footprintsRef} sceneGroupRef={sceneGroupRef} />
          {<Html portal={containerRef as React.MutableRefObject<HTMLElement>} transform rotation={[-Math.PI / 2, 0, 0]} position={[0, .13, 0]} distanceFactor={4} zIndexRange={[3, 1]} className="physical-sheet" style={{ width: '700px', height: '990px' }}>
            <div className="physical-sheet-scroll" style={{ pointerEvents: draggingProp ? 'none' : 'auto' }} onPointerDown={e => { if (hoveredPropCount.current === 0 && !draggingProp) e.stopPropagation(); }} onWheel={e => { if (!readMode) e.stopPropagation(); }}>{children}<svg className="sheet-ink-overlay" viewBox="0 0 700 990" aria-hidden="true">{ink.map((points, index) => <polyline key={index} points={points.map(([x,,z]) => `${350 + x * 100},${495 + z * 100}`).join(' ')} fill="none" stroke="#24160d" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>)}</svg></div>
          </Html>}
        </group>
        <ContactShadows position={[0, .005, 0]} opacity={.55} scale={25} blur={1.7} far={3} resolution={512} frames={1} color="#100803"/>
      </Suspense>
      <CameraControls wheelTarget={containerRef} readMode={readMode} resetToken={reset} enabled={!draggingProp && !quill}/>
      <BeerCameraEffect token={drinkToken}/>
    </Canvas>


    {quill && <div className="quill-drawing" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drawing.current = true; const r = e.currentTarget.getBoundingClientRect(); const point = inkProject.current?.(e.clientX,e.clientY); if(point) setInk(v => [...v, [point]]); }} onPointerMove={e => { const r = e.currentTarget.getBoundingClientRect(); const x=e.clientX-r.left, y=e.clientY-r.top; setTip({x,y}); if(drawing.current) { const point = inkProject.current?.(e.clientX,e.clientY); if(point) setInk(v => v.map((d,i) => i===v.length-1 ? [...d, point] : d)); } }} onPointerUp={() => { drawing.current=false; }} onPointerCancel={() => { drawing.current=false; }}><span style={{position:'absolute',left:tip.x,top:tip.y,transform:'translate(-5px,-90%) rotate(20deg)',fontSize:55,pointerEvents:'none'}}>🪶</span></div>}
    {quill && <div className="quill-tools"><button onClick={() => setQuill(false)}>Put quill down</button><button onClick={() => setInk([])}>Clear ink</button></div>}
    {!ready && <div className="scene-loading">Lighting the candles…</div>}
    <div className="tavern-scene-controls"><p>{readMode ? 'Reading mode · Camera locked' : 'Drag to look around · Scroll outside the sheet to zoom'}</p><div><button onClick={() => { setReadMode(false); setReset(n => n + 1); }} aria-label="Reset tavern camera">↺</button></div></div>
  </div>;
}
