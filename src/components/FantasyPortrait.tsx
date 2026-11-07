import { useEffect, useId, useState } from 'react';
import type { CharacterClass, Race } from '../data/characterSheet';

let cachedCutoutUrl: string | null = null;
let pendingCutout: Promise<string> | null = null;

/**
 * Flood-fills from the outer image edges through near-white paper pixels so the
 * watercolor winged scythe-warrior of Artjoms sits transparently on the parchment
 * while preserving bright highlights inside his glasses, eyes, dice, and armor.
 */
function loadCutoutCharacter(src: string): Promise<string> {
  if (cachedCutoutUrl) return Promise.resolve(cachedCutoutUrl);
  if (pendingCutout) return pendingCutout;

  pendingCutout = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const w = img.naturalWidth || 1024;
        const h = img.naturalHeight || 1024;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const data = imgData.data;
        const total = w * h;
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        // Sample the four corners to learn the paper colour, then flood from the edges.
        let cr = 0, cg = 0, cb = 0, cn = 0;
        for (const [sx, sy] of [[0, 0], [w - 8, 0], [0, h - 8], [w - 8, h - 8]]) {
          for (let yy = 0; yy < 8; yy++) for (let xx = 0; xx < 8; xx++) {
            const q = ((sy + yy) * w + sx + xx) * 4;
            cr += data[q]; cg += data[q + 1]; cb += data[q + 2]; cn++;
          }
        }
        cr /= cn; cg /= cn; cb /= cn;
        const isPaperBg = (idx: number) => {
          const p = idx * 4;
          const dr = data[p] - cr;
          const dg = data[p + 1] - cg;
          const db = data[p + 2] - cb;
          return Math.sqrt(dr * dr + dg * dg + db * db) < 44;
        };

        const enqueue = (x: number, y: number) => {
          const idx = y * w + x;
          if (!visited[idx] && isPaperBg(idx)) {
            visited[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          enqueue(x, 0);
          enqueue(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          enqueue(0, y);
          enqueue(w - 1, y);
        }

        while (head < tail) {
          const idx = queue[head++];
          const x = idx % w;
          const y = (idx - x) / w;
          if (x > 0) enqueue(x - 1, y);
          if (x < w - 1) enqueue(x + 1, y);
          if (y > 0) enqueue(x, y - 1);
          if (y < h - 1) enqueue(x, y + 1);
        }

        for (let i = 0; i < total; i++) {
          const p = i * 4;
          if (visited[i]) {
            data[p + 3] = 0;
          } else {
            const x = i % w;
            const y = (i - x) / w;
            const touchesBg =
              (x > 0 && visited[i - 1]) ||
              (x < w - 1 && visited[i + 1]) ||
              (y > 0 && visited[i - w]) ||
              (y < h - 1 && visited[i + w]);
            if (touchesBg) {
              const lum = (data[p] + data[p + 1] + data[p + 2]) / 3;
              if (lum > 185) {
                data[p + 3] = Math.max(40, Math.round(255 - (lum - 185) * 3));
              }
            }
          }
        }

        ctx.putImageData(imgData, 0, 0);
        cachedCutoutUrl = canvas.toDataURL('image/png');
        resolve(cachedCutoutUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });

  return pendingCutout;
}

const RACE_THEMES: Record<
  Race,
  { washInner: string; washOuter: string; accent: string; glow: string; filter: string }
> = {
  Elf: {
    washInner: '#f3ebd0',
    washOuter: '#9fb08c',
    accent: '#4e7a5b',
    glow: '#7de2a7',
    filter: 'saturate(1.08) hue-rotate(-6deg)',
  },
  Human: {
    washInner: '#f5e7c6',
    washOuter: '#b89a67',
    accent: '#8a6230',
    glow: '#f3c668',
    filter: 'saturate(1.04) contrast(1.03)',
  },
  Dwarf: {
    washInner: '#f2dfc0',
    washOuter: '#a67b51',
    accent: '#9c4c27',
    glow: '#ff9d47',
    filter: 'sepia(0.14) saturate(1.18) contrast(1.05)',
  },
  Tiefling: {
    washInner: '#f2d9c9',
    washOuter: '#9e6862',
    accent: '#9e2b2b',
    glow: '#ff5c4d',
    filter: 'saturate(1.16) contrast(1.06) hue-rotate(-10deg)',
  },
  Gnome: {
    washInner: '#ebe6d2',
    washOuter: '#8d969c',
    accent: '#4a6b82',
    glow: '#6fd4ff',
    filter: 'saturate(1.12) hue-rotate(8deg)',
  },
};

export function FantasyPortrait({ race, characterClass }: { race: Race; characterClass: CharacterClass }) {
  const id = useId().replace(/:/g, '');
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(cachedCutoutUrl);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve('/artjoms-character-generated.png').then((url) => {
      if (!cancelled) setCutoutUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const theme = RACE_THEMES[race];
  const classColor = {
    Artificer: '#c8963e',
    Wizard: '#5b7bb2',
    Bard: '#a84452',
    Paladin: '#d4af37',
    Rogue: '#4d5660',
  }[characterClass];

  return (
    <svg
      viewBox="0 0 360 350"
      role="img"
      aria-label={`Fantasy avatar of Artjoms (${race} ${characterClass}): winged horned scythe-warrior with dark curly hair, glasses, dragon-bone scythe with dice and clover chains, and oversized red boots`}
    >
      <defs>
        <radialGradient id={`${id}-wash`} cx="52%" cy="46%" r="54%">
          <stop offset="0%" stopColor={theme.washInner} />
          <stop offset="68%" stopColor="#d9c396" />
          <stop offset="100%" stopColor={theme.washOuter} />
        </radialGradient>
        <radialGradient id={`${id}-aura`} cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor={theme.glow} stopOpacity="0.32" />
          <stop offset="60%" stopColor={classColor} stopOpacity="0.14" />
          <stop offset="100%" stopColor={classColor} stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Ornate arched parchment backdrop */}
      <rect x="16" y="12" width="328" height="326" rx="104" fill={`url(#${id}-wash)`} />
      <circle cx="185" cy="168" r="138" fill={`url(#${id}-aura)`} />

      {/* Arcane astrolabe & sacred geometry rings */}
      <g fill="none" stroke="#6b583a" opacity=".38">
        <circle cx="185" cy="165" r="118" />
        <circle cx="185" cy="165" r="107" strokeDasharray="5 4" />
        <path d="M185 32V56M185 274V298M52 165H76M294 165H318M91 71L108 88M262 242L279 259M91 259L108 242M262 88L279 71" />
        <path d="M185 55L280 220H90Z M185 275L90 110H280Z" opacity=".55" />
      </g>

      {/* Class-specific background emblem / aura */}
      <g key={`bg-${race}-${characterClass}`} className="avatar-ink">
        {characterClass === 'Artificer' && (
          <g stroke="#8c6224" fill="none" opacity=".55">
            <circle cx="220" cy="145" r="76" strokeWidth="2.5" strokeDasharray="10 6" />
            <circle cx="220" cy="145" r="58" strokeWidth="1.5" />
            <path
              d="M220 58V72M220 218V232M133 145H147M293 145H307M158 83L168 93M272 197L282 207M158 207L168 197M272 93L282 83"
              strokeWidth="5"
              strokeLinecap="round"
            />
          </g>
        )}
        {characterClass === 'Wizard' && (
          <g stroke="#466599" fill="none" opacity=".6">
            <circle cx="185" cy="160" r="92" strokeWidth="2" />
            <polygon points="185,68 265,206 105,206" strokeWidth="1.5" />
            <polygon points="185,252 105,114 265,114" strokeWidth="1.5" />
            <circle cx="92" cy="115" r="4" fill="#6fd4ff" />
            <circle cx="278" cy="115" r="4" fill="#6fd4ff" />
          </g>
        )}
        {characterClass === 'Bard' && (
          <g stroke="#963b49" fill="none" opacity=".55">
            <path d="M55 220C110 170 240 240 315 165" strokeWidth="2" />
            <path d="M55 232C110 182 240 252 315 177" strokeWidth="1.4" />
            <text x="292" y="110" fill="#8b3240" fontSize="22" fontFamily="Georgia">
              ♪
            </text>
            <text x="122" y="62" fill="#8b3240" fontSize="18" fontFamily="Georgia">
              ♫
            </text>
          </g>
        )}
        {characterClass === 'Paladin' && (
          <g stroke="#b88928" fill="none" opacity=".6">
            <path
              d="M185 38L198 92L252 77L215 120L262 152L206 162L218 216L185 174L152 216L164 162L108 152L155 120L118 77L172 92Z"
              fill="#f6dc8b33"
              strokeWidth="1.6"
            />
          </g>
        )}
        {characterClass === 'Rogue' && (
          <g stroke="#2f353b" fill="none" opacity=".55">
            <path
              d="M48 285Q95 245 148 278T255 268T328 292"
              strokeWidth="8"
              strokeLinecap="round"
              opacity=".35"
            />
            <path d="M78 88L108 118M305 78L278 108" strokeWidth="2.5" />
          </g>
        )}
      </g>

      {/* Main winged scythe-warrior illustration with Artjoms' curly hair & glasses */}
      <g key={`art-${race}-${characterClass}`} className="avatar-ink" style={{ filter: theme.filter }}>
        <image
          href={cutoutUrl ?? '/artjoms-character.jpg'}
          x="6"
          y="8"
          width="348"
          height="334"
          preserveAspectRatio="xMidYMid meet"
          style={cutoutUrl ? undefined : { mixBlendMode: 'multiply' }}
        />
      </g>

      {/* Dynamic race & class foreground details */}
      <g key={`fg-${race}-${characterClass}`} className="avatar-ink" pointerEvents="none">
        {/* Race-specific accents */}
        {race === 'Elf' && (
          <g fill="none" stroke="#5ec488" strokeWidth="1.8" opacity=".8">
            <path d="M44 185Q32 115 84 44" strokeDasharray="4 4" />
            <circle cx="58" cy="108" r="3" fill="#8ff0b4" />
            <circle cx="96" cy="52" r="2.5" fill="#8ff0b4" />
            <circle cx="288" cy="64" r="2.5" fill="#8ff0b4" />
          </g>
        )}
        {race === 'Tiefling' && (
          <g fill="none" stroke="#ff5a36" strokeWidth="2" opacity=".85">
            {/* Hellfire sparks around horns & dragon scythe mount */}
            <path d="M276 28Q284 14 272 10Q292 14 286 32" fill="#ff7b47" />
            <circle cx="48" cy="242" r="3" fill="#ff6a3d" />
            <circle cx="85" cy="292" r="2.5" fill="#ffae42" />
          </g>
        )}
        {race === 'Dwarf' && (
          <g fill="none" stroke="#e08238" strokeWidth="1.8" opacity=".85">
            {/* Glowing forge runes along the crescent scythe blade */}
            <path d="M52 156L60 148L54 140M64 122L72 114L66 106" />
            <circle cx="152" cy="232" r="2.5" fill="#ffae52" />
          </g>
        )}
        {race === 'Gnome' && (
          <g fill="none" stroke="#52b8e8" strokeWidth="1.6" opacity=".85">
            {/* Arcane tinker monocle ring & sparks near Artjoms' glasses */}
            <circle cx="277" cy="95" r="9" />
            <path d="M286 95L298 90" />
            <circle cx="164" cy="218" r="3" fill="#7be0ff" />
          </g>
        )}

        {/* Class badge pill tucked into bottom-left of the frame */}
        <g transform="translate(28, 304)">
          <rect
            x="0"
            y="0"
            width="112"
            height="20"
            rx="4"
            fill="#f2e1bc"
            stroke="#6e5433"
            strokeWidth="1.2"
          />
          <circle cx="11" cy="10" r="4" fill={classColor} />
          <text
            x="61"
            y="13.5"
            textAnchor="middle"
            fill="#3a2a18"
            fontSize="9.5"
            fontFamily="Georgia, serif"
            fontWeight="bold"
          >
            {race} · {characterClass}
          </text>
        </g>
      </g>

      {/* Ornate ink corner borders */}
      <g fill="none" stroke="#59452d">
        <path
          d="M21 82V18H89M271 18H339V82M21 268V332H89M271 332H339V268"
          strokeWidth="2"
        />
        <path d="M26 76V23H83M277 23H334V76M26 274V327H83M277 327H334V274" />
        <path
          d="M8 30L21 12L34 30L21 43ZM326 30L339 12L352 30L339 43ZM8 319L21 301L34 319L21 337ZM326 319L339 301L352 319L339 337Z"
          fill="#c3aa77"
        />
      </g>
    </svg>
  );
}

const BEAD_COUNT = 64;
const BEADS = Array.from({ length: BEAD_COUNT }, (_, i) => {
  const angle = (i / BEAD_COUNT) * Math.PI * 2;
  return { cx: 180 + Math.cos(angle) * 160, cy: 180 + Math.sin(angle) * 160 };
});

/** Circular beaded-medallion variant used on the A4 character sheet. */
export function MedallionPortrait({ race, characterClass }: { race: Race; characterClass: CharacterClass }) {
  const id = useId().replace(/:/g, '');
  const [cutoutUrl, setCutoutUrl] = useState<string | null>(cachedCutoutUrl);

  useEffect(() => {
    let cancelled = false;
    Promise.resolve('/artjoms-character-generated.png').then((url) => {
      if (!cancelled) setCutoutUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const theme = RACE_THEMES[race];
  const classColor = { Artificer: '#c8963e', Wizard: '#5b7bb2', Bard: '#a84452', Paladin: '#d4af37', Rogue: '#4d5660' }[characterClass];

  return (
    <svg
      viewBox="0 0 360 360"
      role="img"
      aria-label={`Fantasy avatar of Artjoms (${race} ${characterClass}): winged horned scythe-warrior with dark curly hair and glasses`}
    >
      <defs>
        <radialGradient id={`${id}-wash`} cx="50%" cy="46%" r="52%">
          <stop offset="0%" stopColor={theme.washInner} />
          <stop offset="72%" stopColor="#dcc79c" />
          <stop offset="100%" stopColor={theme.washOuter} />
        </radialGradient>
        <radialGradient id={`${id}-aura`} cx="50%" cy="48%" r="48%">
          <stop offset="0%" stopColor={theme.glow} stopOpacity="0.32" />
          <stop offset="65%" stopColor={classColor} stopOpacity="0.14" />
          <stop offset="100%" stopColor={classColor} stopOpacity="0" />
        </radialGradient>
        <clipPath id={`${id}-clip`}>
          <circle cx="180" cy="180" r="146" />
        </clipPath>
      </defs>

      <circle cx="180" cy="180" r="147" fill={`url(#${id}-wash)`} />
      <circle cx="180" cy="180" r="147" fill={`url(#${id}-aura)`} />
      <g clipPath={`url(#${id}-clip)`} stroke="#5a462e" fill="none" opacity=".5">
        <path d="M30 320V140L66 116L88 150V290Z M284 312V150L306 122L336 142V320Z" fill="#cbb58a66" strokeWidth="1.2" />
        <path d="M52 300L96 282L142 296L196 284L256 298L312 286L336 322H30Z" fill="#b49a6b55" strokeWidth="1.2" />
        <circle cx="180" cy="172" r="112" strokeDasharray="5 4" opacity=".6" />
        <path d="M180 48L272 212H88Z M180 284L88 120H272Z" opacity=".4" />
      </g>

      <g key={`art-${race}-${characterClass}`} className="avatar-ink" style={{ filter: theme.filter }}>
        <image
          href={cutoutUrl ?? '/artjoms-character.jpg'}
          x="4"
          y="12"
          width="352"
          height="338"
          preserveAspectRatio="xMidYMid meet"
          style={cutoutUrl ? undefined : { mixBlendMode: 'multiply' }}
        />
      </g>

      <g>
        <circle cx="180" cy="180" r="171" fill="none" stroke="#2f2113" strokeWidth="2.2" />
        <circle cx="180" cy="180" r="149" fill="none" stroke="#2f2113" strokeWidth="2.2" />
        {BEADS.map((b, i) => (
          <circle key={i} cx={b.cx} cy={b.cy} r="5" fill={i % 2 === 0 ? '#f3e2be' : '#d9bd86'} stroke="#2f2113" strokeWidth="1.4" />
        ))}
      </g>
    </svg>
  );
}
