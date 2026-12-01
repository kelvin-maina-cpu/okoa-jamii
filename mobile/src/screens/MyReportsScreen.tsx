import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Network from 'expo-network';
import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { getMyIncidents } from '../services/incidentApi';
import { countUnownedLegacyIncidents, listIncidents } from '../services/incidentQueue';
import { subscribeToIncidentSync, syncQueuedIncidents } from '../services/incidentSync';
import { IncidentRecord, IncidentListResponse, QueuedIncident } from '../types/incidents';
import { getCategoryIcon, getCategoryLabel } from '../constants/incidents';
import { formatDateTime } from '../utils/format';
import { citizenText, friendlyDataError } from '../utils/errors';
import { StatusBadge, SyncBadge } from '../components/StatusBadge';
import { AppText } from '../components/ui/AppText';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Screen } from '../components/ui/Screen';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { ReportCardSkeleton } from '../components/ui/Skeleton';
import { BottomNav } from '../components/BottomNav';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';

type Props = NativeStackScreenProps<RootStackParamList, 'MyReports'>;

function syncStateOf(item: QueuedIncident): 'delivered' | 'pending' | 'syncing' | 'failed' {
  if (item.syncStatus === 'synced') return 'delivered';
  if (item.syncStatus === 'failed') return 'failed';
  if (item.syncStatus === 'syncing') return 'syncing';
  return 'pending';
}

function locationOf(payload: QueuedIncident['payload']): string {
  return payload.addressOrArea
    ?? (payload.location ? `${payload.location.latitude.toFixed(4)}, ${payload.location.longitude.toFixed(4)}` : 'Location not available');
}

export function MyReportsScreen({ navigation }: Props) {
  const { tokens, user } = useAuth();
  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [queued, setQueued] = useState<QueuedIncident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [queueError, setQueueError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [unownedLegacyCount, setUnownedLegacyCount] = useState(0);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    let active = true;
    void Network.getNetworkStateAsync()
      .then((state) => { if (active) setOnline(state.isConnected !== false && state.isInternetReachable !== false); })
      .catch(() => undefined);
    const subscription = Network.addNetworkStateListener((state) => {
      if (active) setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    });
    return () => { active = false; subscription.remove(); };
  }, []);

  const load = useCallback(async (mode: 'initial' | 'refresh' = 'initial') => {
    if (mode === 'initial') setLoading(true);
    setError(''); setQueueError('');
    try {
      const local = user ? await listIncidents(user.id) : [];
      setQueued(local);
      setUnownedLegacyCount(await countUnownedLegacyIncidents());
    } catch (cause) {
      setQueueError(friendlyDataError(cause, 'Saved reports on this device could not be opened. They have not been deleted.'));
    }
    if (tokens) {
      try {
        const result = await getMyIncidents(tokens.accessToken);
        setIncidents(result.incidents);
        setPage(result.pagination.page);
        setHasMore(result.pagination.hasMore);
      } catch (cause) {
        setError(friendlyDataError(cause, 'We could not load your reports right now. Please try again.'));
      }
    }
    setLoading(false);
  }, [tokens, user]);

  const refresh = async () => {
    setRefreshing(true);
    await load('refresh');
    setRefreshing(false);
  };

  const loadMore = async () => {
    if (!tokens || !hasMore || loading) return;
    setLoading(true);
    try {
      const result: IncidentListResponse = await getMyIncidents(tokens.accessToken, page + 1);
      setIncidents((current) => [...current, ...result.incidents]);
      setPage(result.pagination.page);
      setHasMore(result.pagination.hasMore);
    } catch (cause) {
      setError(friendlyDataError(cause, 'We could not load more reports.'));
    } finally {
      setLoading(false);
    }
  };

  const sync = async () => {
    if (!tokens || !user || syncing) return;
    setSyncing(true);
    try { await syncQueuedIncidents(tokens.accessToken, user.id, { manual: true }); await load('refresh'); }
    finally { setSyncing(false); }
  };

  useFocusEffect(useCallback(() => {
    void load();
    return subscribeToIncidentSync(() => { void load('refresh'); });
  }, [load]));

  const visibleLocal = queued.filter((item) => item.syncStatus !== 'synced' || !incidents.some((server) => server.id === item.serverIncidentId));
  const waitingCount = queued.filter((item) => item.syncStatus !== 'synced').length;
  const failedCount = queued.filter((item) => item.syncStatus === 'failed').length;
  const unresolvedCount = incidents.filter((item) => item.status !== 'resolved').length;
  const hasAnything = visibleLocal.length > 0 || incidents.length > 0;

  return (
    <View style={styles.root}>
      <Screen
        scroll
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={colors.teal} colors={[colors.teal]} />
        }
      >
        <ScreenHeader
          title="My reports"
          subtitle="Everything saved on this device and received by the server."
          onBack={() => navigation.goBack()}
        />

        {!online ? (
          <Alert
            tone="warning"
            title="You're offline"
            message="Reports are saved on this device and will sync automatically when a connection returns."
          />
        ) : null}

        {hasAnything ? (
          <View style={styles.stats}>
            <View style={styles.stat}>
              <AppText variant="heading" color={colors.teal}>{waitingCount}</AppText>
              <AppText variant="caption">On device</AppText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <AppText variant="heading" color={colors.text}>{incidents.length}</AppText>
              <AppText variant="caption">Received</AppText>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.stat}>
              <AppText variant="heading" color={failedCount > 0 ? colors.danger : colors.text}>
                {failedCount > 0 ? failedCount : unresolvedCount}
              </AppText>
              <AppText variant="caption">{failedCount > 0 ? 'Need attention' : 'In progress'}</AppText>
            </View>
          </View>
        ) : null}

        {online && !!error && hasAnything ? <Alert message={error} /> : null}
        {!!queueError && <Alert tone="warning" message={queueError} />}
        {unownedLegacyCount > 0 ? (
          <Alert
            tone="warning"
            title="Older saved reports"
            message={`${unownedLegacyCount} report(s) from an older app version are preserved on this device but have no account association, so they will not sync automatically. Keep this app data and contact your project administrator for recovery.`}
          />
        ) : null}

        {waitingCount > 0 ? (
          <Button
            title={syncing ? 'Syncing…' : `Try syncing ${waitingCount} saved report${waitingCount === 1 ? '' : 's'}`}
            onPress={() => void sync()}
            variant="secondary"
            icon="sync-outline"
            loading={syncing}
            size="md"
          />
        ) : null}

        {loading && !hasAnything ? (
          <View style={styles.list}>
            <ReportCardSkeleton />
            <ReportCardSkeleton />
            <ReportCardSkeleton />
          </View>
        ) : null}

        {visibleLocal.map((item) => {
          const failed = item.syncStatus === 'failed';
          return (
            <Pressable
              key={item.localId}
              onPress={() => navigation.navigate('IncidentDetails', { localId: item.localId })}
              accessibilityRole="button"
              accessibilityLabel={`${getCategoryLabel(item.payload.incidentType)} report, ${failed ? 'sync failed' : 'waiting to sync'}. Saved ${formatDateTime(item.createdAt)}`}
              style={({ pressed }) => [styles.card, pressed && styles.pressed]}
            >
              <View style={styles.cardHeader}>
                <View style={[styles.categoryIcon, failed && styles.categoryIconDanger]}>
                  <Ionicons name={getCategoryIcon(item.payload.incidentType)} size={19} color={failed ? colors.danger : colors.teal} />
                </View>
                <View style={styles.cardTitle}>
                  <AppText variant="subheading" numberOfLines={1}>{getCategoryLabel(item.payload.incidentType)}</AppText>
                  <AppText variant="caption">
                    {item.serverIncidentId ? `Reference ${item.serverIncidentId.slice(-8).toUpperCase()}` : 'Reference pending'}
                  </AppText>
                </View>
                <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
              </View>

              <View style={styles.badgeRow}>
                <SyncBadge state={syncStateOf(item)} />
              </View>

              {failed ? (
                <View style={styles.attentionRow}>
                  <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
                  <AppText variant="small" color={colors.danger} style={styles.attentionText}>
                    {citizenText(item.errorMessage, 'This report needs attention before it can sync. Open it for details.')}
                  </AppText>
                </View>
              ) : null}

              <View style={styles.metaRow}>
                <Ionicons name="location-outline" size={14} color={colors.textMuted} />
                <AppText variant="small" numberOfLines={1} style={styles.metaText}>{locationOf(item.payload)}</AppText>
              </View>
              <View style={styles.metaRow}>
                <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
                <AppText variant="small" style={styles.metaText}>Saved {formatDateTime(item.createdAt)}</AppText>
              </View>
              {item.lastAttemptAt ? (
                <View style={styles.metaRow}>
                  <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                  <AppText variant="small" style={styles.metaText}>
                    Last sync attempt {formatDateTime(item.lastAttemptAt)} · {item.retryCount} attempt{item.retryCount === 1 ? '' : 's'}
                  </AppText>
                </View>
              ) : null}

              {failed ? (
                <Pressable
                  onPress={() => void sync()}
                  accessibilityRole="button"
                  accessibilityLabel="Retry synchronising this report"
                  style={({ pressed }) => [styles.retryButton, pressed && styles.pressed]}
                >
                  <Ionicons name="refresh-outline" size={15} color={colors.teal} />
                  <AppText variant="label" color={colors.teal}>Retry sync</AppText>
                </Pressable>
              ) : null}
            </Pressable>
          );
        })}

        {incidents.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => navigation.navigate('IncidentDetails', { incidentId: item.id })}
            accessibilityRole="button"
            accessibilityLabel={`${getCategoryLabel(item.incidentType)} report ${item.reference}. Submitted ${formatDateTime(item.createdAt)}`}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.categoryIcon}>
                <Ionicons name={getCategoryIcon(item.incidentType)} size={19} color={colors.teal} />
              </View>
              <View style={styles.cardTitle}>
                <AppText variant="subheading" numberOfLines={1}>{getCategoryLabel(item.incidentType)}</AppText>
                <AppText variant="caption">{item.reference}</AppText>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
            </View>

            <View style={styles.badgeRow}>
              <StatusBadge status={item.status} />
              <SyncBadge state="delivered" />
            </View>

            <View style={styles.metaRow}>
              <Ionicons name="location-outline" size={14} color={colors.textMuted} />
              <AppText variant="small" numberOfLines={1} style={styles.metaText}>
                {item.addressOrArea ?? (item.location ? `${item.location.latitude.toFixed(4)}, ${item.location.longitude.toFixed(4)}` : 'Location unavailable')}
              </AppText>
            </View>
            <View style={styles.metaRow}>
              <Ionicons name="calendar-outline" size={14} color={colors.textMuted} />
              <AppText variant="small" style={styles.metaText}>Submitted {formatDateTime(item.createdAt)}</AppText>
            </View>
          </Pressable>
        ))}

        {hasMore ? (
          <Button title="Load more reports" onPress={() => void loadMore()} variant="ghost" icon="chevron-down-outline" size="md" />
        ) : null}

        {!loading && !error && !hasAnything ? (
          <Card style={styles.emptyCard}>
            <EmptyState
              image={require('../../assets/empty-reports.png')}
              title="No reports yet"
              message="When you report an incident, it will appear here with its sync and review status."
              actionLabel="Report an incident"
              onAction={() => navigation.navigate('ReportIncident')}
            />
          </Card>
        ) : null}

        {!loading && !!error && !hasAnything ? (
          <Card style={styles.emptyCard}>
            <EmptyState
              icon="cloud-offline-outline"
              title="Couldn't load your reports"
              message={`${error} Any reports saved on this device are still safe.`}
              actionLabel="Try again"
              onAction={() => void refresh()}
            />
          </Card>
        ) : null}

        <AppText variant="caption" style={styles.footnote}>
          A submitted report means the server received it. It does not confirm that responders have been dispatched.
        </AppText>
      </Screen>

      <BottomNav
        active="reports"
        onHome={() => navigation.navigate('Home')}
        onReports={() => void refresh()}
        onReport={() => navigation.navigate('ReportIncident')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  content: { gap: 12, paddingBottom: 28 },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingVertical: 12,
  },
  stat: { flex: 1, alignItems: 'center', gap: 1 },
  statDivider: { width: 1, height: 28, backgroundColor: colors.border },
  list: { gap: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 9,
  },
  pressed: { opacity: 0.85 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  categoryIcon: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  categoryIconDanger: { backgroundColor: colors.redSoft },
  cardTitle: { flex: 1, gap: 1 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { flex: 1 },
  attentionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
  attentionText: { flex: 1, lineHeight: 18 },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: radii.sm,
    backgroundColor: colors.mint,
    marginTop: 2,
  },
  emptyCard: { marginTop: 8 },
  footnote: { textAlign: 'center', lineHeight: 16, paddingHorizontal: 8, marginTop: 4 },
});
