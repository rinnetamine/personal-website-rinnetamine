import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { flushSync } from 'react-dom';
import { contact, person } from './cv';
import { watchIdle } from './blink';
import { enter, isRisky, mayEnter, search } from './ctf';
import { find } from './search';
import { nameOf, Out, panels, rowsOf, targetOf, usedAt, type PanelId, type View } from './Panels';
import Crt from './Crt';
import CvFile from './CvFile';
import PlainCv from './PlainCv';
import Windows, { hasWindow, itemsOf } from './Windows';
import './terminal.css';

const keys: [string, string, PanelId?][] = [
  ['1', 'Jobs', 'jobs'], ['2', 'Skills', 'skills'], ['3', 'Projects', 'projects'], ['4', 'Education', 'education'],
  ['5', 'Letter', 'letter'], ['6', 'About', 'about'], ['7', 'CV file', 'plain'], ['/', 'Find'], ['P', 'Print'], ['Esc', 'Back'],
];

const letters: Record<string, string[]> = {
  A: [' ### ', '#   #', '#####', '#   #', '#   #'],
  R: ['#### ', '#   #', '#### ', '#  # ', '#   #'],
  T: ['#####', '  #  ', '  #  ', '  #  ', '  #  '],
  J: ['  ###', '   # ', '   # ', '#  # ', ' ##  '],
  O: [' ### ', '#   #', '#   #', '#   #', ' ### '],
  M: ['#   #', '## ##', '# # #', '#   #', '#   #'],
  S: [' ####', '#    ', ' ### ', '    #', '#### '],
  D: ['#### ', '#   #', '#   #', '#   #', '#### '],
  V: ['#   #', '#   #', '#   #', ' # # ', '  #  '],
  I: ['###', ' # ', ' # ', ' # ', '###'],
  L: ['#    ', '#    ', '#    ', '#    ', '#####'],
};
/** Every big letter is built from its own small one. */
const banner = (word: string) => [0, 1, 2, 3, 4].map((y) => [...word].map((c) => letters[c][y].replaceAll('#', c)).join('  ')).join('\n');

type State = View & { depth: number; denied?: boolean };
const isPanel = (id: string): id is PanelId => id === 'plain' || (id !== 'find' && id in panels);
const denied = 'Not authorized. Role: guest';

function start(): State {
  if (typeof window === 'undefined') return { panel: 'jobs', row: 0, depth: 0 };
  const id = location.hash.slice(1).replace(/^8$/, 'restricted');
  const state: State = history.state?.panel ? history.state : { panel: isPanel(id) ? id : 'jobs', row: 0, depth: 0 };
  return state.panel === 'restricted' && !mayEnter() ? { panel: 'jobs', row: 0, depth: state.depth, denied: true } : state;
}

const optionOf = (view: View) => (view.panel === 'find' ? `find ${view.query}` : '');
const foundText = ({ query, found }: View) => { const n = found?.length ?? find(query!).count; return `${n} ${n === 1 ? 'line' : 'lines'} found`; };
/** Opening a panel must not bring up the keyboard of a phone. */
const hasMouse = () => matchMedia('(hover: hover) and (pointer: fine)').matches;

/** Where terminal.css shows one column instead of the grid. */
const isPhone = () => matchMedia('(max-width: 959px)').matches;

const titleOf = (id: PanelId) => (id === 'plain' ? 'CV file' : panels[id].title);

export default function Terminal() {
  const [view, setView] = useState<State>(start);
  const [value, setValue] = useState(() => optionOf(view));
  const [caret, setCaret] = useState(value.length);
  const [message, setMessage] = useState(view.denied ? denied : '');
  const [said, setSaid] = useState('');
  const [busy, setBusy] = useState(false);
  const [position, setPosition] = useState('009/015');
  const option = useRef<HTMLInputElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const timer = useRef(0);
  const asked = useRef(0);

  const type = (text: string) => { setValue(text); setCaret(text.length); };
  
  /** Puts the cursor where it belongs: in the top window, on the row that a closed window came from, or on the option line. */
  function land(now: View, before?: View) {
    const top = [...document.querySelectorAll<HTMLElement>('.window')].pop();
    if (top) (top.querySelector<HTMLElement>('.items [aria-current=true], input') ?? top).focus({ preventScroll: true });
    else if (before?.level && before.panel === now.panel) document.querySelector<HTMLElement>(hasMouse() ? 'tr.on .select' : '.details')?.focus({ preventScroll: true });
    else if (hasMouse()) option.current?.focus({ preventScroll: true });
  }

  /** Like a real block-mode screen: the system is busy for a moment, then the whole panel is there. */
  function send(next: View, change: () => void) {
    clearTimeout(timer.current);
    asked.current++;
    setMessage('');
    const show = () => {
      flushSync(() => { setBusy(false); change(); });
      land(next, view);
      if (next.shown && isPhone()) toDetails('auto');
    };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
    setBusy(true);
    timer.current = window.setTimeout(show, 120);
  }

  function open(next: View, note = '') {
    type(optionOf(next));
    send(next, () => {
      const state = { ...next, depth: view.depth + 1 };
      const same = next.panel === view.panel && next.query === view.query && next.level === view.level;
      if (same) state.depth = view.depth;
      history[same ? 'replaceState' : 'pushState'](state, '', `#${next.panel}`);
      setView(state);
      setMessage(note);
      setSaid(next.query ? foundText(next) : [titleOf(next.panel), nameOf(next)].filter(Boolean).join(', '));
      if (!next.level) window.scrollTo(0, 0);
    });
  }

  /** Changes that stay on the panel, such as another row, happen at once. */
  function change(part: Partial<View>) {
    const state = { ...view, mark: undefined, ...part };
    history.replaceState(state, '');
    setView(state);
    setMessage('');
  }

  /** Picks a row: a skill leads elsewhere, a selected job or project opens its window. */
  function pick(row: number, place?: number) {
    if (view.panel === 'skills') open(targetOf(row, place));
    else open({ panel: view.panel, row, ...(row === view.row && hasWindow(view) ? { mark: view.mark, level: 2 } : {}) });
  }

  const toDetails = (behavior: ScrollBehavior) => screen.current!.querySelector('.form')!.scrollIntoView({ behavior });

  /** On a phone the details are below the list, out of sight: a tap goes there, and back leads to the list. */
  function tap(row: number) {
    if (!isPhone() || (row === view.row && hasWindow(view))) return pick(row);
    const state: State = { ...view, mark: undefined, row, shown: true, depth: view.depth + (view.shown ? 0 : 1) };
    history[view.shown ? 'replaceState' : 'pushState'](state, '', `#${view.panel}`);
    type('');
    flushSync(() => { setView(state); setMessage(''); setSaid(nameOf(state)); });
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    toDetails(still ? 'auto' : 'smooth');
  }

  const choose = (item: number) => change({ mark: view.mark, item });

  function moveItem(key: string) {
    const all = [...document.querySelectorAll<HTMLElement>('.window:not(.under) .items button')];
    if (!all.length) return;
    const columns = all.filter((b) => b.offsetTop === all[0].offsetTop).length;
    const item = (view.item ?? 0) + { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -columns, ArrowDown: columns }[key]!;
    if (!all[item]) return;
    flushSync(() => choose(item));
    all[item].focus();
  }

  function move(step: number) {
    const rows = rowsOf(view.panel);
    const row = rows[rows.indexOf(view.row) + step];
    if (row === undefined) return;
    const inField = document.activeElement?.classList.contains('select');
    flushSync(() => { change({ row }); setSaid(nameOf({ ...view, row })); });
    if (inField) screen.current!.querySelector<HTMLElement>('tr.on .select')!.focus();
  }

  function back() {
    if (view.depth > 0) history.back();
    else if (view.panel !== 'jobs') open({ panel: 'jobs', row: 0 });
  }

  function startFind() {
    const show = () => {
      if (isPhone()) window.scrollTo(0, 0);
      type('find ');
      option.current!.focus({ preventScroll: true });
    };
    if (view.panel !== 'plain' && !view.level) return show();
    // A phone opens its keyboard only inside the tap itself, so there is no pause here.
    const state: State = { panel: view.level ? view.panel : 'jobs', row: view.row, depth: view.depth + 1 };
    history.pushState(state, '', `#${state.panel}`);
    flushSync(() => setView(state));
    show();
  }

  function press(key: string) {
    const panel = keys.find(([k]) => k === key)?.[2];
    if (panel) open({ panel, row: 0 });
    else if (key === '/') startFind();
    else if (key === 'P') window.print();
    else if (key === 'Esc') back();
  }

  /** Text with a loose quote mark goes to the database, everything else to the normal search. */
  async function lookUp(query: string) {
    if (!isRisky(query)) return open({ panel: 'find', row: 0, query });
    clearTimeout(timer.current);
    const id = ++asked.current;
    setMessage('');
    setBusy(true);
    try {
      const rows = await search(query);
      if (id === asked.current) open({ panel: 'find', row: 0, query, found: rows });
    } catch (error) {
      if (id !== asked.current) return;
      setBusy(false);
      setMessage(`SQL error: ${(error as Error).message}`);
    }
  }

  function check(text: string) {
    if (!enter(text)) return setMessage('Wrong flag');
    if (view.level) { type(''); setMessage('Flag accepted'); } else open({ panel: 'about', row: 0, level: 2 }, 'Flag accepted');
  }

  function submit(e?: FormEvent) {
    e?.preventDefault();
    const text = value.trim();
    if (view.level) return check(text);
    const answer = text.match(/^flag\s+(.+)$/i)?.[1];
    if (answer) return check(answer);
    if (text === '8') return mayEnter() ? open({ panel: 'restricted', row: 0 }) : setMessage(denied);
    const query = text.match(/^(?:find|f|\/)\s+(.+)$/i)?.[1];
    if (query) lookUp(query);
    else if (keys.some(([k, , panel]) => k === text && panel)) press(text);
    else if (!text) { if (view.panel === 'skills' || hasWindow(view)) pick(view.row); }
    else setMessage('Invalid option');
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const target = e.target as HTMLElement;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (value && view.panel !== 'find' && !view.level) return type('');
        return back();
      }
      if (view.level) {
        if (target === option.current) return;
        if (/^Arrow(Left|Right|Up|Down)$/.test(e.key)) {
          e.preventDefault();
          return moveItem(e.key);
        }
        const item = itemsOf(view)[view.item ?? 0];
        if (e.key === 'Enter' && item && target.matches('.window')) return open(item.to);
      } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && rowsOf(view.panel).length) {
        e.preventDefault();
        return move(e.key === 'ArrowDown' ? 1 : -1);
      }
      if (e.key === 'Enter' && target === document.body && !view.level && (view.panel === 'skills' || hasWindow(view))) return pick(view.row);
      if (target === option.current && value) return;
      const key = e.key.toUpperCase();
      if (view.panel === 'plain' && /^[DO]$/.test(key)) return document.getElementById(key === 'D' ? 'download' : 'open-pdf')!.click();
      if (/^[1-7/P]$/.test(key)) {
        e.preventDefault();
        press(key);
      }
    };
    const onBack = () => {
      clearTimeout(timer.current);
      asked.current++;
      const state = start();
      // Back from the details of a row: the list keeps that row.
      if (view.shown && !state.shown && state.panel === view.panel && !state.level && state.depth < view.depth) {
        state.row = view.row;
        state.mark = undefined;
        history.replaceState(state, '');
      }
      flushSync(() => { setBusy(false); setMessage(state.denied ? denied : ''); setView(state); type(optionOf(state)); setSaid(titleOf(state.panel)); });
      land(state, view);
    };
    document.addEventListener('keydown', onKey);
    window.addEventListener('popstate', onBack);
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener('popstate', onBack); };
  });

  useEffect(() => land(view), []);
  useEffect(watchIdle, []);

  useLayoutEffect(() => {
    if (document.activeElement === option.current) option.current?.setSelectionRange(caret, caret);
  }, [value]);

  // The status line shows the row and column of whatever has the cursor.
  useEffect(() => {
    const read = () => {
      const at = document.activeElement;
      const grid = nav.current!.getBoundingClientRect();
      if (view.panel === 'plain' && !at?.closest('.bar')) return setPosition('001/001');
      if (!at?.closest('.screen, .window, .bar')) return;
      const box = at.getBoundingClientRect();
      const top = screen.current?.getBoundingClientRect().top ?? 0;
      const row = Math.round((box.top - top) / (grid.width / 111 / 0.54 * 25 / 24));
      const col = Math.round((box.left - grid.left) / (grid.width / 111)) + (at === option.current ? caret : 0);
      setPosition([row, col].map((n) => String(n).padStart(3, '0')).join('/'));
    };
    read();
    document.fonts.ready.then(read);
    document.addEventListener('focusin', read);
    window.addEventListener('resize', read);
    return () => { document.removeEventListener('focusin', read); window.removeEventListener('resize', read); };
  });

  const panel = view.panel === 'plain' ? null : panels[view.panel];
  /** The line to type on. Below a window it is only a picture of itself. */
  const prompt = (label: string, live: boolean) => (
    <form onSubmit={submit}>
      <label>
        <span>{label} ===&gt; </span>
        <span className="option">
          <span className="line" aria-hidden="true" style={{ left: `${live ? value.length : 0}ch` }}>{'_'.repeat(93)}</span>
          <input
            ref={live ? option : undefined} value={live ? value : ''} maxLength={90} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
            onChange={(e) => { setValue(e.target.value); setCaret(e.target.selectionEnd ?? 0); setMessage(''); }}
            onSelect={(e) => setCaret(e.currentTarget.selectionEnd ?? 0)}
          />
          <span className="cursor" aria-hidden="true" style={{ left: `${live ? caret : 0}ch` }}>{live && value[caret]}</span>
        </span>
      </label>
    </form>
  );
  const note = (view.level ? '' : message) || (view.panel === 'find' ? foundText(view) : usedAt(view));

  return (
    <>
      <div className={panel ? 'app' : 'app reading'} onClick={(e) => { if (view.level && !(e.target as Element).closest('.window, footer')) back(); }}>
        {panel ? (
          <div className="stage">
            <div className={view.level ? 'screen under' : 'screen'} ref={screen} {...(view.level ? { inert: '' } : {})}>
              <header className={view.panel === 'jobs' ? undefined : 'short'}>
                <h1 className="hidden">{person.name}</h1>
                <button className="name" onClick={() => press('1')}>{person.name}</button>
                <div className="banner" aria-hidden="true">{person.name.toUpperCase().split(' ').map((w) => <pre key={w}>{banner(w)}</pre>)}</div>
                <p className="who"><span className="code" aria-hidden="true">{panel.code}</span><span>{person.headline}</span><span>{person.location}</span></p>
                <p className="links"><a href={`mailto:${contact.email}`}>{contact.email}</a> <Out to={contact.linkedin} /> <Out to={contact.github} /></p>
                <h2 className={note ? 'title hidden' : 'title'}>{panel.title}</h2>
                {note && <p className={note.length > 24 ? 'title note long' : 'title note'}>{note}</p>}
              </header>
              {prompt('Option', !view.level)}
              <main><panel.Body view={view} pick={pick} tap={tap} invalid={() => setMessage('Invalid option')} expand={(first) => change({ open: [...(view.open ?? []), first] })} go={open} /></main>
            </div>
            <Windows view={view} choose={choose} open={open} close={back} prompt={prompt('Flag', true)} message={message} check={() => submit()} />
          </div>
        ) : <CvFile />}
        <PlainCv />
        {/* What gets printed from every panel. Always here, so that it has loaded before someone prints. */}
        <div className="print" aria-hidden="true">
          {[1, 2].map((n) => <img key={n} src={`/terminal/cv-${n}.webp`} alt="" />)}
        </div>
        <footer>
          <nav ref={nav} aria-label="Panels">
            {keys.map(([key, name, id]) => (
              <button key={key} aria-current={id && id === view.panel ? 'page' : undefined} onClick={() => press(key)}>{key}={name}</button>
            ))}
          </nav>
          <div className="status">
            <p>
              <span aria-hidden="true">4B  ■   {busy && 'X SYSTEM'}</span><span className="position" aria-hidden="true">{position}</span>
              <button className="back" onClick={back}>Esc=Back</button>
            </p>
          </div>
        </footer>
        <p className="hidden" role="status">{message || said}</p>
      </div>
      <Crt scene={[view.panel, view.query, view.level, view.skill].join()} />
    </>
  );
}
