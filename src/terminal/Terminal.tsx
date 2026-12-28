import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import Session, { Command, Ps1 } from './Session';
import { grep, matches } from './search';
import './terminal.css';

const places = ['about', 'experience', 'skills', 'projects', 'education', 'recommendation', 'contact'];
const blocks: Record<string, string> = { whoami: 'contact', last: 'jobs', xxd: 'projects-martina-ctf' };
const commands = [...places, 'grep', 'print', 'clear', 'help'];

const help = (
  <dl>
    <dt className="dim">go to</dt><dd>{places.join(' ')}</dd>
    <dt>grep azure</dt><dd>only the lines with that word, -w for whole words</dd>
    <dt>print</dt><dd>print or save as PDF</dd>
    <dt>clear</dt><dd>back to the full CV, same as Escape</dd>
  </dl>
);

interface Search { command: string; query: string; word: boolean }

function parseGrep(command: string): Search {
  const args = command.trim().split(/\s+/).slice(1);
  const flags = args.filter((a) => /^-[a-z]+$/i.test(a));
  const query = args.filter((a) => !flags.includes(a)).join(' ').replace(/^(["'])(.*)\1$/, '$2').trim();
  return { command: command.trim(), query, word: flags.some((f) => f.includes('w')) };
}

function Marked({ text, query, word }: { text: string } & Omit<Search, 'command'>) {
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of matches(text, query, word)) {
    parts.push(text.slice(at, start), <mark key={start}>{text.slice(start, end)}</mark>);
    at = end;
  }
  return <>{parts}{text.slice(at)}</>;
}

const countOf = (found: Map<string, string[]>) => {
  const n = [...found.values()].flat().length;
  return `${n} matching ${n === 1 ? 'line' : 'lines'}`;
};

export default function Terminal() {
  const [search, setSearch] = useState<Search | null>(null);
  const [output, setOutput] = useState<ReactNode>(null);
  const [said, setSaid] = useState('');
  const [value, setValue] = useState('');
  const [cursor, setCursor] = useState(0);
  const [booting, setBooting] = useState(true);
  const input = useRef<HTMLInputElement>(null);
  const field = useRef<HTMLSpanElement>(null);
  const results = useRef<HTMLElement>(null);
  const before = useRef<{ scroll: number; focus: Element | null }>({ scroll: 0, focus: null });
  const history = useRef<string[]>([]);
  const recalled = useRef(0);

  const found = search && grep(search.query, search.word);
  const typing = () => document.activeElement === input.current;

  function edit(text: string) {
    setValue(text);
    setCursor(text.length);
  }

  function clear() {
    edit('');
    setOutput(null);
    if (!search) return;
    flushSync(() => { setSearch(null); setSaid('Full CV'); });
    window.scrollTo(0, before.current.scroll);
    if (!typing()) (before.current.focus as HTMLElement | null)?.focus({ preventScroll: true });
  }

  function jump(id: string) {
    const target = document.getElementById(id)!;
    const heading = target.querySelector<HTMLElement>('h2, h3')!;
    flushSync(() => { setSearch(null); setOutput(null); setSaid(heading.querySelector('.title')?.textContent ?? heading.textContent!); });
    target.scrollIntoView();
    if (!typing()) heading.focus({ preventScroll: true });
  }

  function run(command: string) {
    const typed = command.trim();
    if (!typed) return;
    history.current.push(typed);
    recalled.current = history.current.length;
    setBooting(false);
    setOutput(null);
    setSaid('');
    const name = typed.split(/\s+/)[0].toLowerCase();
    if (name === 'grep') {
      const next = parseGrep(typed);
      if (!next.query) return setOutput('usage: grep azure');
      if (!search) before.current = { scroll: window.scrollY, focus: document.activeElement };
      flushSync(() => { setSearch(next); setSaid(countOf(grep(next.query, next.word))); });
      window.scrollTo(0, 0);
      if (!typing()) results.current!.querySelector('h2')!.focus({ preventScroll: true });
    } else if (places.includes(typed.toLowerCase())) jump(typed.toLowerCase());
    else if (blocks[name]) jump(blocks[name]);
    else if (typed.toLowerCase() === 'print') window.print();
    else if (typed.toLowerCase() === 'help') setOutput(help);
    else if (typed.toLowerCase() === 'clear') clear();
    else setOutput(<>command not found: {typed}<br /><span className="dim">help lists the commands</span></>);
  }

  function complete(e: KeyboardEvent) {
    const start = value.toLowerCase();
    const options = commands.filter((c) => c.startsWith(start));
    if (!start || e.shiftKey || !options.length || options.includes(start)) return;
    let shared = options[0];
    while (!options.every((o) => o.startsWith(shared))) shared = shared.slice(0, -1);
    const list = options.join(' ');
    if (shared === start && output === list) return; // a second Tab leaves the prompt
    e.preventDefault();
    edit(shared);
    setOutput(options.length > 1 ? list : null);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === 'Tab') complete(e);
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = recalled.current + (e.key === 'ArrowUp' ? -1 : 1);
      recalled.current = Math.max(0, Math.min(history.current.length, next));
      edit(history.current[recalled.current] ?? '');
    }
  }

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') return clear();
      const free = document.activeElement === document.body || document.activeElement?.matches('[tabindex="-1"]');
      if (free && !e.ctrlKey && !e.metaKey && !e.altKey && /^\p{L}$/u.test(e.key)) input.current!.focus({ preventScroll: true });
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  // The field scrolls itself, because the drawn cursor has to move with the text.
  useEffect(() => {
    input.current!.setSelectionRange(cursor, cursor);
    const block = field.current!.querySelector<HTMLElement>('.cursor')!;
    field.current!.scrollLeft = block.offsetLeft + block.offsetWidth - field.current!.clientWidth;
  }, [value]);

  return (
    <div className="terminal">
      <main>
        <div className={booting ? 'session boot' : 'session'} hidden={!!search}>
          <Session jump={jump} />
        </div>
        {search && found && (
          <section className="results" ref={results}>
            <Command title={`Lines with ${search.query}`}>{search.command}</Command>
            <p className="dim">{countOf(found)}</p>
            {[...found].map(([source, texts]) => (
              <article key={source}>
                <h3>{source}</h3>
                <ul className="points">{texts.map((t) => <li key={t}><Marked text={t} {...search} /></li>)}</ul>
              </article>
            ))}
          </section>
        )}
      </main>

      <div className="dock">
        <div className="output" role="status">{output ?? <span className="hidden">{said}</span>}</div>
        <form onSubmit={(e) => { e.preventDefault(); run(value); edit(''); }}>
          <label>
            <span className="hidden">Command</span>
            <span aria-hidden="true"><Ps1 /></span>
            <span className="field" ref={field}>
              <input
                ref={input} value={value} style={{ width: `${Math.max(value.length + 1, 20)}ch` }}
                placeholder=" grep azure" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="go"
                onChange={(e) => { setValue(e.target.value); setCursor(e.target.selectionEnd ?? 0); }}
                onSelect={(e) => setCursor(e.currentTarget.selectionEnd ?? 0)}
                onKeyDown={onKeyDown}
              />
              <span className="cursor" aria-hidden="true" style={{ left: `${cursor}ch` }}>{value[cursor]}</span>
            </span>
          </label>
        </form>
        <nav aria-label="Commands">
          <div className="strip">
            {[...places, 'help'].map((c) => <button key={c} onClick={() => run(c)}>{c}</button>)}
          </div>
          {search && <button onClick={clear}>clear</button>}
          <button onClick={() => run('print')}>print</button>
        </nav>
      </div>
    </div>
  );
}
