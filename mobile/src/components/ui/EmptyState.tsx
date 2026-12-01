import React from 'react';
import { Image, ImageSourcePropType, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppText } from './AppText';
import { Button } from './Button';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/layout';

interface Props {
  icon?: keyof typeof Ionicons.glyphMap;
  image?: ImageSourcePropType;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon, image, title, message, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      {image ? (
        <Image source={image} style={styles.image} resizeMode="contain" accessibilityIgnoresInvertColors />
      ) : (
        <View style={styles.iconWrap}>
          <Ionicons name={icon ?? 'document-text-outline'} size={30} color={colors.teal} />
        </View>
      )}
      <AppText variant="subheading" style={styles.title}>{title}</AppText>
      <AppText variant="small" style={styles.message}>{message}</AppText>
      {actionLabel && onAction ? (
        <Button title={actionLabel} onPress={onAction} variant="secondary" size="md" fullWidth={false} style={styles.action} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', paddingVertical: 24, paddingHorizontal: 16, gap: 8 },
  image: { width: 132, height: 100, marginBottom: 4 },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: radii.pill,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  title: { textAlign: 'center' },
  message: { textAlign: 'center', maxWidth: 300 },
  action: { marginTop: 8 },
});
