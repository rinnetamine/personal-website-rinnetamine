import { stopEverything, toggleMute } from './audio';
import { useDesk } from './parts';
import { set, type View } from './store';
import { aim } from './view';

export const putBack = () => set({ held: null, view: 'front', zoom: 1, look: null });

const GLYPHS: Record<View, string> = {
  front: 'M5 6H19V18H5Z', back: 'M5 6H19V18H5ZM9 6L5 10M13 6L5 14M17 6L7 16M19 8L9 18M19 12L13 18',
  top: 'M5 9H19V18H5ZM4 5.500H20', bottom: 'M5 6H19V15H5ZM4 18.500H20', left: 'M9 6H19V18H9ZM5.500 5V19', right: 'M5 6H15V18H5ZM18.500 5V19',
};
/** Turns, magnifies and puts back whatever is in hand. */
export function ViewBar({ views }: { views: Partial<Record<View, string>> }) {
  const view = useDesk((s) => s.view);
  const zoom = useDesk((s) => s.zoom);
  const held = useDesk((s) => s.held);
  return (
    <div className="viewbar" role="group" aria-label="turn it over" onPointerDown={(e) => e.stopPropagation()}>
      {(Object.entries(views) as [View, string][]).map(([side, name]) => (
        <button key={side} type="button" data-view={side} aria-pressed={view === side} aria-label={`${side}: ${name}`}
          onClick={() => { set({ view: side, look: null }); if (view === side) aim(side); }}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={GLYPHS[side]} fillRule="evenodd" className={side === 'front' ? 'full' : ''} /></svg><span>{name}</span>
        </button>
      ))}
      {held !== 'd20' && <button type="button" data-zoom={zoom} aria-label={`magnify, now ${zoom} times`} onClick={() => set({ zoom: zoom === 4 ? 1 : zoom * 2, look: null })}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M10 4a6 6 0 1 0 .010 0M14.500 14.500L20 20M7.500 10H12.500M10 7.500V12.500" /></svg><span>{zoom}x</span>
      </button>}
      <button type="button" data-putback="" aria-label="put it back" onClick={putBack}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 4V15M7 10.500L12 15.500 17 10.500M4 19.500H20" /></svg><span>put back</span>
      </button>
    </div>
  );
}

export function Panel() {
  const muted = useDesk((s) => s.muted);
  return (
    <div className="panel" role="group" aria-label="desk sound" onPointerDown={(e) => e.stopPropagation()}>
      <button type="button" role="switch" aria-checked={muted} aria-label="mute" onClick={toggleMute} className={muted ? 'on' : ''}><i /><span>mute</span></button>
      <button type="button" aria-label="stop everything" onClick={stopEverything} className="halt"><i /><span>stop all</span></button>
    </div>
  );
}
