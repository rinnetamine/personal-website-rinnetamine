export type ProjectId = 'web-engine' | 'ai-assistant' | 'shader-lab' | 'pixel-rpg' | 'synth-app' | 'cyber-os';

export interface Project {
  id: ProjectId;
  title: string;
  category: string;
  year: string;
  /** Primary label color */
  color: string;
  /** Secondary/accent color */
  accent: string;
  description: string;
  stats: { label: string; value: string }[];
  meters: { label: string; value: number }[];
  tech: string[];
  shots: string[];
  demo: string;
  github: string;
}

export const PROJECTS: Project[] = [
  {
    id: 'web-engine',
    title: 'Web Engine',
    category: 'Graphics / Engine',
    year: '2026',
    color: '#22d3ee',
    accent: '#0e7490',
    description:
      'A lightweight WebGL rendering engine with a scene graph, PBR materials and a hot-reloading editor that runs entirely in the browser.',
    stats: [
      { label: 'Draw calls / frame', value: '1.2k' },
      { label: 'Bundle size', value: '84 KB' },
      { label: 'Avg. FPS', value: '120' },
    ],
    meters: [
      { label: 'Performance', value: 0.92 },
      { label: 'Test coverage', value: 0.78 },
      { label: 'Docs', value: 0.64 },
    ],
    tech: ['WebGL', 'TypeScript', 'React', 'Vite'],
    shots: ['Scene editor', 'PBR material lab', 'Profiler overlay'],
    demo: 'https://example.com/demo/web-engine',
    github: 'https://github.com/your-username/web-engine',
  },
  {
    id: 'ai-assistant',
    title: 'AI Assistant',
    category: 'AI / Productivity',
    year: '2026',
    color: '#a78bfa',
    accent: '#5b21b6',
    description:
      'A streaming chat assistant with tool calling, retrieval over personal notes and a voice mode. Built as a test of agentic UX patterns.',
    stats: [
      { label: 'Tools wired', value: '14' },
      { label: 'Median latency', value: '320 ms' },
      { label: 'Daily users', value: '1.8k' },
    ],
    meters: [
      { label: 'Accuracy', value: 0.86 },
      { label: 'Uptime', value: 0.99 },
      { label: 'Delight', value: 0.81 },
    ],
    tech: ['React', 'Node.js', 'TypeScript', 'Gemini API'],
    shots: ['Chat thread', 'Tool timeline', 'Voice mode'],
    demo: 'https://example.com/demo/ai-assistant',
    github: 'https://github.com/your-username/ai-assistant',
  },
  {
    id: 'shader-lab',
    title: 'Shader Lab',
    category: 'Creative Coding',
    year: '2025',
    color: '#f472b6',
    accent: '#be185d',
    description:
      'A live GLSL playground with node-based uniforms, audio-reactive inputs and one-click export of shaders to video loops.',
    stats: [
      { label: 'Shaders shared', value: '3.4k' },
      { label: 'Presets', value: '48' },
      { label: 'Compile time', value: '9 ms' },
    ],
    meters: [
      { label: 'GPU efficiency', value: 0.88 },
      { label: 'Community', value: 0.72 },
      { label: 'Polish', value: 0.83 },
    ],
    tech: ['GLSL', 'WebGL', 'TypeScript', 'Web Audio'],
    shots: ['Plasma preset', 'Node uniforms', 'Export panel'],
    demo: 'https://example.com/demo/shader-lab',
    github: 'https://github.com/your-username/shader-lab',
  },
  {
    id: 'pixel-rpg',
    title: 'Pixel RPG',
    category: 'Game / Indie',
    year: '2025',
    color: '#4ade80',
    accent: '#166534',
    description:
      'A top-down pixel-art RPG with procedural dungeons, a turn-based battle system and a tiny scripting language for quests.',
    stats: [
      { label: 'Maps', value: '36' },
      { label: 'Sprites', value: '410' },
      { label: 'Playtime', value: '6 h' },
    ],
    meters: [
      { label: 'Fun factor', value: 0.9 },
      { label: 'Content', value: 0.7 },
      { label: 'Balance', value: 0.66 },
    ],
    tech: ['Canvas 2D', 'TypeScript', 'Howler.js', 'Tiled'],
    shots: ['Overworld', 'Dungeon floor', 'Battle screen'],
    demo: 'https://example.com/demo/pixel-rpg',
    github: 'https://github.com/your-username/pixel-rpg',
  },
  {
    id: 'synth-app',
    title: 'Synth App',
    category: 'Audio / Music',
    year: '2024',
    color: '#fb923c',
    accent: '#9a3412',
    description:
      'A polyphonic browser synthesizer with wavetable oscillators, a step sequencer and MIDI controller support.',
    stats: [
      { label: 'Voices', value: '16' },
      { label: 'Latency', value: '5.8 ms' },
      { label: 'Patches', value: '120' },
    ],
    meters: [
      { label: 'Sound quality', value: 0.87 },
      { label: 'Stability', value: 0.8 },
      { label: 'UX', value: 0.75 },
    ],
    tech: ['Web Audio', 'Web MIDI', 'React', 'Rust/WASM'],
    shots: ['Oscillator rack', 'Step sequencer', 'Keyboard view'],
    demo: 'https://example.com/demo/synth-app',
    github: 'https://github.com/your-username/synth-app',
  },
  {
    id: 'cyber-os',
    title: 'Cyber OS',
    category: 'Systems / Kernel',
    year: '2024',
    color: '#facc15',
    accent: '#a16207',
    description:
      'A micro-kernel desktop environment in the browser with virtualized WASM processes, a tiling window manager and a terminal shell.',
    stats: [
      { label: 'Boot time', value: '180 ms' },
      { label: 'Sys calls', value: '64' },
      { label: 'Apps', value: '12' },
    ],
    meters: [
      { label: 'Isolation', value: 0.94 },
      { label: 'Throughput', value: 0.85 },
      { label: 'Ergonomics', value: 0.79 },
    ],
    tech: ['Rust', 'WebAssembly', 'TypeScript', 'SharedArrayBuffer'],
    shots: ['Tiling workspace', 'Kernel monitor', 'Shell multiplexer'],
    demo: 'https://example.com/demo/cyber-os',
    github: 'https://github.com/your-username/cyber-os',
  },
];

export const getProject = (id: string | null | undefined) =>
  PROJECTS.find((p) => p.id === id) ?? null;
