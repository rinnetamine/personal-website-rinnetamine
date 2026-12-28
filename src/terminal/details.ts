import type { JobId, ProjectId } from './cv';

/** Texts of the windows. They are not part of the CV, so find, print and the plain text leave them out. */
export const words: Record<JobId, string[]> = {
  swedbank: [
    "A colleague calls, I log the ticket, and we work out whether it's the hardware, the software or the network.",
    'Active Directory and Entra are for accounts and groups, SailPoint for who gets access to what. Azure and Intune are for the laptops and phones people actually work on.',
  ],
  lmt: [
    'I turned paper drawings of the optical network into data, line by line, then checked every connection against the original.',
    "A digital twin is only useful if it matches the real network, so a lot of the internship was finding the lines that didn't and fixing them.",
  ],
  avbaltic: ['Every internship ended with documentation and a defense, so I write things so the next person can follow them.'],
  gongu: ['Waiting tables taught me to stay calm when ten people need something at once. Helpdesk uses the same muscle.'],
  offseq: [],
};

interface Details {
  does?: string;
  role?: string;
  team?: string;
  teamLink?: string;
  builtWith?: string;
  highlights?: string[];
  screens: { name: string; image: string }[];
}

export const details: Record<ProjectId, Details> = {
  'martina-ctf': { team: 'SolanaFlip', teamLink: 'solanaflippers.org', screens: [] },
  'octa-coach': {
    does: 'Turns trips into an explainable driver score for fairer OCTA pricing',
    role: 'Team captain, team of 4',
    builtWith: 'React, TypeScript, PWA',
    screens: [
      { name: 'Driver score', image: '/projects/octa-coach-score.jpg' },
      { name: 'Trip history', image: '/projects/octa-coach-trips.jpg' },
      { name: 'Phone simulator', image: '/projects/octa-coach-drive.jpg' },
    ],
  },
  'my-vsaa': {
    does: 'Puts the VSAA benefits parents need after a birth on one page',
    team: 'BornDigital, 3 people',
    builtWith: 'Python, JavaScript, Docker, Open Data',
    highlights: ['Six child benefits in one journey', 'Built on data.gov.lv open data', 'Latvian and English interface'],
    screens: [
      { name: 'Home page', image: '/projects/my-vsaa-home.jpg' },
      { name: 'Parent overview', image: '/projects/my-vsaa-overview.jpg' },
      { name: 'My VSAA benefits', image: '/projects/my-vsaa-benefits.jpg' },
    ],
  },
};
