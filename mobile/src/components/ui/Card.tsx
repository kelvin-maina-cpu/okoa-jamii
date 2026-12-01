import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { radii, shadows, spacing } from '../../theme/layout';

interface Props {
  children: React.ReactNode;
  tone?: 'white' | 'mint' | 'navy' | 'amber';
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
}

const TONES = {
  white: { backgroundColor: colors.surface },
  mint: { backgroundColor: colors.mint },
  navy: { backgroundColor: colors.navy },
  amber: { backgroundColor: colors.amberSoft },
};

export function Card({ children, tone = 'white', style, padded = true }: Props) {
  return <View style={[styles.card, TONES[tone], padded && styles.padded, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  padded: { padding: spacing.base, gap: spacing.sm },
});
