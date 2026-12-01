import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './ui/AppText';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';

interface Props {
  size?: 'sm' | 'md' | 'lg';
  align?: 'row' | 'column';
  onDark?: boolean;
  showTagline?: boolean;
}

const MARK = { sm: 34, md: 44, lg: 64 } as const;

/** Shield mark + wordmark used across auth and dashboard headers. */
export function Brand({ size = 'md', align = 'row', onDark = false, showTagline = false }: Props) {
  const dimension = MARK[size];
  const titleVariant = size === 'lg' ? 'display' : size === 'sm' ? 'subheading' : 'title';

  return (
    <View style={[styles.container, align === 'column' && styles.column]}>
      <View
        style={[
          styles.mark,
          {
            width: dimension,
            height: dimension,
            borderRadius: dimension * 0.3,
            backgroundColor: onDark ? 'rgba(255,255,255,0.14)' : colors.primary,
          },
        ]}
      >
        <Ionicons name="shield-checkmark" size={dimension * 0.55} color={colors.white} />
      </View>
      <View style={align === 'column' ? styles.textColumn : undefined}>
        <AppText variant={titleVariant} color={onDark ? colors.white : colors.text}>{'Okoa Jamii'}</AppText>
        {showTagline ? (
          <AppText variant="caption" color={onDark ? colors.textOnDarkMuted : colors.textSecondary}>
            Community emergency response
          </AppText>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  column: { flexDirection: 'column', alignItems: 'center' },
  mark: { alignItems: 'center', justifyContent: 'center', borderRadius: radii.md },
  textColumn: { alignItems: 'center', gap: 2 },
});
