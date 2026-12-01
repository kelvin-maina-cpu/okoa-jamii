import { TextStyle } from 'react-native';
import { colors } from './colors';

/**
 * Inter is bundled with the app through @expo-google-fonts/inter, so typography
 * renders identically on every device without any network fetch.
 */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
};

export const fontSize = {
  xxs: 11,
  xs: 12,
  sm: 13,
  base: 15,
  md: 16,
  lg: 18,
  xl: 21,
  xxl: 25,
  display: 30,
  hero: 36,
};

type Variant = Pick<TextStyle, 'fontSize' | 'lineHeight' | 'fontFamily' | 'letterSpacing'> & {
  color: string;
  textTransform?: TextStyle['textTransform'];
};

export const type: Record<
  'hero' | 'display' | 'title' | 'heading' | 'subheading' | 'body' | 'bodyStrong' | 'small' | 'caption' | 'label' | 'overline' | 'button',
  Variant
> = {
  hero: { fontFamily: fonts.extrabold, fontSize: 36, lineHeight: 42, letterSpacing: -0.8, color: colors.text },
  display: { fontFamily: fonts.extrabold, fontSize: 30, lineHeight: 36, letterSpacing: -0.6, color: colors.text },
  title: { fontFamily: fonts.bold, fontSize: 25, lineHeight: 32, letterSpacing: -0.4, color: colors.text },
  heading: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.2, color: colors.text },
  subheading: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 23, color: colors.text },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, color: colors.text },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 22, color: colors.text },
  small: { fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, color: colors.textSecondary },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.textMuted },
  label: { fontFamily: fonts.semibold, fontSize: 13, lineHeight: 18, letterSpacing: 0.2, color: colors.text },
  overline: {
    fontFamily: fonts.bold,
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 1.4,
    color: colors.teal,
    textTransform: 'uppercase',
  },
  button: { fontFamily: fonts.bold, fontSize: 16, lineHeight: 20, letterSpacing: 0.1, color: colors.white },
};
