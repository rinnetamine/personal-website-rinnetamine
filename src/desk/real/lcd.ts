/** Copies the PO-33's display from its SVG to a canvas, which becomes the picture behind the glass. */
export function paintLcd(svg: SVGSVGElement, g: CanvasRenderingContext2D, power: boolean) {
  const { width, height } = g.canvas;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, width, height);
  g.fillStyle = g.strokeStyle = '#14130f';
  g.lineCap = g.lineJoin = 'round';
  const k = width / 204;
  for (const el of svg.querySelectorAll<SVGPathElement | SVGTextElement>('path, text')) {
    const lit = power && !!el.closest('.on');
    g.globalAlpha = lit ? 0.94 : 0.028;
    const m = el.getCTM()!;
    g.setTransform(k * m.a, k * m.b, k * m.c, k * m.d, k * m.e, k * m.f);
    if (el instanceof SVGTextElement) {
      g.font = `600 ${el.getAttribute('font-size')}px Inter, sans-serif`;
      g.fillText(el.textContent!, Number(el.getAttribute('x')), Number(el.getAttribute('y')));
    } else {
      const path = new Path2D(el.getAttribute('d')!);
      if (el.closest('[fill=none]')) { g.lineWidth = 1.5; g.stroke(path); } else g.fill(path);
    }
  }
}
