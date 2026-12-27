import { career } from '../data/characterSheet';

/** All words on the wizard site. The world is neutral; anything personal comes in through `runes`. */
export const FLOORS = ['Gate', 'Dragon'] as const;

/** The Summit's three links. */
export const runes = [
  { id: 'email', name: 'Email', href: `mailto:${career.email}` },
  { id: 'linkedin', name: 'LinkedIn', href: career.linkedin },
  { id: 'github', name: 'GitHub', href: career.github },
];
