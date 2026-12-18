// Procedural card art: every creature and spell is a hand-drawn inline SVG
// silhouette under its suit's moon — no image files, no network. The suit
// colour, glyph and shape together tell cards apart at thumbnail size.
import { SUITS } from './cards.js';

const SILHOUETTE = '#141b38';
const EYE = '#ffe9a8';

// One small scene per card, drawn in a 120x84 window.
const SCENES = {
  sprite: '<circle cx="60" cy="44" r="15"/><path d="M46 36 L24 18 L34 44 Z"/><path d="M74 36 L96 18 L86 44 Z"/><path d="M52 58 L60 76 L68 58 Z"/>',
  imp: '<circle cx="60" cy="48" r="16"/><path d="M48 36 L40 16 L56 30 Z"/><path d="M72 36 L80 16 L64 30 Z"/><rect x="84" y="34" width="12" height="16" rx="3"/>',
  fox: '<path d="M30 74 L34 52 L26 26 L44 40 L58 34 L66 18 L74 38 L94 52 L78 60 L76 74 L64 74 L60 62 L44 62 L40 74 Z"/><path d="M30 70 Q8 66 12 46 Q24 56 34 58 Z"/>',
  serpent: '<path d="M14 70 Q40 44 62 62 Q84 78 96 46 L104 30 L88 34 Q80 58 60 50 Q36 40 14 70 Z"/><circle cx="98" cy="36" r="9"/>',
  owl: '<ellipse cx="60" cy="48" rx="21" ry="27"/><path d="M42 30 L36 12 L54 24 Z"/><path d="M78 30 L84 12 L66 24 Z"/><path d="M40 48 Q26 58 34 74 L46 66 Z"/><path d="M80 48 Q94 58 86 74 L74 66 Z"/>',
  rider: '<path d="M22 62 L52 34 L78 40 L96 22 L100 34 L84 52 L88 70 L74 70 L68 56 L42 58 L34 72 L24 72 Z"/><circle cx="62" cy="28" r="9"/>',
  knight: '<path d="M44 78 L46 40 L60 22 L74 40 L76 78 Z"/><rect x="56" y="30" width="8" height="22" rx="3"/><path d="M78 30 L96 14 L92 52 L80 60 Z"/>',
  weaver: '<circle cx="60" cy="30" r="12"/><path d="M40 78 L48 44 L72 44 L82 78 Z"/><path d="M48 52 L24 66 M72 52 L96 66" stroke="#141b38" stroke-width="7" stroke-linecap="round"/>',
  golem: '<rect x="36" y="34" width="48" height="44" rx="10"/><rect x="48" y="16" width="24" height="20" rx="6"/><rect x="18" y="42" width="16" height="34" rx="7"/><rect x="86" y="42" width="16" height="34" rx="7"/>',
  wolf: '<path d="M24 74 L28 50 L40 38 L54 36 L62 16 L70 34 L92 40 L104 52 L88 58 L84 74 L72 74 L66 60 L44 60 L38 74 Z"/><path d="M28 56 Q10 52 14 36 Q24 46 32 48 Z"/>',
  reaper: '<path d="M38 78 L44 34 Q60 14 76 34 L82 78 L68 70 L60 78 L50 70 Z"/><path d="M78 18 Q104 26 100 52 Q92 30 72 26 Z"/><rect x="72" y="24" width="6" height="52" rx="3" transform="rotate(14 75 50)"/>',
  dragon: '<path d="M34 76 Q36 48 60 42 L86 28 L106 36 L90 50 Q98 68 78 78 L48 80 Z"/><path d="M56 44 L34 10 L44 34 L58 16 L62 40 Z"/><path d="M34 74 Q12 72 12 52 Q24 64 36 64 Z"/>',
  bolt: '<path d="M66 6 L38 48 L56 48 L46 80 L86 36 L66 36 Z"/>',
  blessing: '<path d="M78 10 A34 34 0 1 0 78 74 A27 27 0 1 1 78 10 Z"/><path d="M88 62 L92 74 L104 78 L92 82 L88 84 L84 74 L74 70 L84 66 Z"/>',
  mend: '<path d="M60 74 Q26 52 30 30 Q34 14 52 20 Q60 23 60 32 Q60 23 68 20 Q86 14 90 30 Q94 52 60 74 Z"/>',
  frost: '<path d="M60 8 L60 76 M24 26 L96 60 M96 26 L24 60" stroke="#141b38" stroke-width="7" stroke-linecap="round"/><circle cx="60" cy="42" r="9"/>',
  nova: '<circle cx="60" cy="42" r="17"/><path d="M60 6 L66 26 L60 20 L54 26 Z M60 78 L66 58 L60 64 L54 58 Z M24 42 L44 36 L38 42 L44 48 Z M96 42 L76 36 L82 42 L76 48 Z"/>',
};

const EYES = {
  sprite: [[54, 42], [66, 42]], imp: [[54, 46], [66, 46]], fox: [[66, 48]],
  serpent: [[100, 34]], owl: [[52, 42], [68, 42]], rider: [[64, 27]],
  knight: [[60, 40]], weaver: [[56, 29], [65, 29]], golem: [[54, 26], [66, 26]],
  wolf: [[70, 38]], reaper: [[54, 36], [66, 36]], dragon: [[88, 36]],
};

export function cardArtSvg(card, uid) {
  const suit = SUITS[card.suit];
  const eyes = (EYES[card.art] ?? [])
    .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${EYE}"/>`).join('');
  return `<svg viewBox="0 0 120 84" class="card-art" aria-hidden="true">
    <defs><linearGradient id="sky-${uid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${suit.deep}"/><stop offset="1" stop-color="#0b1026"/>
    </linearGradient></defs>
    <rect width="120" height="84" fill="url(#sky-${uid})"/>
    <circle cx="98" cy="16" r="9" fill="#f6ead0"/><circle cx="93" cy="13" r="8" fill="${suit.deep}" opacity="0.55"/>
    <circle cx="18" cy="14" r="1.8" fill="#fff"/><circle cx="38" cy="8" r="1.4" fill="#fff"/>
    <circle cx="80" cy="30" r="1.5" fill="#fff"/><circle cx="10" cy="34" r="1.3" fill="#fff"/>
    <ellipse cx="60" cy="82" rx="62" ry="10" fill="#0a0e22"/>
    <g fill="${SILHOUETTE}">${SCENES[card.art] ?? SCENES.sprite}</g>${eyes}
  </svg>`;
}

export function heroPortraitSvg(side) {
  const keeper = side === 'enemy';
  return `<svg viewBox="0 0 80 80" class="hero-portrait" aria-hidden="true">
    <defs><radialGradient id="halo-${side}" cx="0.5" cy="0.38" r="0.75">
      <stop offset="0" stop-color="${keeper ? '#5b3a9e' : '#2c5f8a'}"/>
      <stop offset="1" stop-color="#0b1026"/>
    </radialGradient></defs>
    <rect width="80" height="80" fill="url(#halo-${side})"/>
    <circle cx="64" cy="15" r="8" fill="#f6ead0"/>
    ${keeper
      ? '<path d="M22 76 L28 34 Q40 16 52 34 L58 76 L47 68 L40 76 L32 68 Z" fill="#141b38"/><circle cx="34" cy="38" r="2.6" fill="#c9a7ff"/><circle cx="46" cy="38" r="2.6" fill="#c9a7ff"/><path d="M40 12 A15 15 0 1 0 40 42 A12 12 0 1 1 40 12 Z" fill="#c9a7ff"/>'
      : '<circle cx="40" cy="34" r="13" fill="#141b38"/><path d="M18 76 L26 50 Q40 42 54 50 L62 76 Z" fill="#141b38"/><circle cx="35" cy="33" r="2.4" fill="#ffe9a8"/><circle cx="45" cy="33" r="2.4" fill="#ffe9a8"/><path d="M52 8 A13 13 0 1 0 52 34 A10 10 0 1 1 52 8 Z" fill="#ffd166"/>'}
  </svg>`;
}

export function cardBackSvg() {
  return `<svg viewBox="0 0 90 126" class="card-back-art" aria-hidden="true">
    <rect x="3" y="3" width="84" height="120" rx="9" fill="#1b2450" stroke="#c9a24d" stroke-width="3"/>
    <rect x="10" y="10" width="70" height="106" rx="6" fill="none" stroke="#54639e" stroke-width="2"/>
    <path d="M58 30 A24 24 0 1 0 58 78 A19 19 0 1 1 58 30 Z" fill="#ffd166"/>
    <circle cx="28" cy="28" r="2" fill="#fff"/><circle cx="66" cy="94" r="2" fill="#fff"/>
    <circle cx="24" cy="96" r="1.6" fill="#fff"/><circle cx="70" cy="24" r="1.6" fill="#fff"/>
  </svg>`;
}
