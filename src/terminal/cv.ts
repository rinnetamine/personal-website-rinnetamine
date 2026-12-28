/** The one source of CV content. Every object on the desk reads from here. */

export type JobId = 'swedbank' | 'lmt' | 'avbaltic' | 'gongu' | 'offseq';
export type SchoolId = 'tsi' | 'rvt';
export type ProjectId = 'martina-ctf' | 'octa-coach' | 'my-vsaa' | 'timerr';

export interface Job { id: JobId; org: string; role: string; dates: string; place: string; points: string[] }
export interface School { id: SchoolId; org: string; short: string; role: string; dates: string }
export interface Project { id: ProjectId; name: string; event?: string; result?: string; dates: string; points: string[]; link?: string }
/** `used` points at bullets elsewhere in this file: [job or project id, bullet index]. */
export interface HardSkill { id: string; name: string; skills: string[]; used: [JobId | ProjectId, number][] }
export interface SoftSkill { id: string; name: string; proof: string[] }

export const person = {
  name: 'Artjoms Dvils',
  headline: 'IT Support',
  location: 'Olaine, Latvia',
};

export const about = {
  text: "IT support at Swedbank and Computer Science student at TSI. I work daily with Microsoft 365, Active Directory, Entra ID and Intune, and I'm building toward identity and security work.",
  languages: 'Russian (native), Latvian (B2), English (B2–C1).',
  outside: 'videography, board games and D&D, perfume collecting, unusual tech gadgets and handhelds.',
};

export const hardSkills: HardSkill[] = [
  { id: 'identity', name: 'Microsoft & Identity', skills: ['Microsoft 365', 'Entra ID', 'Active Directory', 'Intune', 'Azure'], used: [['swedbank', 1], ['swedbank', 2]] },
  { id: 'support', name: 'IT Support', skills: ['Helpdesk support', 'ticketing systems', 'troubleshooting', 'technical documentation'], used: [['swedbank', 0], ['swedbank', 4], ['avbaltic', 1]] },
  { id: 'infrastructure', name: 'Infrastructure', skills: ['Docker', 'Proxmox', 'Linux (basic)', 'Tailscale', 'networking basics'], used: [['timerr', 0]] },
  { id: 'development', name: 'Development', skills: ['Laravel / PHP', 'SQL / MariaDB', 'C#', 'HTML / CSS', 'Git / GitHub'], used: [['avbaltic', 0], ['offseq', 0]] },
  { id: 'security', name: 'Security', skills: ['CTF competitions', 'TryHackMe labs'], used: [['martina-ctf', 0], ['martina-ctf', 1]] },
];

export const softSkills: SoftSkill[] = [
  { id: 'calm', name: 'Calm under pressure', proof: ['About 50 guests per shift at Gongu', '20+ calls and tickets a day at Swedbank'] },
  { id: 'people', name: 'Handling difficult people', proof: ['Resolved complaints and special requests on the spot at Gongu'] },
  { id: 'leading', name: 'Leading a team', proof: ['Captain of a team of 4 at OCTA Tech Challenge, 3rd place'] },
  { id: 'data', name: 'Careful with data', proof: ["Checked and corrected the network data LMT's engineers used", 'The recommendation from LMT mentions attention to detail'] },
  { id: 'explaining', name: 'Explaining things', proof: ['Wrote technical and user documentation at AVBaltic', 'Presented the finished projects at AVBaltic and OffSeq'] },
];

export const jobs: Job[] = [
  {
    id: 'swedbank', org: 'Swedbank Latvija', role: 'End User IT Support Trainee', dates: '08/2026 – present', place: 'Riga',
    points: [
      'Resolve 20+ calls and tickets daily: hardware, software, network and access issues',
      'Troubleshoot accounts and devices in Microsoft 365, Active Directory, Entra ID, Intune and Azure',
      "Handle password resets, MFA and permissions under the bank's identity verification procedures",
      'Escalate recurring issues to L2 and infrastructure teams',
      'Log, categorise and prioritise incoming requests',
    ],
  },
  {
    id: 'lmt', org: 'Latvijas Mobilais Telefons', role: 'Technical Service Intern', dates: '07/2026 – 08/2026', place: 'Riga',
    points: [
      "Built a digital twin of LMT's optical network from engineering schematics and tables",
      'Interpreted fibre network documentation to map connections and equipment',
      'Checked and corrected network data used by engineers',
      'Worked independently after a short onboarding; received a written recommendation from a Senior Engineer',
    ],
  },
  {
    id: 'avbaltic', org: 'AVBaltic', role: 'Programming Intern', dates: '11/2025 – 05/2026', place: 'Riga',
    points: [
      'Built and tested Timerr.lat, a time-banking freelance platform (1 hour = 1 credit), in Laravel and MariaDB',
      'Wrote technical and user documentation',
      'Presented and defended the project to the company and school commission',
    ],
  },
  {
    id: 'gongu', org: 'Gongu Restaurant', role: 'Waiter', dates: '07/2025 – 06/2026', place: 'Riga',
    points: [
      'Served ~50 guests per shift and kept service calm at peak hours',
      'Resolved complaints and special requests on the spot',
      'Coordinated with kitchen and bar to keep orders accurate and on time',
      'Worked alongside full-time studies and internships',
    ],
  },
  {
    id: 'offseq', org: 'OffSeq', role: 'Programming Intern', dates: '04/2024 – 05/2024', place: 'Riga',
    points: [
      'Developed, tested and debugged C# applications to project requirements',
      'Documented and presented the finished project',
    ],
  },
];

export const projects: Project[] = [
  {
    id: 'martina-ctf', name: 'Mārtiņa CTF 2026', result: '7th of 115 teams (online bracket)', dates: '11/2026',
    points: [
      'My first CTF, with team SolanaFlip (3 active players)',
      "Scored 27,271 of the team's 34,540 points; solved 69 of 96 challenges",
    ],
  },
  {
    id: 'octa-coach', name: 'OCTA Coach', event: 'OCTA Tech Challenge 2026', result: '3rd place', dates: '10/2026',
    points: [
      'Team captain (team of 4) at a one-day hackathon by Balcia and LTAB; built a driving safety score app for drivers and insurers',
      'Ran a Kanban workflow pairing each teammate with an AI coding agent, acting as Team Lead, Scrum Master and Product Owner',
    ],
    link: 'github.com/bgdnyrmln/ltaboctahackathontask',
  },
  {
    id: 'my-vsaa', name: 'My VSAA', event: 'Open Data & AI Hackathon 2026', result: '1st place', dates: '10/2026',
    points: [
      'Organised by VARAM & LATA; team of 3, ~15 hours',
      'latvija.lv add-on prototype that gathers child benefits, deadlines and reminders for new parents in one page, built with Latvian open data and AI tools',
    ],
    link: 'github.com/rinnetamine/varam-and-lata-hackathon',
  },
  {
    id: 'timerr', name: 'Timerr.lat', event: 'time-banking platform', dates: '09/2025 – 06/2026',
    points: [
      'Self-hosted with Docker on Proxmox LXC, remote access via Tailscale',
      'Features: users, roles, credits, file uploads and disputes',
    ],
    link: 'github.com/rinnetamine/timerr.lat',
  },
];

export const schools: School[] = [
  { id: 'tsi', org: 'Transport and Telecommunication Institute', short: 'TSI', role: 'BSc Computer Science (in progress)', dates: '09/2026 – present' },
  { id: 'rvt', org: 'Riga State Technical School', short: 'RVT', role: 'Programming Technician', dates: '09/2021 – 06/2026' },
];

export const recommendation = {
  paragraphs: [
    'During his internship, Artjoms proved to be a responsible, precise, and reliable employee. I would particularly like to highlight his diligence when working with data, as he completed tasks accurately and with great attention to detail. He learned new work methods and systems very quickly, which enabled him to handle most tasks independently after only a short period of time.',
    "I also appreciated Artjoms's ability to find solutions independently and effectively manage non-standard situations. Whenever he needed assistance, he asked specific and well-considered questions, demonstrating a thoughtful and professional approach to his work.",
    'Overall, the collaboration was excellent, and we were very satisfied with the quality of his work and the results he achieved during his internship.',
  ],
  author: 'Valdemārs Grimms',
  role: 'Senior Engineer, Latvijas Mobilais Telefons',
  link: 'linkedin.com/in/vald-grimms',
};

export const contact = {
  email: 'artem.dvils@gmail.com',
  linkedin: 'linkedin.com/in/artjoms-dvils',
  github: 'github.com/rinnetamine',
};
