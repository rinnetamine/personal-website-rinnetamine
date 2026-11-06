export type RaceId = 'elf' | 'human' | 'dwarf' | 'tiefling' | 'gnome';
export type ClassId = 'artificer' | 'wizard' | 'bard' | 'paladin' | 'rogue';
export type AbilityKey = 'STR' | 'DEX' | 'CON' | 'INT' | 'WIS' | 'CHA';

export interface RaceOption {
  id: RaceId;
  name: string;
  epithet: string;
  bonuses: Partial<Record<AbilityKey, number>>;
  trait: string;
}

export interface ClassOption {
  id: ClassId;
  name: string;
  roleTitle: string;
  bonuses: Partial<Record<AbilityKey, number>>;
  artifact: string;
}

export interface SkillSpell {
  id: string;
  name: string;
  subtitle: string;
  level: number; // out of 20
  maxLevel: number;
  badge: string;
  badgeColor: string;
  badgeBg: string;
}

export interface QuestItem {
  id: string;
  title: string;
  organization: string;
  period: string;
  location: string;
  status: 'active' | 'completed' | 'award';
  summary: string;
  highlights: string[];
  link?: string;
  linkLabel?: string;
  secondaryLink?: string;
  secondaryLinkLabel?: string;
}

export const CHARACTER_PROFILE = {
  name: 'Artjoms Dvils',
  level: 5, // 2021–2026+ technical education, internships, hackathon win & enterprise IT
  baseTitle: 'IT Support Specialist & Software Engineer',
  alignment: 'Chaotic Good',
  homeland: 'Olaine & Riga, Latvia',
  email: 'artem.dvils@gmail.com',
  phone: '(+371) 26997039',
  linkedin: 'https://www.linkedin.com/in/artjoms-dvils/',
  github: 'https://github.com/rinnetamine',
  combat: {
    armorClass: 18,
    armorSubtitle: 'Clean Code & Active Dir.',
    hp: '100/100',
    hpSubtitle: 'Coffee & Perfume Powered',
    initiative: '+3',
    initiativeSubtitle: 'Fast Learner · Punctual',
  },
  baseAbilities: {
    STR: {
      score: 11,
      label: 'Strength',
      desc: 'Workstation deployment, hardware diagnostics & on-site infrastructure setup.',
    },
    DEX: {
      score: 15,
      label: 'Dexterity',
      desc: 'Handheld console tinkering, rapid ticket triage, camera & videography framing.',
    },
    CON: {
      score: 14,
      label: 'Constitution',
      desc: 'Reliable, punctual resilience balancing B.Sc. Computer Science studies with enterprise IT.',
    },
    INT: {
      score: 18,
      label: 'Intelligence',
      desc: 'Computer Science (TSI), Programming Technician (RVT), C#, Laravel, AI & Open Data.',
    },
    WIS: {
      score: 16,
      label: 'Wisdom',
      desc: 'Root-cause troubleshooting at Swedbank & optical network Digital Twin precision at LMT.',
    },
    CHA: {
      score: 14,
      label: 'Charisma',
      desc: 'Trilingual communicator (RU / EN C1 / LV B2) & first-contact advisor for colleagues.',
    },
  } satisfies Record<AbilityKey, { score: number; label: string; desc: string }>,
  lore: [
    'An inquisitive technomancer from Latvia fascinated by how digital tools, enterprise networks, and unusual hardware gadgets work under the hood.',
    'Known across the guild for reliability, punctuality, and mastering unfamiliar systems in record time—whether forging optical network digital twins at LMT, resolving live incidents at Swedbank, or winning national AI & Open Data hackathons.',
    'Off-duty passions: rolling polyhedral dice in tabletop D&D & board games, videography, curating rare niche perfumes, and collecting retro handheld consoles.',
  ],
  endorsement: {
    author: 'Valdemārs Grimms',
    role: 'Senior Engineer · Latvijas Mobilais Telefons SIA (LMT)',
    quote:
      '“Artjoms proved to be a responsible, precise, and reliable employee… He learned new work methods and systems very quickly, enabling him to handle most tasks independently after only a short period of time, and effectively managed non-standard situations.”',
    linkedin: 'https://www.linkedin.com/in/vald-grimms/',
  },
};

export const RACES: RaceOption[] = [
  {
    id: 'elf',
    name: 'Elf',
    epithet: 'High-Uptime Lorekeeper',
    bonuses: { INT: 2, DEX: 1 },
    trait: 'Keen Senses: Spots subtle schematic & code anomalies instantly.',
  },
  {
    id: 'human',
    name: 'Human',
    epithet: 'Versatile Polyglot',
    bonuses: { INT: 1, WIS: 1, CHA: 1 },
    trait: 'Adaptable Mastery: Bridges Russian, English (C1), and Latvian (B2) teams.',
  },
  {
    id: 'dwarf',
    name: 'Dwarf',
    epithet: 'Ironclad Forge-Crafter',
    bonuses: { CON: 2, WIS: 1 },
    trait: 'Stonecunning Infrastructure: Unshakeable reliability on hardware & fiber networks.',
  },
  {
    id: 'tiefling',
    name: 'Tiefling',
    epithet: 'Hackathon Hellfire',
    bonuses: { INT: 2, CHA: 1 },
    trait: 'Infernal Prototyping: Forges award-winning AI & Open Data solutions in 48 hours.',
  },
  {
    id: 'gnome',
    name: 'Gnome',
    epithet: 'Handheld Gadget Tinkerer',
    bonuses: { INT: 2, DEX: 1 },
    trait: 'Master Tinker: Obsessed with pocket consoles, custom firmware & micro-tech.',
  },
];

export const CLASSES: ClassOption[] = [
  {
    id: 'artificer',
    name: 'Wizard / Artificer',
    roleTitle: 'Systems & Full-Stack Artificer',
    bonuses: { INT: 2, CON: 1 },
    artifact: 'Arcane Handheld & Schematics Codex',
  },
  {
    id: 'wizard',
    name: 'Arch-Wizard',
    roleTitle: 'Computer Science Scholar',
    bonuses: { INT: 2, WIS: 1 },
    artifact: 'Illuminated Grimoire of C# & WebGL',
  },
  {
    id: 'bard',
    name: 'College of Lore Bard',
    roleTitle: 'Videographer & Guild Communicator',
    bonuses: { CHA: 2, DEX: 1 },
    artifact: 'Enchanted Lute & Cinema Lens',
  },
  {
    id: 'paladin',
    name: 'Oath of Uptime Paladin',
    roleTitle: 'Swedbank End-User Guardian',
    bonuses: { WIS: 2, CHA: 1 },
    artifact: 'Aegis Shield of Active Directory',
  },
  {
    id: 'rogue',
    name: 'Arcane Trickster Rogue',
    roleTitle: 'Bug Hunter & Rapid Prototyper',
    bonuses: { DEX: 2, INT: 1 },
    artifact: 'Twin Daggers of Root-Cause Debugging',
  },
];

export const SKILL_SPELLBOOK: SkillSpell[] = [
  {
    id: 'it-support',
    name: 'IT Support & Active Dir.',
    subtitle: 'Swedbank · Ticketing · Remote Diagnostics · Hardware/OS',
    level: 18,
    maxLevel: 20,
    badge: 'AD',
    badgeColor: '#f8fafc',
    badgeBg: '#2563eb',
  },
  {
    id: 'web-systems',
    name: 'Laravel & Web Systems',
    subtitle: 'AVBALTIC · Timerr Platform · HTML/CSS · Full-Stack',
    level: 17,
    maxLevel: 20,
    badge: 'WEB',
    badgeColor: '#fff7ed',
    badgeBg: '#c2410c',
  },
  {
    id: 'ai-opendata',
    name: 'AI Tools & Open Data',
    subtitle: 'VARAM & LATA Hackathon Winner · My VSAA Prototype',
    level: 17,
    maxLevel: 20,
    badge: 'AI',
    badgeColor: '#faf5ff',
    badgeBg: '#6d28d9',
  },
  {
    id: 'network-is',
    name: 'Optical Network Twin & IS',
    subtitle: 'LMT SIA · Schematics Analysis · Data Integrity',
    level: 16,
    maxLevel: 20,
    badge: 'NET',
    badgeColor: '#ecfeff',
    badgeBg: '#0e7490',
  },
  {
    id: 'csharp-dev',
    name: 'C# & Software Engineering',
    subtitle: 'OFFSEQ · RVT Programming Technician · TSI B.Sc. CS',
    level: 15,
    maxLevel: 20,
    badge: 'C#',
    badgeColor: '#f0fdf4',
    badgeBg: '#15803d',
  },
  {
    id: 'languages',
    name: 'Polyglot Guild Tongues',
    subtitle: 'Russian (Native) · English (C1/B2) · Latvian (B2)',
    level: 17,
    maxLevel: 20,
    badge: '3×',
    badgeColor: '#fefce8',
    badgeBg: '#a16207',
  },
];

export const ACTIVE_QUESTS: QuestItem[] = [
  {
    id: 'swedbank',
    title: 'End User IT Support Trainee',
    organization: 'Swedbank Latvija',
    period: '08/2026 – Present',
    location: 'Riga, Latvia',
    status: 'active',
    summary:
      'Primary front-line defender resolving hardware, software, Active Directory, and network incidents for internal banking colleagues via ticketing & phone.',
    highlights: [
      'Troubleshoots complex workstation, OS, and network issues in real time',
      'Logs, categorizes, and escalates emerging systemic incidents across teams',
    ],
    link: 'https://www.swedbank.com/',
    linkLabel: 'swedbank.com',
  },
  {
    id: 'tsi-bsc',
    title: 'B.Sc. in Computer Science (EQF 6)',
    organization: 'Transport and Telecommunication Institute (TSI)',
    period: '09/2026 – Present',
    location: 'Riga, Latvia',
    status: 'active',
    summary:
      'Pursuing Bachelor of Computer Science while working in enterprise IT.',
    highlights: ['Algorithms, software architecture, and telecommunication systems'],
    link: 'https://tsi.lv/',
    linkLabel: 'tsi.lv',
  },
];

export const COMPLETED_QUESTS: QuestItem[] = [
  {
    id: 'my-vsaa',
    title: '🏆 “My VSAA” — Open Data & AI Hackathon Winner',
    organization: 'VARAM & LATA · Team “BornDigital”',
    period: '10/2026',
    location: 'Latvia',
    status: 'award',
    summary:
      'Award-winning prototype of a unified latvija.lv add-on combining fragmented state social insurance (VSAA) services onto a single accessible dashboard.',
    highlights: [
      'Recognized by the Ministry of Smart Administration (VARAM) & LATA for reducing bureaucracy',
    ],
    link: 'https://github.com/rinnetamine/varam-and-lata-hackathon',
    linkLabel: 'GitHub Repo',
    secondaryLink:
      'https://www.varam.gov.lv/lv/jaunums/atverto-datu-un-maksliga-intelekta-hakatona-mekle-jaunus-risinajumus-birokratijas-mazinasanai-un-krizes-parvaldibai',
    secondaryLinkLabel: 'VARAM Press',
  },
  {
    id: 'lmt-intern',
    title: 'Technical Service Intern (Paid) — Optical Digital Twin',
    organization: 'Latvijas Mobilais Telefons SIA (LMT)',
    period: '07/2026 – 08/2026',
    location: 'Riga, Latvia',
    status: 'completed',
    summary:
      'Extracted engineering schematics and tables to construct and verify a “digital twin” of LMT’s optical fiber network inside the Network Information System (IS).',
    highlights: ['Earned glowing formal recommendation from Senior Engineer Valdemārs Grimms'],
    link: 'https://www.lmt.lv/',
    linkLabel: 'lmt.lv',
  },
  {
    id: 'timerr',
    title: '“Timerr” — Service Exchange Web Platform',
    organization: 'Capstone & Independent Web Project',
    period: '09/2025 – 06/2026',
    location: 'Riga, Latvia',
    status: 'completed',
    summary:
      'Conceived, designed, documented, and engineered a full web platform for exchanging peer-to-peer services.',
    highlights: ['Full lifecycle from concept & UI design to testing and technical documentation'],
    link: 'https://github.com/rinnetamine/timerr.lat',
    linkLabel: 'github.com/rinnetamine/timerr.lat',
  },
  {
    id: 'avbaltic',
    title: 'Programming Intern — Laravel Web Systems',
    organization: 'AVBALTIC',
    period: '11/2025 – 05/2026',
    location: 'Riga, Latvia',
    status: 'completed',
    summary:
      'Developed, tested, documented, and defended a full Laravel web application from concept to deployment.',
    highlights: ['Laravel MVC architecture, QA testing, and formal project defense'],
    link: 'https://avbaltic.lv/',
    linkLabel: 'avbaltic.lv',
  },
  {
    id: 'offseq',
    title: 'Programming Intern — C# Applications',
    organization: 'OFFSEQ',
    period: '04/2024 – 05/2024',
    location: 'Riga, Latvia',
    status: 'completed',
    summary:
      'Engineered C# software modules, performed debugging & QA testing, and authored technical documentation.',
    highlights: ['C# development, debugging, and formal project presentation'],
    link: 'https://offseq.com/',
    linkLabel: 'offseq.com',
  },
  {
    id: 'rvt-edu',
    title: 'Programming Technician Diploma',
    organization: 'Riga State Technical School (RVT)',
    period: '09/2021 – 06/2026',
    location: 'Riga, Latvia',
    status: 'completed',
    summary:
      'Secondary specialized vocational qualification in software engineering, databases, and computer systems.',
    highlights: ['5-year intensive foundation in programming & systems administration'],
    link: 'https://www.rvt.lv/',
    linkLabel: 'rvt.lv',
  },
];

export const D20_QUIPS: Record<number, string> = {
  20: 'NAT 20! Critical Success — Ticket resolved & optical network digital twin synced before coffee cooled!',
  19: 'Rolled 19! Hackathon Jury dazzled — "My VSAA" takes home the prize!',
  18: 'Rolled 18! Active Directory permissions untangled on the first try.',
  17: 'Rolled 17! Rare vintage PSP UMD & niche fragrance discovered in mint condition.',
  16: 'Rolled 16! Laravel migration & C# build passed with zero warnings.',
  15: 'Rolled 15! Switched seamlessly between Russian, English, and Latvian mid-call.',
  14: 'Rolled 14! Schematic table parsed into the LMT Network IS with 100% accuracy.',
  13: 'Rolled 13! Clean cinematic B-roll captured on the first take.',
  12: 'Rolled 12! Reliable & punctual — arrived at the guild hall 10 minutes early.',
  11: 'Rolled 11! Steady progress on the Timerr service-exchange platform.',
  10: 'Rolled 10! The user actually tried turning it off and on again.',
  1: 'NAT 1! Critical Fail — It was DNS all along. Quaff an espresso to reroll!',
};

export function abilityModifier(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}
