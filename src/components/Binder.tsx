import { useRef } from 'react';
import { PROJECTS, type ProjectId } from '../data/projects';
import { UmdDiscArt } from './UmdDiscArt';

interface BinderProps {
  /** Disc currently inside (or animating into/out of) the console. */
  inConsole: ProjectId | null;
  draggingId: ProjectId | null;
  returningId: ProjectId | null;
  busy: boolean;
  onQuickLoad: (id: ProjectId) => void;
  onDragStart: (id: ProjectId, x: number, y: number, offsetX: number, offsetY: number, origin: DOMRect) => void;
  onDragMove: (x: number, y: number) => void;
  onDragEnd: (x: number, y: number, cancelled: boolean) => void;
}

const DRAG_THRESHOLD = 4;

export function Binder({ inConsole, draggingId, returningId, busy, onQuickLoad, onDragStart, onDragMove, onDragEnd }: BinderProps) {
  const track = useRef<{ id: ProjectId; x: number; y: number; started: boolean; ended: boolean } | null>(null);
  const swallowClick = useRef(false);

  return (
    <aside className="binder" aria-labelledby="binder-title">
      <div className="binder__zipper-rim" aria-hidden="true" />
      <div className="binder__interior">
        <div className="binder__head">
          <h2 id="binder-title">UMD Disc Case</h2>
          <p className="binder__sub">Drag a UMD from its mesh pocket into the PSP, or click to load.</p>
        </div>

        <ul className="binder__list">
          {PROJECTS.map((p, idx) => {
            const loaded = inConsole === p.id;
            const lifted = draggingId === p.id;
            const empty = loaded || lifted;
            // Subtle organic tilt per pocket like real discs tucked into a fabric case
            const tilt = idx % 2 === 0 ? -2.5 : 2.2;
            return (
              <li
                key={p.id}
                className={`sleeve${empty ? ' sleeve--empty' : ''}${returningId === p.id ? ' sleeve--return' : ''}`}
                style={{ '--disc-tilt': `${tilt}deg` } as React.CSSProperties}
              >
                <button
                  type="button"
                  className="sleeve__disc"
                  disabled={loaded}
                  aria-label={loaded ? `${p.title} is in the console` : `Load ${p.title} (${p.category}) into the console`}
                  aria-describedby="binder-title"
                  onPointerDown={(e) => {
                    if (e.button !== 0 || loaded) return;
                    track.current = { id: p.id, x: e.clientX, y: e.clientY, started: false, ended: false };
                    e.currentTarget.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    const tr = track.current;
                    if (!tr || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
                    if (!tr.started) {
                      if (Math.hypot(e.clientX - tr.x, e.clientY - tr.y) < DRAG_THRESHOLD) return;
                      tr.started = true;
                      const rect = e.currentTarget.getBoundingClientRect();
                      onDragStart(p.id, e.clientX, e.clientY, tr.x - rect.left, tr.y - rect.top, rect);
                    }
                    onDragMove(e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    const tr = track.current;
                    if (tr?.started && !tr.ended) {
                      tr.ended = true;
                      swallowClick.current = true;
                      onDragEnd(e.clientX, e.clientY, false);
                    }
                  }}
                  onLostPointerCapture={(e) => {
                    const tr = track.current;
                    if (tr?.started && !tr.ended) {
                      tr.ended = true;
                      onDragEnd(e.clientX, e.clientY, true);
                    }
                    track.current = null;
                  }}
                  onClick={() => {
                    if (swallowClick.current) {
                      swallowClick.current = false;
                      return;
                    }
                    if (!busy) onQuickLoad(p.id);
                  }}
                >
                  {/* UMD Cartridge tucked inside the pocket */}
                  <span className="sleeve__umd-wrap">
                    <UmdDiscArt project={p} size={114} />
                  </span>

                  {/* Black diamond-mesh net pocket + stitched horizontal elastic strap over lower half */}
                  <span className="sleeve__pocket" aria-hidden="true">
                    <span className="sleeve__strap" />
                    <span className="sleeve__mesh" />
                  </span>

                  {/* Subtle woven label tag at the bottom of the mesh pocket */}
                  <span className="sleeve__meta">
                    <span className="sleeve__title">
                      {p.title} <span className="sleeve__cat">/ {loaded ? 'In console' : p.purpose}</span>
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      {/* Metallic zipper slider at bottom of the case */}
      <div className="binder__zip-pull" aria-hidden="true">
        <span className="binder__zip-slider" />
      </div>
    </aside>
  );
}
