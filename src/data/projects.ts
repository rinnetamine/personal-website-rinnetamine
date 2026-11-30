export type ProjectId = 'octa-coach' | 'my-vsaa' | 'timerr';

export interface Project {
  id: ProjectId;
  title: string;
  category: string;
  /** Why the project was made, shown after the title on the disc case caption. */
  purpose: string;
  year: string;
  /** Primary label color */
  color: string;
  /** Secondary/accent color */
  accent: string;
  description: string;
  stats: { label: string; value: string }[];
  /** Short factual bullet points shown on the console's tech page. */
  highlights: string[];
  tech: string[];
  /** Exactly 3 screens. `src` is a real screenshot in /public; without it the screen shows placeholder art. */
  shots: { label: string; src?: string }[];
  demo: string;
  github: string;
}

export const PROJECTS: Project[] = [
  {
    id: 'octa-coach',
    title: 'OCTA Coach',
    category: 'Hackathon / InsurTech',
    purpose: 'Hackathon',
    year: 'Latest',
    color: '#22d3ee',
    accent: '#0e7490',
    description:
      'OCTA Tech Challenge entry for Balcia and LTAB: a web app that turns trips into an explainable driver score for fairer OCTA pricing. As team captain I ran a Kanban flow for people and AI agents.',
    stats: [
      { label: 'My role', value: 'Team captain' },
      { label: 'Method', value: 'Agile · Kanban' },
      { label: 'Format', value: 'Hackathon' },
    ],
    highlights: ['Driver-scoring idea for OCTA pricing', 'Kanban board for people + AI agents', 'Merged work from every area into one product'],
    tech: ['React', 'TypeScript', 'PWA'],
    shots: [
      { label: 'Driver score', src: '/projects/octa-coach-score.jpg' },
      { label: 'Trip history', src: '/projects/octa-coach-trips.jpg' },
      { label: 'Phone simulator', src: '/projects/octa-coach-drive.jpg' },
    ],
    demo: 'https://lnkd.in/dv33vvyx',
    github: 'https://github.com/bgdnyrmln/ltaboctahackathontask',
  },
  {
    id: 'my-vsaa',
    title: 'My VSAA',
    category: 'Hackathon / GovTech',
    purpose: 'Hackathon',
    year: '2026',
    color: '#a78bfa',
    accent: '#5b21b6',
    description:
      'Award-winning BornDigital prototype from the VARAM & LATA Open Data and AI hackathon: a latvija.lv-style add-on that puts the VSAA benefits parents need after a birth on one page.',
    stats: [
      { label: 'Result', value: 'Award winner' },
      { label: 'Team', value: 'BornDigital' },
      { label: 'Event', value: 'VARAM & LATA' },
    ],
    highlights: ['Six child benefits in one journey', 'Built on data.gov.lv open data', 'Latvian and English interface'],
    tech: ['Python', 'JavaScript', 'Docker', 'Open Data'],
    shots: [
      { label: 'Home page', src: '/projects/my-vsaa-home.jpg' },
      { label: 'Parent overview', src: '/projects/my-vsaa-overview.jpg' },
      { label: 'My VSAA benefits', src: '/projects/my-vsaa-benefits.jpg' },
    ],
    demo: 'https://www.varam.gov.lv/lv/jaunums/atverto-datu-un-maksliga-intelekta-hakatona-mekle-jaunus-risinajumus-birokratijas-mazinasanai-un-krizes-parvaldibai',
    github: 'https://github.com/rinnetamine/varam-and-lata-hackathon',
  },
  {
    id: 'timerr',
    title: 'Timerr',
    category: 'Web / Training project',
    purpose: 'Exam project',
    year: '2026',
    color: '#4ade80',
    accent: '#166534',
    description:
      'My RVT exam project, continued as my final exam: a Laravel web app where people trade services for time credits. I made the idea, design and docs, then built and tested it.',
    stats: [
      { label: 'My role', value: 'Idea to build' },
      { label: 'Type', value: 'Web platform' },
      { label: 'Period', value: 'Sep 2025 – Jun 2026' },
    ],
    highlights: ['One hour of help = one time credit', 'Requests, messages, reviews and disputes', 'Admin panel and PDF / CSV / XLSX export'],
    tech: ['Laravel', 'PHP', 'Tailwind', 'Docker'],
    shots: [
      { label: 'Home page', src: '/projects/timerr-home.jpg' },
      { label: 'Service requests', src: '/projects/timerr-requests.jpg' },
      { label: 'User profile', src: '/projects/timerr-profile.jpg' },
    ],
    demo: 'https://github.com/rinnetamine/timerr.lat',
    github: 'https://github.com/rinnetamine/timerr.lat',
  },
];

export const getProject = (id: string | null | undefined) =>
  PROJECTS.find((p) => p.id === id) ?? null;
