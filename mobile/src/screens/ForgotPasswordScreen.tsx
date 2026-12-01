import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from '../components/ui/AppText';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Screen } from '../components/ui/Screen';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';

interface Props {
  onBack: () => void;
}

export function ForgotPasswordScreen({ onBack }: Props) {
  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Password recovery" onBack={onBack} backLabel="Back to sign in" />

      <View style={styles.body}>
        <View style={styles.iconWrap}>
          <Ionicons name="lock-closed-outline" size={30} color={colors.teal} />
        </View>
        <AppText variant="heading" style={styles.center}>Recovery is not available yet</AppText>
        <AppText variant="small" style={styles.center}>
          Self-service password recovery is not part of this release. A project administrator can help you regain access to your account.
        </AppText>

        <Card tone="mint" style={styles.card}>
          <View style={styles.row}>
            <Ionicons name="call-outline" size={18} color={colors.teal} />
            <AppText variant="bodyStrong">What to do next</AppText>
          </View>
          <AppText variant="small" color={colors.textSecondary}>
            Contact an authorised Okoa Jamii administrator and ask for temporary account assistance. Your saved reports stay on this device.
          </AppText>
        </Card>

        <Button title="Back to sign in" onPress={onBack} icon="arrow-back-outline" />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 16, paddingBottom: 32 },
  body: { flex: 1, justifyContent: 'center', gap: 12, paddingBottom: 24 },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: radii.pill,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 6,
  },
  center: { textAlign: 'center' },
  card: { marginVertical: 8, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
