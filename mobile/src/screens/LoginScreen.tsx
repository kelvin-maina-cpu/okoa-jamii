import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '../context/AuthContext';
import { Brand } from '../components/Brand';
import { AppText } from '../components/ui/AppText';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Screen } from '../components/ui/Screen';
import { TextField } from '../components/ui/TextField';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';

interface Props {
  onGoRegister: () => void;
  onForgotPassword: () => void;
  onBack?: () => void;
}

export function LoginScreen({ onGoRegister, onForgotPassword, onBack }: Props) {
  const { login, loginLoading, errorMessage, clearError } = useAuth();
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [password, setPassword] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const submit = async () => {
    clearError();
    if (!emailOrPhone.trim() || !password) {
      setValidationError('Enter your phone number or email and your password.');
      return;
    }

    setValidationError(null);
    try {
      await login({ emailOrPhone: emailOrPhone.trim(), password });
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
        ) : <View />}
        <Brand size="sm" />
      </View>

      <View style={styles.heading}>
        <AppText variant="display">Welcome back</AppText>
        <AppText variant="small">Sign in to send SOS alerts and follow your incident reports.</AppText>
      </View>

      <View style={styles.form}>
        <TextField
          label="Phone number or email"
          placeholder="e.g. 0712 345 678"
          value={emailOrPhone}
          onChangeText={setEmailOrPhone}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="username"
          textContentType="username"
          icon="person-outline"
          returnKeyType="next"
        />
        <TextField
          label="Password"
          placeholder="Enter your password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          icon="lock-closed-outline"
          autoCapitalize="none"
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="done"
          onSubmitEditing={() => void submit()}
        />

        <Pressable onPress={onForgotPassword} style={styles.forgot} accessibilityRole="button" hitSlop={8}>
          <AppText variant="label" color={colors.teal}>Forgot password?</AppText>
        </Pressable>
      </View>

      {validationError || errorMessage ? <Alert message={validationError ?? errorMessage ?? ''} /> : null}

      <Button title="Sign in" onPress={() => void submit()} loading={loginLoading} icon="log-in-outline" />

      <View style={styles.divider}>
        <View style={styles.line} />
        <AppText variant="caption">New to Okoa Jamii?</AppText>
        <View style={styles.line} />
      </View>

      <Button title="Create a citizen account" onPress={onGoRegister} variant="secondary" icon="person-add-outline" />

      <View style={styles.trustNote}>
        <Ionicons name="shield-checkmark-outline" size={16} color={colors.teal} />
        <AppText variant="caption" style={styles.trustText}>
          Reports saved on this device are encrypted and stay available offline.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 20, paddingTop: 4, paddingBottom: 32 },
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
  heading: { gap: 6 },
  form: { gap: 14 },
  forgot: { alignSelf: 'flex-end', paddingVertical: 2 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
  trustNote: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    marginTop: 'auto',
    paddingTop: 28,
    paddingHorizontal: 8,
  },
  trustText: { flexShrink: 1, lineHeight: 17 },
});
