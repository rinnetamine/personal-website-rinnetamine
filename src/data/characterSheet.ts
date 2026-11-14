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
  techRoles: [
    { start: '2024-04-09', end: '2024-05-09' },
    { start: '2025-11-28', end: '2026-05-01' },
    { start: '2026-07-01', end: '2026-08-31' },
    { start: '2026-08-01', end: null },
  ],
  about:
    'I’m interested in technology and enjoy learning how different solutions and digital tools work. I’m reliable, punctual, and quick to learn, and I’m looking for an opportunity to build my skills and gain hands-on experience.',
  lore: 'A curious maker from Latvia, learning the craft of computer science and helping people navigate technology. From C# applications and Laravel websites to optical-network data and end-user support, every quest brings a new system to understand.',
  downtime: 'Outside work, I enjoy videography, board games and D&D, collecting perfumes, and exploring unusual tech gadgets and handheld consoles.',
  recommendation: {
    quote: 'Responsible, precise and reliable. Particularly diligent with data, and able to handle most tasks independently after a short time.',
    author: 'Valdemārs Grimms',
    role: 'Senior Engineer, Latvijas Mobilais Telefons',
  },
  languages: [
    { name: 'Russian', level: 'Native' },
    { name: 'English', level: 'C1 / B2' },
    { name: 'Latvian', level: 'B2' },
  ],
  skills: [
    { name: 'Remote user support', evidence: 'Remote user support listed in the CV; Swedbank telephone support for internal employees', tier: 'In practice', rank: 3, glyph: '↗' },
    { name: 'Hardware & software knowledge', evidence: 'Knowledge of computer hardware and software, advanced computer skills and troubleshooting listed in the CV', tier: 'In practice', rank: 3, glyph: '⌘' },
    { name: 'Office tools & digital literacy', evidence: 'Microsoft Office and advanced computer skills listed in the CV', tier: 'Listed skill', rank: 1, glyph: '▤' },
    { name: 'Problem solving & troubleshooting', evidence: 'Swedbank hardware, software and network troubleshooting; the LMT recommendation highlights independent solutions and handling unfamiliar situations', tier: 'In practice', rank: 3, glyph: '◇' },
    { name: 'Teamwork & communication', evidence: 'Technical guidance for colleagues at Swedbank, team investigation of issues, and customer service at Gongu', tier: 'In practice', rank: 3, glyph: '☷' },
    { name: 'Time planning & reliability', evidence: 'Time planning listed in the CV; profile describes reliability and punctuality, supported by the LMT recommendation', tier: 'In practice', rank: 3, glyph: '◷' },
    { name: 'Helpdesk & technical support', evidence: 'Swedbank · hardware, software and network troubleshooting, remote user support and ticketing systems', tier: 'In practice', rank: 3, glyph: '✧' },
    { name: 'Data entry & management', evidence: 'LMT · accurate data entry and verification, praised for diligence with data', tier: 'In practice', rank: 3, glyph: '▤' },
    { name: 'Network data & schematics', evidence: 'LMT · optical-network digital twin built from document schematics and tables', tier: 'Project experience', rank: 2, glyph: '⌘' },
    { name: 'Modern AI tools', evidence: 'Listed CV skill; used in the Open Data & AI hackathon project', tier: 'Project experience', rank: 2, glyph: 'AI' },
    { name: 'Technical documentation', evidence: 'Documented projects at OFFSEQ, AVBALTIC and Timerr; technical documentation analysis', tier: 'Project experience', rank: 2, glyph: '¶' },
    { name: 'Agile & team leadership', evidence: 'OCTA Tech Challenge · team captain, Kanban workflow, task prioritisation, coordinating people and AI agents', tier: 'Project experience', rank: 2, glyph: '⚑' },
    { name: 'Active Directory', evidence: 'Listed in CV skills; no proficiency rating supplied', tier: 'Listed skill', rank: 1, glyph: '✦' },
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

/** Only the standout projects and events stay in the Quest Log; jobs and internships belong on the Experience page. */
export const questLog = career.quests.filter((q) => ['OCTA Coach', 'My VSAA', 'Timerr', 'A new chapter of learning'].includes(q.title));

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
