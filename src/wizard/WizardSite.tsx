import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { FLOORS } from './content';
import palette from './palette.json';
import { Scene, loadArt } from './scene';
import './wizard.css';

const colours = Object.fromEntries(Object.entries(palette).map(([name, value]) => [`--${name}`, value]));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
const TOP = FLOORS.length - 1;
/** The first floor is reached, wall open, from here on. */
const REACHED = 0.97;

export default function WizardSite() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const travel = useRef<(floor: number) => void>(() => {});
  /** He was sent by a control, so focus follows him to the next floor. */
  const sent = useRef(false);
  const [scene, setScene] = useState<Scene>();
  const live = useRef<Scene>();
  /** Scroll distance from one floor to the next, in CSS pixels. */
  const [track, setTrack] = useState(0);
  const trackRef = useRef(0);
  /** The floor the visitor is resting on, or null between floors. */
  const [floor, setFloor] = useState<number | null>(0);
  const [nearest, setNearest] = useState(0);
  const [freed, setFreed] = useState(false);

  useEffect(() => {
    let alive = true;
    let raf = 0;
    let last = 0;
    let position = 0;
    let velocity = 0;
    let way = 1;
    let heading = 0;
    let tween: { from: number; to: number; start: number; ms: number } | null = null;
    let touching = false;
    let scrolledAt = 0;

    const toScroll = (at: number) => at * trackRef.current;
    const target = () => (trackRef.current ? Math.min(TOP, Math.max(0, window.scrollY / trackRef.current)) : 0);
    const glide = (to: number, ms: number) => (tween = { from: window.scrollY, to: toScroll(to), start: performance.now(), ms });

    travel.current = (to) => {
      if (reduced.matches) return window.scrollTo(0, toScroll(to));
      glide(to, 1200 + 7000 * Math.abs(to - target()));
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
      if (to !== heading) way = Math.sign(to - heading);
      heading = to;
      if (reduced.matches) {
        position = Math.round(to);
      } else {
        // slightly underdamped, so the climb carries a little momentum
        velocity += ((to - position) * 70 - velocity * 13) * dt;
        position = Math.min(TOP, Math.max(0, position + velocity * dt));
        if (Math.abs(to - position) < 0.0005 && Math.abs(velocity) < 0.001) position = to;
        // a wall is never left half open
        if (!tween && !touching && now - scrolledAt > 220 && to > 0.74 && to < 0.998) glide(1, 1300);
      }
      live.current?.render(position, now / 1000, way, reduced.matches);
      setFloor(position < 0.03 ? 0 : position > REACHED ? 1 : null);
      setNearest(Math.round(position));
    };

    const cleanup = [() => cancelAnimationFrame(raf)];
    loadArt().then((art) => {
      if (!alive) return;
      const build = () => {
        const at = target();
        const { clientWidth, clientHeight } = stage.current!;
        const next = new Scene(canvas.current!, art, clientWidth, clientHeight);
        if (live.current) next.freedAt = live.current.freedAt;
        live.current = next;
        trackRef.current = next.ascent * next.scale * 2;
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

  const send = (to: number) => {
    sent.current = true;
    travel.current(to);
  };
  const start = () => send(1);

  const free = () => {
    live.current!.freedAt = performance.now() / 1000;
    setFreed(true);
    stage.current!.querySelector<HTMLElement>('.wz-nav button')!.focus({ preventScroll: true });
  };

  // With nothing focused, Enter starts the climb, and Enter or Space frees what is behind the open wall.
  useEffect(() => {
    if (floor === null || (floor === 1 && freed)) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.target !== document.body || !(event.key === 'Enter' || (event.key === ' ' && floor === 1))) return;
      event.preventDefault();
      (floor === 0 ? start : free)();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [floor, freed]);

  // The control that was pressed disappears with its floor, so focus moves on with the visitor.
  useEffect(() => {
    if (floor === null || !sent.current) return;
    sent.current = false;
    stage.current!.querySelector<HTMLElement>(floor === 0 ? '.wz-start button' : '.wz-free, .wz-nav button')!.focus({ preventScroll: true });
  }, [floor]);

  const px = scene?.scale ?? 3;
  const opening = scene?.opening;
  const cursor = Math.min(4, px);

  return (
    <div className={scene?.wide === false ? 'wz wz-narrow' : 'wz'} style={{ ...colours, '--px': `${px}px`, '--cursor': `url(/wizard/cursor-${cursor}x.png)`, '--cursor-lit': `url(/wizard/cursor-lit-${cursor}x.png)` } as CSSProperties}>
      <main className="wz-stage" ref={stage}>
        <canvas ref={canvas} aria-hidden="true" onClick={() => floor === 0 && start()} />

        <section className="wz-floor wz-title" data-shown={floor === 0}>
          <h1><img src="/wizard/title.png" alt="Wizard Tower" width={176} height={104} /></h1>
          <div className="wz-start"><button className="wz-plaque" type="button" onClick={start}>Press start</button></div>
        </section>

        <section className="wz-floor" data-shown={floor === 1} aria-label={FLOORS[1]}>
          {opening && !freed && <button type="button" className="wz-free" aria-label="Free the sleeping dragon" onClick={free}
            style={{ left: opening.x * px, top: (opening.y - 1) * px, width: opening.w * px, height: opening.h * px }} />}
          <p className="wz-hidden" role="status">{freed && 'The dragon wakes and flies out into the night.'}</p>
        </section>

        <nav className="wz-nav" data-shown={nearest > 0} aria-label="Floors">
          {nearest < TOP && <button key="up" type="button" className="wz-slot" onClick={() => send(nearest + 1)}>
            <img src="/wizard/up.png" alt="" width={18} height={18} /><span className="wz-tip">{`Up: ${FLOORS[nearest + 1]}`}</span>
          </button>}
          <button key="down" type="button" className="wz-slot" onClick={() => send(Math.max(0, nearest - 1))}>
            <img src="/wizard/down.png" alt="" width={18} height={18} /><span className="wz-tip">{`Down: ${FLOORS[Math.max(0, nearest - 1)]}`}</span>
          </button>
        </nav>
      </main>
      <div style={{ height: `calc(100svh + ${track * TOP}px)` }} />
    </div>
  );
}
