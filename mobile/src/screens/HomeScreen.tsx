import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CategorySelector } from '../components/CategorySelector';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { submitIncidentLocallyFirst } from '../services/incidentSync';
import { prepareSosSubmission } from '../services/sosSubmission';
import { createClientGeneratedId } from '../utils/format';
import { IncidentType } from '../types/incidents';
import { colors } from '../theme/colors';
import { CommunityAnnouncement, getCommunityAnnouncements, getMyNotifications, IncidentNotificationItem, markNotificationRead } from '../services/incidentApi';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;
const HOLD_MS = 1800;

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
        outcome: 'failed', incidentType: category, message: error instanceof Error ? error.message : 'SOS could not be prepared.',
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

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topline}>
        <View><Text style={styles.eyebrow}>OKOA JAMII</Text><Text style={styles.greeting}>Hello, {user?.fullName?.split(' ')[0] ?? 'there'}</Text></View>
        <Pressable accessibilityRole="button" onPress={() => void logout()}><Text style={styles.logout}>Log out</Text></Pressable>
      </View>
      <Text style={styles.instruction}>If you are in immediate danger, hold the button to send an SOS.</Text>
      <View style={styles.sosWrap}>
        <Pressable accessibilityRole="button" accessibilityLabel={holding ? 'SOS activation progress. Release to cancel.' : 'Hold to activate emergency SOS'} accessibilityHint="Hold for two seconds to prepare and submit an SOS" accessibilityState={{ disabled: busy }} onPressIn={startHold} onPressOut={cancelHold} disabled={busy} style={[styles.sos, busy && styles.sosBusy]}>
          {busy ? <ActivityIndicator color="#fff" size="large" /> : <><Text style={styles.sosTitle}>{holding ? `${Math.ceil((1-progress)*1.8)}…` : 'SOS'}</Text><Text style={styles.sosSubtitle}>{holding ? 'Keep holding' : 'HOLD FOR HELP'}</Text></>}
        </Pressable>
        {holding && <View style={styles.track}><View style={[styles.fill, { width: `${progress*100}%` }]} /></View>}
      </View>
      <Text style={styles.hint}>{holding ? 'Release now to cancel.' : 'Your location is requested when you activate SOS.'}</Text>
      <CategorySelector value={category} onChange={setCategory} disabled={busy || holding} label="Emergency category" />
      <Pressable style={styles.primaryButton} onPress={() => navigation.navigate('ReportIncident')}><Text style={styles.primaryText}>Report an incident</Text></Pressable>
      <Pressable style={styles.secondaryButton} onPress={() => navigation.navigate('MyReports')}><Text style={styles.secondaryText}>My reports</Text></Pressable>
      <View accessibilityLabel="Incident updates" style={styles.announcementSection}>
        <Text style={styles.announcementTitle}>Incident updates {unreadCount > 0 ? `(${unreadCount} unread)` : ''}</Text>
        {!!notificationError && <Text accessibilityRole="alert" style={styles.announcementError}>{notificationError}</Text>}
        {!notificationError && !notifications.some((item) => !item.readAt) && <Text style={styles.announcementMeta}>No unread incident updates.</Text>}
        {notifications.filter((item) => !item.readAt).slice(0, 3).map((item) => <Pressable key={item._id} accessibilityRole="button" accessibilityLabel={`${item.reference}: ${item.message}`} style={styles.announcementCard} onPress={() => {
          if (!tokens) return;
          void markNotificationRead(item._id, tokens.accessToken).then(() => { setNotifications((current) => current.map((entry) => entry._id === item._id ? { ...entry, readAt: new Date().toISOString() } : entry)); setUnreadCount((count) => Math.max(0, count - 1)); navigation.navigate('IncidentDetails', { incidentId: item.incidentId }); }).catch(() => setNotificationError('Could not open this incident update. Please try again.'));
        }}><Text style={styles.announcementCardTitle}>{item.reference} · {item.eventType}</Text><Text style={styles.announcementBody}>{item.message}</Text><Text style={styles.announcementMeta}>{new Date(item.createdAt).toLocaleString()}</Text></Pressable>)}
      </View>
      <View accessibilityLabel="Community announcements" style={styles.announcementSection}>
        <View style={styles.announcementHeading}><Text style={styles.announcementTitle}>Community announcements</Text><Pressable accessibilityRole="button" onPress={() => { if (!tokens) return; setAnnouncementsLoading(true); void getCommunityAnnouncements(tokens.accessToken).then((result) => { setAnnouncements(result.alerts ?? []); setAnnouncementsError(''); }).catch(() => setAnnouncementsError('Announcements are unavailable right now.')).finally(() => setAnnouncementsLoading(false)); }}><Text style={styles.announcementRefresh}>Refresh</Text></Pressable></View>
        {announcementsLoading && <Text style={styles.announcementMeta}>Loading announcements…</Text>}
        {!!announcementsError && <Text accessibilityRole="alert" style={styles.announcementError}>{announcementsError}</Text>}
        {!announcementsLoading && !announcementsError && announcements.length === 0 && <Text style={styles.announcementMeta}>No current announcements.</Text>}
        {announcements.slice(0, 3).map((item) => <View key={item._id ?? item.id ?? `${item.title}-${item.publishedAt}`} style={styles.announcementCard}><Text style={styles.announcementCardTitle}>{item.title}</Text><Text style={styles.announcementMeta}>{item.targetArea} · {new Date(item.publishedAt).toLocaleString()}</Text><Text style={styles.announcementBody}>{item.message}</Text></View>)}
      </View>
      <Text style={styles.disclaimer}>An SOS is a report to the Okoa Jamii server. It does not confirm that dispatch or responders have been contacted.</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: colors.background, padding: 22, paddingTop: 48, gap: 16 },
  topline: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.primary, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  greeting: { color: colors.text, fontSize: 25, fontWeight: '800', marginTop: 4 },
  logout: { color: colors.primary, fontWeight: '700', padding: 8 },
  instruction: { color: colors.text, fontSize: 17, fontWeight: '600', textAlign: 'center', marginTop: 4 },
  sosWrap: { alignItems: 'center', justifyContent: 'center', marginVertical: 6, gap: 12 },
  sos: { width: 208, height: 208, borderRadius: 104, backgroundColor: '#B42318', alignItems: 'center', justifyContent: 'center', borderWidth: 9, borderColor: '#F7C7C2', elevation: 5 },
  sosBusy: { opacity: 0.82 },
  sosTitle: { color: '#fff', fontSize: 52, fontWeight: '900', letterSpacing: 2 },
  sosSubtitle: { color: '#fff', fontWeight: '800', fontSize: 13, letterSpacing: 1 },
  track: { height: 8, width: 208, backgroundColor: '#E8C5C1', borderRadius: 6, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: '#B42318' },
  hint: { textAlign: 'center', color: colors.mutedText, fontSize: 13 },
  primaryButton: { backgroundColor: colors.primary, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 3 },
  primaryText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  secondaryButton: { backgroundColor: colors.card, padding: 15, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  secondaryText: { color: colors.primaryStrong, fontSize: 16, fontWeight: '700' },
  disclaimer: { color: colors.mutedText, fontSize: 12, lineHeight: 17, textAlign: 'center', marginBottom: 8 },
  announcementSection: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 10 },
  announcementHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  announcementTitle: { color: colors.text, fontSize: 17, fontWeight: '800' },
  announcementRefresh: { color: colors.primary, fontWeight: '700', padding: 4 },
  announcementCard: { borderTopWidth: 1, borderColor: colors.border, paddingTop: 10, gap: 4 },
  announcementCardTitle: { color: colors.text, fontWeight: '800' },
  announcementMeta: { color: colors.mutedText, fontSize: 12 },
  announcementBody: { color: colors.text, fontSize: 14, lineHeight: 19 },
  announcementError: { color: colors.danger, fontSize: 13 },
});
