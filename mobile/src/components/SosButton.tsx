import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { AppText } from './ui/AppText';
import { colors } from '../theme/colors';
import { shadows } from '../theme/layout';
import { fonts } from '../theme/typography';

interface Props {
  holding: boolean;
  progress: number;
  busy: boolean;
  disabled?: boolean;
  onHoldStart: () => void;
  onHoldEnd: () => void;
}

const SIZE = 194;

/**
 * Circular emergency control. The parent screen owns the hold timing and SOS
 * submission logic; this component only renders state and forwards presses.
 */
export function SosButton({ holding, progress, busy, disabled = false, onHoldStart, onHoldEnd }: Props) {
  const halo = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (holding || busy || disabled) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(halo, { toValue: 1, duration: 1800, easing: Easing.out(Easing.ease), useNativeDriver: true }),
        Animated.timing(halo, { toValue: 0, duration: 0, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [busy, disabled, halo, holding]);

  const secondsLeft = Math.max(1, Math.ceil((1 - progress) * 1.8));

  return (
    <View style={styles.wrap}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.halo,
          {
            opacity: halo.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }),
            transform: [{ scale: halo.interpolate({ inputRange: [0, 1], outputRange: [1, 1.28] }) }],
          },
        ]}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          busy
            ? 'Sending emergency SOS'
            : holding
              ? `SOS activation in ${secondsLeft} seconds. Release to cancel.`
              : 'Hold to activate emergency SOS'
        }
        accessibilityHint="Press and hold for about two seconds to prepare and send an SOS with your location"
        accessibilityState={{ disabled: disabled || busy, busy }}
        onPressIn={onHoldStart}
        onPressOut={onHoldEnd}
        disabled={disabled || busy}
        style={({ pressed }) => [styles.button, (busy || disabled) && styles.buttonBusy, pressed && styles.buttonPressed]}
      >
        <View style={[styles.innerRing, holding && styles.innerRingActive]} />
        {busy ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.white} size="large" />
            <AppText variant="caption" color={colors.white} style={styles.subLabel}>SENDING…</AppText>
          </View>
        ) : (
          <View style={styles.center}>
            <AppText style={styles.label} color={colors.white}>{holding ? `${secondsLeft}` : 'SOS'}</AppText>
            <AppText style={styles.subLabel} color={colors.white}>
              {holding ? 'KEEP HOLDING' : 'HOLD FOR HELP'}
            </AppText>
          </View>
        )}
      </Pressable>

      {(holding || busy) ? (
        <View style={styles.track} accessibilityElementsHidden>
          <View style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', gap: 14, paddingVertical: 6 },
  halo: {
    position: 'absolute',
    width: SIZE + 18,
    height: SIZE + 18,
    borderRadius: (SIZE + 18) / 2,
    backgroundColor: colors.redSoft,
  },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 8,
    borderColor: '#F6D2CE',
    ...shadows.sos,
  },
  buttonPressed: { transform: [{ scale: 0.985 }] },
  buttonBusy: { opacity: 0.86 },
  innerRing: {
    position: 'absolute',
    width: SIZE - 34,
    height: SIZE - 34,
    borderRadius: (SIZE - 34) / 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  innerRingActive: { borderColor: 'rgba(255,255,255,0.55)' },
  center: { alignItems: 'center', gap: 4 },
  label: { fontFamily: fonts.extrabold, fontSize: 54, lineHeight: 58, letterSpacing: 1.5 },
  subLabel: { fontFamily: fonts.bold, fontSize: 11.5, letterSpacing: 1.5, color: 'rgba(255,255,255,0.95)' },
  track: { height: 6, width: SIZE - 30, backgroundColor: colors.redSoft, borderRadius: 999, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.red, borderRadius: 999 },
});
