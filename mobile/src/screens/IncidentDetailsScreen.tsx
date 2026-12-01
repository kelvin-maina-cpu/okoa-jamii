import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { getIncident as getServerIncident } from '../services/incidentApi';
import { getIncident as getLocalIncident } from '../services/incidentQueue';
import { IncidentRecord, QueuedIncident } from '../types/incidents';
import { getCategoryIcon, getCategoryLabel } from '../constants/incidents';
import { formatDateTime } from '../utils/format';
import { citizenText, friendlyDataError } from '../utils/errors';
import { StatusBadge, SyncBadge } from '../components/StatusBadge';
import { AppText } from '../components/ui/AppText';
import { Alert } from '../components/ui/Alert';
import { Card } from '../components/ui/Card';
import { Screen } from '../components/ui/Screen';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';

type Props = NativeStackScreenProps<RootStackParamList, 'IncidentDetails'>;

function DetailRow({ icon, label, value }: { icon: keyof typeof Ionicons.glyphMap; label: string; value: string }) {
  return (
    <View style={styles.detailRow}>
      <View style={styles.detailIcon}><Ionicons name={icon} size={16} color={colors.teal} /></View>
      <View style={styles.detailText}>
        <AppText variant="caption">{label}</AppText>
        <AppText variant="body">{value}</AppText>
      </View>
    </View>
  );
}

export function IncidentDetailsScreen({ route, navigation }: Props) {
  const { tokens } = useAuth();
  const [incident, setIncident] = useState<IncidentRecord | null>(null);
  const [local, setLocal] = useState<QueuedIncident | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (route.params.localId) {
          const item = await getLocalIncident(route.params.localId);
          if (active) setLocal(item);
          if (item?.serverIncidentId && tokens) {
            const result = await getServerIncident(item.serverIncidentId, tokens.accessToken);
            if (active) setIncident(result.incident);
          }
        } else if (route.params.incidentId && tokens) {
          const result = await getServerIncident(route.params.incidentId, tokens.accessToken);
          if (active) setIncident(result.incident);
        }
      } catch (cause) {
        if (active) setError(friendlyDataError(cause, 'We could not load the latest details for this report.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [route.params.incidentId, route.params.localId, tokens]);

  const type = incident?.incidentType ?? local?.payload.incidentType;
  const category = type ? getCategoryLabel(type) : 'Report';
  const location = incident?.addressOrArea ?? local?.payload.addressOrArea ?? (incident?.location ? `${incident.location.latitude}, ${incident.location.longitude}` : local?.payload.location ? `${local.payload.location.latitude}, ${local.payload.location.longitude}` : 'Not recorded');
  const syncState = local
    ? local.syncStatus === 'synced' ? 'delivered' : local.syncStatus === 'failed' ? 'failed' : local.syncStatus === 'syncing' ? 'syncing' : 'pending'
    : null;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Report details" subtitle={category} onBack={() => navigation.goBack()} />

      {loading ? (
        <View style={styles.loading}><ActivityIndicator color={colors.teal} /></View>
      ) : null}
      {!!error && <Alert message={error} />}

      {(incident || local) ? (
        <Card style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.heroIcon}>
              <Ionicons name={getCategoryIcon(type ?? 'other')} size={23} color={colors.teal} />
            </View>
            <View style={styles.heroTitle}>
              <AppText variant="heading" numberOfLines={2}>{category}</AppText>
              <AppText variant="caption">
                {incident ? incident.reference : local?.serverIncidentId ? `Reference ${local.serverIncidentId.slice(-8).toUpperCase()}` : 'Reference pending'}
              </AppText>
            </View>
          </View>

          <View style={styles.badgeRow}>
            {incident ? <StatusBadge status={incident.status} /> : null}
            {syncState ? <SyncBadge state={syncState} /> : <SyncBadge state="delivered" />}
          </View>

          {local && local.syncStatus !== 'synced' ? (
            <Alert
              tone="warning"
              message="This report is stored on this device. It has not been received by the server yet."
            />
          ) : null}
        </Card>
      ) : null}

      {type ? (
        <>
          <Card style={styles.section}>
            <AppText variant="label">Description</AppText>
            <AppText variant="body">{incident?.description ?? local?.payload.description}</AppText>
          </Card>

          <Card style={styles.section}>
            <AppText variant="label">Where and when</AppText>
            <DetailRow icon="location-outline" label="Location" value={location} />
            <DetailRow
              icon="time-outline"
              label="Reported time"
              value={formatDateTime(incident?.occurredAt ?? local?.payload.occurredAt)}
            />
            {incident ? (
              <DetailRow
                icon="cloud-done-outline"
                label="Server received"
                value={formatDateTime(incident.createdAt)}
              />
            ) : null}
          </Card>
        </>
      ) : null}

      {incident?.statusHistory.length ? (
        <Card style={styles.section}>
          <AppText variant="label">Status history</AppText>
          {incident.statusHistory.map((entry, index) => (
            <View key={`${entry.status}-${entry.at}-${index}`} style={styles.historyRow}>
              <View style={styles.timeline}>
                <View style={[styles.timelineDot, index === 0 && styles.timelineDotActive]} />
                {index < incident.statusHistory.length - 1 ? <View style={styles.timelineLine} /> : null}
              </View>
              <View style={styles.historyContent}>
                <StatusBadge status={entry.status} />
                <AppText variant="caption">{formatDateTime(entry.at)}</AppText>
                {entry.note ? <AppText variant="small">{entry.note}</AppText> : null}
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      {local?.errorMessage ? (
        <Alert
          tone={local.syncStatus === 'failed' ? 'danger' : 'warning'}
          title={local.syncStatus === 'failed' ? 'Needs attention' : 'Sync update'}
          message={citizenText(local.errorMessage, 'This report is waiting to sync. It will retry automatically when a connection is available.')}
        />
      ) : null}

      {local?.payload.evidence?.length ? (
        <Card style={styles.section}>
          <AppText variant="label">Evidence on this device</AppText>
          {local.payload.evidence.map((item, index) => (
            <View key={`${item.uri}-${index}`} style={styles.evidenceRow}>
              <Ionicons name={item.kind === 'photo' ? 'image-outline' : 'musical-notes-outline'} size={17} color={colors.teal} />
              <View style={styles.evidenceText}>
                <AppText variant="small" numberOfLines={1}>{item.name ?? item.kind}</AppText>
                <AppText variant="caption">Not uploaded to server</AppText>
              </View>
            </View>
          ))}
        </Card>
      ) : null}

      <AppText variant="caption" style={styles.footnote}>
        Status reflects records held by the Okoa Jamii server. It does not confirm that responders have reached the scene.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingBottom: 28 },
  loading: { paddingVertical: 24 },
  hero: { gap: 12, padding: 16 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIcon: {
    width: 46,
    height: 46,
    borderRadius: radii.md,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: { flex: 1, gap: 2 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  section: { gap: 10, padding: 16 },
  detailRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  detailIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailText: { flex: 1, gap: 1 },
  historyRow: { flexDirection: 'row', gap: 10 },
  timeline: { width: 12, alignItems: 'center', paddingTop: 4 },
  timelineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.borderStrong },
  timelineDotActive: { backgroundColor: colors.teal },
  timelineLine: { flex: 1, width: 1.5, backgroundColor: colors.border, marginTop: 3 },
  historyContent: { flex: 1, gap: 4, paddingBottom: 12 },
  evidenceRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, paddingVertical: 4 },
  evidenceText: { flex: 1, gap: 1 },
  footnote: { textAlign: 'center', lineHeight: 16, paddingHorizontal: 8, marginTop: 2 },
});
