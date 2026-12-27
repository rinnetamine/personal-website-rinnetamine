// Waits for a sound, keeps it until it dies away, then posts it back.
const START = 0.006;
const END = 0.002;
const TAIL = 0.14;
const MAX = 3;

registerProcessor('desk-recorder', class extends AudioWorkletProcessor {
  state = 'idle';
  chunks = [];
  quiet = 0;
  length = 0;

  constructor() {
    super();
    this.port.onmessage = ({ data }) => {
      this.state = data;
      this.chunks = [];
      this.quiet = this.length = 0;
    };
  }

  process([input]) {
    if (this.state === 'idle') return true;
    const block = new Float32Array(128);
    for (const channel of input) for (let i = 0; i < 128; i++) block[i] += channel[i] / input.length;
    let peak = 0;
    for (const v of block) peak = Math.max(peak, Math.abs(v));

    if (this.state === 'armed') {
      // The previous block stays, so the very start of the sound is not cut.
      this.chunks = [...this.chunks.slice(-1), block];
      if (peak < START) return true;
      this.state = 'recording';
      this.port.postMessage({ started: true });
    } else this.chunks.push(block);

    this.length += 128;
    this.quiet = peak < END ? this.quiet + 128 : 0;
    if (this.quiet > TAIL * sampleRate || this.length > MAX * sampleRate) {
      const sound = new Float32Array(this.chunks.length * 128);
      this.chunks.forEach((chunk, i) => sound.set(chunk, i * 128));
      const end = Math.max(128, sound.length - this.quiet);
      this.state = 'idle';
      this.chunks = [];
      this.port.postMessage({ sound: sound.slice(0, end) });
    }
    return true;
  }
});
