/**
 * Okoa Jamii colour system.
 * Legacy keys (background, mutedText, primary...) are kept for existing call sites;
 * new semantic tokens are preferred in new UI code.
 */
export const colors = {
  // Brand palette
  navy: '#103B46',
  navyDeep: '#0A2A32',
  teal: '#68D5C8',
  tealStrong: '#A5EDE4',
  tealBright: '#A08AF4',
  mint: 'rgba(255,255,255,0.075)',
  mintDeep: '#DDD5FA',
  ivory: '#09080E',
  white: '#FFFFFF',
  red: '#D63D35',
  redStrong: '#AF2B24',
  redSoft: 'rgba(214,61,53,0.16)',
  amber: '#E9A23B',
  amberText: '#FFD18D',
  amberSoft: 'rgba(233,162,59,0.16)',

  // Neutrals
  text: '#F7F4FC',
  textSecondary: '#C9C2D3',
  textMuted: '#AAA3B5',
  textOnDark: '#FFFFFF',
  textOnDarkMuted: 'rgba(255,255,255,0.72)',
  border: 'rgba(255,255,255,0.14)',
  borderStrong: 'rgba(255,255,255,0.24)',
  surface: 'rgba(24,22,32,0.82)',
  surfaceMuted: 'rgba(255,255,255,0.07)',
  overlay: 'rgba(4,3,9,0.62)',

  // Status
  success: '#75D9A8',
  successSoft: 'rgba(68,190,126,0.15)',
  info: '#8CC8FF',
  infoSoft: 'rgba(91,161,225,0.16)',
  warning: '#FFD18D',
  warningStrong: '#E9A23B',
  warningSoft: 'rgba(233,162,59,0.16)',
  danger: '#FF8D87',
  dangerDark: '#F06B64',
  dangerSoft: 'rgba(214,61,53,0.16)',

  // Backwards-compatible aliases
  background: '#09080E',
  card: 'rgba(24,22,32,0.82)',
  mutedText: '#C9C2D3',
  primary: '#7059BD',
  primaryStrong: '#523D98',
  accent: '#D63D35',
};

export const gradients = {
  teal: ['#126B68', '#0D514F'] as const,
  navy: ['#103B46', '#0A2A32'] as const,
  atmosphere: ['#0D0C12', '#09080E', '#100C13'] as const,
  violetGlow: [
    'rgba(164,145,255,0.62)',
    'rgba(130,105,205,0.42)',
    'rgba(35,28,50,0.10)',
    'rgba(0,0,0,0)',
  ] as const,
  warmGlow: [
    'rgba(0,0,0,0)',
    'rgba(230,151,108,0.06)',
    'rgba(230,151,108,0.38)',
    'rgba(230,151,108,0.18)',
  ] as const,
};
