import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
  RefreshControlProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, gradients } from '../../theme/colors';
import { layout } from '../../theme/layout';

interface Props {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  footer?: React.ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  style?: StyleProp<ViewStyle>;
  keyboardShouldPersistTaps?: 'always' | 'never' | 'handled';
  scrollRef?: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

/**
 * Screen shell: owns safe-area handling, keyboard avoidance and consistent padding
 * so content never hides behind the Android status/navigation bars.
 */
export function Screen({
  children,
  scroll = false,
  padded = true,
  footer,
  contentContainerStyle,
  style,
  keyboardShouldPersistTaps = 'handled',
  scrollRef,
  refreshControl,
}: Props) {
  const insets = useSafeAreaInsets();
  const horizontal = padded ? layout.screenPadding : 0;

  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={[
        { paddingHorizontal: horizontal, paddingTop: 12, paddingBottom: footer ? 24 : insets.bottom + 32 },
        contentContainerStyle,
      ]}
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[{ flex: 1, paddingHorizontal: horizontal }, contentContainerStyle]}>{children}</View>
  );

  return (
    <View style={[styles.root, { paddingTop: insets.top }, style]}>
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <LinearGradient
          colors={gradients.atmosphere}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={gradients.violetGlow}
          locations={[0, 0.2, 0.44, 0.76]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.85, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <LinearGradient
          colors={gradients.warmGlow}
          locations={[0, 0.45, 0.72, 1]}
          start={{ x: 1, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      </View>
      <KeyboardAvoidingView style={styles.content} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {body}
        {footer ? (
          <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>{footer}</View>
        ) : null}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  content: { flex: 1, backgroundColor: 'transparent' },
  footer: {
    paddingHorizontal: layout.screenPadding,
    paddingTop: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
});
