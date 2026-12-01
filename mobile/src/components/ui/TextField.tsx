import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './AppText';
import { colors } from '../../theme/colors';
import { fonts } from '../../theme/typography';
import { radii } from '../../theme/layout';

interface Props extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string | null;
  helper?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  required?: boolean;
  optional?: boolean;
}

export function TextField({
  label,
  error,
  helper,
  icon,
  required = false,
  optional = false,
  secureTextEntry,
  multiline,
  value,
  maxLength,
  onFocus,
  onBlur,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const isPassword = Boolean(secureTextEntry);

  return (
    <View style={styles.group}>
      <View style={styles.labelRow}>
        <AppText variant="label">{label}{required ? <AppText variant="label" color={colors.red}> *</AppText> : null}</AppText>
        <View style={styles.labelTrailing}>
          {optional ? <AppText variant="caption">Optional</AppText> : null}
          {typeof maxLength === 'number' ? (
            <AppText variant="caption">{(value ?? '').length}/{maxLength}</AppText>
          ) : null}
        </View>
      </View>

      <View
        style={[
          styles.field,
          multiline && styles.fieldMultiline,
          focused && styles.fieldFocused,
          !!error && styles.fieldError,
        ]}
      >
        {icon ? <Ionicons name={icon} size={19} color={focused ? colors.teal : colors.textMuted} style={styles.icon} /> : null}
        <TextInput
          {...rest}
          value={value}
          maxLength={maxLength}
          multiline={multiline}
          secureTextEntry={isPassword && !revealed}
          placeholderTextColor={colors.textMuted}
          selectionColor={colors.teal}
          accessibilityLabel={rest.accessibilityLabel ?? label}
          onFocus={(event) => { setFocused(true); onFocus?.(event); }}
          onBlur={(event) => { setFocused(false); onBlur?.(event); }}
          style={[styles.input, multiline && styles.inputMultiline]}
        />
        {isPassword ? (
          <Pressable
            onPress={() => setRevealed((current) => !current)}
            hitSlop={10}
            style={styles.toggle}
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
          >
            <Ionicons name={revealed ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <View style={styles.messageRow} accessibilityRole="alert">
          <Ionicons name="alert-circle" size={14} color={colors.danger} />
          <AppText variant="caption" color={colors.danger} style={styles.message}>{error}</AppText>
        </View>
      ) : helper ? (
        <AppText variant="caption" style={styles.message}>{helper}</AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 7 },
  labelRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  labelTrailing: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  fieldMultiline: { alignItems: 'flex-start', paddingVertical: 12 },
  fieldFocused: { borderColor: colors.teal, backgroundColor: colors.surface },
  fieldError: { borderColor: colors.red, backgroundColor: colors.redSoft },
  icon: { marginRight: 10 },
  input: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: 21,
    color: colors.text,
    paddingVertical: 13,
  },
  inputMultiline: { minHeight: 96, textAlignVertical: 'top', paddingVertical: 4 },
  toggle: { paddingLeft: 12, paddingVertical: 12 },
  messageRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 5 },
  message: { marginTop: 1 },
});
