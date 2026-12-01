import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CategorySelector } from '../components/CategorySelector';
import { AppText } from '../components/ui/AppText';
import { Alert as InlineAlert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Screen } from '../components/ui/Screen';
import { ScreenHeader } from '../components/ui/ScreenHeader';
import { TextField } from '../components/ui/TextField';
import { RootStackParamList } from '../navigation/types';
import { useAuth } from '../context/AuthContext';
import { captureCurrentLocation, LOCATION_PERMISSION_RECOVERY } from '../services/locationService';
import { submitIncidentLocallyFirst } from '../services/incidentSync';
import { pickAudioEvidence, pickPhotoEvidence, EVIDENCE_NOT_UPLOADED_NOTICE } from '../services/evidenceService';
import { createClientGeneratedId } from '../utils/format';
import { friendlyDataError } from '../utils/errors';
import { IncidentEvidence, IncidentType } from '../types/incidents';
import { colors } from '../theme/colors';
import { radii } from '../theme/layout';

type Props = NativeStackScreenProps<RootStackParamList, 'ReportIncident'>;

function SectionLabel({ title, caption, step }: { title: string; caption?: string; step: number }) {
  return (
    <View style={styles.sectionLabel}>
      <View style={styles.stepBadge}><AppText style={styles.stepText} color={colors.teal}>{step}</AppText></View>
      <View style={styles.sectionLabelText}>
        <AppText variant="heading">{title}</AppText>
        {caption ? <AppText variant="small">{caption}</AppText> : null}
      </View>
    </View>
  );
}

export function ReportIncidentScreen({ navigation }: Props) {
  const { tokens, user } = useAuth();
  const [category, setCategory] = useState<IncidentType>('other');
  const [description, setDescription] = useState('');
  const [area, setArea] = useState('');
  const [location, setLocation] = useState<{ latitude: number; longitude: number } | undefined>();
  const [locationMessage, setLocationMessage] = useState('Add GPS, or describe the area below.');
  const [locating, setLocating] = useState(false);
  const [evidence, setEvidence] = useState<IncidentEvidence[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [areaError, setAreaError] = useState<string | null>(null);

  const addLocation = async () => {
    if (locating) return;
    setLocating(true);
    setLocationMessage('Getting your GPS location…');
    try {
      const result = await captureCurrentLocation();
      if (result.ok && result.location) {
        setLocation({ latitude: result.location.latitude, longitude: result.location.longitude });
        setLocationMessage(result.message);
        setAreaError(null);
      } else {
        setLocation(undefined);
        setLocationMessage(`${result.message} ${result.reason === 'permission-denied' ? LOCATION_PERMISSION_RECOVERY : ''}`.trim());
      }
    } finally {
      setLocating(false);
    }
  };

  const addEvidence = async (kind: 'photo' | 'audio') => {
    const result = kind === 'photo' ? await pickPhotoEvidence() : await pickAudioEvidence();
    if (result.ok) setEvidence((current) => [...current, result.evidence]);
    else if (result.message) Alert.alert('Attachment unavailable', result.message);
  };

  const submit = async () => {
    setError('');
    setDescriptionError(null);
    setAreaError(null);
    if (description.trim().length < 5) {
      setDescriptionError('Describe what happened in at least 5 characters.');
      return;
    }
    if (!location && area.trim().length < 3) {
      setAreaError('Add a GPS location or describe the area (at least 3 characters).');
      return;
    }
    if (!tokens || !user) { setError('Your session is unavailable. Sign in again to submit this report.'); return; }
    setBusy(true);
    const payload = { incidentType: category, description: description.trim(), location, addressOrArea: area.trim() || undefined, occurredAt: new Date().toISOString(), clientGeneratedId: createClientGeneratedId(), evidence };
    try {
      const result = await submitIncidentLocallyFirst('incident', payload, tokens.accessToken, user.id);
      if (result.outcome === 'delivered') navigation.replace('SubmissionResult', { outcome: 'delivered', incidentType: category, incidentId: result.incidentId, reference: result.incident?.reference, message: 'Report received by the server.' });
      else navigation.replace('SubmissionResult', { outcome: result.outcome, incidentType: category, localId: result.localId, message: result.message });
    } catch (cause) {
      setError(friendlyDataError(cause, 'Report could not be saved on this device. Please try again.'));
    } finally { setBusy(false); }
  };

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      footer={
        <View style={styles.footer}>
          {!!error && <InlineAlert message={error} />}
          <Button title="Submit report" onPress={() => void submit()} loading={busy} icon="send-outline" />
          <AppText variant="caption" style={styles.footerHint}>
            Reports are saved on this device first, then sent when a connection is available.
          </AppText>
        </View>
      }
    >
      <ScreenHeader
        title="Report an incident"
        subtitle="Share what happened. It will be linked to your signed-in account."
        onBack={() => navigation.goBack()}
      />

      <Card style={styles.section}>
        <SectionLabel step={1} title="Incident category" caption="Select the closest match." />
        <CategorySelector value={category} onChange={setCategory} disabled={busy} label="" />
      </Card>

      <Card style={styles.section}>
        <SectionLabel step={2} title="What happened?" caption="Facts help responders understand the risk." />
        <TextField
          label="Description"
          required
          placeholder="Describe what you saw, when it happened and any immediate danger."
          value={description}
          onChangeText={(value) => { setDescription(value); if (descriptionError) setDescriptionError(null); }}
          multiline
          maxLength={5000}
          error={descriptionError}
          helper="Include direction of travel, people involved and whether anyone is hurt."
          editable={!busy}
        />
      </Card>

      <Card style={styles.section}>
        <View style={styles.locationHeader}>
          <SectionLabel step={3} title="Location" caption="GPS improves accuracy, but is optional." />
          <Pressable
            onPress={() => void addLocation()}
            disabled={locating}
            accessibilityRole="button"
            accessibilityLabel="Use GPS to capture this location"
            style={({ pressed }) => [styles.gpsButton, pressed && styles.pressed, locating && styles.disabled]}
          >
            {locating ? <ActivityIndicator size="small" color={colors.teal} /> : <Ionicons name="navigate-outline" size={15} color={colors.teal} />}
            <AppText variant="label" color={colors.teal}>{location ? 'Update' : 'Use GPS'}</AppText>
          </Pressable>
        </View>

        <View style={[styles.locationStatus, location ? styles.locationStatusOk : styles.locationStatusIdle]}>
          <Ionicons
            name={location ? 'checkmark-circle' : 'location-outline'}
            size={18}
            color={location ? colors.success : colors.textMuted}
          />
          <View style={styles.locationStatusText}>
            <AppText variant="label" color={location ? colors.success : colors.text}>
              {location ? 'GPS location captured' : 'No GPS location yet'}
            </AppText>
            <AppText variant="caption">
              {location ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)} · ${locationMessage}` : locationMessage}
            </AppText>
          </View>
        </View>

        <TextField
          label="Nearest landmark or area"
          optional
          placeholder="e.g. Near Kibera Drive stage, behind the market"
          value={area}
          onChangeText={(value) => { setArea(value); if (areaError) setAreaError(null); }}
          maxLength={500}
          error={areaError}
          helper="Used when GPS is unavailable or to add helpful detail."
          editable={!busy}
          icon="map-outline"
        />
      </Card>

      <Card style={styles.section}>
        <SectionLabel step={4} title="Optional evidence" caption="Photos and audio stay on this device." />
        <View style={styles.evidenceRow}>
          <Pressable
            onPress={() => void addEvidence('photo')}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Add a photo"
            style={({ pressed }) => [styles.evidenceTile, pressed && styles.pressed]}
          >
            <View style={styles.evidenceIcon}><Ionicons name="image-outline" size={20} color={colors.teal} /></View>
            <AppText variant="label">Add photo</AppText>
            <AppText variant="caption">JPG, PNG or HEIC</AppText>
          </Pressable>
          <Pressable
            onPress={() => void addEvidence('audio')}
            disabled={busy}
            accessibilityRole="button"
            accessibilityLabel="Choose an audio recording"
            style={({ pressed }) => [styles.evidenceTile, pressed && styles.pressed]}
          >
            <View style={styles.evidenceIcon}><Ionicons name="mic-outline" size={20} color={colors.teal} /></View>
            <AppText variant="label">Add audio</AppText>
            <AppText variant="caption">MP3, M4A or WAV</AppText>
          </Pressable>
        </View>

        {evidence.map((item, index) => (
          <View key={`${item.uri}-${index}`} style={styles.evidenceItem}>
            <Ionicons name={item.kind === 'photo' ? 'image' : 'musical-notes'} size={16} color={colors.teal} />
            <View style={styles.evidenceItemText}>
              <AppText variant="small" numberOfLines={1}>{item.name ?? item.kind}</AppText>
              <AppText variant="caption">Saved locally · not uploaded</AppText>
            </View>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
          </View>
        ))}

        <InlineAlert tone="warning" message={EVIDENCE_NOT_UPLOADED_NOTICE} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingBottom: 24 },
  section: { gap: 13, padding: 16 },
  sectionLabel: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, flex: 1 },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepText: { fontSize: 12, fontFamily: 'Inter_700Bold' },
  sectionLabelText: { flex: 1, gap: 2 },
  locationHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  gpsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 11,
    borderRadius: radii.pill,
    backgroundColor: colors.mint,
    marginTop: -2,
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.6 },
  locationStatus: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: radii.md,
    padding: 11,
  },
  locationStatusOk: { backgroundColor: colors.successSoft },
  locationStatusIdle: { backgroundColor: colors.surfaceMuted },
  locationStatusText: { flex: 1, gap: 2 },
  evidenceRow: { flexDirection: 'row', gap: 10 },
  evidenceTile: {
    flex: 1,
    gap: 3,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    backgroundColor: colors.ivory,
  },
  evidenceIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  evidenceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.mint,
  },
  evidenceItemText: { flex: 1, gap: 1 },
  footer: { gap: 9 },
  footerHint: { textAlign: 'center', lineHeight: 16 },
});
