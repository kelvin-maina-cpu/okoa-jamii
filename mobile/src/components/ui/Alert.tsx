import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './AppText';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/layout';

type Tone = 'danger' | 'warning' | 'info' | 'success';

const TONES: Record<Tone, { background: string; border: string; text: string; icon: keyof typeof Ionicons.glyphMap }> = {
  danger: { background: colors.redSoft, border: 'rgba(255,141,135,0.3)', text: colors.danger, icon: 'alert-circle' },
  warning: { background: colors.amberSoft, border: 'rgba(255,209,141,0.3)', text: colors.amberText, icon: 'warning' },
  info: { background: colors.infoSoft, border: 'rgba(140,200,255,0.3)', text: colors.info, icon: 'information-circle' },
  success: { background: colors.successSoft, border: 'rgba(117,217,168,0.3)', text: colors.success, icon: 'checkmark-circle' },
};

interface Props {
  message: string;
  tone?: Tone;
  title?: string;
}

export function Alert({ message, tone = 'danger', title }: Props) {
  const palette = TONES[tone];
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : 'summary'}
      style={[styles.container, { backgroundColor: palette.background, borderColor: palette.border }]}
    >
      <Ionicons name={palette.icon} size={18} color={palette.text} style={styles.icon} />
      <View style={styles.text}>
        {title ? <AppText variant="label" color={palette.text}>{title}</AppText> : null}
        <AppText variant="small" color={palette.text} style={styles.message}>{message}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: 11,
    paddingHorizontal: 12,
  },
  icon: { marginTop: 1 },
  text: { flex: 1, gap: 2 },
  message: { lineHeight: 19 },
});
