export type Ability = 'STR' | 'DEX' | 'CON' | 'INT' | 'WIS' | 'CHA';
export type Race = 'Elf' | 'Human' | 'Dwarf' | 'Tiefling' | 'Gnome';
export type CharacterClass = 'Artificer' | 'Wizard' | 'Bard' | 'Paladin' | 'Rogue';

// Career facts transcribed from Artjoms_Dvils_CV___(2).pdf (Europass CV).
export const career = {
  name: 'Artjoms Dvils',
  title: 'IT Support Trainee',
  background: 'Programming Technician · Computer Science student',
  location: 'Olaine, Latvia',
  email: 'artem.dvils@gmail.com',
  linkedin: 'https://www.linkedin.com/in/artjoms-dvils/',
  github: 'https://github.com/rinnetamine',
  team: 'https://solanaflippers.org/',
  techRoles: [
    { start: '2024-04-09', end: '2024-05-09' },
    { start: '2025-11-28', end: '2026-05-01' },
    { start: '2026-07-01', end: '2026-08-31' },
    { start: '2026-08-01', end: null },
  ],
  note: ['Artjoms, 19.', 'IT support at Swedbank.', 'Studying CS at TSI.', 'Gone for a quest, back soon.'],
  lore: 'A curious maker from Latvia, learning the craft of computer science and helping people navigate technology. From C# applications and Laravel websites to optical-network data and end-user support, every quest brings a new system to understand.',
  recommendation: {
    quote: 'Responsible, precise and reliable. Particularly diligent with data, and able to handle most tasks independently after a short time.',
    author: 'Valdemārs Grimms',
    role: 'Senior Engineer, Latvijas Mobilais Telefons',
  },
  languages: [
    { name: 'Russian', level: 'Native' },
    { name: 'English', level: 'C1' },
    { name: 'Latvian', level: 'B2' },
  ],
  // Spellbook, ordered by spell level: cantrips are what I cast every day at Swedbank.
  skills: [
    { name: 'Helpdesk', icon: 'headset', level: 0, cast: 'phone, tickets', detail: 'My day job at Swedbank. A colleague calls, I log the ticket, and we work out whether it’s the hardware, the software or the network.' },
    { name: 'Identity & access', icon: 'key', level: 0, cast: 'AD, Entra, SailPoint', detail: 'Pretty much every day: Active Directory and Entra for accounts and groups, SailPoint for who gets access to what.' },
    { name: 'Devices', icon: 'laptop', level: 0, cast: 'Azure, Intune', detail: 'Azure and Intune for the laptops and phones people actually work on.' },
    { name: 'Reading schematics', icon: 'schematic', level: 1, cast: 'LMT', detail: 'At LMT I turned paper drawings of the optical network into data, line by line, then checked every connection against the original.' },
    { name: 'Writing it down', icon: 'scroll', level: 1, cast: 'docs, defenses', detail: 'Every internship ended with documentation and a defense, so I write things so the next person can follow them.' },
    { name: 'A bit of code', icon: 'code', level: 2, cast: 'school, internships', detail: 'School and internships had me building in Laravel (Timerr, AVBALTIC) and C# (OFFSEQ). I can find my way around a codebase, but I’m not a developer yet.' },
    { name: 'Running a board', icon: 'kanban', level: 2, cast: 'Kanban', detail: 'At the OCTA Tech Challenge I kept the Kanban board for the whole team, people and AI agents alike, and still wrote code in between.' },
  ],
  personality: [
    { label: 'Personality Trait', text: 'Patient and curious. Likes knowing how things work.' },
    { label: 'Ideal', text: 'Learning. Every system is worth understanding.' },
    { label: 'Bond', text: 'Tech gear, video and board games, fantasy and role-playing.' },
    { label: 'Flaw', text: 'Still learning, and a little too careful.' },
  ],
  tools: ['Active Directory', 'Entra ID', 'Intune', 'Azure', 'SailPoint'],
  equipment: [
    { icon: 'handheld', name: 'Handheld consoles', detail: 'I like gear that does its own strange thing, not another phone or laptop. Handhelds most of all, which is why this site is a PSP.' },
    { icon: 'camera', name: 'A pocket camera', detail: 'I film my life, mostly small moments that would otherwise slip by.' },
  ],
  quests: [
    { title: 'OCTA Coach', organization: 'OCTA Tech Challenge · Balcia Insurance SE & LTAB', period: 'Latest hackathon', award: true, detail: 'Team captain. We pitched OCTA Coach, a platform linking insurers and customers with a driver-scoring algorithm for more personalised motor insurance pricing. I coordinated the team and built an Agile Kanban workflow that combined people and AI agents, prioritising tasks and merging work from different areas into one product, while still helping with development.', link: 'https://lnkd.in/dv33vvyx' },
    { title: 'The end-user guardian', organization: 'Swedbank · IT Support Trainee', period: 'Aug 2026 — present', active: true, detail: 'Helping internal employees troubleshoot hardware, software and network issues by phone through ticketing systems. Primary contact for end-users: logging, categorising and investigating inquiries with the team.' },
    { title: 'A new chapter of learning', organization: 'TSI · BSc Computer Science', period: 'Sep 2026 — present', active: true, detail: 'Bachelor’s studies (EQF 6) at the Transport and Telecommunication Institute, following the Programming Technician qualification at RVT.' },
    { title: 'My VSAA', organization: 'BornDigital · VARAM & LATA hackathon', period: 'Oct 2026', award: true, detail: 'Award-winning prototype of a latvija.lv add-on that combines VSAA services on one page, built for the Open Data and AI hackathon.', link: 'https://github.com/rinnetamine/varam-and-lata-hackathon' },
    { title: 'Mapping the invisible network', organization: 'LMT · Technical Service Intern', period: 'Jul — Aug 2026', detail: 'Extracted data from schematics and tables into the network information system, built a digital twin of the optical network, and verified and corrected the data.' },
    { title: 'Timerr', organization: 'Service-exchange training project', period: 'Sep 2025 — Jun 2026', detail: 'Created the idea, design and documentation, then built, tested and improved a web platform for exchanging services.', link: 'https://github.com/rinnetamine/timerr.lat' },
    { title: 'The Laravel workshop', organization: 'AVBALTIC · Programming Intern', period: 'Nov 2025 — May 2026', detail: 'Laravel website development, testing and implementation, plus project concept, documentation, presentation and defense.' },
    { title: 'The tavern floor', organization: 'Gongu · Waiter / Server', period: 'Jul 2025 — Jun 2026', detail: 'Friendly customer service to company standards, POS and cash register, deep knowledge of the food and drink offering, and an orderly work area.' },
    { title: 'First C# expedition', organization: 'OFFSEQ · Programming Intern', period: 'Apr — May 2024', detail: 'Developed C# applications to project requirements, tested and debugged them, and presented and defended the finished project.' },
    { title: 'Programming Technician', organization: 'Riga State Technical School', period: 'Sep 2021 — Jun 2026', detail: 'Secondary specialized education in programming.' },
  ],
};

/** Features & Traits shown on the sheet: strengths from the LMT recommendation, feats and background from the CV. Hobbies live in career.equipment and career.personality. */
export const traits = [
  { icon: 'question', title: 'Asks good questions', tag: 'Class feature', detail: 'At LMT my supervisor noted that when I needed help I asked specific, well-considered questions. The rest of the time I worked it out myself.' },
  { icon: 'lens', title: 'Checks twice', tag: 'Class feature', detail: 'A digital twin is only useful if it matches the real network, so a lot of my LMT internship was finding the lines that didn’t and fixing them.' },
  { icon: 'flag', title: 'Team captain', tag: 'Feat', detail: 'Captained our team at the OCTA Tech Challenge, running a Kanban board where some of the teammates were AI agents.' },
  { icon: 'cup', title: 'Hackathon winner', tag: 'Feat', detail: 'Our BornDigital team won at the VARAM & LATA Open Data and AI hackathon with My VSAA.' },
  { icon: 'tray', title: 'A year on the restaurant floor', tag: 'Background', detail: 'Waiting tables at Gongu taught me to stay calm when ten people need something at once. Helpdesk uses the same muscle.' },
  { icon: 'book', title: 'Studies', tag: 'Training', detail: 'BSc Computer Science at TSI, after four years at Riga State Technical School.' },
];

/** CV skills mapped onto D&D skill lines. A tag means "proficient", with the real-world evidence. */
export const dndSkills: Record<Ability, { name: string; tag?: string }[]> = {
  STR: [{ name: 'Athletics' }],
  DEX: [
    { name: 'Acrobatics' },
    { name: 'Sleight of Hand' },
    { name: 'Stealth' },
  ],
  CON: [],
  INT: [
    { name: 'Arcana' },
    { name: 'History' },
    { name: 'Investigation', tag: 'Troubleshooting' },
    { name: 'Nature' },
    { name: 'Religion' },
  ],
  WIS: [
    { name: 'Animal Handling' },
    { name: 'Insight', tag: 'User support' },
    { name: 'Medicine' },
    { name: 'Perception', tag: 'Data checks' },
    { name: 'Survival' },
  ],
  CHA: [
    { name: 'Deception' },
    { name: 'Intimidation' },
    { name: 'Performance', tag: 'Project defense' },
    { name: 'Persuasion', tag: 'Best practices' },
  ],
};

// Homebrew game mechanics, not measurements of professional competence or official 5e rules.
export const abilities: Record<Ability, { base: number; meaning: string; evidence: string }> = {
  STR: { base: 10, meaning: 'Practical craft', evidence: 'Hardware and software support; neutral physical-strength baseline.' },
  DEX: { base: 12, meaning: 'Careful hands', evidence: 'Videography and precise network-data work.' },
  CON: { base: 13, meaning: 'Reliability', evidence: 'Reliability and diligence described in the LMT recommendation.' },
  INT: { base: 15, meaning: 'Technical curiosity', evidence: 'Programming qualification, C#, Laravel and Computer Science studies.' },
  WIS: { base: 14, meaning: 'Problem solving', evidence: 'Troubleshooting, data verification and independent solutions at LMT.' },
  CHA: { base: 12, meaning: 'Communication', evidence: 'End-user guidance, team work and customer service.' },
};
export const races: { name: Race; bonuses: Partial<Record<Ability, number>>; trait: string }[] = [
  { name: 'Elf', bonuses: { DEX: 2 }, trait: 'Keen senses · +2 DEX' },
  { name: 'Human', bonuses: { WIS: 1, CHA: 1 }, trait: 'Adaptability · +1 WIS, +1 CHA' },
  { name: 'Dwarf', bonuses: { CON: 2 }, trait: 'Steadfast · +2 CON' },
  { name: 'Tiefling', bonuses: { CHA: 2 }, trait: 'Otherworldly presence · +2 CHA' },
  { name: 'Gnome', bonuses: { INT: 2 }, trait: 'Inventive mind · +2 INT' },
];
export const classes: { name: CharacterClass; bonuses: Partial<Record<Ability, number>>; artifact: string }[] = [
  { name: 'Artificer', bonuses: { INT: 1 }, artifact: 'Dragon-bone scythe, lucky dice chains & clockwork core' },
  { name: 'Wizard', bonuses: { INT: 1 }, artifact: 'Spiral-etched crescent scythe & arcane grimoire aura' },
  { name: 'Bard', bonuses: { CHA: 1 }, artifact: 'Winged battle stance, clover charms & resonant chords' },
  { name: 'Paladin', bonuses: { STR: 1 }, artifact: 'Steel pauldrons, crimson boots & radiant sun crest' },
  { name: 'Rogue', bonuses: { DEX: 1 }, artifact: 'Tattered dark wings, twin-dragon scythe & shadow step' },
];
export const modifier = (score: number) => Math.floor((score - 10) / 2);
export const signed = (value: number) => `${value >= 0 ? '+' : ''}${value}`;
export function experienceLevel(asOf = new Date()) {
  const day = 86400000;
  const endOfToday = Date.UTC(asOf.getUTCFullYear(), asOf.getUTCMonth(), asOf.getUTCDate()) + day;
  const periods = career.techRoles.map(({ start, end }) => [Date.parse(start), Math.min(end ? Date.parse(end) + day : endOfToday, endOfToday)])
    .filter(([start, end]) => end > start).sort((a, b) => a[0] - b[0]);
  let days = 0;
  let coveredUntil = 0;
  for (const [start, end] of periods) {
    days += Math.max(0, end - Math.max(start, coveredUntil)) / day;
    coveredUntil = Math.max(coveredUntil, end);
  }
  return { level: Math.min(20, 1 + Math.floor(days / 365.25)), months: Math.floor(days / 30.4375) };
}
