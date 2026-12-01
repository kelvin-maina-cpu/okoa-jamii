import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { INCIDENT_CATEGORIES } from '../constants/incidents';
import { colors } from '../theme/colors';
import { IncidentType } from '../types/incidents';
import { AppText } from './ui/AppText';
import { radii, shadows } from '../theme/layout';

interface Props {
  value: IncidentType | null;
  onChange: (value: IncidentType) => void;
  disabled?: boolean;
  label?: string;
}

/**
 * Selectable category cards. The selected state uses a check mark plus tint
 * (not colour alone) and keeps a 48pt minimum touch target.
 */
export function CategorySelector({ value, onChange, disabled = false, label = 'Emergency category' }: Props) {
  return (
    <View style={styles.container}>
      {label ? <AppText variant="label">{label}</AppText> : null}
      <View style={styles.grid}>
        {INCIDENT_CATEGORIES.map((category) => {
          const selected = value === category.value;
          return (
            <Pressable
              key={category.value}
              onPress={() => onChange(category.value)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityState={{ selected, disabled }}
              accessibilityLabel={`${category.label}. ${category.hint}`}
              style={({ pressed }) => [
                styles.card,
                selected && styles.cardSelected,
                pressed && !disabled && styles.cardPressed,
                disabled && styles.cardDisabled,
              ]}
            >
              <View style={[styles.iconWrap, selected && styles.iconWrapSelected]}>
                <Ionicons name={category.icon} size={19} color={selected ? colors.white : colors.teal} />
              </View>
              <View style={styles.text}>
                <AppText variant="label" color={selected ? colors.tealStrong : colors.text} numberOfLines={2}>
                  {category.label}
                </AppText>
              </View>
              {selected ? <Ionicons name="checkmark-circle" size={17} color={colors.teal} style={styles.check} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  card: {
    width: '48.5%',
    minHeight: 52,
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  cardSelected: { borderColor: colors.teal, backgroundColor: colors.mint },
  cardPressed: { opacity: 0.85 },
  cardDisabled: { opacity: 0.55 },
  iconWrap: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mint,
  },
  iconWrapSelected: { backgroundColor: colors.primary, ...shadows.card },
  text: { flex: 1, gap: 1 },
  check: { alignSelf: 'flex-start', marginTop: 1 },
});
