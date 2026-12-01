import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './AppText';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/layout';

interface Props {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  backLabel?: string;
  right?: React.ReactNode;
}

/** Compact top bar for flow screens (incident report, report details). */
export function ScreenHeader({ title, subtitle, onBack, backLabel = 'Go back', right }: Props) {
  return (
    <View style={styles.container}>
      {onBack ? (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}
          hitSlop={6}
        >
          <Ionicons name="chevron-back" size={21} color={colors.text} />
        </Pressable>
      ) : null}
      <View style={styles.text}>
        <AppText variant="title" numberOfLines={1}>{title}</AppText>
        {subtitle ? <AppText variant="small" numberOfLines={2}>{subtitle}</AppText> : null}
      </View>
      {right ? <View style={styles.right}>{right}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingTop: 8, paddingBottom: 4 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 2,
  },
  pressed: { opacity: 0.7 },
  text: { flex: 1, gap: 3 },
  right: { marginTop: 2 },
});
