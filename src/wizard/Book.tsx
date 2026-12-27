import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Project } from '../data/projects';

/** An open spellbook: two pages side by side, one on narrow screens. */
export default function Book({ project, spread, onClose }: { project: Project; spread: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, setPage] = useState(0);
  const links = [{ label: 'Open the project', href: project.demo }, { label: 'Source on GitHub', href: project.github }].filter(
    (link, i, all) => all.findIndex((other) => other.href === link.href) === i,
  );

  useEffect(() => {
    dialog.current!.showModal();
    document.documentElement.style.overflowY = 'hidden';
    return () => void (document.documentElement.style.overflowY = '');
  }, []);

  const pages = [
    <>
      <h2 id="book-title">{project.title}</h2>
      <p>{project.description}</p>
      <dl>{project.stats.map((s) => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
    </>,
    ...project.shots.map((shot) => (
      <figure key={shot.label}>
        <img src={shot.src} alt={`${project.title}: ${shot.label}`} width={960} height={540} />
        <figcaption>{shot.label}</figcaption>
      </figure>
    )),
    <>
      <h3>Made with</h3>
      <p>{project.tech.join(', ')}</p>
      <h3>Inside</h3>
      <ul>{project.highlights.map((line) => <li key={line}>{line}</li>)}</ul>
    </>,
    <>
      <h3>Links</h3>
      <ul className="wz-links">{links.map((link) => <li key={link.href}><a href={link.href} target="_blank" rel="noreferrer">{link.label}</a></li>)}</ul>
    </>,
  ];
  const step = spread ? 2 : 1;
  const first = page - (page % step);
  const last = first + step >= pages.length;
  const onKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight' && !last) setPage(first + step);
    if (event.key === 'ArrowLeft' && first > 0) setPage(first - step);
  };

  return (
    <dialog ref={dialog} className="wz-book" aria-labelledby="book-title" onClose={onClose} onKeyDown={onKey} onClick={(e) => e.target === dialog.current && dialog.current.close()}>
      <div className="wz-pages" data-spread={spread}>
        {/* The title stays in the tree so the dialog keeps its name on later pages. */}
        {first > 0 && <span id="book-title" className="wz-hidden">{project.title}</span>}
        {pages.slice(first, first + step).map((content, i) => <div className="wz-page" key={first + i}>{content}</div>)}
      </div>
      <div className="wz-turn">
        <button type="button" disabled={first === 0} onClick={() => setPage(first - step)}>Back</button>
        <button type="button" disabled={last} onClick={() => setPage(first + step)}>Turn page</button>
        <button type="button" onClick={() => dialog.current!.close()}>Close</button>
      </div>
    </dialog>
  );
}
