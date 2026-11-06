import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { getProject, PROJECTS, type ProjectId } from '../data/projects';
import { drawDiscLabel } from '../lib/art';
import { drawScreen, drawSymbol, SCREEN_H, SCREEN_W, type Region, type ScreenMode, type SymbolKind } from '../lib/screen';

export type Phase = 'idle' | 'inserting' | 'loaded' | 'ejecting';

export interface PSPProps {
  phase: Phase;
  /** performance.now() when the phase started */
  phaseAt: number;
  discId: ProjectId | null;
  dragging: boolean;
  homeView: boolean;
  section: number;
  shot: number;
  flash: { id: string; at: number } | null;
  reducedMotion: boolean;
  onAction: (id: string) => void;
  onHint: (hint: string | null) => void;
}

/* ---------- Slim PSP proportions ---------- */
const BODY_W = 6.92;
const BODY_H = 3.0;
const BODY_D = 0.36;
const BEVEL = 0.055;
const FRONT_Z = BODY_D / 2 + BEVEL; // 0.235
const BACK_Z = -FRONT_Z; // -0.235
const SCREEN_Y = 0.14;
const LCD_W = 4.02;
const LCD_H = LCD_W * (SCREEN_H / SCREEN_W); // 2.278
const DOOR_W = 2.66;
const DOOR_H = 2.98;
const DOOR_DEPTH = 0.025;
const DOOR_PIVOT_Y = -1.49; // Hinged at the bottom so the UMD door opens from the bottom
const DOOR_OPEN = -0.68; // Tilts open from its bottom hinge
const DISC_LOADED = new THREE.Vector3(0, 0, BACK_Z - 0.02);
const DISC_START = new THREE.Vector3(0, 3.2, BACK_Z - 1.1);

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/**
 * Exact PSP outer body silhouette:
 * - Sweeping rounded left & right end-caps (with corner cutaways for the top L/R triggers and bottom-left strap loop)
 * - Stepped-up top central spine (`-2.08` to `+2.08`)
 * - Stepped-down bottom control bar trapeze (`-2.08` to `+2.08`)
 */
function pspBodySilhouette() {
  const s = new THREE.Shape();
  const r = BODY_H / 2; // 1.50
  const cx = BODY_W / 2 - r; // 1.96
  // Start at bottom-left of the stepped-down bottom control bar
  s.moveTo(-2.12, -1.42);
  s.lineTo(-1.94, -1.56);
  s.lineTo(1.94, -1.56);
  s.lineTo(2.12, -1.42);
  // Right end-cap arc from bottom-right up to L/R shoulder cutaway
  s.absarc(cx, 0, r, -Math.PI * 0.42, Math.PI * 0.36, false);
  // Top-right L/R trigger pocket step up to central spine
  s.lineTo(2.12, 1.38);
  s.lineTo(1.98, 1.53);
  s.lineTo(-1.98, 1.53);
  s.lineTo(-2.12, 1.38);
  // Left end-cap arc from top-left shoulder cutaway down to bottom-left strap cutaway
  s.absarc(-cx, 0, r, Math.PI * 0.64, Math.PI * 1.36, false);
  s.closePath();
  return s;
}

/**
 * Corner-hugging L / R shoulder button shape:
 * Sits cleanly inside the top-left / top-right corner pocket and follows the outer curve of the PSP.
 */
function shoulderCornerShape() {
  const s = new THREE.Shape();
  // Designed for right corner (+X, +Y), mirrored for left corner
  s.moveTo(1.98, 1.34);
  s.lineTo(2.88, 1.18);
  s.quadraticCurveTo(2.96, 1.36, 2.72, 1.48);
  s.quadraticCurveTo(2.42, 1.55, 2.02, 1.52);
  s.closePath();
  return s;
}

/**
 * Bottom-left wrist-strap loop shaped like a corner trigger, but hollow/empty inside and non-clickable.
 */
function strapLoopCornerShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.98, -1.4);
  s.lineTo(-2.86, -1.2);
  s.quadraticCurveTo(-2.96, -1.4, -2.7, -1.52);
  s.quadraticCurveTo(-2.38, -1.58, -2.02, -1.54);
  s.closePath();

  // Hollow interior hole so it is empty inside
  const hole = new THREE.Path();
  hole.moveTo(-2.12, -1.42);
  hole.lineTo(-2.68, -1.28);
  hole.quadraticCurveTo(-2.76, -1.39, -2.58, -1.46);
  hole.quadraticCurveTo(-2.34, -1.5, -2.12, -1.47);
  hole.closePath();
  s.holes.push(hole);
  return s;
}

/**
 * Top knurled/textured black bar between the L and R shoulder buttons.
 */
function topTexturedBarShape() {
  const s = new THREE.Shape();
  s.moveTo(-1.98, 1.35);
  s.lineTo(1.98, 1.35);
  s.lineTo(1.94, 1.52);
  s.lineTo(-1.94, 1.52);
  s.closePath();
  return s;
}

/** D-pad outer button shape: curved outer end, inward-pointing wedge tip toward D-pad center. */
function dpadSegmentShape() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.048);
  s.lineTo(0.155, 0.185);
  s.quadraticCurveTo(0.165, 0.39, 0.1, 0.435);
  s.lineTo(-0.1, 0.435);
  s.quadraticCurveTo(-0.165, 0.39, -0.155, 0.185);
  s.closePath();
  return s;
}

/** Half-moon button shape (flat top edge, curved bottom) used for HOME, SELECT, START. */
function halfMoonShape(w: number, h: number) {
  const s = new THREE.Shape();
  const hw = w / 2;
  s.moveTo(-hw, h * 0.4);
  s.lineTo(hw, h * 0.4);
  s.quadraticCurveTo(hw, -h * 0.65, 0, -h * 0.65);
  s.quadraticCurveTo(-hw, -h * 0.65, -hw, h * 0.4);
  return s;
}

/** Authentic UMD cartridge silhouette: circular body with angled top corner ears & squared lower flanges. */
export function umdShape(R: number, _c = 0.36) {
  const s = new THREE.Shape();
  const k = R / 46;
  // Trace in centered coordinates matching the 100x100 UMD casing
  const pt = (x: number, y: number): [number, number] => [(x - 50) * k, (50 - y) * k];
  s.moveTo(...pt(24, 6));
  s.lineTo(...pt(76, 6));
  s.quadraticCurveTo(...pt(84, 6), ...pt(89, 13));
  s.lineTo(...pt(95, 23));
  s.quadraticCurveTo(...pt(98, 50), ...pt(94, 76));
  s.lineTo(...pt(92, 87));
  s.quadraticCurveTo(...pt(90, 94), ...pt(82, 95));
  s.lineTo(...pt(18, 95));
  s.quadraticCurveTo(...pt(10, 94), ...pt(8, 87));
  s.lineTo(...pt(6, 76));
  s.quadraticCurveTo(...pt(2, 50), ...pt(5, 23));
  s.lineTo(...pt(11, 13));
  s.quadraticCurveTo(...pt(16, 6), ...pt(24, 6));
  return s;
}

function useCanvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, deps: unknown[] = []) {
  return useMemo(() => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d')!;
    draw(ctx);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}

/* ---------- text & vector decals ---------- */
function Label({
  text,
  position,
  width,
  height = width / 4,
  color = 'rgba(225,230,240,0.94)',
  weight = 600,
  italic = false,
  serif = false,
  letterSpacing = 0,
  align = 'center',
}: {
  text: string;
  position: [number, number, number];
  width: number;
  height?: number;
  color?: string;
  weight?: number;
  italic?: boolean;
  serif?: boolean;
  letterSpacing?: number;
  align?: CanvasTextAlign;
}) {
  const tex = useCanvasTexture(
    512,
    Math.max(64, Math.round((512 * height) / width)),
    (ctx) => {
      const ch = ctx.canvas.height;
      ctx.fillStyle = color;
      const family = serif ? 'Georgia, "Times New Roman", serif' : 'system-ui, -apple-system, "Helvetica Neue", sans-serif';
      ctx.font = `${italic ? 'italic ' : ''}${weight} ${ch * 0.68}px ${family}`;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
      if (letterSpacing) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${letterSpacing}px`;
      const x = align === 'left' ? 16 : align === 'right' ? 496 : 256;
      ctx.fillText(text, x, ch / 2 + ch * 0.04);
    },
    [text, color, weight, italic, serif, letterSpacing, align],
  );
  return (
    <mesh position={position} raycast={() => null}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Memory Stick & WLAN icon decals along the left rim beside the analog stick. */
function LeftRimIcons({ position }: { position: [number, number, number] }) {
  const tex = useCanvasTexture(128, 256, (ctx) => {
    ctx.strokeStyle = 'rgba(220,226,236,0.88)';
    ctx.fillStyle = 'rgba(220,226,236,0.88)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    // Top icon: Memory Stick activity symbol
    ctx.beginPath();
    ctx.moveTo(30, 58);
    ctx.lineTo(98, 58);
    ctx.moveTo(46, 40);
    ctx.lineTo(64, 24);
    ctx.lineTo(82, 40);
    ctx.stroke();
    // Bottom icon: WLAN antenna wave symbol
    ctx.beginPath();
    ctx.arc(64, 184, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(64, 184, 24, -Math.PI * 0.8, -Math.PI * 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, 184, 40, -Math.PI * 0.75, -Math.PI * 0.25);
    ctx.stroke();
  });
  return (
    <mesh position={position} raycast={() => null}>
      <planeGeometry args={[0.16, 0.34]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Geometric wireframe "PSP" logo (used on front bottom bar and rear UMD ring). */
function PspLogoDecal({
  position,
  width = 1.08,
  height = 0.27,
  color = 'rgba(232,237,245,0.96)',
}: {
  position: [number, number, number];
  width?: number;
  height?: number;
  color?: string;
}) {
  const tex = useCanvasTexture(
    512,
    128,
    (ctx) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = 8;
      ctx.lineCap = 'square';
      ctx.lineJoin = 'miter';

      const drawP = (x: number) => {
        ctx.beginPath();
        ctx.moveTo(x, 96);
        ctx.lineTo(x + 10, 34);
        ctx.lineTo(x + 114, 34);
        ctx.lineTo(x + 106, 68);
        ctx.lineTo(x + 28, 68);
        ctx.stroke();
      };
      const drawS = (x: number) => {
        ctx.beginPath();
        ctx.moveTo(x + 110, 34);
        ctx.lineTo(x + 16, 34);
        ctx.lineTo(x + 10, 64);
        ctx.lineTo(x + 100, 64);
        ctx.lineTo(x + 94, 96);
        ctx.lineTo(x, 96);
        ctx.stroke();
      };
      drawP(34);
      drawS(196);
      drawP(346);
    },
    [color],
  );
  return (
    <mesh position={position} raycast={() => null}>
      <planeGeometry args={[width, height]} />
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/* ---------- generic pressable hardware button ---------- */
interface PressableProps {
  id: string;
  hint: string;
  position: [number, number, number];
  rotation?: [number, number, number];
  travel?: number;
  flash: PSPProps['flash'];
  onAction: (id: string) => void;
  onHint: (h: string | null) => void;
  children: (state: { hover: boolean; down: boolean }) => ReactNode;
}

function Pressable({ id, hint, position, rotation, travel = 0.04, flash, onAction, onHint, children }: PressableProps) {
  const inner = useRef<THREE.Group>(null);
  const [hover, setHover] = useState(false);
  const [down, setDown] = useState(false);
  const flashRef = useRef(flash);
  flashRef.current = flash;

  useFrame((_, dt) => {
    const g = inner.current;
    if (!g) return;
    const f = flashRef.current;
    const flashing = !!f && f.id === id && performance.now() - f.at < 180;
    const target = down || flashing ? -travel : hover ? 0.01 : 0;
    g.position.z = THREE.MathUtils.damp(g.position.z, target, 28, dt);
  });

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    [],
  );

  return (
    <group position={position} rotation={rotation}>
      <group
        ref={inner}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setHover(true);
          onHint(hint);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHover(false);
          setDown(false);
          onHint(null);
          document.body.style.cursor = '';
        }}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          setDown(true);
        }}
        onPointerUp={() => setDown(false)}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onAction(id);
        }}
      >
        {children({ hover, down })}
      </group>
    </group>
  );
}

/* ---------- Authentic PSP materials ---------- */
function useMaterials() {
  return useMemo(() => {
    // 1. Cross-hatch diamond knurling for the analog stick cap
    const nubCanvas = document.createElement('canvas');
    nubCanvas.width = 256;
    nubCanvas.height = 256;
    const nctx = nubCanvas.getContext('2d')!;
    nctx.fillStyle = '#1e2126';
    nctx.fillRect(0, 0, 256, 256);
    nctx.strokeStyle = '#090a0c';
    nctx.lineWidth = 3;
    for (let i = -256; i < 512; i += 10) {
      nctx.beginPath();
      nctx.moveTo(i, 0);
      nctx.lineTo(i + 256, 256);
      nctx.moveTo(i + 256, 0);
      nctx.lineTo(i, 256);
      nctx.stroke();
    }
    const nubTex = new THREE.CanvasTexture(nubCanvas);
    nubTex.colorSpace = THREE.SRGBColorSpace;

    // 2. Top textured dot-matrix bar between L and R shoulder buttons
    const grilleCanvas = document.createElement('canvas');
    grilleCanvas.width = 512;
    grilleCanvas.height = 48;
    const gctx = grilleCanvas.getContext('2d')!;
    gctx.fillStyle = '#0a0b0e';
    gctx.fillRect(0, 0, 512, 48);
    gctx.fillStyle = '#2d323b';
    for (let y = 10; y <= 38; y += 7) {
      for (let x = 10; x < 502; x += 7) {
        gctx.beginPath();
        gctx.arc(x + ((y / 7) % 2) * 3.5, y, 2.1, 0, Math.PI * 2);
        gctx.fill();
      }
    }
    const grilleTex = new THREE.CanvasTexture(grilleCanvas);
    grilleTex.colorSpace = THREE.SRGBColorSpace;

    return {
      // Deep glossy piano-black front & flat back shell
      body: new THREE.MeshPhysicalMaterial({
        color: '#08090c',
        roughness: 0.14,
        metalness: 0.08,
        clearcoat: 1,
        clearcoatRoughness: 0.05,
        reflectivity: 0.95,
      }),
      // Flat satin-black UMD door on the back
      back: new THREE.MeshPhysicalMaterial({
        color: '#0c0e12',
        roughness: 0.28,
        metalness: 0.1,
        clearcoat: 0.5,
        clearcoatRoughness: 0.2,
      }),
      // Brushed silver-gray perimeter frame, wrist-strap loop & rear UMD ring
      silver: new THREE.MeshStandardMaterial({
        color: '#cfd5de',
        roughness: 0.24,
        metalness: 0.9,
      }),
      // Clear/frosted translucent silver L & R shoulder buttons
      shoulder: new THREE.MeshPhysicalMaterial({
        color: '#d0d7e2',
        roughness: 0.18,
        metalness: 0.25,
        transparent: true,
        opacity: 0.85,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
      }),
      // Top dot-matrix textured bar
      topGrille: new THREE.MeshStandardMaterial({
        map: grilleTex,
        bumpMap: grilleTex,
        bumpScale: 0.012,
        roughness: 0.35,
        metalness: 0.2,
      }),
      // Glossy clear-capped dark acrylic buttons
      buttonCap: new THREE.MeshPhysicalMaterial({
        color: '#12151b',
        roughness: 0.12,
        metalness: 0.15,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
      }),
      // Subtle recessed rim collars around buttons
      collar: new THREE.MeshStandardMaterial({
        color: '#20242c',
        roughness: 0.3,
        metalness: 0.4,
      }),
      bezel: new THREE.MeshPhysicalMaterial({
        color: '#040507',
        roughness: 0.08,
        metalness: 0.06,
        clearcoat: 1,
      }),
      recess: new THREE.MeshStandardMaterial({ color: '#030405', roughness: 0.85 }),
      nub: new THREE.MeshStandardMaterial({ map: nubTex, bumpMap: nubTex, bumpScale: 0.018, roughness: 0.58, metalness: 0.14 }),
      yellowPort: new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.3, metalness: 0.2 }),
      ledLensOff: new THREE.MeshPhysicalMaterial({ color: '#2b3038', roughness: 0.15, metalness: 0.1, clearcoat: 1 }),
    };
  }, []);
}

type Mats = ReturnType<typeof useMaterials>;

const hoverCache = new WeakMap<THREE.Material, THREE.Material>();
/** Returns the base material, or a cached cyan-tinted clone of it while hovered. */
function hoverEmissive(base: THREE.Material, hover: boolean) {
  if (!hover) return base;
  let m = hoverCache.get(base);
  if (!m) {
    const c = (base as THREE.MeshPhysicalMaterial).clone();
    c.emissive = new THREE.Color('#22d3ee');
    c.emissiveIntensity = 0.38;
    hoverCache.set(base, c);
    m = c;
  }
  return m;
}

/* ---------- 4-piece split D-pad with outlined hollow triangles ---------- */
function DPad({ mats, flash, onAction, onHint }: { mats: Mats } & Pick<PSPProps, 'flash' | 'onAction' | 'onHint'>) {
  const arrowTex = useCanvasTexture(128, 128, (ctx) => {
    ctx.strokeStyle = '#dde3ec';
    ctx.lineWidth = 9;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 26);
    ctx.lineTo(100, 88);
    ctx.lineTo(28, 88);
    ctx.closePath();
    ctx.stroke();
  });

  const padGeo = useMemo(() => {
    return new THREE.ExtrudeGeometry(dpadSegmentShape(), {
      depth: 0.056,
      bevelEnabled: true,
      bevelSize: 0.016,
      bevelThickness: 0.018,
      bevelSegments: 3,
      curveSegments: 24,
    });
  }, []);

  const dirs: { id: string; rot: number; hint: string }[] = [
    { id: 'up', rot: 0, hint: 'D-Pad ▲ · Previous screenshot' },
    { id: 'left', rot: Math.PI / 2, hint: 'D-Pad ◀ · Previous section' },
    { id: 'down', rot: Math.PI, hint: 'D-Pad ▼ · Next screenshot' },
    { id: 'right', rot: -Math.PI / 2, hint: 'D-Pad ▶ · Next section' },
  ];

  return (
    <group position={[-2.62, 0.22, FRONT_Z]}>
      {/* Circular recessed dish */}
      <mesh position={[0, 0, 0.003]} material={mats.collar} raycast={() => null}>
        <ringGeometry args={[0.51, 0.555, 48]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.002]} material={mats.recess}>
        <cylinderGeometry args={[0.52, 0.52, 0.012, 48]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.008]} material={mats.body}>
        <cylinderGeometry args={[0.085, 0.085, 0.01, 24]} />
      </mesh>
      {dirs.map((d) => (
        <group key={d.id} rotation={[0, 0, d.rot]}>
          <Pressable id={d.id} hint={d.hint} position={[0, 0, 0]} flash={flash} onAction={onAction} onHint={onHint}>
            {({ hover }) => (
              <>
                <mesh geometry={padGeo} material={hoverEmissive(mats.buttonCap, hover)} position={[0, 0, -0.01]} />
                <mesh position={[0, 0.295, 0.066]} raycast={() => null}>
                  <planeGeometry args={[0.13, 0.13]} />
                  <meshBasicMaterial map={arrowTex} transparent depthWrite={false} toneMapped={false} />
                </mesh>
              </>
            )}
          </Pressable>
        </group>
      ))}
    </group>
  );
}

/* ---------- Face buttons with circular connecting ring & crisp white symbols ---------- */
function SymbolCap({ kind }: { kind: SymbolKind }) {
  const tex = useCanvasTexture(128, 128, (ctx) => drawSymbol(ctx, kind, 64, 64, 42, '#eef2f8', 10), [kind]);
  return (
    <mesh position={[0, 0, 0.066]} raycast={() => null}>
      <circleGeometry args={[0.145, 32]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

function FaceButtons({ mats, flash, onAction, onHint }: { mats: Mats } & Pick<PSPProps, 'flash' | 'onAction' | 'onHint'>) {
  const r = 0.41;
  const items: { id: string; kind: SymbolKind; pos: [number, number]; hint: string }[] = [
    { id: 'triangle', kind: 'triangle', pos: [0, r], hint: '△ Triangle · Open GitHub repository' },
    { id: 'circle', kind: 'circle', pos: [r, 0], hint: '○ Circle · Eject UMD disc' },
    { id: 'cross', kind: 'cross', pos: [0, -r], hint: '✕ Cross · Launch live demo' },
    { id: 'square', kind: 'square', pos: [-r, 0], hint: '□ Square · Toggle section' },
  ];
  return (
    <group position={[2.6, 0.2, FRONT_Z]}>
      {/* Circular ring connecting the 4 face buttons */}
      <mesh position={[0, 0, 0.003]} material={mats.collar} raycast={() => null}>
        <ringGeometry args={[r - 0.015, r + 0.015, 64]} />
      </mesh>
      {items.map((b) => (
        <group key={b.id} position={[b.pos[0], b.pos[1], 0]}>
          <mesh position={[0, 0, 0.004]} material={mats.collar} raycast={() => null}>
            <ringGeometry args={[0.17, 0.205, 40]} />
          </mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.recess}>
            <cylinderGeometry args={[0.18, 0.18, 0.012, 40]} />
          </mesh>
          <Pressable id={b.id} hint={b.hint} position={[0, 0, 0]} flash={flash} onAction={onAction} onHint={onHint}>
            {({ hover }) => (
              <>
                <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.03]} material={hoverEmissive(mats.buttonCap, hover)}>
                  <cylinderGeometry args={[0.158, 0.168, 0.066, 40]} />
                </mesh>
                <SymbolCap kind={b.kind} />
              </>
            )}
          </Pressable>
        </group>
      ))}
    </group>
  );
}

/* ---------- Stepped bottom control bar ---------- */
function BottomControlBar({ mats, flash, onAction, onHint }: { mats: Mats } & Pick<PSPProps, 'flash' | 'onAction' | 'onHint'>) {
  const halfMoonGeo = useMemo(
    () =>
      new THREE.ExtrudeGeometry(halfMoonShape(0.3, 0.135), {
        depth: 0.032,
        bevelEnabled: true,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 2,
        curveSegments: 20,
      }),
    [],
  );
  const pillGeo = useMemo(
    () =>
      new THREE.ExtrudeGeometry(roundedRectShape(0.185, 0.092, 0.044), {
        depth: 0.03,
        bevelEnabled: true,
        bevelSize: 0.01,
        bevelThickness: 0.01,
        bevelSegments: 2,
      }),
    [],
  );
  const displayIconTex = useCanvasTexture(128, 64, (ctx) => {
    ctx.strokeStyle = '#dde3ec';
    ctx.lineWidth = 6;
    ctx.strokeRect(32, 16, 64, 32);
  });

  const y = -1.24;

  return (
    <group position={[0, y, FRONT_Z]}>
      {/* HOME (half-moon) */}
      <Pressable id="home" hint="HOME · Return to XMB home screen" position={[-1.74, 0, 0.004]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => (
          <>
            <mesh geometry={halfMoonGeo} material={hoverEmissive(mats.buttonCap, hover)} />
            <Label text="HOME" position={[0, -0.012, 0.048]} width={0.26} height={0.065} color="#dce2ec" weight={700} letterSpacing={2} />
          </>
        )}
      </Pressable>

      {/* VOL - / + */}
      <Pressable id="vol-" hint="Volume −" position={[-1.24, -0.01, 0.004]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => (
          <>
            <mesh geometry={pillGeo} material={hoverEmissive(mats.buttonCap, hover)} />
            <Label text="−" position={[0, 0, 0.045]} width={0.14} height={0.07} color="#dce2ec" weight={800} />
          </>
        )}
      </Pressable>
      <Label text="VOL" position={[-1.02, -0.01, 0.008]} width={0.23} height={0.06} color="rgba(210,218,230,0.92)" weight={700} letterSpacing={2} />
      <Pressable id="vol+" hint="Volume +" position={[-0.8, -0.01, 0.004]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => (
          <>
            <mesh geometry={pillGeo} material={hoverEmissive(mats.buttonCap, hover)} />
            <Label text="+" position={[0, 0, 0.045]} width={0.14} height={0.07} color="#dce2ec" weight={800} />
          </>
        )}
      </Pressable>

      {/* Geometric PSP Logo in center */}
      <PspLogoDecal position={[-0.02, -0.01, 0.008]} />

      {/* Display & Sound buttons */}
      <Pressable id="display" hint="Display brightness" position={[0.74, -0.01, 0.004]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => (
          <>
            <mesh geometry={pillGeo} material={hoverEmissive(mats.buttonCap, hover)} />
            <mesh position={[0, 0, 0.045]} raycast={() => null}>
              <planeGeometry args={[0.14, 0.07]} />
              <meshBasicMaterial map={displayIconTex} transparent depthWrite={false} toneMapped={false} />
            </mesh>
          </>
        )}
      </Pressable>
      <Pressable id="sound" hint="Sound / Mute" position={[1.02, -0.01, 0.004]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => (
          <>
            <mesh geometry={pillGeo} material={hoverEmissive(mats.buttonCap, hover)} />
            <Label text="♪" position={[0, 0, 0.045]} width={0.14} height={0.07} color="#dce2ec" weight={700} />
          </>
        )}
      </Pressable>

      {/* SELECT & START (half-moon) */}
      <Pressable id="select" hint="SELECT · Previous section" position={[1.41, 0, 0.004]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => (
          <>
            <mesh geometry={halfMoonGeo} material={hoverEmissive(mats.buttonCap, hover)} />
            <Label text="SELECT" position={[0, -0.012, 0.048]} width={0.27} height={0.06} color="#dce2ec" weight={700} letterSpacing={1} />
          </>
        )}
      </Pressable>
      <Pressable id="start" hint="START · Open project / next section" position={[1.76, 0, 0.004]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => (
          <>
            <mesh geometry={halfMoonGeo} material={hoverEmissive(mats.buttonCap, hover)} />
            <Label text="START" position={[0, -0.012, 0.048]} width={0.26} height={0.06} color="#dce2ec" weight={700} letterSpacing={1} />
          </>
        )}
      </Pressable>
    </group>
  );
}

/* ---------- UMD disc mesh ---------- */
function UmdDisc3D({ projectId }: { projectId: ProjectId }) {
  const project = getProject(projectId)!;
  const shellGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(umdShape(1.1), {
      depth: 0.044,
      bevelEnabled: true,
      bevelSize: 0.014,
      bevelThickness: 0.012,
      bevelSegments: 3,
      curveSegments: 48,
    });
    g.translate(0, 0, -0.022);
    return g;
  }, []);
  const labelTex = useCanvasTexture(512, 512, (ctx) => drawDiscLabel(ctx, project, 512), [projectId]);
  return (
    <group>
      {/* White polycarbonate UMD outer cartridge shell */}
      <mesh geometry={shellGeo}>
        <meshPhysicalMaterial color="#eef2f7" roughness={0.28} metalness={0.02} clearcoat={0.7} clearcoatRoughness={0.2} />
      </mesh>
      {/* Recessed circular bezel ring on back */}
      <mesh position={[0, -0.02, -0.036]} rotation={[0, Math.PI, 0]}>
        <ringGeometry args={[0.92, 0.98, 64]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.35} metalness={0.2} />
      </mesh>
      {/* Optical disc artwork inside the cartridge window */}
      <mesh position={[0, -0.02, -0.037]} rotation={[0, Math.PI, 0]}>
        <circleGeometry args={[0.92, 64]} />
        <meshBasicMaterial map={labelTex} toneMapped={false} />
      </mesh>
      {/* Front side laser-reading metallic window + white center hub */}
      <mesh position={[0, -0.02, 0.037]}>
        <ringGeometry args={[0.24, 0.92, 64]} />
        <meshPhysicalMaterial color="#d9dee6" metalness={1} roughness={0.12} iridescence={1} iridescenceIOR={1.6} />
      </mesh>
    </group>
  );
}

/* ---------- main console ---------- */
export function PSP(props: PSPProps) {
  const { phase, phaseAt, discId, dragging, flash, onAction, onHint, reducedMotion } = props;
  const mats = useMaterials();
  const root = useRef<THREE.Group>(null);
  const door = useRef<THREE.Group>(null);
  const disc = useRef<THREE.Group>(null);
  const powerLed = useRef<THREE.MeshStandardMaterial>(null);
  const msLed = useRef<THREE.MeshStandardMaterial>(null);
  const viewport = useThree((s) => s.viewport);

  const propsRef = useRef(props);
  propsRef.current = props;

  /* geometries */
  const bodyGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(pspBodySilhouette(), {
      depth: BODY_D,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 8,
      curveSegments: 64,
    });
    g.translate(0, 0, -BODY_D / 2);
    return g;
  }, []);

  // Brushed silver metallic perimeter band
  const bandGeo = useMemo(() => {
    const outer = pspBodySilhouette();
    const g = new THREE.ExtrudeGeometry(outer, {
      depth: 0.14,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.04,
      bevelSegments: 4,
      curveSegments: 64,
    });
    g.translate(0, 0, -0.07);
    return g;
  }, []);

  // Top dot-matrix textured bar between L & R shoulder triggers
  const topBarGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(topTexturedBarShape(), {
      depth: BODY_D + 0.02,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.02,
      bevelSegments: 3,
    });
    g.translate(0, 0, -(BODY_D + 0.02) / 2);
    return g;
  }, []);

  // Corner-hugging L & R shoulder triggers
  const shoulderGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shoulderCornerShape(), {
      depth: BODY_D + 0.01,
      bevelEnabled: true,
      bevelThickness: 0.035,
      bevelSize: 0.025,
      bevelSegments: 4,
      curveSegments: 24,
    });
    g.translate(0, 0, -(BODY_D + 0.01) / 2);
    return g;
  }, []);

  // Hollow corner-trigger shaped wrist-strap loop on the bottom-left (non-clickable, empty inside)
  const strapLoopGeo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(strapLoopCornerShape(), {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 3,
      curveSegments: 24,
    });
    g.translate(0, 0, -0.09);
    return g;
  }, []);

  const bezelGeo = useMemo(() => new THREE.ShapeGeometry(roundedRectShape(4.1, 2.34, 0.04), 8), []);

  // Flat flush UMD door spanning the center back, hinged at the bottom
  const doorGeo = useMemo(() => {
    const s = roundedRectShape(DOOR_W, DOOR_H, 0.04);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: DOOR_DEPTH,
      bevelEnabled: true,
      bevelSize: 0.01,
      bevelThickness: 0.01,
      bevelSegments: 2,
      curveSegments: 24,
    });
    // hinge along the bottom edge; door extends upwards (+y) and backwards (-z)
    g.translate(0, DOOR_H / 2, -DOOR_DEPTH - 0.01);
    return g;
  }, []);

  // Speaker slot geometry (bottom-left and bottom-right of screen)
  const speakerSlotGeo = useMemo(() => {
    return new THREE.ShapeGeometry(roundedRectShape(0.14, 0.05, 0.024), 12);
  }, []);

  /* screen canvas texture */
  const screen = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = SCREEN_W;
    c.height = SCREEN_H;
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.generateMipmaps = true;
    return { canvas: c, ctx: c.getContext('2d')!, tex };
  }, []);
  const regions = useRef<Region[]>([]);
  const screenHover = useRef<string | null>(null);
  const modeRef = useRef<{ mode: ScreenMode; since: number }>({ mode: 'idle', since: 0 });
  const lastDraw = useRef(0);

  const regionAt = (uv: THREE.Vector2 | undefined) => {
    if (!uv) return null;
    const x = uv.x * SCREEN_W;
    const y = (1 - uv.y) * SCREEN_H;
    return regions.current.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)?.id ?? null;
  };

  const legendFlashMap: Record<string, string> = { cross: 'demo', circle: 'eject', triangle: 'github' };

  useFrame((state, dt) => {
    const p = propsRef.current;
    const now = performance.now();
    const t = (now - p.phaseAt) / 1000;
    const elapsed = state.clock.elapsedTime;

    /* ---- screen mode ---- */
    const mode: ScreenMode =
      p.phase === 'idle' ? 'idle' : p.phase === 'inserting' ? 'reading' : p.phase === 'ejecting' ? 'ejecting' : p.homeView ? 'home' : 'loaded';
    if (mode !== modeRef.current.mode) modeRef.current = { mode, since: elapsed };

    if (elapsed - lastDraw.current > 1 / 30) {
      lastDraw.current = elapsed;
      let flashId: string | null = null;
      if (p.flash && now - p.flash.at < 260) {
        flashId = mode === 'home' && p.flash.id === 'cross' ? 'start' : legendFlashMap[p.flash.id] ?? p.flash.id;
      }
      regions.current = drawScreen(screen.ctx, {
        mode,
        project: getProject(p.discId),
        section: p.section,
        shot: p.shot,
        t: elapsed,
        modeT: elapsed - modeRef.current.since,
        hover: screenHover.current,
        flash: flashId,
      });
      screen.tex.needsUpdate = true;
    }

    /* ---- door ---- */
    let doorOpen = false;
    if (p.dragging) doorOpen = true;
    if (p.phase === 'inserting') doorOpen = t < 1.05;
    if (p.phase === 'ejecting') doorOpen = t < 1.0;
    if (door.current) {
      door.current.rotation.x = THREE.MathUtils.damp(door.current.rotation.x, doorOpen ? DOOR_OPEN : 0, doorOpen ? 7 : 10, dt);
    }

    /* ---- disc ---- */
    if (disc.current) {
      const d = disc.current;
      let visible = false;
      let k = 0;
      if (p.phase === 'inserting') {
        visible = true;
        k = ease(clamp01((t - 0.2) / 0.75));
      } else if (p.phase === 'loaded') {
        visible = true;
        k = 1;
      } else if (p.phase === 'ejecting') {
        visible = t < 0.95;
        k = 1 - ease(clamp01((t - 0.3) / 0.6));
      }
      d.visible = visible && !!p.discId;
      d.position.lerpVectors(DISC_START, DISC_LOADED, k);
      d.rotation.z = (1 - k) * 0.6;
      d.rotation.x = (1 - k) * -0.5;
    }

    /* ---- LEDs ---- */
    const busy = p.phase === 'inserting' || p.phase === 'ejecting';
    if (powerLed.current) {
      powerLed.current.color.set('#34f27e');
      powerLed.current.emissive.set('#22c55e');
      powerLed.current.emissiveIntensity = 1.1;
    }
    if (msLed.current) {
      const blink = busy && Math.sin(elapsed * 20) > 0;
      msLed.current.color.set(blink ? '#ff8a1f' : '#3a424c');
      msLed.current.emissive.set(blink ? '#ff6a00' : '#000000');
      msLed.current.emissiveIntensity = blink ? 1.2 : 0;
    }

    /* ---- console transform (zoom / orientation) ---- */
    const g = root.current;
    if (!g) return;
    const loadedFit = Math.min((viewport.width * 0.94) / 7.2, (viewport.height * 0.82) / 3.2);
    const zoomed = p.phase === 'loaded';
    const targetScale = zoomed ? loadedFit : loadedFit * 0.74;
    let rx = 0.12;
    let ry = -0.26;
    let py = 0.15;
    if (p.dragging) {
      rx = 0.5;
      ry = -0.22;
      py = -0.1;
    } else if (p.phase === 'inserting' || p.phase === 'ejecting') {
      rx = 0.42;
      ry = -0.16;
      py = -0.1;
    } else if (zoomed) {
      rx = 0;
      ry = 0;
      py = 0;
    }
    const bob = reducedMotion || zoomed ? 0 : Math.sin(elapsed * 1.1) * 0.05;
    const sway = reducedMotion || zoomed ? 0 : Math.sin(elapsed * 0.6) * 0.025;
    const s = THREE.MathUtils.damp(g.scale.x, targetScale, 4, dt);
    g.scale.setScalar(s);
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, rx, 4, dt);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, ry + sway, 4, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, py + bob, 4, dt);
  });

  const onScreenMove = (e: ThreeEvent<PointerEvent>) => {
    const id = regionAt(e.uv);
    if (id !== screenHover.current) {
      screenHover.current = id;
      document.body.style.cursor = id ? 'pointer' : '';
      const hints: Record<string, string> = {
        demo: '✕ Live Demo',
        eject: '○ Eject Disc',
        github: '△ Open GitHub',
        start: '✕ Open project',
        'shot-next': 'Next screenshot',
        'shot-prev': 'Previous screenshot',
        'sec-0': 'Overview',
        'sec-1': 'Screens',
        'sec-2': 'Tech',
      };
      onHint(id ? hints[id] ?? null : null);
    }
  };

  return (
    <group ref={root} scale={0.8}>
      {/* Slim glossy piano-black PSP shell & brushed silver perimeter frame */}
      <mesh geometry={bodyGeo} material={mats.body} castShadow />
      <mesh geometry={bandGeo} material={mats.silver} />

      {/* Top dot-matrix textured bar between L and R shoulder buttons */}
      <mesh geometry={topBarGeo} material={mats.topGrille} />

      {/* Corner-hugging frosted silver L / R shoulder buttons */}
      <Pressable id="L" hint="L · Previous section" position={[0, 0, 0]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => <mesh geometry={shoulderGeo} scale={[-1, 1, 1]} material={hoverEmissive(mats.shoulder, hover)} />}
      </Pressable>
      <Pressable id="R" hint="R · Next section" position={[0, 0, 0]} travel={0.02} flash={flash} onAction={onAction} onHint={onHint}>
        {({ hover }) => <mesh geometry={shoulderGeo} material={hoverEmissive(mats.shoulder, hover)} />}
      </Pressable>

      {/* Bottom-left wrist-strap loop: shaped like a corner trigger, hollow/empty inside, non-clickable */}
      <mesh geometry={strapLoopGeo} material={mats.silver} raycast={() => null} />

      {/* Screen bezel & interactive widescreen LCD */}
      <mesh geometry={bezelGeo} position={[0, SCREEN_Y, FRONT_Z + 0.002]} material={mats.bezel} />
      <mesh
        position={[0, SCREEN_Y, FRONT_Z + 0.006]}
        onPointerMove={onScreenMove}
        onPointerOut={() => {
          screenHover.current = null;
          document.body.style.cursor = '';
          onHint(null);
        }}
        onClick={(e) => {
          e.stopPropagation();
          const id = regionAt(e.uv);
          if (id) onAction(id);
        }}
      >
        <planeGeometry args={[LCD_W, LCD_H]} />
        <meshBasicMaterial map={screen.tex} toneMapped={false} />
      </mesh>
      {/* Clear acrylic lens reflection over screen */}
      <mesh position={[0, SCREEN_Y, FRONT_Z + 0.011]} raycast={() => null}>
        <planeGeometry args={[4.08, 2.32]} />
        <meshPhysicalMaterial color="#ffffff" transparent opacity={0.05} roughness={0.04} metalness={0} clearcoat={1} depthWrite={false} />
      </mesh>

      {/* Stereo speaker slots below the bottom-left and bottom-right corners of the screen */}
      <mesh geometry={speakerSlotGeo} position={[-2.04, -1.04, FRONT_Z + 0.003]} material={mats.recess} raycast={() => null} />
      <mesh geometry={speakerSlotGeo} position={[2.04, -1.04, FRONT_Z + 0.003]} material={mats.recess} raycast={() => null} />

      {/* Left-side controls: 4-piece split D-Pad + cross-hatched Analog Stick + Left rim LEDs & icons */}
      <DPad mats={mats} flash={flash} onAction={onAction} onHint={onHint} />

      <group position={[-2.48, -0.7, FRONT_Z]}>
        <mesh position={[0, 0, 0.003]} material={mats.collar} raycast={() => null}>
          <ringGeometry args={[0.255, 0.285, 40]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.recess}>
          <cylinderGeometry args={[0.26, 0.26, 0.014, 40]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.026]} material={mats.nub}>
          <cylinderGeometry args={[0.23, 0.24, 0.045, 40]} />
        </mesh>
      </group>

      {/* Left-rim Memory Stick & WLAN icons + LED lenses */}
      <LeftRimIcons position={[-3.02, -0.56, FRONT_Z + 0.004]} />
      <mesh position={[-3.18, -0.44, FRONT_Z + 0.004]} raycast={() => null}>
        <sphereGeometry args={[0.026, 16, 12]} />
        <meshStandardMaterial ref={msLed} color="#3a424c" roughness={0.2} metalness={0.2} />
      </mesh>
      <mesh position={[-3.16, -0.68, FRONT_Z + 0.004]} raycast={() => null} material={mats.ledLensOff}>
        <sphereGeometry args={[0.026, 16, 12]} />
      </mesh>

      {/* Right-side controls: Face Buttons + green POWER & white HOLD indicators */}
      <FaceButtons mats={mats} flash={flash} onAction={onAction} onHint={onHint} />

      <Label
        text="POWER"
        position={[2.62, -0.62, FRONT_Z + 0.004]}
        width={0.46}
        height={0.075}
        color="#66e39b"
        weight={700}
        letterSpacing={2}
        align="right"
      />
      <mesh position={[2.95, -0.62, FRONT_Z + 0.004]} raycast={() => null}>
        <sphereGeometry args={[0.032, 16, 12]} />
        <meshStandardMaterial ref={powerLed} color="#34f27e" emissive="#22c55e" emissiveIntensity={1.1} roughness={0.2} />
      </mesh>

      <Label
        text="HOLD"
        position={[2.56, -0.88, FRONT_Z + 0.004]}
        width={0.44}
        height={0.072}
        color="rgba(218,224,234,0.9)"
        weight={700}
        letterSpacing={2}
        align="right"
      />
      <mesh position={[2.86, -0.88, FRONT_Z + 0.004]} raycast={() => null} material={mats.ledLensOff}>
        <sphereGeometry args={[0.03, 16, 12]} />
      </mesh>

      {/* Stepped bottom control bar (HOME, VOL, PSP logo, Screen, Sound, SELECT, START) */}
      <BottomControlBar mats={mats} flash={flash} onAction={onAction} onHint={onHint} />

      {/* Bottom-right yellow DC power jack */}
      <group position={[2.42, -1.42, -0.02]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mats.yellowPort}>
          <cylinderGeometry args={[0.065, 0.065, 0.1, 24]} />
        </mesh>
      </group>

      {/* ================== FLAT BACK OF CONSOLE ================== */}
      {/* Vertical seam grooves framing the UMD door on the flat back */}
      <mesh position={[-DOOR_W / 2 - 0.015, 0, BACK_Z - 0.002]} material={mats.recess}>
        <boxGeometry args={[0.022, DOOR_H, 0.015]} />
      </mesh>
      <mesh position={[DOOR_W / 2 + 0.015, 0, BACK_Z - 0.002]} material={mats.recess}>
        <boxGeometry args={[0.022, DOOR_H, 0.015]} />
      </mesh>

      {/* White UMD label above top-right of UMD door */}
      <group position={[0.92, 1.39, BACK_Z - 0.004]} rotation={[0, Math.PI, 0]}>
        <Label text="UMD" position={[0, 0, 0]} width={0.34} height={0.085} color="rgba(220,226,236,0.9)" weight={700} letterSpacing={3} />
      </group>

      {/* Flat Center UMD Door (hinged at the bottom) with silver/gray circle ring in the middle and geometric PSP writing */}
      <group ref={door} position={[0, DOOR_PIVOT_Y, BACK_Z]}>
        <mesh geometry={doorGeo} material={mats.back} />
        {/* Gray/silver circular ring in the middle of the flat back */}
        <mesh position={[0, DOOR_H / 2, -DOOR_DEPTH - 0.023]} rotation={[0, Math.PI, 0]} raycast={() => null}>
          <ringGeometry args={[0.84, 1.02, 64]} />
          <meshStandardMaterial color="#e2e7f0" roughness={0.22} metalness={0.65} emissive="#9aa3b2" emissiveIntensity={0.25} />
        </mesh>
        {/* Flat black center inside the gray circle */}
        <mesh position={[0, DOOR_H / 2, -DOOR_DEPTH - 0.022]} rotation={[0, Math.PI, 0]} material={mats.back} raycast={() => null}>
          <circleGeometry args={[0.84, 64]} />
        </mesh>
        {/* Geometric wireframe PSP writing centered inside the gray circle */}
        <group position={[0, DOOR_H / 2, -DOOR_DEPTH - 0.025]} rotation={[0, Math.PI, 0]}>
          <PspLogoDecal position={[0, 0, 0]} width={1.18} height={0.29} color="#eef2f8" />
        </group>
        {/* Inner metal UMD caddy cage attached inside the door (visible when opened from the bottom) */}
        <mesh position={[0, DOOR_H / 2, 0.006]} material={mats.silver} raycast={() => null}>
          <boxGeometry args={[DOOR_W - 0.28, DOOR_H - 0.42, 0.008]} />
        </mesh>
      </group>

      {/* UMD drive bay interior visible when door opens */}
      <mesh position={[0, 0, BACK_Z - 0.002]} rotation={[0, Math.PI, 0]} raycast={() => null}>
        <planeGeometry args={[DOOR_W - 0.12, DOOR_H - 0.16]} />
        <meshStandardMaterial color="#050608" roughness={0.88} />
      </mesh>

      {/* UMD disc being inserted / ejected / loaded */}
      <group ref={disc} visible={false}>
        {discId && <UmdDisc3D projectId={discId} />}
      </group>
    </group>
  );
}

// Pre-warm: ensure every project resolves (helps catch typos in data at dev time).
if (import.meta.env.DEV) PROJECTS.forEach((p) => getProject(p.id));
