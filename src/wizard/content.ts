import { career } from '../data/characterSheet';
import { PROJECTS } from '../data/projects';
import type { Robe, Spell } from './scene';

/** All words on the wizard site. The world is neutral; anything personal comes in through `books` and `runes`. */
export const FLOORS = ['Gate', 'Robing room', 'Library', 'Alchemy lab', 'Summit'] as const;

export const robes: { id: Robe; name: string; note: string }[] = [
  { id: 'violet', name: 'Violet robe', note: 'The usual one.' },
  { id: 'midnight', name: 'Midnight robe', note: 'Hard to see after dark.' },
  { id: 'crimson', name: 'Crimson robe', note: 'Warm. Smells of smoke.' },
  { id: 'moss', name: 'Moss robe', note: 'For work outdoors.' },
  { id: 'linen', name: 'Linen robe', note: 'Never dyed.' },
];

export const spells: { id: Spell; name: string; note: string }[] = [
  { id: 'light', name: 'Light', note: 'Brightens the whole room.' },
  { id: 'snuff', name: 'Snuff', note: 'Puts out every flame.' },
  { id: 'frost', name: 'Frost', note: 'Covers the room in ice.' },
  { id: 'float', name: 'Float', note: 'Lifts the cauldron.' },
  { id: 'smoke', name: 'Smoke', note: 'Fills the room from the cauldron.' },
  { id: 'sparks', name: 'Sparks', note: 'Throws sparks at the ceiling.' },
];

export const books = PROJECTS;

export const runes = [
  { id: 'email', name: 'Email', href: `mailto:${career.email}` },
  { id: 'linkedin', name: 'LinkedIn', href: career.linkedin },
  { id: 'github', name: 'GitHub', href: career.github },
];
