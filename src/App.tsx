import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getProject, type ProjectId } from './data/projects';
import { CharacterSheet } from './components/CharacterSheet';
import './character-sheet.css';
import { Binder } from './components/Binder';
import { MatrixTransition } from './components/MatrixTransition';
import { Scene } from './components/Scene';
import { UmdDiscArt } from './components/UmdDiscArt';
import type { Phase } from './components/PSP';
import { SECTIONS } from './lib/screen';

type Tab = 'about' | 'projects' | 'experience' | 'contact';
const TABS: { id: Tab; label: string }[] = [
  { id: 'about', label: 'About Me' },
  { id: 'projects', label: 'Projects' },
  { id: 'experience', label: 'Experience' },
  { id: 'contact', label: 'Contact' },
];

const INSERT_MS = 1500;
const EJECT_MS = 1250;

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setReduced(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return reduced;
}

export default function App() {
  const reducedMotion = usePrefersReducedMotion();
  const [tab, setTab] = useState<Tab>('about');
  const [matrixTrigger, setMatrixTrigger] = useState(0);
  const pendingTabRef = useRef<Tab>('about');
  const isTavern = tab === 'about';

  const switchTab = useCallback(
    (next: Tab) => {
      if (next === tab && matrixTrigger === 0) return;
      if (reducedMotion) {
        setTab(next);
        return;
      }
      pendingTabRef.current = next;
      setMatrixTrigger((k) => k + 1);
    },
    [tab, matrixTrigger, reducedMotion],
  );

  const handleMatrixMidpoint = useCallback(() => {
    setTab(pendingTabRef.current);
  }, []);

  const handleMatrixComplete = useCallback(() => {
    setMatrixTrigger(0);
  }, []);

  return (
    <div className={`app${isTavern ? ' app--tavern' : ' app--tech'}`}>
      <MatrixTransition
        triggerKey={matrixTrigger}
        onMidpoint={handleMatrixMidpoint}
        onComplete={handleMatrixComplete}
      />
      <a className="skip-link" href={`#${tab}-content`}>
        Skip to main content
      </a>
      <header className="topbar">
        <span className="brand" aria-hidden="true">
          <span className="brand__dot" /> {isTavern ? 'TAVERN.CHRONICLES' : 'PORTFOLIO.UMD'}
        </span>
        <nav aria-label="Primary" className="nav">
          <ul>
            {TABS.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  className={`nav__tab${tab === t.id ? ' is-active' : ''}`}
                  aria-current={tab === t.id ? 'page' : undefined}
                  onClick={() => switchTab(t.id)}
                >
                  {t.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <div className="scene-stack">
        <div
          className={`scene-layer scene-layer--projects${tab === 'projects' ? ' is-active' : ''}`}
          aria-hidden={tab !== 'projects'}
          ref={(node) => { if (node) node.inert = tab !== 'projects'; }}
        >
          <ProjectsPage active={tab === 'projects'} />
        </div>

        <div
          className={`scene-layer scene-layer--about${tab === 'about' ? ' is-active' : ''}`}
          aria-hidden={tab !== 'about'}
          ref={(node) => { if (node) node.inert = tab !== 'about'; }}
        >
          <CharacterSheet active={tab === 'about'} />
        </div>

        {(tab === 'experience' || tab === 'contact') && (
          <div className="scene-layer scene-layer--soon is-active">
            <ComingSoon title={TABS.find((t) => t.id === tab)!.label} onBack={() => switchTab('projects')} />
          </div>
        )}
      </div>

      <a className="team-link" href="https://solanaflippers.org/" target="_blank" rel="noopener noreferrer">
        My team ↗
      </a>
    </div>
  );
}

function ComingSoon({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <main id={`${title.toLowerCase()}-content`} tabIndex={-1} className="soon">
      <div className="soon__card">
        <p className="soon__eyebrow">Now loading…</p>
        <h1>{title}</h1>
        <p>This section is coming soon. In the meantime, pop a disc into the console to explore my projects.</p>
        <button type="button" className="btn" onClick={onBack}>
          Go to Projects
        </button>
      </div>
    </main>
  );
}

function ProjectsPage({ active }: { active: boolean }) {
  const reducedMotion = usePrefersReducedMotion();
  const [phase, setPhase] = useState<Phase>('idle');
  const [phaseAt, setPhaseAt] = useState(() => performance.now());
  const [discId, setDiscId] = useState<ProjectId | null>(null);
  const [homeView, setHomeView] = useState(false);
  const [section, setSection] = useState(0);
  const [shot, setShot] = useState(0);
  const [draggingId, setDraggingId] = useState<ProjectId | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [returningId, setReturningId] = useState<ProjectId | null>(null);
  const [flash, setFlash] = useState<{ id: string; at: number } | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [recenterToken, setRecenterToken] = useState(0);

  const stageRef = useRef<HTMLElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const dragOrigin = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragOffset = useRef<{ x: number; y: number }>({ x: 60, y: 60 });
  const pending = useRef<ProjectId | null>(null);
  const timers = useRef<number[]>([]);
  const stateRef = useRef({ phase, discId, homeView });
  stateRef.current = { phase, discId, homeView };

  const project = getProject(discId);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
  const go = (p: Phase) => {
    setPhase(p);
    setPhaseAt(performance.now());
  };
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    later(() => setToast((t) => (t === msg ? null : t)), 2200);
  }, []);

  const startInsert = useCallback((id: ProjectId) => {
    setDiscId(id);
    setSection(0);
    setShot(0);
    setHomeView(false);
    go('inserting');
    setRecenterToken((n) => n + 1);
    const p = getProject(id)!;
    setAnnounce(`Inserting ${p.title}…`);
    later(() => {
      go('loaded');
      setAnnounce(`${p.title} loaded. ${p.category}. Press X for live demo, O to eject, Triangle for GitHub.`);
    }, INSERT_MS);
  }, []);

  const eject = useCallback(() => {
    const { phase: ph, discId: id } = stateRef.current;
    if (ph !== 'loaded' || !id) return;
    go('ejecting');
    setRecenterToken((n) => n + 1);
    setAnnounce(`Ejecting ${getProject(id)!.title}.`);
    later(() => {
      setDiscId(null);
      setHomeView(false);
      go('idle');
      setReturningId(id);
      later(() => setReturningId((r) => (r === id ? null : r)), 700);
      const next = pending.current;
      pending.current = null;
      if (next) later(() => startInsert(next), 150);
    }, EJECT_MS);
  }, [startInsert]);

  const loadDisc = useCallback(
    (id: ProjectId) => {
      const { phase: ph, discId: cur } = stateRef.current;
      if (ph === 'inserting' || ph === 'ejecting') return;
      if (ph === 'loaded') {
        if (cur === id) return;
        pending.current = id;
        eject();
        return;
      }
      startInsert(id);
    },
    [eject, startInsert],
  );

  const openLink = useCallback(
    (kind: 'demo' | 'github') => {
      const p = getProject(stateRef.current.discId);
      if (!p || stateRef.current.phase !== 'loaded') {
        showToast('Insert a UMD disc first');
        return;
      }
      window.open(kind === 'demo' ? p.demo : p.github, '_blank', 'noopener,noreferrer');
      showToast(kind === 'demo' ? `Launching ${p.title} live demo ↗` : `Opening ${p.title} on GitHub ↗`);
    },
    [showToast],
  );

  /** Central dispatcher for 3D buttons, on-screen hotspots and keyboard shortcuts. */
  const onAction = useCallback(
    (id: string) => {
      const { phase: ph, homeView: home } = stateRef.current;
      const loaded = ph === 'loaded';
      const hw = ['up', 'down', 'left', 'right', 'cross', 'circle', 'triangle', 'square', 'home', 'start', 'select', 'L', 'R'];
      const alias: Record<string, string> = { demo: 'cross', eject: 'circle', github: 'triangle' };
      const key = alias[id] ?? id;
      if (hw.includes(key)) setFlash({ id: key, at: performance.now() });

      const nextSection = (d: number) => setSection((s) => (s + d + SECTIONS.length) % SECTIONS.length);
      const nextShot = (d: number) => setShot((s) => (s + d + 3) % 3);

      if (id === 'start' && loaded && home) {
        setHomeView(false);
        return;
      }
      switch (key) {
        case 'circle':
          if (loaded) eject();
          else if (ph === 'idle') showToast('No disc to eject');
          return;
        case 'home':
          if (loaded) setHomeView(true);
          return;
        case 'cross':
          if (loaded && home) setHomeView(false);
          else openLink('demo');
          return;
        case 'triangle':
          openLink('github');
          return;
      }
      if (!loaded) {
        if (hw.includes(key) && !['vol-', 'vol+'].includes(key)) showToast('Insert a UMD disc from the binder');
        return;
      }
      if (home) return;
      switch (key) {
        case 'left':
        case 'L':
        case 'select':
          nextSection(-1);
          break;
        case 'right':
        case 'R':
        case 'start':
        case 'square':
          nextSection(1);
          break;
        case 'up':
        case 'shot-prev':
          nextShot(-1);
          break;
        case 'down':
        case 'shot-next':
          nextShot(1);
          break;
        default:
          if (key.startsWith('sec-')) setSection(Number(key.slice(4)));
      }
    },
    [eject, openLink, showToast],
  );

  /* keyboard shortcuts */
  useEffect(() => {
    if (!active) return;
    const map: Record<string, string> = {
      ArrowUp: 'up',
      ArrowDown: 'down',
      ArrowLeft: 'left',
      ArrowRight: 'right',
      x: 'cross',
      o: 'circle',
      t: 'triangle',
      s: 'square',
      h: 'home',
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable]')) return;
      const id = map[e.key.length === 1 ? e.key.toLowerCase() : e.key];
      if (!id) return;
      e.preventDefault();
      onAction(id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onAction, active]);

  /* ---------- drag & drop from binder ---------- */
  const isOverStage = (x: number, y: number) => {
    const r = stageRef.current?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };
  const moveGhost = (x: number, y: number) => {
    const left = Math.max(0, Math.min(x - dragOffset.current.x, window.innerWidth - 120));
    const top = Math.max(0, Math.min(y - dragOffset.current.y, window.innerHeight - 120));
    if (ghostRef.current) {
      ghostRef.current.style.transform = `translate(${left}px, ${top}px) rotate(${Math.max(-12, Math.min(12, (x - dragOrigin.current.x) * 0.02))}deg)`;
    }
    if (pathRef.current) {
      const o = dragOrigin.current;
      const gx = left + 60;
      const gy = top + 60;
      const cx = (o.x + gx) / 2;
      const cy = Math.min(o.y, gy) - 120;
      pathRef.current.setAttribute('d', `M ${o.x} ${o.y} Q ${cx} ${cy} ${gx} ${gy}`);
    }
  };

  const onDragStart = useCallback((id: ProjectId, x: number, y: number, offsetX: number, offsetY: number, origin: DOMRect) => {
    dragOrigin.current = { x: origin.left + 54, y: origin.top + origin.height / 2 };
    dragOffset.current = { x: Math.min(96, Math.max(24, offsetX)), y: Math.min(96, Math.max(24, offsetY)) };
    setDraggingId(id);
    setDragOver(false);
    setRecenterToken((n) => n + 1);
    setHint(null);
    requestAnimationFrame(() => moveGhost(x, y));
  }, []);
  const onDragMove = useCallback((x: number, y: number) => {
    moveGhost(x, y);
    const over = isOverStage(x, y);
    setDragOver((o) => (o === over ? o : over));
  }, []);
  const onDragEnd = useCallback(
    (x: number, y: number, cancelled: boolean) => {
      const id = draggingRef.current;
      setDraggingId(null);
      setDragOver(false);
      if (!cancelled && id && isOverStage(x, y)) {
        const { phase: ph } = stateRef.current;
        if (ph === 'inserting' || ph === 'ejecting') {
          showToast('Console busy — try again in a moment');
          return;
        }
        loadDisc(id);
      }
    },
    [loadDisc, showToast],
  );
  const draggingRef = useRef<ProjectId | null>(null);
  draggingRef.current = draggingId;

  const busy = phase === 'inserting' || phase === 'ejecting';
  const dragProject = getProject(draggingId);
  const dropText = discId && phase === 'loaded' ? 'Drop to swap discs' : 'Drop UMD into console';

  const legend = useMemo(
    () => [
      { k: '←→', label: 'Section' },
      { k: '↑↓', label: 'Screenshot' },
      { k: 'X', label: 'Demo' },
      { k: 'O', label: 'Eject' },
      { k: 'T', label: 'GitHub' },
      { k: 'H', label: 'Home' },
    ],
    [],
  );

  return (
    <main id="projects-content" tabIndex={-1} className={`projects${draggingId ? ' is-dragging' : ''}`}>
      <h1 className="visually-hidden">Projects</h1>
      <Binder
        inConsole={discId}
        draggingId={draggingId}
        returningId={returningId}
        busy={busy}
        onQuickLoad={loadDisc}
        onDragStart={onDragStart}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
      />

      <section ref={stageRef} className={`stage${dragOver ? ' is-over' : ''}`} aria-label="3D PSP console">
        <div className="stage__glow" aria-hidden="true" />
        <Scene
          active={active}
          phase={phase}
          phaseAt={phaseAt}
          discId={discId}
          dragging={!!draggingId}
          homeView={homeView}
          section={section}
          shot={shot}
          flash={flash}
          reducedMotion={reducedMotion}
          onAction={onAction}
          onHint={setHint}
          recenterToken={recenterToken}
        />

        {draggingId && (
          <div className="dropzone" aria-hidden="true">
            <div className="dropzone__ring" />
            <span className="dropzone__label">{dropText}</span>
          </div>
        )}

        <div className="stage__status">
          <span className={`pill pill--${phase}`}>
            <span className="pill__dot" />
            {phase === 'idle' && 'No disc'}
            {phase === 'inserting' && 'Reading UMD…'}
            {phase === 'loaded' && project && `${project.title} · ${homeView ? 'XMB Home' : SECTIONS[section]}`}
            {phase === 'ejecting' && 'Ejecting…'}
          </span>
          <div className="stage__tools">
            <button type="button" className="chip" onClick={() => setRecenterToken((n) => n + 1)}>
              ◎ Reset view
            </button>
            {phase === 'loaded' && (
              <button type="button" className="chip chip--warn" onClick={() => onAction('circle')}>
                ⏏ Eject
              </button>
            )}
          </div>
        </div>

        {hint && (
          <div className="stage__hint" aria-hidden="true">
            {hint}
          </div>
        )}

        <ul className="stage__keys" aria-label="Keyboard shortcuts">
          {legend.map((l) => (
            <li key={l.k}>
              <kbd>{l.k}</kbd> {l.label}
            </li>
          ))}
        </ul>

        {toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )}
      </section>

      {/* screen-reader mirror of what's on the PSP screen */}
      <div className="visually-hidden" aria-live="polite">
        {announce}
      </div>
      {project && phase === 'loaded' && (
        <section className="visually-hidden" aria-label={`${project.title} details`}>
          <h2>{project.title}</h2>
          <p>{project.category}</p>
          <p>{project.description}</p>
          <ul>
            {project.stats.map((s) => (
              <li key={s.label}>
                {s.label}: {s.value}
              </li>
            ))}
          </ul>
          <p>Tech: {project.tech.join(', ')}</p>
          <a href={project.demo} target="_blank" rel="noreferrer">
            Live demo
          </a>
          <a href={project.github} target="_blank" rel="noreferrer">
            GitHub repository
          </a>
          <button type="button" onClick={eject}>
            Eject disc
          </button>
        </section>
      )}

      {/* drag ghost + flight path */}
      {dragProject && (
        <>
          <svg className="drag-path" aria-hidden="true">
            <path ref={pathRef} />
          </svg>
          <div ref={ghostRef} className={`drag-ghost${dragOver ? ' is-over' : ''}`} aria-hidden="true">
            <UmdDiscArt project={dragProject} size={120} />
          </div>
        </>
      )}
    </main>
  );
}
