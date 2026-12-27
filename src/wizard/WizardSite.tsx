import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import Book from './Book';
import { FLOORS, books, robes, runes, spells } from './content';
import palette from './palette.json';
import { Scene, loadArt, type Robe, type Spell } from './scene';
import './wizard.css';

const colours = Object.fromEntries(Object.entries(palette).map(([name, value]) => [`--${name}`, value]));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const TOP = FLOORS.length - 1;
/** Share of the way to the next floor during which a floor is still at rest. */
const REST = 0.16;

const Tip = ({ name, note }: { name: string; note?: string }) => (
  <span className="wz-tip"><b>{name}</b>{note && <span>{note}</span>}</span>
);

export default function WizardSite() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const travel = useRef<(floor: number) => void>(() => {});
  const viaStart = useRef(false);
  const [scene, setScene] = useState<Scene>();
  const live = useRef<Scene>();
  const [track, setTrack] = useState({ gate: 0, floor: 0 });
  const trackRef = useRef(track);
  /** The floor the visitor is resting on, or null between floors. */
  const [floor, setFloor] = useState<number | null>(0);
  const [nearest, setNearest] = useState(0);
  const [robe, setRobe] = useState<Robe>('violet');
  const [spell, setSpell] = useState<Spell>();
  const [open, setOpen] = useState<(typeof books)[number]>();

  useEffect(() => {
    let alive = true;
    let raf = 0;
    let last = 0;
    let position = 0;
    let velocity = 0;
    let tween: { from: number; to: number; start: number; ms: number } | null = null;
    let touching = false;
    let scrolledAt = 0;

    const toScroll = (at: number) => {
      const { gate, floor } = trackRef.current;
      return at <= 1 ? at * gate : gate + (at - 1) * floor;
    };
    const target = () => {
      const { gate, floor } = trackRef.current;
      if (!gate) return 0;
      const y = window.scrollY;
      return Math.min(TOP, Math.max(0, y <= gate ? y / gate : 1 + (y - gate) / floor));
    };
    const glide = (to: number, ms: number) => (tween = { from: window.scrollY, to: toScroll(to), start: performance.now(), ms });

    travel.current = (to) => {
      if (reduced.matches) return window.scrollTo(0, toScroll(to));
      const from = target();
      glide(to, from < 1 && to === 1 ? 4200 : 2200);
    };
    const cancel = () => (tween = null);
    const touch = (event: TouchEvent) => {
      touching = event.touches.length > 0;
      if (touching) tween = null;
    };
    const scrolled = () => (scrolledAt = performance.now());

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (tween) {
        const t = Math.min(1, (now - tween.start) / tween.ms);
        window.scrollTo(0, tween.from + (tween.to - tween.from) * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2));
        if (t === 1) tween = null;
      }
      const to = target();
      if (reduced.matches) {
        position = Math.round(to);
      } else {
        // slightly underdamped, so the climb carries a little momentum
        velocity += ((to - position) * 70 - velocity * 13) * dt;
        position = Math.min(TOP, Math.max(0, position + velocity * dt));
        if (Math.abs(to - position) < 0.0005 && Math.abs(velocity) < 0.001) position = to;
        // nobody should be left standing in the middle of a spell
        const base = Math.floor(to);
        const part = to - base;
        if (!tween && !touching && now - scrolledAt > 220 && part > (base === 0 ? 0.6 : REST) && part < 0.998) glide(part > (base === 0 ? 0.7 : 0.4) ? base + 1 : base, 1300);
      }
      live.current?.render(position, now / 1000, reduced.matches);
      const base = Math.floor(position + 0.03);
      setFloor(position - base < (base === 0 ? 0.05 : REST) ? base : null);
      setNearest(Math.round(position));
    };

    const cleanup = [() => cancelAnimationFrame(raf)];
    loadArt().then((art) => {
      if (!alive) return;
      const build = () => {
        const at = target();
        const { clientWidth, clientHeight } = stage.current!;
        const next = new Scene(canvas.current!, art, clientWidth, clientHeight);
        if (live.current) next.robe = live.current.robe;
        live.current = next;
        trackRef.current = { gate: next.ascent * next.scale * 1.6, floor: clientHeight * 1.5 };
        setTrack(trackRef.current);
        setScene(next);
        // keep the visitor on the same floor when the window changes size
        requestAnimationFrame(() => at > 0 && window.scrollTo(0, toScroll(at)));
      };
      build();
      const observer = new ResizeObserver(() => {
        const { clientWidth, clientHeight } = stage.current!;
        if (canvas.current!.dataset.size !== `${clientWidth}x${clientHeight}`) build();
        canvas.current!.dataset.size = `${clientWidth}x${clientHeight}`;
      });
      observer.observe(stage.current!);
      cleanup.push(() => observer.disconnect());
      raf = requestAnimationFrame(loop);
    });

    window.addEventListener('scroll', scrolled, { passive: true });
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', touch, { passive: true });
    window.addEventListener('touchend', touch, { passive: true });
    return () => {
      alive = false;
      cleanup.forEach((fn) => fn());
      window.removeEventListener('scroll', scrolled);
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', touch);
      window.removeEventListener('touchend', touch);
    };
  }, []);

  const start = () => {
    viaStart.current = true;
    travel.current(1);
  };

  useEffect(() => {
    if (floor !== 0) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && event.target === document.body) start();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [floor]);

  // The control that was pressed disappears with its floor, so focus moves on with the visitor.
  useEffect(() => {
    if (floor === 0 && document.activeElement?.closest('.wz-nav')) stage.current!.querySelector<HTMLElement>('.wz-start button')!.focus({ preventScroll: true });
    if (floor === 1 && viaStart.current) {
      viaStart.current = false;
      stage.current!.querySelector<HTMLElement>('#floor-1')!.focus({ preventScroll: true });
    }
  }, [floor]);

  const px = scene?.scale ?? 3;
  const at = (box?: { x: number; y: number; w: number; h: number }): CSSProperties =>
    box ? { left: box.x * px, top: (box.y - 1) * px, width: box.w * px, height: box.h * px } : {};
  const section = (n: number, className: string, children: ReactNode) => (
    <section className={`wz-floor ${className}`} data-shown={floor === n} aria-labelledby={`floor-${n}`}>{children}</section>
  );
  const cursor = Math.min(4, px);

  return (
    <div className={scene?.wide === false ? 'wz wz-narrow' : 'wz'} style={{ ...colours, '--px': `${px}px`, '--cursor': `url(/wizard/cursor-${cursor}x.png)`, '--cursor-lit': `url(/wizard/cursor-lit-${cursor}x.png)` } as CSSProperties}>
      <main className="wz-stage" ref={stage}>
        <canvas ref={canvas} aria-hidden="true" onClick={() => floor === 0 && start()} />

        <section className="wz-floor wz-title" data-shown={floor === 0}>
          <h1><img src="/wizard/title.png" alt="Wizard Tower" width={176} height={104} /></h1>
          <div className="wz-start"><button className="wz-plaque" type="button" onClick={start}>Press start</button></div>
        </section>

        {section(1, 'wz-robing', <>
          <div className="wz-scroll">
            <h2 id="floor-1" tabIndex={-1}>{FLOORS[1]}</h2>
            <p>Pick a robe. You keep it for the rest of the climb.</p>
          </div>
          {robes.map((r, i) => (
            <button key={r.id} type="button" className="wz-spot" style={at(scene?.spots.robes[i])} aria-pressed={robe === r.id}
              onClick={() => { setRobe(r.id); live.current!.robe = r.id; }}>
              <Tip name={r.name} note={r.note} />
            </button>
          ))}
        </>)}

        {section(2, '', <>
          <div className="wz-scroll">
            <h2 id="floor-2">{FLOORS[2]}</h2>
            <p>Three of these books open.</p>
          </div>
          {books.map((book, i) => (
            <button key={book.id} type="button" className="wz-spot wz-tome" style={at(scene?.spots.tomes[i])} onClick={() => setOpen(book)}>
              <span className="wz-label">{book.title}</span>
            </button>
          ))}
        </>)}

        {section(3, '', <div className="wz-menu">
          <h2 id="floor-3">{FLOORS[3]}</h2>
          <ul>
            {spells.map((s) => (
              <li key={s.id}>
                <button type="button" onClick={() => { setSpell(s.id); live.current!.cast(s.id, performance.now() / 1000); }}>
                  <span className="wz-slot"><img src={`/wizard/spell-${s.id}.png`} alt="" width={18} height={18} /></span>
                  <span>{s.name}</span>
                </button>
              </li>
            ))}
          </ul>
          <p aria-live="polite">{spells.find((s) => s.id === spell)?.note ?? 'Pick a spell to cast it.'}</p>
        </div>)}

        {section(4, '', <>
          <h2 id="floor-4" className="wz-carved">{FLOORS[4]}</h2>
          {runes.map((rune, i) => (
            <a key={rune.id} className="wz-spot wz-rune" style={at(scene?.spots.runes[i])} href={rune.href} {...(rune.id === 'email' ? {} : { target: '_blank', rel: 'noreferrer' })}>
              <span className="wz-label">{rune.name}</span>
            </a>
          ))}
        </>)}

        <nav className="wz-nav" data-shown={nearest > 0} aria-label="Floors">
          {nearest < TOP && <button key="up" type="button" className="wz-slot" onClick={() => travel.current(nearest + 1)}>
            <img src="/wizard/up.png" alt="" width={18} height={18} /><Tip name={`Up: ${FLOORS[nearest + 1]}`} />
          </button>}
          <button key="down" type="button" className="wz-slot" onClick={() => travel.current(Math.max(0, nearest - 1))}>
            <img src="/wizard/down.png" alt="" width={18} height={18} /><Tip name={`Down: ${FLOORS[Math.max(0, nearest - 1)]}`} />
          </button>
        </nav>
      </main>
      {open && <Book project={open} spread={scene!.wide} onClose={() => setOpen(undefined)} />}
      <div style={{ height: `calc(100svh + ${track.gate + track.floor * (TOP - 1)}px)` }} />
    </div>
  );
}
