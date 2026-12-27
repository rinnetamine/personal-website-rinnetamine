import { career } from '../data/characterSheet';

/** All words on the wizard site. The world is neutral; anything personal comes in through `runes`. */
export const FLOORS = ['Gate', 'Dragon', 'Sea', 'Star', 'Summit'] as const;

/** What is locked behind each wall that opens: the name of its control, and what happens. */
export const captives = [
  { free: 'Free the sleeping dragon', freed: 'The dragon wakes and flies out into the night.' },
  { free: 'Free the ship from the storm', freed: 'The ship sails out and away on the clouds.' },
  { free: 'Free the chained star', freed: 'The chains snap and the star shoots up.' },
];

/** The Summit's three links. */
export const runes = [
  { id: 'email', name: 'Email', href: `mailto:${career.email}` },
  { id: 'linkedin', name: 'LinkedIn', href: career.linkedin },
  { id: 'github', name: 'GitHub', href: career.github },
];
