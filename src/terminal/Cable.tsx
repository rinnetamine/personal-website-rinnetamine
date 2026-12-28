import type { CSSProperties, ReactNode } from 'react';
import { Dates } from './Session';

/** TIA-598, the order in which fibres are counted: blue, orange, green, brown, slate. */
export const colours = ['#4f8ff7', '#f0883e', '#4ac26b', '#b8834f', '#8d9bb0'];

const paint = (i: number, lane: number) => ({ '--colour': colours[i], '--lane': `${lane}px` }) as CSSProperties;

/** A stripped cable: the jacket carries the print, and every fibre that comes out runs to one line of the CV. */
export default function Cable({ id, name, print, dates, points, children }: { id: string; name: string; print: (string | undefined)[]; dates: string; points: string[]; children?: ReactNode }) {
  const last = points.length - 1;
  // The first fibre turns off first, so it takes the lane nearest to the text and none cross.
  const lane = (i: number) => 2 + (last - i) * 5;
  return (
    <article id={id} className="cable">
      <div className="end">
        <svg fill="none" aria-hidden="true">
          {points.map((p, i) => {
            const y = 12 + (last / 2 - i) * 4;
            return <path key={p} stroke={colours[i]} d={`M48 ${y}H${lane(i) + 4}Q${lane(i)} ${y} ${lane(i)} ${y + 4}V240`} />;
          })}
        </svg>
        <div className="jacket">
          <h3 tabIndex={-1}>{name}</h3>
          {print.map((text) => text && <span key={text}> {text}</span>)}
          {' '}<Dates>{dates}</Dates>
        </div>
      </div>
      <ul className="fibres">
        {points.map((p, i) => (
          <li key={p}>
            <span aria-hidden="true">
              <i className="turn" style={paint(i, lane(i))} />
              {points.slice(i + 1).map((next, j) => <i key={next} className="pass" style={paint(i + 1 + j, lane(i + 1 + j))} />)}
            </span>
            {p}
          </li>
        ))}
      </ul>
      {children && <div className="inside">{children}</div>}
    </article>
  );
}
