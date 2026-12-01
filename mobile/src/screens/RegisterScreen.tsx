import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';
import { AppText } from '../components/ui/AppText';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Screen } from '../components/ui/Screen';
import { TextField } from '../components/ui/TextField';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';

interface Props {
  onGoLogin: () => void;
  onBack?: () => void;
}

export function RegisterScreen({ onGoLogin, onBack }: Props) {
  const { register, registerLoading, errorMessage, clearError } = useAuth();
  const [fullName, setFullName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = async () => {
    clearError();
    if (!fullName.trim()) {
      setValidationError('Enter your full name.');
      return;
    }
    if (!emailOrPhone.trim()) {
      setValidationError('Enter your phone number or email address.');
      return;
    }
    if (password.length < 8) {
      setValidationError('Your password needs at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setValidationError('The two passwords do not match.');
      return;
    }

    const identifier = emailOrPhone.trim();
    const isEmail = identifier.includes('@');

    setValidationError(null);

    try {
      await register({
        fullName: fullName.trim(),
        email: isEmail ? identifier.toLowerCase() : undefined,
        phone: isEmail ? undefined : identifier,
        password,
        confirmPassword,
        preferredLanguage: 'en',
      });
    } catch {
      // The context stores a citizen-friendly message.
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.topBar}>
        {onBack ? (
          <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Go back" style={styles.backButton} hitSlop={6}>
            <Ionicons name="chevron-back" size={21} color={colors.text} />
          </Pressable>
        ) : <View style={styles.backButtonSpacer} />}
        <AppText variant="overline">Citizen registration</AppText>
      </View>

      <View style={styles.heading}>
        <AppText variant="display">Create your account</AppText>
        <AppText variant="small">
          A few details are all we need. Your reports are linked to your account so you can track their progress.
        </AppText>
      </View>

      <View style={styles.form}>
        <TextField
          label="Full name"
          placeholder="e.g. Kelvin Maina"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
          autoComplete="name"
          textContentType="name"
          icon="person-outline"
          returnKeyType="next"
        />
        <TextField
          label="Phone number or email"
          placeholder="0712 345 678"
          value={emailOrPhone}
          onChangeText={setEmailOrPhone}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="username"
          icon="call-outline"
          helper="Use a phone number or email that can reach you."
          returnKeyType="next"
        />
        <TextField
          label="Password"
          placeholder="Create a password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          icon="lock-closed-outline"
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          helper="At least 8 characters."
          returnKeyType="next"
        />
        <TextField
          label="Confirm password"
          placeholder="Re-enter your password"
          value={confirmPassword}
          onChangeText={setConfirmPassword}
          secureTextEntry
          icon="shield-checkmark-outline"
          autoCapitalize="none"
          autoComplete="new-password"
          textContentType="newPassword"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />
      </View>

      {validationError || errorMessage ? <Alert message={validationError ?? errorMessage ?? ''} /> : null}

      <Button title="Create account" onPress={() => void submit()} loading={registerLoading} icon="checkmark-circle-outline" />

      <View style={styles.signInRow}>
        <AppText variant="small">Already registered?</AppText>
        <Pressable onPress={onGoLogin} accessibilityRole="button" hitSlop={8}>
          <AppText variant="label" color={colors.teal}>Sign in</AppText>
        </Pressable>
      </View>

      <AppText variant="caption" style={styles.footnote}>
        Administrative accounts are provisioned by authorised administrators.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 18, paddingTop: 4, paddingBottom: 32 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  backButtonSpacer: { width: 40, height: 40 },
  heading: { gap: 6 },
  form: { gap: 14 },
  signInRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 2 },
  footnote: { textAlign: 'center', lineHeight: 17 },
});
