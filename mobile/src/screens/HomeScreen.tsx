import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CategorySelector } from '../components/CategorySelector';
import { BottomNav } from '../components/BottomNav';
import { Brand } from '../components/Brand';
import { SosButton } from '../components/SosButton';
import { AppText } from '../components/ui/AppText';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Screen } from '../components/ui/Screen';
import { SectionHeader } from '../components/ui/SectionHeader';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { submitIncidentLocallyFirst } from '../services/incidentSync';
import { prepareSosSubmission } from '../services/sosSubmission';
import { createClientGeneratedId, formatDateTime } from '../utils/format';
import { friendlyDataError } from '../utils/errors';
import { IncidentType } from '../types/incidents';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';
import { CommunityAnnouncement, getCommunityAnnouncements, getMyNotifications, IncidentNotificationItem, markNotificationRead } from '../services/incidentApi';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;
const HOLD_MS = 1800;

const QUICK_ACTIONS = [
  { key: 'report', label: 'Report an incident', caption: 'Share what happened', icon: 'add-circle-outline' as const },
  { key: 'reports', label: 'My reports', caption: 'Track and sync', icon: 'document-text-outline' as const },
  { key: 'updates', label: 'Incident updates', caption: 'News on your reports', icon: 'notifications-outline' as const },
  { key: 'announcements', label: 'Announcements', caption: 'Community notices', icon: 'megaphone-outline' as const },
];

export function HomeScreen({ navigation }: Props) {
  const { user, tokens, logout } = useAuth();
  const [category, setCategory] = useState<IncidentType>('other');
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [announcements, setAnnouncements] = useState<CommunityAnnouncement[]>([]);
  const [announcementsLoading, setAnnouncementsLoading] = useState(false);
  const [announcementsError, setAnnouncementsError] = useState('');
  const [notifications, setNotifications] = useState<IncidentNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notificationError, setNotificationError] = useState('');
  const holdStarted = useRef(0);
  const activated = useRef(false);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const updatesOffset = useRef(0);
  const announcementsOffset = useRef(0);

  useEffect(() => {
    if (!holding) return;
    const timer = setInterval(() => {
      const next = Math.min(1, (Date.now() - holdStarted.current) / HOLD_MS);
      setProgress(next);
      if (next >= 1 && !activated.current) {
        activated.current = true;
        setHolding(false);
        setProgress(0);
        void activateSos();
      }
    }, 40);
    return () => clearInterval(timer);
  }, [holding]);

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!tokens) return () => { active = false; };
    setAnnouncementsLoading(true);
    void Promise.allSettled([getCommunityAnnouncements(tokens.accessToken), getMyNotifications(tokens.accessToken)]).then(([alertsResult, notificationsResult]) => {
      if (!active) return;
      if (alertsResult.status === 'fulfilled') { setAnnouncements(alertsResult.value.alerts ?? []); setAnnouncementsError(''); }
      else setAnnouncementsError('Announcements are unavailable right now. Your saved reports remain on this device.');
      if (notificationsResult.status === 'fulfilled') { setNotifications(notificationsResult.value.notifications ?? []); setUnreadCount(notificationsResult.value.unreadCount ?? 0); setNotificationError(''); }
      else setNotificationError('Incident updates are unavailable right now.');
    }).finally(() => { if (active) setAnnouncementsLoading(false); });
    return () => { active = false; };
  }, [tokens]));

  const activateSos = async () => {
    if (busy || !tokens || !user) return;
    setBusy(true);
    const clientGeneratedId = createClientGeneratedId();
    const occurredAt = new Date().toISOString();
    try {
      const prepared = await prepareSosSubmission(category, clientGeneratedId, occurredAt);
      const payload = prepared.payload;
      const locationDetail = prepared.locationUnavailable
        ? 'GPS unavailable; this SOS has no coordinates.'
        : undefined;
      const result = await submitIncidentLocallyFirst('sos', payload, tokens.accessToken, user.id);
      if (result.outcome === 'delivered') {
        navigation.navigate('SubmissionResult', {
          outcome: 'delivered', incidentType: category, reference: result.incident?.reference,
          incidentId: result.incidentId, message: 'SOS received by the server.',
          detail: prepared.locationUnavailable ? 'GPS unavailable; the SOS reached the server without coordinates.' : undefined,
        });
      } else if (result.outcome === 'queued') {
        navigation.navigate('SubmissionResult', {
          outcome: 'queued', incidentType: category, localId: result.localId,
          message: prepared.locationUnavailable
            ? 'SOS saved locally without coordinates; awaiting synchronization.'
            : 'SOS saved locally; awaiting synchronization.',
          detail: locationDetail,
        });
      } else {
        navigation.navigate('SubmissionResult', {
          outcome: 'failed', incidentType: category, localId: result.localId,
          message: `Synchronization failed; report remains saved. ${result.message}`,
          detail: locationDetail,
        });
      }
    } catch (error) {
      navigation.navigate('SubmissionResult', {
        outcome: 'failed', incidentType: category, message: friendlyDataError(error, 'Your SOS could not be prepared. Please try again.'),
      });
    } finally {
      setBusy(false);
    }
  };

  const startHold = () => {
    if (busy || holding) return;
    activated.current = false;
    holdStarted.current = Date.now();
    setProgress(0);
    setHolding(true);
  };
  const cancelHold = () => {
    if (!activated.current) {
      setHolding(false);
      setProgress(0);
    }
  };

  const scrollTo = (offset: React.MutableRefObject<number>) => {
    scrollRef.current?.scrollTo({ y: Math.max(0, offset.current - 12), animated: true });
  };

  const handleQuickAction = (key: string) => {
    if (key === 'report') navigation.navigate('ReportIncident');
    else if (key === 'reports') navigation.navigate('MyReports');
    else if (key === 'updates') scrollTo(updatesOffset);
    else scrollTo(announcementsOffset);
  };

  const refreshAnnouncements = () => {
    if (!tokens) return;
    setAnnouncementsLoading(true);
    void getCommunityAnnouncements(tokens.accessToken)
      .then((result) => { setAnnouncements(result.alerts ?? []); setAnnouncementsError(''); })
      .catch(() => setAnnouncementsError('Announcements are unavailable right now.'))
      .finally(() => setAnnouncementsLoading(false));
  };

  const unread = notifications.filter((item) => !item.readAt);
  const firstName = user?.fullName?.split(' ')[0] ?? 'there';
  const initials = user?.fullName
    ? user.fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? '').join('')
    : 'OJ';

  return (
    <View style={styles.root}>
      <Screen scroll scrollRef={scrollRef} contentContainerStyle={styles.content}>
        <View style={styles.topBar}>
          <Brand size="sm" />
          <View style={styles.topActions}>
            <Pressable
              onPress={() => scrollTo(updatesOffset)}
              accessibilityRole="button"
              accessibilityLabel={unreadCount > 0 ? `${unreadCount} unread incident updates` : 'Incident updates'}
              style={styles.iconButton}
              hitSlop={6}
            >
              <Ionicons name="notifications-outline" size={20} color={colors.text} />
              {unreadCount > 0 ? (
                <View style={styles.badge}>{unreadCount > 9 ? <AppText style={styles.badgeText}>9+</AppText> : <AppText style={styles.badgeText}>{unreadCount}</AppText>}</View>
              ) : null}
            </Pressable>
            <Pressable
              onPress={() => void logout()}
              accessibilityRole="button"
              accessibilityLabel="Log out"
              style={styles.iconButton}
              hitSlop={6}
            >
              <Ionicons name="log-out-outline" size={20} color={colors.text} />
            </Pressable>
            <View style={styles.avatar} accessibilityLabel={`Signed in as ${user?.fullName ?? 'citizen'}`}>
              <AppText variant="caption" color={colors.white} style={styles.avatarText}>{initials}</AppText>
            </View>
          </View>
        </View>

        <View style={styles.greetingBlock}>
          <AppText variant="overline">Citizen dashboard</AppText>
          <AppText variant="display">Hello, {firstName}</AppText>
          <AppText variant="small">Stay aware of your surroundings. Report anything unusual — your location is only captured when you choose.</AppText>
        </View>

        <Card style={styles.sosCard}>
          <View style={styles.sosHeader}>
            <View style={styles.sosTitleRow}>
              <View style={styles.sosDot} />
              <AppText variant="label" color={colors.danger}>Emergency SOS</AppText>
            </View>
            <View style={styles.readyPill}>
              <Ionicons name="radio-outline" size={12} color={colors.teal} />
              <AppText variant="caption" color={colors.teal} style={styles.readyText}>Ready</AppText>
            </View>
          </View>
          <AppText variant="subheading" style={styles.sosInstruction}>
            In immediate danger, hold the button to send an SOS.
          </AppText>
          <SosButton
            holding={holding}
            progress={progress}
            busy={busy}
            onHoldStart={startHold}
            onHoldEnd={cancelHold}
          />
          <View style={styles.sosHintRow}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <AppText variant="caption" style={styles.sosHintText}>
              {holding ? 'Release now to cancel.' : 'Your location is requested when you activate SOS.'}
            </AppText>
          </View>
        </Card>

        <View style={styles.section}>
          <SectionHeader
            title="Emergency category"
            caption="Choose before sending an SOS, or when filing a report."
          />
          <CategorySelector
            value={category}
            onChange={setCategory}
            disabled={busy || holding}
            label=""
          />
        </View>

        <View style={styles.section}>
          <SectionHeader title="Quick actions" caption="Everything you need, one tap away." />
          <View style={styles.quickGrid}>
            {QUICK_ACTIONS.map((action) => (
              <Pressable
                key={action.key}
                onPress={() => handleQuickAction(action.key)}
                accessibilityRole="button"
                accessibilityLabel={`${action.label}. ${action.caption}`}
                style={({ pressed }) => [styles.quickCard, pressed && styles.pressed]}
              >
                <View style={[styles.quickIcon, action.key === 'report' && styles.quickIconReport]}>
                  <Ionicons
                    name={action.icon}
                    size={20}
                    color={action.key === 'report' ? colors.red : colors.teal}
                  />
                </View>
                <AppText variant="label" numberOfLines={2}>{action.label}</AppText>
                <AppText variant="caption" numberOfLines={1}>{action.caption}</AppText>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.section} onLayout={(event) => { updatesOffset.current = event.nativeEvent.layout.y; }}>
          <SectionHeader
            title="Incident updates"
            caption={unreadCount > 0 ? `${unreadCount} unread` : 'Status changes on your reports'}
          />
          <Card>
            {notificationError ? (
              <AppText variant="small" color={colors.danger}>{notificationError}</AppText>
            ) : unread.length === 0 ? (
              <EmptyState
                icon="notifications-off-outline"
                title="Nothing new right now"
                message="Updates about your reports will appear here."
              />
            ) : (
              unread.slice(0, 3).map((item, index) => (
                <Pressable
                  key={item._id}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.reference}: ${item.message}`}
                  onPress={() => {
                    if (!tokens) return;
                    void markNotificationRead(item._id, tokens.accessToken).then(() => {
                      setNotifications((current) => current.map((entry) => entry._id === item._id ? { ...entry, readAt: new Date().toISOString() } : entry));
                      setUnreadCount((count) => Math.max(0, count - 1));
                      navigation.navigate('IncidentDetails', { incidentId: item.incidentId });
                    }).catch(() => setNotificationError('Could not open this incident update. Please try again.'));
                  }}
                  style={[styles.listItem, index > 0 && styles.listDivider]}
                >
                  <View style={styles.listItemHeader}>
                    <View style={styles.listIcon}>
                      <Ionicons name="sync-outline" size={15} color={colors.teal} />
                    </View>
                    <View style={styles.listItemText}>
                      <AppText variant="label" numberOfLines={1}>{item.reference}</AppText>
                      <AppText variant="caption">{formatDateTime(item.createdAt)}</AppText>
                    </View>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </View>
                  <AppText variant="small" numberOfLines={2}>{item.message}</AppText>
                </Pressable>
              ))
            )}
          </Card>
        </View>

        <View style={styles.section} onLayout={(event) => { announcementsOffset.current = event.nativeEvent.layout.y; }}>
          <SectionHeader
            title="Community announcements"
            caption="Official notices for your area"
            actionLabel="Refresh"
            onAction={refreshAnnouncements}
            actionAccessibilityLabel="Refresh community announcements"
          />
          <Card>
            {announcementsLoading ? (
              <AppText variant="small">Loading announcements…</AppText>
            ) : announcementsError ? (
              <AppText variant="small" color={colors.danger}>{announcementsError}</AppText>
            ) : announcements.length === 0 ? (
              <EmptyState
                icon="megaphone-outline"
                title="No announcements yet"
                message="Community notices from administrators will show up here."
              />
            ) : (
              announcements.slice(0, 3).map((item, index) => (
                <View
                  key={item._id ?? item.id ?? `${item.title}-${item.publishedAt}`}
                  style={[styles.listItem, index > 0 && styles.listDivider]}
                >
                  <View style={styles.listItemHeader}>
                    <View style={[styles.listIcon, styles.listIconMint]}>
                      <Ionicons name="megaphone-outline" size={15} color={colors.teal} />
                    </View>
                    <View style={styles.listItemText}>
                      <AppText variant="label">{item.title}</AppText>
                      <AppText variant="caption">{item.targetArea} · {formatDateTime(item.publishedAt)}</AppText>
                    </View>
                  </View>
                  <AppText variant="small">{item.message}</AppText>
                </View>
              ))
            )}
          </Card>
        </View>

        <View style={styles.disclaimer}>
          <Ionicons name="information-circle-outline" size={14} color={colors.textMuted} />
          <AppText variant="caption" style={styles.disclaimerText}>
            An SOS is a report to the Okoa Jamii server. It does not confirm that dispatch or responders have been contacted.
          </AppText>
        </View>
      </Screen>

      <BottomNav
        active="home"
        onHome={() => scrollRef.current?.scrollTo({ y: 0, animated: true })}
        onReports={() => navigation.navigate('MyReports')}
        onReport={() => navigation.navigate('ReportIncident')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.ivory },
  content: { gap: 20, paddingTop: 6, paddingBottom: 28 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.red,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.ivory,
  },
  badgeText: { color: colors.white, fontSize: 10, lineHeight: 12, fontFamily: 'Inter_700Bold' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.white, fontSize: 12, fontFamily: 'Inter_700Bold' },
  greetingBlock: { gap: 5 },
  sosCard: { paddingVertical: 18, gap: 12, borderRadius: radii.xl },
  sosHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sosTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  sosDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.red },
  readyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.mint,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  readyText: { fontFamily: 'Inter_600SemiBold', fontSize: 11 },
  sosInstruction: { textAlign: 'center', lineHeight: 23 },
  sosHintRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  sosHintText: { textAlign: 'center' },
  section: { gap: 10 },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCard: {
    width: '48.5%',
    flexGrow: 1,
    gap: 6,
    padding: 13,
    minHeight: 108,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickIconReport: { backgroundColor: colors.redSoft },
  listItem: { gap: 6, paddingVertical: 4 },
  listDivider: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 },
  listItemHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  listIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.infoSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listIconMint: { backgroundColor: colors.mint },
  listItemText: { flex: 1, gap: 1 },
  disclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, paddingHorizontal: 4, paddingTop: 2 },
  disclaimerText: { flex: 1, lineHeight: 16 },
});
