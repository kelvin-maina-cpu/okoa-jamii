import React from 'react';
import { StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { getCategoryIcon, getCategoryLabel } from '../constants/incidents';
import { AppText } from '../components/ui/AppText';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Screen } from '../components/ui/Screen';
import { colors } from '../theme/colors';
import { radii, shadows } from '../theme/layout';

type Props = NativeStackScreenProps<RootStackParamList, 'SubmissionResult'>;

export function SubmissionResultScreen({ route, navigation }: Props) {
  const { outcome, message, reference, incidentId, localId, incidentType, detail } = route.params;
  const delivered = outcome === 'delivered';
  const queued = outcome === 'queued';

  const tone = delivered
    ? { background: colors.successSoft, color: colors.success, icon: 'checkmark-circle' as const, label: 'Delivered' }
    : queued
      ? { background: colors.amberSoft, color: colors.amberText, icon: 'cloud-upload' as const, label: 'Waiting to sync' }
      : { background: colors.redSoft, color: colors.danger, icon: 'alert-circle' as const, label: 'Needs attention' };

  const title = delivered ? 'Report received' : queued ? 'Saved on this device' : localId ? 'Not received by server' : 'Report not submitted';

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <View style={[styles.symbol, { backgroundColor: tone.background }, shadows.card]}>
          <Ionicons name={tone.icon} size={48} color={tone.color} />
        </View>
        <View style={[styles.chip, { backgroundColor: tone.background }]}>
          <AppText variant="caption" color={tone.color} style={styles.chipText}>{tone.label}</AppText>
        </View>
        <AppText variant="title" accessibilityRole="header" style={styles.center}>{title}</AppText>
        <AppText variant="body" style={styles.center}>{message}</AppText>
      </View>

      <Card style={styles.summary}>
        <View style={styles.summaryRow}>
          <View style={styles.summaryIcon}>
            <Ionicons name={getCategoryIcon(incidentType)} size={18} color={colors.teal} />
          </View>
          <View style={styles.summaryText}>
            <AppText variant="caption">Incident category</AppText>
            <AppText variant="bodyStrong">{getCategoryLabel(incidentType)}</AppText>
          </View>
        </View>
        {reference ? (
          <View style={styles.referenceRow}>
            <AppText variant="caption">Reference</AppText>
            <AppText variant="label" color={colors.teal}>{reference}</AppText>
          </View>
        ) : null}
      </Card>

      {queued ? (
        <Alert
          tone="warning"
          title="Not yet received by the server"
          message="Keep the app on this device and try again when you are connected. You can retry from My reports."
        />
      ) : null}
      {detail ? <Alert tone={delivered ? 'info' : 'warning'} message={detail} /> : null}
      {!delivered && !queued && localId ? (
        <Alert
          tone="danger"
          title="A copy is safe on this device"
          message="Review the error in My reports and retry when appropriate. Nothing has been lost."
        />
      ) : null}

      <View style={styles.actions}>
        <Button
          title={incidentId || localId ? 'View report details' : 'Return to home'}
          onPress={() => incidentId
            ? navigation.replace('IncidentDetails', { incidentId })
            : localId
              ? navigation.replace('IncidentDetails', { localId })
              : navigation.replace('Home')}
          icon="document-text-outline"
        />
        <Button title="Go to my reports" onPress={() => navigation.navigate('MyReports')} variant="ghost" icon="list-outline" />
      </View>

      <AppText variant="caption" style={styles.footnote}>
        A report received by the server does not confirm that responders have been dispatched.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', gap: 14, paddingVertical: 24 },
  hero: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  symbol: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  chip: { borderRadius: radii.pill, paddingVertical: 4, paddingHorizontal: 11 },
  chipText: { fontFamily: 'Inter_700Bold', letterSpacing: 0.2 },
  center: { textAlign: 'center' },
  summary: { gap: 12, padding: 16 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryText: { flex: 1, gap: 1 },
  referenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  actions: { gap: 8, marginTop: 2 },
  footnote: { textAlign: 'center', lineHeight: 16, paddingHorizontal: 10 },
});
