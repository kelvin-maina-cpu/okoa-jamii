import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './AppText';
import { colors } from '../../theme/colors';

interface Props {
  title: string;
  eyebrow?: string;
  caption?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionAccessibilityLabel?: string;
}

export function SectionHeader({ title, eyebrow, caption, actionLabel, onAction, actionAccessibilityLabel }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.text}>
        {eyebrow ? <AppText variant="overline">{eyebrow}</AppText> : null}
        <AppText variant="heading">{title}</AppText>
        {caption ? <AppText variant="small">{caption}</AppText> : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={actionAccessibilityLabel ?? actionLabel}
          style={styles.action}
        >
          <AppText variant="label" color={colors.teal}>{actionLabel}</AppText>
          <Ionicons name="chevron-forward" size={15} color={colors.teal} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  text: { flex: 1, gap: 3 },
  action: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingVertical: 4 },
});
