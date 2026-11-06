export type Ability = 'STR' | 'DEX' | 'CON' | 'INT' | 'WIS' | 'CHA';
export type Race = 'Elf' | 'Human' | 'Dwarf' | 'Tiefling' | 'Gnome';
export type CharacterClass = 'Artificer' | 'Wizard' | 'Bard' | 'Paladin' | 'Rogue';

// Career facts transcribed from Artjoms_Dvils_CV__.pdf. LinkedIn was inaccessible.
export const career = {
  name: 'Artjoms Dvils',
  title: 'IT Support Trainee',
  background: 'Programming Technician · Computer Science student',
  linkedin: 'https://www.linkedin.com/in/artjoms-dvils/',
  github: 'https://github.com/rinnetamine',
  techRoles: [
    { start: '2024-04-09', end: '2024-05-09' },
    { start: '2025-11-28', end: '2026-05-01' },
    { start: '2026-07-01', end: '2026-08-31' },
    { start: '2026-08-01', end: null },
  ],
  lore: 'A curious maker from Latvia, learning the craft of computer science and helping people navigate technology. From C# applications and Laravel websites to optical-network data and end-user support, every quest brings a new system to understand.',
  downtime: 'Away from the keyboard: D&D and board games, videography, perfumes, unusual gadgets, and handheld consoles.',
  skills: [
    { name: 'Technical support', evidence: 'Swedbank · hardware, software, network troubleshooting and ticketing', tier: 'In practice', rank: 3, glyph: '✧' },
    { name: 'Laravel', evidence: 'AVBALTIC · website development, testing and documentation', tier: 'Project experience', rank: 2, glyph: 'L' },
    { name: 'C#', evidence: 'OFFSEQ · application development, testing and debugging', tier: 'Project experience', rank: 2, glyph: 'C#' },
    { name: 'Network data & documentation', evidence: 'LMT · optical-network digital twin, schematics and data verification', tier: 'Project experience', rank: 2, glyph: '⌘' },
    { name: 'Active Directory & AI tools', evidence: 'Listed in CV skills; no proficiency rating supplied', tier: 'Listed skill', rank: 1, glyph: '✦' },
    { name: 'HTML / CSS', evidence: 'HTML/CSS basics listed in CV', tier: 'Foundations', rank: 1, glyph: '〈〉' },
  ],
  quests: [
    { title: 'The end-user guardian', organization: 'Swedbank · IT Support Trainee', period: 'Aug 2026 — present', active: true, detail: 'Help employees troubleshoot hardware, software and network issues. Log inquiries, provide guidance and investigate problems with colleagues.' },
    { title: 'A new chapter of learning', organization: 'TSI · Computer Science studies', period: 'Sep 2026 — present', active: true, detail: 'Bachelor’s studies at the Transport and Telecommunication Institute, following a Programming Technician qualification at RVT.' },
    { title: 'My VSAA', organization: 'BornDigital · VARAM & LATA hackathon', period: 'Oct 2026', award: true, detail: 'Award-winning prototype of a latvija.lv add-on bringing VSAA services together.', link: 'https://github.com/rinnetamine/varam-and-lata-hackathon' },
    { title: 'Mapping the invisible network', organization: 'LMT · Technical Service Intern', period: 'Jul — Aug 2026', detail: 'Extracted data from schematics and tables for an optical-network digital twin. Verified and corrected network information.' },
    { title: 'Timerr', organization: 'Service-exchange training project', period: 'Sep 2025 — Jun 2026', detail: 'Created the idea, design and documentation; developed, tested and improved a platform for exchanging services.', link: 'https://github.com/rinnetamine/timerr.lat' },
    { title: 'The Laravel workshop', organization: 'AVBALTIC · Programming Intern', period: 'Nov 2025 — May 2026', detail: 'Website development in Laravel, testing, implementation, documentation and project presentation.' },
    { title: 'First C# expedition', organization: 'OFFSEQ · Programming Intern', period: 'Apr — May 2024', detail: 'Developed C# applications, tested and debugged them, and prepared documentation and a project presentation.' },
    { title: 'Programming Technician', organization: 'Riga State Technical School', period: 'Sep 2021 — Jun 2026', detail: 'Completed secondary specialized education in programming.' },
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
