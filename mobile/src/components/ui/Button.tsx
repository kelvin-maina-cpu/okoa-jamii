import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './AppText';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/layout';

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost' | 'onDark';
type Size = 'md' | 'lg';

interface Props {
  title: string;
  onPress: () => void;
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  trailingIcon?: keyof typeof Ionicons.glyphMap;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}

const HEIGHT: Record<Size, number> = { md: 48, lg: 54 };

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'lg',
  loading = false,
  disabled = false,
  icon,
  trailingIcon,
  fullWidth = true,
  style,
  accessibilityLabel,
  accessibilityHint,
}: Props) {
  const inactive = disabled || loading;
  const palette = {
    primary: { background: colors.primary, border: colors.primary, text: colors.white },
    secondary: { background: colors.surface, border: colors.borderStrong, text: colors.text },
    danger: { background: colors.red, border: colors.red, text: colors.white },
    ghost: { background: 'transparent', border: 'transparent', text: colors.teal },
    onDark: { background: 'rgba(255,255,255,0.14)', border: 'rgba(255,255,255,0.28)', text: colors.white },
  }[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        {
          height: HEIGHT[size],
          backgroundColor: palette.background,
          borderColor: palette.border,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          paddingHorizontal: fullWidth ? 18 : 20,
        },
        pressed && !inactive && styles.pressed,
        inactive && styles.inactive,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.text} />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={19} color={palette.text} /> : null}
          <AppText variant="button" color={palette.text} numberOfLines={1}>
            {title}
          </AppText>
          {trailingIcon ? <Ionicons name={trailingIcon} size={18} color={palette.text} /> : null}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  inactive: { opacity: 0.55 },
});
