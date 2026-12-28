# Artjoms Dvils · web CV

My CV as a green mainframe terminal. It borrows its look from the IBM 3270 screens of the 1970s and is shown through the curved glass of a CRT monitor.

**Live: https://rinnetamine-portfolio.pages.dev**

## How to use it

Type on the option line, or click.

| Key | Opens |
| --- | --- |
| `1` | Jobs |
| `2` | Skills |
| `3` | Projects |
| `4` | Education |
| `5` | Recommendation letter |
| `6` | About |
| `7` | CV file (PDF) |
| `/` | Find |
| `P` | Print |
| `Esc` | Back |

## Run it

```bash
npm install
npm run dev                            # local dev server
npm run build                          # type check and production build into dist/
node --test tests/terminal.test.mjs    # tests
```

## Where things are

Built with React, TypeScript and Vite. The CRT screen is a WebGL2 shader with no 3D library.

| Path | What it holds |
| --- | --- |
| `src/terminal/cv.ts` | CV content: jobs, skills, projects, education |
| `src/terminal/details.ts` | About text and the text in the detail windows |
| `src/terminal/Panels.tsx`, `Windows.tsx` | The panels and windows |
| `src/terminal/Crt.tsx`, `glass.ts`, `paint.ts` | The CRT screen |
| `public/terminal/` | Font and the CV as PDF and pictures |

## Branches

Cloudflare Pages publishes `main`. The other branches are earlier versions and experiments.

| Branch | What it is |
| --- | --- |
| `main` | This site |
| `terminal-site` | Work in progress on this site |
| `dnd-psp-site` | The previous site: a D&D character sheet and projects on a 3D PSP |
| `dnd-tavern-background` | A painted tavern behind the character sheet |
| `d20-intro-prototype` | A 3D scroll intro with a glass d20 |
| `wizard-site` | A pixel-art wizard tower |
| `music-desk` | A 3D desk with seven playable gadgets |
| `music-desk-first-try` | The first version of that desk |
| `cv-desk` | A CV laid out on a desk |
| `cv-desk-octa-coach` | Another take on it, with an OCTA Coach handheld |

## Credits

The font is 3270 by Ricardo Banffy and the 3270font authors. Its licence is in [CREDITS.md](CREDITS.md).
