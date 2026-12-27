import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { career } from '../data/characterSheet';
import palette from './palette.json';
import { Scene, loadArt } from './scene';
import './wizard.css';

const colours = Object.fromEntries(Object.entries(palette).map(([name, value]) => [`--${name}`, value]));
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

type Place = 'gate' | 'climb' | 'next';

export default function WizardSite() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const startButton = useRef<HTMLButtonElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const travel = useRef<(to: 0 | 1) => void>(() => {});
  const [scale, setScale] = useState(3);
  const [wide, setWide] = useState(true);
  const [track, setTrack] = useState(0);
  const [place, setPlace] = useState<Place>('gate');

  useEffect(() => {
    let scene: Scene | undefined;
    let alive = true;
    let raf = 0;
    let last = 0;
    let position = 0;
    let velocity = 0;
    let tween: { from: number; to: number; start: number; ms: number } | null = null;

    const range = () => document.documentElement.scrollHeight - window.innerHeight;
    const target = () => (range() > 0 ? Math.min(1, Math.max(0, window.scrollY / range())) : 0);

    travel.current = (to) => {
      if (reduced.matches) return window.scrollTo(0, to * range());
      tween = { from: window.scrollY, to: to * range(), start: performance.now(), ms: to ? 4200 : 1800 };
    };
    const cancel = () => (tween = null);

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (tween) {
        const t = Math.min(1, (now - tween.start) / tween.ms);
        window.scrollTo(0, tween.from + (tween.to - tween.from) * (t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2));
        if (t === 1) tween = null;
      }
      if (reduced.matches) {
        position = target() > 0.5 ? 1 : 0;
      } else {
        // slightly underdamped, so the climb carries a little momentum
        velocity += ((target() - position) * 70 - velocity * 13) * dt;
        position = Math.min(1, Math.max(0, position + velocity * dt));
      }
      if (position > 0.995) scene?.render(1, 0);
      else scene?.render(position, reduced.matches ? 0 : now / 1000);
      setPlace(position < 0.06 ? 'gate' : position > 0.97 ? 'next' : 'climb');
    };

    loadArt().then((art) => {
      if (!alive) return;
      const build = () => {
        scene = new Scene(canvas.current!, art, stage.current!.clientWidth, stage.current!.clientHeight);
        setScale(scene.scale);
        setWide(scene.wide);
        setTrack(scene.ascent * scene.scale * 1.4);
      };
      build();
      const observer = new ResizeObserver(build);
      observer.observe(stage.current!);
      cleanup.push(() => observer.disconnect());
      raf = requestAnimationFrame(loop);
    });

    const cleanup = [() => cancelAnimationFrame(raf)];
    window.addEventListener('wheel', cancel, { passive: true });
    window.addEventListener('touchstart', cancel, { passive: true });
    return () => {
      alive = false;
      cleanup.forEach((fn) => fn());
      window.removeEventListener('wheel', cancel);
      window.removeEventListener('touchstart', cancel);
    };
  }, []);

  useEffect(() => {
    if (place !== 'gate') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Enter' && event.target === document.body) travel.current(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [place]);

  // Keyboard focus follows the visitor to the floor they are on.
  const seen = useRef<Place>('gate');
  useEffect(() => {
    if (place === 'climb') return;
    if (place !== seen.current) (place === 'next' ? backButton : startButton).current?.focus({ preventScroll: true });
    seen.current = place;
  }, [place]);

  return (
    <div className="wz" style={{ ...colours, '--px': `${scale}px`, '--cursor': `url(/wizard/cursor-${Math.min(4, scale)}x.png)`, '--cursor-lit': `url(/wizard/cursor-lit-${Math.min(4, scale)}x.png)` } as CSSProperties}>
      <div className="wz-stage" ref={stage} onClick={() => place === 'gate' && travel.current(1)}>
        <canvas ref={canvas} aria-hidden="true" />
        <header className={wide ? 'wz-title' : 'wz-title wz-narrow'} data-shown={place === 'gate'}>
          <h1>
            <span>{career.name}</span>
            <img src="/wizard/title.png" alt="" width={176} height={104} />
          </h1>
          <div className="wz-start">
            <button ref={startButton} type="button">Press start</button>
            <p>{career.note.slice(1).join(' ')}</p>
          </div>
        </header>
        <section className="wz-next" data-shown={place === 'next'}>
          <h2>Robing room</h2>
          <p>This floor is not built yet.</p>
          <button ref={backButton} type="button" onClick={(event) => { event.stopPropagation(); travel.current(0); }}>Back to the gate</button>
        </section>
      </div>
      <div style={{ height: `calc(100svh + ${track}px)` }} />
    </div>
  );
}
