import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import { Layer, useDesk, vars } from './parts';
import { get, set, type GadgetId, type View } from './store';
import { cam, onFrame, PERSPECTIVE, reduced, RISE, shadowAt, TILT } from './view';

/** Device artwork is drawn at 4 units per millimetre, for every device, so sizes stay true to each other. */
export const MM = 4;
export const DESK_SCALE = 0.75;

/** A cut through the body at height z. Stacked cuts make the sides solid from every angle. */
export interface Cut { z: number; art: ReactNode }

export interface Device {
  id: GadgetId;
  name: string;
  /** Size in artwork units: width, height, thickness. */
  w: number; h: number; d: number;
  cuts: Cut[];
  front: ReactNode;
  /** Parts that stand up from the front: buttons, knobs, screens. */
  raised?: ReactNode;
  back: ReactNode;
  /** How far the back sheet stays inside the outline, where the back edge is rounded. */
  rim?: number;
  /** Parts that stand up from the back. */
  raisedBack?: ReactNode;
  edges?: Partial<Record<'top' | 'bottom' | 'left' | 'right', ReactNode>>;
  /** Flat side faces placed by the device itself. */
  faces?: ReactNode;
  /** What each view is called on this device. */
  views: Partial<Record<View, string>>;
  outline: string;
  /** Extra turn, so that a device lying on its side stands upright in a view. */
  rolls?: Partial<Record<View, number>>;
}

export const cutsBetween = (from: number, to: number, count: number, art: (t: number) => ReactNode): Cut[] =>
  Array.from({ length: count }, (_, i) => ({ z: from + ((to - from) * i) / Math.max(1, count - 1), art: art(i / Math.max(1, count - 1)) }));

/** The same outline drawn a little smaller all round, for rounded and chamfered edges. */
export const inset = (d: string, w: number, h: number, by: number, fill: string) => (
  <path d={d} fill={fill} transform={`translate(${by} ${by}) scale(${(w - 2 * by) / w} ${(h - 2 * by) / h})`} />
);

const rad = (deg: number) => (deg * Math.PI) / 180;
const POSES: Record<View, [pitch: number, yaw: number]> = {
  front: [0, 0], back: [0, 180], top: [-80, 0], bottom: [80, 0], left: [0, 80], right: [0, -80],
};
/** Where the device in hand is heading. A drag moves it freely, a view button sets it. */
export const pose = { pitch: 0, yaw: 0, roll: 0 };
export const aim = (view: View, roll = pose.roll) => { [pose.pitch, pose.yaw] = POSES[view]; pose.roll = roll; };

export function heldTransform(w: number, h: number, zoom: number, at: { x: number; y: number }, most = 1.65, deep = 0) {
  const fit = Math.min((cam.w - 12) / w, (cam.h - 150) / h, most);
  // What stands closer to the eye looks bigger, so deep things are held a little further away.
  const size = (fit * zoom) / (1 + (fit * deep) / (PERSPECTIVE - RISE));
  const s = (size * (PERSPECTIVE - RISE)) / (PERSPECTIVE * cam.k);
  const x = -cam.x / cam.k + at.x * s, y = (RISE * Math.sin(rad(TILT)) - cam.y) / cam.k + at.y * s;
  return `translate3d(${x}px, ${y}px, ${(RISE * Math.cos(rad(TILT))) / cam.k}px) rotateX(${-TILT}deg) scale3d(${s}, ${s}, ${s})`;
}
/** Width, height and depth as seen in a view. */
function seen({ w, h, d, rolls }: Device, view: View): [number, number, number] {
  const [a, b, deep] = view === 'front' || view === 'back' ? [w, h, d] : view === 'top' || view === 'bottom' ? [w, d, h / 2] : [d, h, w / 2];
  return Math.abs(rolls?.[view] ?? 0) === 90 ? [b, a, deep] : [a, b, deep];
}
/** Fills the gaps between cuts while an edge is looked at. */
const denser = (cuts: Cut[], d: number) => cuts.flatMap((cut, i) => {
  const gap = (cuts[i + 1]?.z ?? cut.z) - cut.z, n = Math.max(1, Math.round(gap / Math.max(3.4, d / 40)));
  return Array.from({ length: n }, (_, k) => ({ z: cut.z + (gap * k) / n, art: cut.art }));
});

/** Lies on the desk with all the other shadows, under every device. */
export function SolidShadow({ device: { id, w, h, d, outline }, x, y, scale = DESK_SCALE }: { device: Device; x: number; y: number; scale?: number }) {
  const held = useDesk((s) => s.held === id);
  const cast = shadowAt(x, y);
  const shade = { left: x - w / 2, top: y - h / 2, width: w, height: h };
  const Shape = ({ blur }: { blur: number }) => (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} style={{ filter: `blur(${blur}px)`, overflow: 'visible' }} aria-hidden="true"><path d={outline} fill="var(--shadow)" /></svg>
  );
  return (
    <>
      <i className="shadow contact" style={{ ...shade, transform: `translate3d(${cast.x * 5}px, ${cast.y * 5}px, .4px) scale(${scale})`, opacity: held ? 0 : undefined }}><Shape blur={5} /></i>
      <i className="shadow cast-far" style={{
        ...shade,
        transform: held
          ? `translate3d(${-cam.x / cam.k - x + cast.x * 110}px, ${-cam.y / cam.k - y + cast.y * 110}px, .5px) scale(${scale * 1.35})`
          : `translate3d(${cast.x * Math.min(d, 110) * scale * 0.7}px, ${cast.y * Math.min(d, 110) * scale * 0.7}px, .5px) scale(${scale})`,
        opacity: held ? 0.26 : undefined,
      }}><Shape blur={held ? 40 : 11} /></i>
    </>
  );
}

export function Solid({ device, x, y, scale = DESK_SCALE }: { device: Device; x: number; y: number; scale?: number }) {
  const { id, name, w, h, d, cuts, front, raised, back, raisedBack, edges, rolls, faces, rim = 0 } = device;
  const held = useDesk((s) => s.held === id);
  const view = useDesk((s) => (s.held === id ? s.view : 'front'));
  const zoom = useDesk((s) => (s.held === id ? s.zoom : 1));
  const look = useDesk((s) => (s.held === id ? s.look : null)) ?? { x: 0, y: 0 };
  const box = useRef<HTMLDivElement>(null);
  const turning = useRef<HTMLDivElement>(null);
  const pick = useRef<HTMLButtonElement>(null);
  const wasHeld = useRef(false);
  const drag = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null);
  const cast = shadowAt(x, y);
  const [across, tall, deep] = seen(device, view);
  const edgeOn = view !== 'front' && view !== 'back';
  const sheets = held ? (edgeOn ? denser(cuts, d) : cuts) : cuts.filter((_, i) => cuts.length < 7 || cuts.length > 20 || i % 2 === 0);

  useEffect(() => {
    if (held) box.current!.focus({ preventScroll: true });
    else if (wasHeld.current && (document.activeElement === document.body || box.current!.contains(document.activeElement))) pick.current!.focus({ preventScroll: true });
    wasHeld.current = held;
  }, [held]);

  // The pose eases towards its goal every frame, whether a drag or a view button set it.
  useEffect(() => {
    if (held) aim(view, rolls?.[view] ?? 0);
  }, [held, view, rolls]);
  useEffect(() => {
    let pitch = 0, yaw = 0, roll = 0;
    let last = 0;
    return onFrame((now) => {
      const ease = reduced.matches ? 1 : 1 - Math.exp((last - now) / 95);
      last = now;
      const goal = get().held === id ? pose : { pitch: 0, yaw: 0, roll: 0 };
      if (Math.abs(goal.pitch - pitch) + Math.abs(goal.yaw - yaw) + Math.abs(goal.roll - roll) < 0.05) return;
      pitch += (goal.pitch - pitch) * ease;
      yaw += (goal.yaw - yaw) * ease;
      roll += (goal.roll - roll) * ease;
      turning.current!.style.transform = `translateZ(${d / 2}px) rotateZ(${roll}deg) rotateX(${pitch}deg) rotateY(${yaw}deg) translateZ(${-d / 2}px)`;
      // A flat edge panel stands proud of rounded corners, so it only shows when it is looked at.
      const facing = { top: -Math.sin(rad(pitch)), bottom: Math.sin(rad(pitch)), left: Math.sin(rad(yaw)) * Math.cos(rad(pitch)), right: -Math.sin(rad(yaw)) * Math.cos(rad(pitch)) };
      turning.current!.querySelectorAll<SVGElement>('[data-edge]').forEach((el) => { el.style.visibility = facing[el.dataset.edge as keyof typeof facing] > 0.4 ? '' : 'hidden'; });
    });
  }, [id, d]);

  const onPointerDown = (e: PointerEvent) => {
    if (!held) return;
    e.stopPropagation();
    if ((e.target as HTMLElement).closest('button,[role=slider]')) return;
    drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    box.current!.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const from = drag.current;
    if (!from || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!from.moved && Math.hypot(dx, dy) < 6) return;
    drag.current = { ...from, x: e.clientX, y: e.clientY, moved: true };
    if (zoom > 1) {
      const limit = { x: (w * (zoom - 1)) / zoom / 2, y: (h * (zoom - 1)) / zoom / 2 };
      const size = box.current!.getBoundingClientRect().width / w;
      const at = get().look ?? { x: 0, y: 0 };
      set({ look: { x: Math.max(-limit.x, Math.min(limit.x, at.x + dx / size)), y: Math.max(-limit.y, Math.min(limit.y, at.y + dy / size)) } });
      return;
    }
    // Seen through the extra turn, a sideways drag still turns it sideways.
    const c = Math.cos(rad(pose.roll)), s = Math.sin(rad(pose.roll));
    pose.yaw += (dx * c + dy * s) * 0.45;
    pose.pitch = Math.max(-88, Math.min(88, pose.pitch - (dy * c - dx * s) * 0.45));
  };
  const onPointerUp = () => { drag.current = null; };

  return (
    <div ref={box} className={`gadget ${held ? 'held' : ''}`} role="group" aria-label={name} tabIndex={-1} data-device={id}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
      onKeyDown={(e) => {
        if (e.target !== box.current) return;
        const by = { ArrowLeft: [0, -12], ArrowRight: [0, 12], ArrowUp: [12, 0], ArrowDown: [-12, 0] }[e.key];
        if (!by) return;
        e.preventDefault();
        pose.pitch = Math.max(-88, Math.min(88, pose.pitch + by[0]));
        pose.yaw += by[1];
      }}
      style={{
        left: -w / 2, top: -h / 2, width: w, height: h, ...vars({ '--cx': cast.x, '--cy': cast.y }),
        transform: held ? heldTransform(across, tall, zoom, look, edgeOn && d < 150 ? 2 : 1.5, deep) : `translate3d(${x}px, ${y}px, 1px) rotateX(0deg) scale3d(${scale}, ${scale}, ${scale})`,
      }}>
      <div ref={turning} className="turning">
        {/* First in the page: Chrome sorts the cuts around these sheets only when they come first. */}
        {held && (
          <>
            {faces}
            {edges?.top && <Edge side="top" w={w} h={d} at="translate3d(0, -2px, 0) rotateX(90deg)">{edges.top}</Edge>}
            {edges?.bottom && <Edge side="bottom" w={w} h={d} at={`translate3d(0, ${h + 2}px, ${d}px) rotateX(-90deg)`}>{edges.bottom}</Edge>}
            {edges?.left && <Edge side="left" w={d} h={h} at="translate3d(-2px, 0, 0) rotateY(-90deg)">{edges.left}</Edge>}
            {edges?.right && <Edge side="right" w={d} h={h} at={`translate3d(${w + 2}px, 0, ${d}px) rotateY(90deg)`}>{edges.right}</Edge>}
          </>
        )}
        {sheets.map(({ z, art }) => <Layer key={z} z={z} w={w} h={h}>{art}</Layer>)}
        <div className="side" {...(held ? {} : ({ inert: '' } as object))}>
          <Layer z={d} w={w} h={h}>{front}</Layer>
          {raised}
        </div>
        {held && (
          <div className="side" style={{ transform: `translate3d(${w}px, 0, 0) rotateY(180deg)`, transformOrigin: '0 0' }}>
            <Layer z={0.6} w={w} h={h}><g transform={`translate(${rim} ${rim}) scale(${(w - 2 * rim) / w} ${(h - 2 * rim) / h})`}>{back}</g></Layer>
            {raisedBack}
          </div>
        )}
      </div>
      {!held && <button ref={pick} type="button" className="pick" aria-label={`pick up the ${name}`} data-place={id}
        style={{ transform: `translateZ(${d + 60}px)` }} onClick={() => set({ held: id, view: 'front', zoom: 1, look: null })} />}
    </div>
  );
}

/** With a `side` it only shows when that side is looked at. Without one it is a real flat face. */
export const Edge = ({ side, w, h, at, children }: { side?: 'top' | 'bottom' | 'left' | 'right'; w: number; h: number; at: string; children: ReactNode }) => (
  <svg className="layer mat edge" data-edge={side} viewBox={`0 0 ${w} ${h}`} width={w * 2} height={h * 2} style={{ transform: `${at} scale(.5)`, transformOrigin: '0 0', visibility: side && 'hidden' }} aria-hidden="true">{children}</svg>
);
