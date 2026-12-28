import type { Sql } from 'sql.js';
import { lines } from './search';

/** A small game for people who like to poke around. Encoded only so that nobody reads the answers by accident. */
const flags = ['ZHZpbHN7bmV2ZXJfdHJ1c3RfdGhlX2Nvb2tpZX0=', 'ZHZpbHN7ZmluZF9maW5kc19ldmVyeXRoaW5nfQ==', 'ZHZpbHN7b2t9'];
export const clues = ['Everything listed is accessible. Works both ways?', "Relax, it's just a tiny pinch.", 'Hold on a minute..'];
export const flag = (i: number) => atob(flags[i]);
export const note = () => atob('WW91J3JlIGluLiBZb3UgY2xlYXJseSBsaWtlIHBva2luZyBhcm91bmQgdG9vLiBXcml0ZSB0byBtZSBhbmQgdGVsbCBtZSBob3cgeW91IGRpZCBpdC4=');

/** The found flags, kept until the tab is closed. */
export const found = (): number[] => JSON.parse(sessionStorage.getItem('found') ?? '[]');

/** Marks a flag as found, if the text is one. The third is also right without its frame. */
export function enter(text: string): boolean {
  const typed = text.trim().toLowerCase();
  const i = flags.findIndex((_, n) => typed === flag(n) || (n === 2 && typed === flag(n).slice(6, -1)));
  if (i < 0) return false;
  sessionStorage.setItem('found', JSON.stringify([...new Set([...found(), i])]));
  return true;
}

/** Which flags the window shows, and whether the game is over. Without motion there is no third one to find. */
export function progress(done: number[], still: boolean) {
  const rows = clues.map((_, i) => i).filter((i) => done.includes(i) || (clues.slice(0, i).every((_, n) => done.includes(n)) && !(still && i === 2)));
  return { rows, all: rows.every((i) => done.includes(i)) };
}

/** The role comes from a cookie that anyone can change. That is the challenge. */
export function mayEnter() {
  const role = document.cookie.match(/(?:^|; )role=([^;]*)/)?.[1];
  if (role === undefined) document.cookie = 'role=guest; path=/; SameSite=Lax';
  return role === 'admin';
}

/** A quote mark inside a word, as in "bank's", is normal text. */
export const isRisky = (query: string) => /(?<![\p{L}\p{N}])'|'(?![\p{L}\p{N}])/u.test(query);

/** Lines as a database gives them back. */
export type Found = [line: number, text: string][];

export function ask({ Database }: Sql, query: string): Found {
  const db = new Database();
  try {
    db.run('CREATE TABLE cv (line INTEGER, text TEXT, hidden INTEGER)');
    [...lines.map((l) => l.text), flag(1)].forEach((text, i) => db.run('INSERT INTO cv VALUES (?, ?, ?)', [i + 1, text, i === lines.length ? 1 : 0]));
    // Typed text goes straight into the query on purpose: this is the challenge.
    const result = db.exec(`SELECT line, text FROM cv WHERE hidden = 0 AND text LIKE '%${query}%'`);
    return result.flatMap(({ values }) => values.map((v): Found[number] => [Number(v[0]) || 0, String(v[v.length - 1])]));
  } finally {
    db.close();
  }
}

/** Asks a real SQLite in the browser, which is loaded only now. */
export async function search(query: string): Promise<Found> {
  const [{ default: init }, { default: file }] = await Promise.all([import('sql.js'), import('sql.js/dist/sql-wasm-browser.wasm?url')]);
  return ask(await init({ locateFile: () => file }), query);
}
