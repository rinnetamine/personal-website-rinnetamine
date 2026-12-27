import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { sound } from './sound';

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

const R = 46;
const PHI = (1 + Math.sqrt(5)) / 2;
const VERTS = [-1, 1].flatMap((a) => [-PHI, PHI].flatMap((b) => [[0, a, b], [a, b, 0], [b, 0, a]] as V[])).map(unit);
const EDGE = 2 / Math.hypot(1, PHI);

/** Twenty faces: centre c, right r, down d, normal n. Opposite faces add up to 21. */
const FACES = (() => {
  const faces: { c: V; r: V; d: V; n: V; value: number }[] = [];
  const near = (i: number, j: number) => Math.abs(Math.hypot(...VERTS[i].map((v, k) => v - VERTS[j][k])) - EDGE) < 0.01;
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    if (!near(i, j) || !near(j, k) || !near(i, k)) continue;
    const c = VERTS[i].map((v, x) => (v + VERTS[j][x] + VERTS[k][x]) / 3) as V;
    const n = unit(c);
    const d = unit(c.map((v, x) => v - VERTS[i][x]) as V);
    faces.push({ c, n, d, r: cross(d, n), value: 0 });
  }
  let next = 1;
  for (const f of faces) if (!f.value) {
    f.value = next % 2 ? next : 21 - next;
    faces.find((g) => dot(g.n, f.n) < -0.99)!.value = 21 - f.value;
    next++;
  }
  return faces;
})();

const TOP = EDGE / Math.sqrt(3) * R; // centre to corner
const SIDE = (EDGE / 2) * R;
const HEIGHT = Math.hypot(...FACES[0].c) * R; // centre to face
const LIGHT = unit([0.55, -0.6, 1]);

/** Rotation that lays the face with this value flat on top. */
const rest = (value: number) => {
  const { r, d, n } = FACES.find((f) => f.value === value)!;
  return new DOMMatrix([r[0], d[0], n[0], 0, r[1], d[1], n[1], 0, r[2], d[2], n[2], 0, 0, 0, 0, 1]);
};

export interface DieHandle { roll(value: number, calm: boolean): Promise<void> }

/** A real twenty-sided solid made of flat faces, lit by the lamp. */
export default forwardRef<DieHandle, { start: number }>(function Die({ start }, ref) {
  const body = useRef<HTMLDivElement>(null);
  const shadow = useRef<SVGSVGElement>(null);
  const place = (m: DOMMatrix, x = 0, y = 0, z = 0) => {
    body.current!.style.transform = `translate3d(${x}px,${y}px,${z}px) ${m}`;
    [...body.current!.children].forEach((el, i) => {
      const n = m.transformPoint(new DOMPoint(...FACES[i].n));
      const lit = 0.2 + 0.8 * Math.max(0, dot([n.x, n.y, n.z], LIGHT));
      el.querySelector('polygon')!.setAttribute('fill', `rgb(${28 + lit * 52},${31 + lit * 54},${34 + lit * 56})`);
    });
    if (shadow.current) shadow.current.style.transform = `translate3d(${x - z * 0.8}px,${y + z * 0.7}px,.3px) scale(${1 + z / 160})`;
  };
  useLayoutEffect(() => place(rest(start)), [start]);

  useImperativeHandle(ref, () => ({
    roll: (value, calm) => new Promise((done) => {
      const end = rest(value);
      if (calm) { place(end); done(); return; }
      const T = 1150; const began = performance.now(); let bounce = 0;
      const heading = Math.random() * Math.PI * 2;
      const frame = (now: number) => {
        const t = Math.min(1, (now - began) / T);
        const left = (1 - t) ** 2;
        // It leaves its place, bounces lower each time, and rolls to a stop back home.
        const out = Math.sin(t * Math.PI) * (1 - t) * 62;
        const hop = Math.abs(Math.cos(t * Math.PI * 3.5)) * left * 130 * Math.min(1, t * 9);
        const spun = new DOMMatrix().rotateAxisAngle(-Math.sin(heading), Math.cos(heading), 0.35, left * 900).multiply(end);
        const n = Math.floor(t * 3.5 + 0.5);
        if (n > bounce) { bounce = n; sound.die(1 - t * 0.7); }
        place(spun, Math.cos(heading) * out, Math.sin(heading) * out * 0.6, hop);
        if (t < 1) requestAnimationFrame(frame); else done();
      };
      requestAnimationFrame(frame);
    }),
  }));

  return (
    <>
      <svg ref={shadow} className="shadow die-shadow" width="2" height="2" aria-hidden="true">
        <g className="cast"><ellipse cx="-26" cy="26" rx="52" ry="38" transform="rotate(-42 -26 26)" /></g>
        <g className="near"><circle cx="-4" cy="4" r="36" /></g>
      </svg>
      {/* Its own flat stage: in the shared one, the browser cuts every other object along the planes of these faces. */}
      <div className="die-stage" style={{ transform: `translateZ(${HEIGHT}px)` }} aria-hidden="true"><div className="die" ref={body}>
        {FACES.map((f) => (
          <div key={f.value} className="face m" style={{
            width: SIDE * 2, height: TOP * 1.5,
            transform: `matrix3d(${[...f.r, 0, ...f.d, 0, ...f.n, 0, ...f.c.map((v) => v * R), 1].join()}) translate(${-SIDE}px,${-TOP}px)`,
          }}>
            <svg width={SIDE * 2} height={TOP * 1.5}>
              <polygon points={`${SIDE},0 ${SIDE * 2},${TOP * 1.5} 0,${TOP * 1.5}`} stroke="#6b747b" strokeWidth="1" strokeLinejoin="round" />
              <text x={SIDE} y={TOP + 7} textAnchor="middle" fontSize="20" fontWeight="600" fill="#fff" textDecoration={f.value === 6 || f.value === 9 ? 'underline' : undefined}>{f.value}</text>
            </svg>
          </div>
        ))}
      </div></div>
    </>
  );
});
