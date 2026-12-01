import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from './ui/AppText';
import { colors } from '../theme/colors';
import { shadows } from '../theme/layout';

type Tab = 'home' | 'reports';

interface Props {
  active: Tab;
  onHome: () => void;
  onReports: () => void;
  onReport: () => void;
}

/**
 * Consistent in-app navigation for the two primary destinations plus the
 * central "report" action. Back/forward still flows through the stack.
 */
export function BottomNav({ active, onHome, onReports, onReport }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <NavItem label="Home" icon="home-outline" activeIcon="home" active={active === 'home'} onPress={onHome} />
      <Pressable
        onPress={onReport}
        accessibilityRole="button"
        accessibilityLabel="Report an incident"
        style={({ pressed }) => [styles.centerButton, pressed && styles.pressed]}
      >
        <View style={styles.centerCircle}>
          <Ionicons name="add" size={26} color={colors.white} />
        </View>
        <AppText variant="caption" color={colors.teal} style={styles.centerLabel}>Report</AppText>
      </Pressable>
      <NavItem label="My reports" icon="document-text-outline" activeIcon="document-text" active={active === 'reports'} onPress={onReports} />
    </View>
  );
}

function NavItem({
  label,
  icon,
  activeIcon,
  active,
  onPress,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={({ pressed }) => [styles.item, pressed && styles.pressed]}
    >
      <View style={[styles.iconWrap, active && styles.iconWrapActive]}>
        <Ionicons name={active ? activeIcon : icon} size={21} color={active ? colors.teal : colors.textMuted} />
      </View>
      <AppText variant="caption" color={active ? colors.teal : colors.textMuted} style={active ? styles.activeLabel : undefined}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: colors.surface,
    paddingTop: 8,
    paddingHorizontal: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...shadows.raised,
  },
  item: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 2, minHeight: 48, justifyContent: 'center' },
  iconWrap: { width: 40, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  iconWrapActive: { backgroundColor: colors.mint },
  activeLabel: { fontFamily: 'Inter_600SemiBold' },
  pressed: { opacity: 0.7 },
  centerButton: { flex: 1, alignItems: 'center', gap: 2, paddingBottom: 2 },
  centerCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -18,
    borderWidth: 4,
    borderColor: colors.white,
    ...shadows.raised,
  },
  centerLabel: { marginTop: -1 },
});
