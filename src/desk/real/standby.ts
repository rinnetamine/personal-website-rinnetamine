/** The camcorder's standby screen, 960 by 540: the desk through the fisheye, and the marks on top. */
export function drawStandby(g: CanvasRenderingContext2D, t: number, desk: CanvasImageSource) {
  g.save();
  g.scale(2, 2);
  g.fillStyle = '#000'; g.fillRect(0, 0, 480, 270);
  const x = Math.sin(t * 0.7) * 2.5, y = Math.sin(t * 0.43) * 1.5;
  g.save(); g.beginPath(); g.arc(240, 135, 150, 0, 7); g.clip();
  g.drawImage(desk, 85 + x, -20 + y, 310, 310);
  const rim = g.createRadialGradient(240, 135, 112, 240, 135, 150); rim.addColorStop(0, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(0,0,0,.9)'); g.fillStyle = rim; g.fillRect(80, 0, 320, 270);
  g.restore();
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); for (const v of [160, 320]) { g.moveTo(v, 0); g.lineTo(v, 270); } for (const v of [90, 180]) { g.moveTo(0, v); g.lineTo(480, v); } g.stroke();
  const tag = (a: number, b: number, w: number, h: number) => { g.fillStyle = 'rgba(20,24,34,.75)'; g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.roundRect(a, b, w, h, 4); g.fill(); g.stroke(); };
  g.font = '600 15px Inter, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  tag(8, 8, 58, 28); g.fillStyle = '#fff'; g.fillText('MENU', 14, 23);
  tag(8, 234, 34, 28); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(20, 241); g.lineTo(32, 248); g.lineTo(20, 255); g.fill();
  tag(220, 119, 40, 32); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(230, 126, 20, 18); g.fillStyle = '#fff'; for (let i = 0; i < 4; i++) { g.fillRect(225, 125 + i * 5.5, 3, 3); g.fillRect(252, 125 + i * 5.5, 3, 3); }
  g.fillText('STBY', 218, 20); g.textAlign = 'right'; g.fillText('119 min', 440, 20); g.lineWidth = 1.5; g.strokeRect(448, 13, 21, 11); g.fillRect(450, 15, 14, 7); g.fillText('5.1ch', 470, 224); g.fillText('HD FX', 470, 248);
  g.restore();
}
