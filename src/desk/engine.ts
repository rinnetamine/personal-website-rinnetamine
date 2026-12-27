/** Camera, pick-up movement and lamp shadows. One rAF loop that sleeps when nothing moves. */
const PERSPECTIVE = 1800;
const BASE_TILT = 4;
const SWAY = 3.2;
const HELD_Z = 520;

/** Where a held object goes: its local point (ax, ay, az) lands on screen point (x, y) from the centre, k times its size. */
export interface Pose { x: number; y: number; k: number; ax: number; ay: number; az?: number; flat?: boolean }

interface Item {
  el: HTMLElement; shadow: SVGElement | null; flip: HTMLElement | null;
  x: number; y: number; cx: number; cy: number;
  p: number; f: number; pose: Pose | null; last: Pose | null; flipped: boolean;
}

export class Engine {
  s = 1;
  cx = 0; cy = 0;
  private size = { w: 1440, h: 900 };
  private lamp = { x: 0, y: 0 };
  private tx = 0; private ty = 0; private rx = 0; private ry = 0;
  private items = new Map<string, Item>();
  private raf = 0; private then = 0; private dirty = true;
  calm = matchMedia('(prefers-reduced-motion: reduce)');

  table: HTMLElement | null = null;

  layout(w: number, h: number, s: number, lamp: { x: number; y: number }) {
    this.size = { w, h };
    this.s = s;
    this.lamp = lamp;
    this.pan(0, 0);
  }

  /** Keep the view on the desk; centre it when everything fits. */
  pan(dx: number, dy: number) {
    const fit = (c: number, half: number, size: number) => (size <= half * 2 + 1 ? size / 2 : Math.min(size - half, Math.max(half, c)));
    this.cx = fit(this.cx + dx, innerWidth / 2 / this.s, this.size.w);
    this.cy = fit(this.cy + dy, innerHeight / 2 / this.s, this.size.h);
    this.wake();
  }

  look(nx: number, ny: number) {
    this.tx = nx; this.ty = ny;
    this.wake();
  }

  add(id: string, el: HTMLElement, shadow: SVGElement | null, x: number, y: number, w: number, h: number) {
    const old = this.items.get(id);
    this.items.set(id, {
      p: 0, f: 0, pose: null, last: null, flipped: false, ...old,
      el, shadow, flip: el.querySelector<HTMLElement>('.flip'), x, y, cx: x + w / 2, cy: y + h / 2,
    });
    this.wake();
  }
  remove(id: string) { this.items.delete(id); }

  hold(id: string | null, pose: Pose | null, flipped: boolean) {
    for (const [key, it] of this.items) {
      it.pose = key === id ? pose : null;
      if (it.pose) it.last = it.pose;
      it.flipped = key === id && flipped;
    }
    this.wake();
  }

  wake() {
    this.dirty = true;
    if (!this.raf) { this.then = performance.now(); this.raf = requestAnimationFrame(this.frame); }
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; }

  private frame = (now: number) => {
    const dt = Math.min(0.1, (now - this.then) / 1000);
    this.then = now;
    const calm = this.calm.matches;
    let moving = false;
    const ease = (from: number, to: number, rate: number) => {
      if (calm || Math.abs(to - from) < 0.0008) return to;
      moving = true;
      return from + (to - from) * (1 - Math.exp(-dt * rate));
    };
    this.rx = ease(this.rx, calm ? 0 : -this.ty * SWAY, 7);
    this.ry = ease(this.ry, calm ? 0 : this.tx * SWAY, 7);

    const m = new DOMMatrix()
      .rotateAxisAngle(1, 0, 0, BASE_TILT + this.rx).rotateAxisAngle(0, 1, 0, this.ry)
      .scale(this.s, this.s, this.s).translate(-this.cx, -this.cy);
    if (this.table && (moving || this.dirty)) this.table.style.transform = m.toString();
    const back = m.inverse();

    for (const it of this.items.values()) {
      const p = it.p; const f = it.f;
      it.p = ease(it.p, it.pose ? 1 : 0, 9);
      it.f = ease(it.f, it.flipped ? 1 : 0, 9);
      if (it.p === 0 && p === 0 && !this.dirty) continue;
      if (it.p === 0 || !it.last) it.el.style.transform = `translate3d(${it.x}px,${it.y}px,0)`;
      else {
        const { x, y, k, ax, ay, az = 0, flat } = it.last;
        const c = (PERSPECTIVE - HELD_Z) / PERSPECTIVE;
        const held = new DOMMatrix().translate(x * c, y * c, HELD_Z);
        if (!flat) held.rotateAxisAngleSelf(1, 0, 0, this.rx * 1.6).rotateAxisAngleSelf(0, 1, 0, this.ry * 1.6);
        held.scaleSelf(k * c, k * c, k * c).translateSelf(-ax, -ay, -az);
        const to = back.multiply(held).toFloat64Array();
        const from = new DOMMatrix().translate(it.x, it.y).toFloat64Array();
        it.el.style.transform = `matrix3d(${from.map((v, i) => v + (to[i] - v) * it.p).join()})`;
      }
      if (it.flip && (it.f !== f || this.dirty)) it.flip.style.transform = `rotateY(${it.f * 180}deg)`;
      if (it.shadow) {
        // The shadow slides away from the lamp, grows and softens as the object rises.
        const rise = it.p;
        const dx = (it.cx - this.lamp.x) * rise * 0.45; const dy = (it.cy - this.lamp.y) * rise * 0.45;
        it.shadow.style.transform = `translate3d(${it.x + dx}px,${it.y + dy}px,.3px) scale(${1 + rise * 0.35})`;
        it.shadow.style.opacity = String(1 - rise * 0.55);
        it.shadow.style.filter = rise > 0.01 ? `blur(${(rise * 22).toFixed(1)}px)` : '';
      }
    }
    this.dirty = false;
    this.raf = moving ? requestAnimationFrame(this.frame) : 0;
  };
}
