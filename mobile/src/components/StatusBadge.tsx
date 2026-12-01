import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { getStatusLabel } from '../constants/incidents';
import { colors } from '../theme/colors';
import { IncidentPriority, IncidentStatus } from '../types/incidents';
import { AppText } from './ui/AppText';
import { radii } from '../theme/layout';

type Palette = { background: string; text: string; dot: string; icon: keyof typeof Ionicons.glyphMap };

const STATUS_STYLES: Record<IncidentStatus, Palette> = {
  pending: { background: colors.amberSoft, text: colors.amberText, dot: colors.amber, icon: 'time-outline' },
  acknowledged: { background: colors.infoSoft, text: colors.info, dot: colors.info, icon: 'checkmark-circle-outline' },
  assigned: { background: colors.mint, text: colors.tealStrong, dot: colors.teal, icon: 'person-add-outline' },
  escalated: { background: colors.dangerSoft, text: colors.danger, dot: colors.red, icon: 'alert-circle-outline' },
  resolved: { background: colors.successSoft, text: colors.success, dot: colors.success, icon: 'shield-checkmark-outline' },
};

export function StatusBadge({ status }: { status: IncidentStatus }) {
  const palette = STATUS_STYLES[status] ?? STATUS_STYLES.pending;
  return (
    <View
      style={[styles.badge, { backgroundColor: palette.background }]}
      accessibilityLabel={`Status: ${getStatusLabel(status)}`}
    >
      <Ionicons name={palette.icon} size={12} color={palette.text} />
      <AppText variant="caption" color={palette.text} style={styles.badgeText}>{getStatusLabel(status)}</AppText>
    </View>
  );
}

export function PriorityBadge({ priority }: { priority: IncidentPriority }) {
  if (priority !== 'critical' && priority !== 'high') return null;
  return (
    <View style={[styles.badge, { backgroundColor: colors.dangerSoft }]} accessibilityLabel={`Priority: ${priority}`}>
      <Ionicons name="warning-outline" size={12} color={colors.danger} />
      <AppText variant="caption" color={colors.danger} style={styles.badgeText}>
        {priority === 'critical' ? 'Critical' : 'High priority'}
      </AppText>
    </View>
  );
}

export type SyncState = 'delivered' | 'pending' | 'syncing' | 'failed';

const SYNC_STYLES: Record<SyncState, { label: string } & Palette> = {
  delivered: { label: 'Received by server', background: colors.successSoft, text: colors.success, dot: colors.success, icon: 'cloud-done-outline' },
  pending: { label: 'Saved on device · waiting to sync', background: colors.amberSoft, text: colors.amberText, dot: colors.amber, icon: 'cloud-upload-outline' },
  syncing: { label: 'Syncing with server…', background: colors.infoSoft, text: colors.info, dot: colors.info, icon: 'sync-outline' },
  failed: { label: 'Saved on device · sync failed', background: colors.dangerSoft, text: colors.danger, dot: colors.red, icon: 'cloud-offline-outline' },
};

export function SyncBadge({ state }: { state: SyncState }) {
  const palette = SYNC_STYLES[state];
  return (
    <View style={[styles.badge, { backgroundColor: palette.background }]} accessibilityLabel={palette.label}>
      <Ionicons name={palette.icon} size={12} color={palette.text} />
      <AppText variant="caption" color={palette.text} style={styles.badgeText}>{palette.label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radii.pill,
    paddingVertical: 5,
    paddingHorizontal: 9,
    alignSelf: 'flex-start',
  },
  badgeText: { fontSize: 11.5, fontFamily: 'Inter_600SemiBold', lineHeight: 15 },
});
