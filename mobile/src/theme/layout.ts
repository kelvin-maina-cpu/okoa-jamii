import { Platform, ViewStyle } from 'react-native';

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  huge: 40,
};

export const radii = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  xxl: 30,
  pill: 999,
};

/** Soft, low-contrast elevation that stays subtle on Android and iOS alike. */
export const shadows = {
  card: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#103B46',
      shadowOpacity: 0.06,
      shadowRadius: 14,
      shadowOffset: { width: 0, height: 6 },
    },
    android: { elevation: 2 },
    default: {},
  }) as ViewStyle,
  raised: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#103B46',
      shadowOpacity: 0.12,
      shadowRadius: 22,
      shadowOffset: { width: 0, height: 10 },
    },
    android: { elevation: 6 },
    default: {},
  }) as ViewStyle,
  sos: Platform.select<ViewStyle>({
    ios: {
      shadowColor: '#D63D35',
      shadowOpacity: 0.35,
      shadowRadius: 26,
      shadowOffset: { width: 0, height: 12 },
    },
    android: { elevation: 12 },
    default: {},
  }) as ViewStyle,
};

export const layout = {
  screenPadding: 20,
  maxContentWidth: 560,
  touchTarget: 48,
};
