const shadow = /(rgba?\([^)]*\)) (-?[\d.]+)px (-?[\d.]+)px [\d.]+px ([\d.]+)px( inset)?/g;

/** Draws the visible page into a 2D canvas, from the positions and colours that the browser gave to the real HTML. */
export function paint(g: CanvasRenderingContext2D, root: HTMLElement, dpr: number, shift: [number, number]) {
  const { width, height } = g.canvas;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#000';
  g.fillRect(0, 0, width, height);
  g.setTransform(dpr, 0, 0, dpr, -shift[0] * dpr, -shift[1] * dpr);
  g.imageSmoothingQuality = 'high';
  const range = document.createRange();
  const picked = getSelection();
  const selection = picked?.rangeCount && !picked.isCollapsed ? picked.getRangeAt(0) : null;
  const { color: ink, backgroundColor: marker } = getComputedStyle(root, '::selection');

  /** Text in the middle of a box; the box may be higher than the letters. */
  const write = (text: string, x: number, top: number, high: number, color: string, underline: boolean) => {
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down, width: wide } = g.measureText(text);
    const base = top + (high - up - down) / 2 + up;
    g.fillStyle = color;
    g.fillText(text, x, base);
    if (underline) g.fillRect(x, base + 3, wide, 1);
  };
  const inverted = (text: string, x: number, top: number, high: number) => {
    g.fillStyle = marker;
    g.fillRect(x, top, g.measureText(text).width, high);
    write(text, x, top, high, ink, false);
  };

  function drawText(node: Text, style: CSSStyleDeclaration, underline: boolean) {
    const draw = (from: number, to: number, selected: boolean) => {
      range.setStart(node, from);
      range.setEnd(node, to);
      const boxes = range.getClientRects();
      if (boxes.length > 1 && to - from > 1) {
        for (let i = from; i < to; i++) draw(i, i + 1, selected);
        return;
      }
      const box = boxes[0];
      if (!box?.width || box.bottom < shift[1] || box.top > shift[1] + height / dpr) return;
      const text = node.data.slice(from, to);
      if (selected) inverted(text, box.left, box.top, box.height);
      else write(text, box.left, box.top, box.height, style.color, underline);
    };
    for (const { index, 0: word } of node.data.matchAll(underline ? /\s+|\S+/g : /\S+/g)) draw(index!, index! + word.length, false);
    if (!selection?.intersectsNode(node)) return;
    const from = selection.startContainer === node ? selection.startOffset : 0;
    const to = selection.endContainer === node ? selection.endOffset : node.length;
    for (const { index, 0: part } of node.data.slice(from, to).matchAll(/\s+|\S+/g)) draw(from + index!, from + index! + part.length, true);
  }

  function drawInput(input: HTMLInputElement, style: CSSStyleDeclaration) {
    const box = input.getBoundingClientRect();
    const x = box.left - input.scrollLeft;
    if (!input.value) return write(input.placeholder, x, box.top, box.height, getComputedStyle(input, '::placeholder').color, false);
    write(input.value, x, box.top, box.height, style.color, false);
    const [from, to] = [input.selectionStart ?? 0, input.selectionEnd ?? 0];
    if (document.activeElement === input && to > from) inverted(input.value.slice(from, to), x + g.measureText(input.value.slice(0, from)).width, box.top, box.height);
  }

  function draw(el: HTMLElement, underlined: boolean) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.clipPath !== 'none' || style.opacity === '0') return;
    const underline = underlined || style.textDecorationLine === 'underline';
    for (const box of el.getClientRects()) {
      for (const [, color, x, y, spread, inset] of style.boxShadow.matchAll(shadow)) {
        g.fillStyle = g.strokeStyle = color;
        g.lineWidth = +spread;
        if (inset) g.strokeRect(box.left + +spread / 2, box.top + +spread / 2, box.width - +spread, box.height - +spread);
        else g.fillRect(box.left + +x, box.top + +y, box.width, box.height);
      }
      g.fillStyle = style.backgroundColor;
      g.fillRect(box.left, box.top, box.width, box.height);
      if (style.borderTopStyle === 'solid') {
        g.fillStyle = style.borderTopColor;
        g.fillRect(box.left, box.top, box.width, parseFloat(style.borderTopWidth));
      }
      if (style.outlineStyle === 'solid') {
        const out = parseFloat(style.outlineOffset) + 0.5;
        g.strokeStyle = style.outlineColor;
        g.lineWidth = parseFloat(style.outlineWidth);
        g.strokeRect(box.left - out, box.top - out, box.width + 2 * out, box.height + 2 * out);
      }
    }
    const clip = style.overflowX !== 'visible';
    if (clip) {
      const box = el.getBoundingClientRect();
      g.save();
      g.beginPath();
      g.rect(box.left, box.top, box.width, box.height);
      g.clip();
    }
    const font = `${style.fontSize} "3270", monospace`;
    if (el instanceof HTMLImageElement) {
      const box = el.getBoundingClientRect();
      if (el.complete && el.naturalWidth) g.drawImage(el, box.left, box.top, box.width, box.height);
    } else if (el instanceof HTMLInputElement) {
      g.font = font;
      drawInput(el, style);
    }
    for (const node of el.childNodes) {
      if (node instanceof HTMLElement) draw(node, underline);
      else if (node instanceof Text && node.data.trim()) {
        g.font = font;
        drawText(node, style, underline);
      }
    }
    if (clip) g.restore();
  }
  draw(root, false);
}
