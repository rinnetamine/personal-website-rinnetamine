/**
 * Facts from my CV (November 2026) that are newer or more exact than src/data, keyed by the quest title there.
 * The phone number in the CV is left out on purpose: this page is public.
 */
export const FROM_CV: Record<string, { role?: string; period?: string; result?: string; points: string[] }> = {
  'The end-user guardian': {
    role: 'End User IT Support Trainee',
    points: [
      'Resolve 20+ calls and tickets daily: hardware, software, network and access issues',
      'Troubleshoot accounts and devices in Microsoft 365, Active Directory, Entra ID, Intune and Azure',
      'Handle password resets, MFA and permissions under the bank’s identity verification procedures',
      'Escalate recurring issues to L2 and infrastructure teams',
      'Log, categorise and prioritise incoming requests',
    ],
  },
  'Mapping the invisible network': {
    points: [
      'Built a digital twin of LMT’s optical network from engineering schematics and tables',
      'Interpreted fibre network documentation to map connections and equipment',
      'Checked and corrected network data used by engineers',
      'Worked independently after a short onboarding; received a written recommendation from a Senior Engineer',
    ],
  },
  'The Laravel workshop': {
    points: [
      'Built and tested Timerr.lat, a time-banking freelance platform (1 hour = 1 credit), in Laravel and MariaDB',
      'Wrote technical and user documentation',
      'Presented and defended the project to the company and school commission',
    ],
  },
  'The tavern floor': {
    role: 'Waiter',
    points: [
      'Served about 50 guests per shift and kept service calm at peak hours',
      'Resolved complaints and special requests on the spot',
      'Coordinated with kitchen and bar to keep orders accurate and on time',
      'Worked alongside full-time studies and internships',
    ],
  },
  'First C# expedition': {
    points: ['Developed, tested and debugged C# applications to project requirements', 'Documented and presented the finished project'],
  },
  'OCTA Coach': {
    period: 'Oct 2026',
    result: '3rd place',
    points: [
      'Team captain (team of 4) at a one-day hackathon by Balcia and LTAB; built a driving safety score app for drivers and insurers',
      'Ran a Kanban workflow pairing each teammate with an AI coding agent, acting as Team Lead, Scrum Master and Product Owner',
    ],
  },
  'My VSAA': {
    result: '1st place',
    points: [
      'Team of 3, about 15 hours',
      'latvija.lv add-on prototype that gathers child benefits, deadlines and reminders for new parents in one page, built with Latvian open data and AI tools',
    ],
  },
  Timerr: {
    points: ['Self-hosted with Docker on Proxmox LXC, remote access via Tailscale', 'Features: users, roles, credits, file uploads and disputes'],
  },
};

export const SUMMARY = 'IT support at Swedbank and Computer Science student at TSI. I work daily with Microsoft 365, Active Directory, Entra ID and Intune, and I’m building toward identity and security work.';

export const CTF = {
  title: 'Mārtiņa CTF 2026', result: '7th of 115 teams (online bracket)', period: 'Nov 2026',
  points: ['My first CTF, with team SolanaFlip (3 active players)', 'Scored 27,271 of the team’s 34,540 points; solved 69 of 96 challenges'],
};

export const TOOLS = [
  { name: 'Microsoft & identity', list: 'Microsoft 365, Entra ID, Active Directory, Intune, Azure' },
  { name: 'IT support', list: 'Helpdesk support, ticketing systems, troubleshooting, technical documentation' },
  { name: 'Infrastructure', list: 'Docker, Proxmox, Linux (basic), Tailscale, networking basics' },
  { name: 'Development', list: 'Laravel / PHP, SQL / MariaDB, C#, HTML / CSS, Git / GitHub' },
  { name: 'Security', list: 'CTF competitions, TryHackMe labs' },
];

export const LANGUAGE_LEVELS: Record<string, string> = { English: 'B2–C1' };

export const RECOMMENDATION = [
  'During his internship, Artjoms proved to be a responsible, precise, and reliable employee. I would particularly like to highlight his diligence when working with data, as he completed tasks accurately and with great attention to detail. He learned new work methods and systems very quickly, which enabled him to handle most tasks independently after only a short period of time.',
  'I also appreciated Artjoms’s ability to find solutions independently and effectively manage non-standard situations. Whenever he needed assistance, he asked specific and well-considered questions, demonstrating a thoughtful and professional approach to his work.',
  'Overall, the collaboration was excellent, and we were very satisfied with the quality of his work and the results he achieved during his internship.',
];
