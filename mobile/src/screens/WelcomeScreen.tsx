import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Brand } from '../components/Brand';
import { AppText } from '../components/ui/AppText';
import { Button } from '../components/ui/Button';
import { Screen } from '../components/ui/Screen';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { radii } from '../theme/layout';

interface Props {
  onLogin: () => void;
  onRegister: () => void;
}

const HIGHLIGHTS = [
  { icon: 'location-outline' as const, label: 'GPS-tagged reports' },
  { icon: 'cloud-offline-outline' as const, label: 'Works offline' },
  { icon: 'shield-checkmark-outline' as const, label: 'Private by design' },
];

export function WelcomeScreen({ onLogin, onRegister }: Props) {
  return (
    <Screen scroll padded={false} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View pointerEvents="none" style={styles.orbLarge} />
        <View pointerEvents="none" style={styles.orbSmall} />

        <Brand onDark showTagline />

        <View style={styles.heroText}>
          <AppText variant="overline" color={colors.mintDeep}>Community safety network</AppText>
          <AppText style={styles.heroTitle} color={colors.white}>
            Help reaches you faster when we act together.
          </AppText>
          <AppText variant="body" color={colors.textOnDarkMuted}>
            Report emergencies and community incidents in seconds, even when the network is unreliable.
          </AppText>
        </View>

        <View style={styles.highlights}>
          {HIGHLIGHTS.map((item) => (
            <View key={item.label} style={styles.highlight}>
              <Ionicons name={item.icon} size={15} color={colors.mintDeep} />
              <AppText variant="caption" color={colors.textOnDarkMuted}>{item.label}</AppText>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.sheet}>
        <Image
          source={require('../../assets/onboarding-community.png')}
          style={styles.illustration}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
          accessibilityLabel="Illustration of community members using the Okoa Jamii app"
        />
        <View style={styles.sheetText}>
          <AppText variant="title">Report. Track. Stay safe.</AppText>
          <AppText variant="small">
            Create a citizen account to send SOS alerts and follow your reports as responders review them.
          </AppText>
        </View>

        <Button title="Create citizen account" onPress={onRegister} icon="person-add-outline" />
        <Button title="I already have an account" onPress={onLogin} variant="secondary" icon="log-in-outline" />
        <AppText variant="caption" style={styles.footnote}>
          Citizen registration only. Administrative accounts are provisioned by authorised administrators.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingTop: 0, paddingBottom: 0 },
  hero: {
    backgroundColor: 'transparent',
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 30,
    gap: 22,
    overflow: 'hidden',
  },
  orbLarge: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(164,145,255,0.14)',
    top: -80,
    right: -90,
  },
  orbSmall: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(230,151,108,0.10)',
    bottom: -50,
    left: -40,
  },
  heroText: { gap: 10 },
  heroTitle: { fontFamily: fonts.extrabold, fontSize: 31, lineHeight: 37, letterSpacing: -0.6, color: colors.white },
  highlights: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  sheet: {
    flexGrow: 1,
    backgroundColor: 'transparent',
    borderTopLeftRadius: radii.xxl,
    borderTopRightRadius: radii.xxl,
    marginTop: -22,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 28,
    gap: 12,
    justifyContent: 'center',
  },
  illustration: { width: '100%', height: 148, alignSelf: 'center', marginTop: -4 },
  sheetText: { gap: 6, marginBottom: 2 },
  footnote: { textAlign: 'center', marginTop: 6, lineHeight: 17 },
});
