// Two independent choices for the intro: a colour palette and a motion style (the hero and how
// it moves). Both come from the URL (?c=1..7&m=1..5) and the switch at the bottom of the page.

export interface Palette {
  name: string;
  light?: boolean;
  bg: string;
  glowA: string; // corner light, top left
  glowB: string; // corner light, bottom right
  ink: string;
  inkDim: string;
  accent: string;
  edge: string;
  panel: string;
  hover: string;
  vignette: string;
  textGlow: string;
  a: string; // main particle tint
  b: string; // second particle tint
  asciiA: string; // ASCII ink colours
  asciiB: string;
  metal: string; // hero metals
  metal2: string;
  env: [string, string, string]; // softboxes the metal reflects: key, side, side
}

export const PALETTES: Palette[] = [
  {
    name: 'Tavern & console',
    bg: '#05070b', glowA: 'rgba(255,150,60,0.2)', glowB: 'rgba(40,200,255,0.17)',
    ink: '#efe6d6', inkDim: 'rgba(239,230,214,0.58)', accent: '#ffb366',
    edge: 'rgba(255,201,122,0.25)', panel: 'rgba(14,12,12,0.45)', hover: 'rgba(255,179,102,0.12)',
    vignette: 'rgba(0,0,0,0.5)', textGlow: 'rgba(255,160,80,0.18)',
    a: '#ffb066', b: '#5fd8ff', asciiA: '#ffa857', asciiB: '#73d9ff',
    metal: '#f0c46a', metal2: '#dfeaff', env: ['#fff1dc', '#ffb366', '#5fd8ff'],
  },
  {
    name: 'Aurora',
    bg: '#03100f', glowA: 'rgba(31,224,160,0.2)', glowB: 'rgba(122,92,255,0.22)',
    ink: '#e6fff6', inkDim: 'rgba(214,245,236,0.58)', accent: '#5df2c0',
    edge: 'rgba(93,242,192,0.25)', panel: 'rgba(6,18,18,0.5)', hover: 'rgba(93,242,192,0.12)',
    vignette: 'rgba(0,0,0,0.5)', textGlow: 'rgba(60,240,180,0.2)',
    a: '#4cf0b4', b: '#9a7bff', asciiA: '#5df2c0', asciiB: '#b49cff',
    metal: '#cfeee4', metal2: '#c9bcff', env: ['#e6fff6', '#3cf0b0', '#8f6bff'],
  },
  {
    name: 'Ember',
    bg: '#0a0403', glowA: 'rgba(255,70,30,0.24)', glowB: 'rgba(255,170,40,0.16)',
    ink: '#ffeee2', inkDim: 'rgba(255,226,208,0.58)', accent: '#ff6a3d',
    edge: 'rgba(255,106,61,0.28)', panel: 'rgba(18,6,4,0.5)', hover: 'rgba(255,106,61,0.14)',
    vignette: 'rgba(0,0,0,0.55)', textGlow: 'rgba(255,90,40,0.25)',
    a: '#ff5a2a', b: '#ffc247', asciiA: '#ff6a3d', asciiB: '#ffd166',
    metal: '#e8a25a', metal2: '#ffd9b8', env: ['#ffe4cf', '#ff5a2a', '#ffc247'],
  },
  {
    name: 'Ultraviolet',
    bg: '#06030f', glowA: 'rgba(255,43,214,0.22)', glowB: 'rgba(43,107,255,0.22)',
    ink: '#f4e9ff', inkDim: 'rgba(236,222,255,0.6)', accent: '#ff5be0',
    edge: 'rgba(255,91,224,0.28)', panel: 'rgba(12,6,20,0.5)', hover: 'rgba(255,91,224,0.13)',
    vignette: 'rgba(0,0,0,0.5)', textGlow: 'rgba(255,60,220,0.22)',
    a: '#ff3fd0', b: '#4d86ff', asciiA: '#ff6be3', asciiB: '#7aa2ff',
    metal: '#f2b8ff', metal2: '#b9ceff', env: ['#f6e6ff', '#ff3fd0', '#3f7bff'],
  },
  {
    name: 'Mono ice',
    bg: '#05070a', glowA: 'rgba(200,225,255,0.12)', glowB: 'rgba(120,150,190,0.1)',
    ink: '#f3f6fb', inkDim: 'rgba(230,238,250,0.55)', accent: '#cfe3ff',
    edge: 'rgba(207,227,255,0.2)', panel: 'rgba(10,12,16,0.5)', hover: 'rgba(207,227,255,0.1)',
    vignette: 'rgba(0,0,0,0.5)', textGlow: 'rgba(180,210,255,0.15)',
    a: '#e8f1ff', b: '#7f93b2', asciiA: '#dbe8ff', asciiB: '#8fa4c4',
    metal: '#e6ecf5', metal2: '#c3cfdf', env: ['#ffffff', '#cfe3ff', '#9bb3d6'],
  },
  {
    name: 'Acid',
    bg: '#040504', glowA: 'rgba(198,255,61,0.17)', glowB: 'rgba(255,255,255,0.07)',
    ink: '#f4ffe0', inkDim: 'rgba(236,250,206,0.58)', accent: '#c6ff3d',
    edge: 'rgba(198,255,61,0.24)', panel: 'rgba(8,10,4,0.5)', hover: 'rgba(198,255,61,0.12)',
    vignette: 'rgba(0,0,0,0.55)', textGlow: 'rgba(190,255,60,0.2)',
    a: '#c6ff3d', b: '#ffffff', asciiA: '#c6ff3d', asciiB: '#f5ffd1',
    metal: '#d8ff72', metal2: '#f0f0f0', env: ['#f6ffe0', '#c6ff3d', '#ffffff'],
  },
  {
    name: 'Paper',
    light: true,
    bg: '#ece6dc', glowA: 'rgba(255,138,92,0.38)', glowB: 'rgba(157,140,255,0.34)',
    ink: '#1f1b26', inkDim: 'rgba(31,27,38,0.62)', accent: '#e2552b',
    edge: 'rgba(31,27,38,0.22)', panel: 'rgba(255,252,246,0.55)', hover: 'rgba(226,85,43,0.1)',
    vignette: 'rgba(60,40,20,0.14)', textGlow: 'transparent',
    a: '#ff7a4d', b: '#6a5bff', asciiA: '#e2552b', asciiB: '#3b34a8',
    metal: '#f4efe6', metal2: '#cfc8ff', env: ['#ffffff', '#ffd9c9', '#d6ceff'],
  },
];

export type Motion = 'orbit' | 'glass' | 'blob' | 'forms' | 'wire' | 'worlds' | 'studio';
export const MOTIONS: { id: Motion; name: string }[] = [
  { id: 'orbit', name: 'Orbit' },
  { id: 'glass', name: 'Glass die' },
  { id: 'blob', name: 'Chrome blob' },
  { id: 'forms', name: 'Particle forms' },
  { id: 'wire', name: 'Wire die' },
  { id: 'worlds', name: 'Worlds' },
  { id: 'studio', name: 'Studio' },
];

const pick = (key: string, count: number, fallback = 0) => {
  const n = Number(new URLSearchParams(window.location.search).get(key));
  return Number.isInteger(n) && n >= 1 && n <= count ? n - 1 : fallback;
};
export const readColor = () => pick('c', PALETTES.length);
export const readMotion = () => pick('m', MOTIONS.length, MOTIONS.findIndex((m) => m.id === 'studio'));

export const paletteVars = (p: Palette) =>
  ({
    '--bg': p.bg,
    '--glow-a': p.glowA,
    '--glow-b': p.glowB,
    '--ink': p.ink,
    '--ink-dim': p.inkDim,
    '--ember': p.accent,
    '--edge': p.edge,
    '--panel': p.panel,
    '--hover': p.hover,
    '--vignette': p.vignette,
    '--text-glow': p.textGlow,
  }) as React.CSSProperties;
