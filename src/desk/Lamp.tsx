import { lampClick } from './audio';
import { get, set } from './store';
import { Layer, press, Screw, Slab, useDesk } from './parts';
import { LIGHT } from './view';

const BASE = { x: 128, y: 196 };
const TOP = 226;
const flick = () => { const lamp = !get().lamp; set({ lamp }); lampClick(lamp); };

/** Seen from above: a weighted foot with the switch, a post, an arm and the shade. */
export function Lamp() {
  const on = useDesk((s) => s.lamp);
  const post = { x: BASE.x - 34, y: BASE.y - 58 };
  const dx = LIGHT.x - post.x, dy = LIGHT.y - post.y;
  const length = Math.hypot(dx, dy), angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <div className="lamp">
      <i className="foot-shadow" style={{ left: BASE.x - 92, top: BASE.y - 92 }} />
      <Slab from={2} to={16} gap={3.500} x={BASE.x - 92} y={BASE.y - 92} w={184} h={184}><circle cx={BASE.x} cy={BASE.y} r="90" fill="var(--metal-side)" /></Slab>
      <Layer z={16} x={BASE.x - 92} y={BASE.y - 92} w={184} h={184}>
        <circle cx={BASE.x} cy={BASE.y} r="90" fill="url(#brushed)" stroke="#f7f8f8" />
        {Array.from({ length: 13 }, (_, i) => <circle key={i} cx={BASE.x} cy={BASE.y} r={12 + i * 6} fill="none" stroke={i % 2 ? '#fff' : '#8d9295'} strokeOpacity=".22" strokeWidth=".8" />)}
        <circle cx={BASE.x} cy={BASE.y} r="83" fill="none" stroke="#7b8083" strokeOpacity=".6" />
        <rect x={BASE.x - 32} y={BASE.y - 15} width="64" height="82" rx="8" fill="#15181a" stroke="#5a5f62" />
        <Screw x={BASE.x + 64} y={BASE.y - 22} r={4.500} /><Screw x={BASE.x - 66} y={BASE.y + 20} r={4.500} turn={50} />
        <text className="label" x={BASE.x} y={BASE.y + 79} fontSize="8" textAnchor="middle" fill="#3b4043">lamp 6w</text>
      </Layer>
      <Layer z={17} glow x={BASE.x - 92} y={BASE.y - 92} w={184} h={184}><circle className="pilot" cx={BASE.x + 46} cy={BASE.y + 26} r="3.500" /></Layer>
      <button type="button" role="switch" aria-checked={on} aria-label="desk lamp" className={`rocker ${on ? 'on' : ''}`} style={{ left: BASE.x - 27, top: BASE.y - 10 }} {...press(flick)}>
        <i className="rock mat"><b /><em /></i>
      </button>
      <Slab from={16} to={TOP} gap={9} x={post.x - 12} y={post.y - 12} w={24} h={24}><circle cx={post.x} cy={post.y} r="8" fill="#8f9497" /><path d={`M${post.x - 5} ${post.y - 5}a7 7 0 0 1 6-2`} stroke="#eef0f0" strokeWidth="2" fill="none" /></Slab>
      {[TOP, TOP + 4, TOP + 8].map((z, i) => (
        <i key={z} className="arm mat" style={{ left: post.x, top: post.y - 6, width: length, transform: `translateZ(${z}px) rotate(${angle}deg)`, background: i === 2 ? undefined : '#7f8487' }} />
      ))}
      <Slab from={TOP + 2} to={TOP + 14} x={post.x - 16} y={post.y - 16} w={32} h={32}><circle cx={post.x} cy={post.y} r="14" fill="#202426" stroke="#4d5356" /></Slab>
      <Layer z={TOP + 14} x={post.x - 16} y={post.y - 16} w={32} h={32}><circle cx={post.x} cy={post.y} r="14" fill="#2a2e31" stroke="#565c5f" /><Screw x={post.x} y={post.y} r={6} /></Layer>
      {/* shade: rings narrowing towards the top */}
      <div className="shade" onPointerDown={(e) => { if (e.button === 0) flick(); }}>
        <Layer z={LIGHT.height - 62} glow x={LIGHT.x - 86} y={LIGHT.y - 86} w={172} h={172}><circle cx={LIGHT.x} cy={LIGHT.y} r="84" className="bulb" /></Layer>
        {Array.from({ length: 16 }, (_, i) => {
          const t = i / 15;
          const r = 84 - 44 * t ** 1.7;
          return (
            <Layer key={i} z={LIGHT.height - 60 + t * 64} x={LIGHT.x - 86} y={LIGHT.y - 86} w={172} h={172}>
              <circle cx={LIGHT.x} cy={LIGHT.y} r={r} fill={`color-mix(in srgb, var(--ink) ${100 - 14 * t}%, #fff)`} />
              <path d={`M${LIGHT.x - r * 0.98} ${LIGHT.y - r * 0.1}A${r} ${r} 0 0 1 ${LIGHT.x + r * 0.1} ${LIGHT.y - r * 0.98}`} fill="none" stroke="#fff" strokeOpacity={0.05 + 0.12 * t} strokeWidth="3" />
            </Layer>
          );
        })}
        <Layer z={LIGHT.height + 5} x={LIGHT.x - 86} y={LIGHT.y - 86} w={172} h={172}>
          <circle cx={LIGHT.x} cy={LIGHT.y} r="40" fill="color-mix(in srgb, var(--ink) 84%, #fff)" stroke="color-mix(in srgb, var(--ink) 65%, #fff)" />
          {Array.from({ length: 12 }, (_, i) => <rect key={i} x="-1.500" y="-33" width="3" height="13" rx="1.500" fill="#0d0f10" transform={`translate(${LIGHT.x} ${LIGHT.y}) rotate(${i * 30})`} />)}
          <circle cx={LIGHT.x} cy={LIGHT.y} r="13" fill="url(#steel)" /><Screw x={LIGHT.x} y={LIGHT.y} r={5} />
        </Layer>
      </div>
    </div>
  );
}
