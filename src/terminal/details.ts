import { about, type JobId, type ProjectId } from './cv';

/** Texts of the windows and the About panel. They are not part of the CV, so find, print and the plain text leave them out. */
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
}

export const details: Record<ProjectId, Details> = {
  'martina-ctf': { team: 'SolanaFlip', teamLink: 'solanaflippers.org' },
  'octa-coach': {
    does: 'Turns trips into an explainable driver score for fairer OCTA pricing',
    role: 'Team captain, team of 4',
    builtWith: 'React, TypeScript, PWA',
    highlights: ['Driver-scoring idea for OCTA pricing', 'Kanban board for people + AI agents', 'Merged work from every area into one product'],
  },
  'my-vsaa': {
    does: 'Puts the VSAA benefits parents need after a birth on one page',
    team: 'BornDigital, 3 people',
    builtWith: 'Python, JavaScript, Docker, Open Data',
    highlights: ['Six child benefits in one journey', 'Built on data.gov.lv open data', 'Latvian and English interface'],
  },
};

/** The About panel: a heading and its paragraphs. "first CTF" and "recommendation letter" become links. */
export const aboutMe: [string, string[]][] = [
  ['How I started', ['Videogames, of course. Then I studied programming at RVT and found out that writing code and learning syntax is not my thing. Finding out why something broke is.']],
  ['At work', ['I like big incidents where the whole team is on it, piloting new programs, and long investigations when something is properly broken.']],
  ["Where I'm heading", ['Cybersecurity. It feels just right. Going through labs as both attacker and defender itches my brain in an unusual way. In my first CTF, the best part was poking around until it turned into a flag.']],
  ['Good to know', ["When I'm stuck, I ask specific questions. It says so in my recommendation letter."]],
  ['Outside work', [
    "I film my travels, my friends and our hangouts, and make little edits, some of them in TouchDesigner. I don't post them.",
    "In D&D I'd rather play than run the game. My favourite class is warlock: a street sweeper with uzi-like blasts, or a cultist burning towns in honor of his god.",
    'I like music gadgets and handhelds. Newest: a Teenage Engineering PO-33 K.O! Favourite so far: the Switch Lite. Also board games and perfume.',
  ]],
  ['Languages', [about.languages]],
];
