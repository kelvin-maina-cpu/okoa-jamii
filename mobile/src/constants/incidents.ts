import Ionicons from '@expo/vector-icons/Ionicons';
import { IncidentPriority, IncidentStatus, IncidentType } from '../types/incidents';

interface CategoryConfig {
  value: IncidentType;
  label: string;
  shortLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
  hint: string;
}

export const INCIDENT_CATEGORIES: CategoryConfig[] = [
  { value: 'armed attack', label: 'Armed Attack', shortLabel: 'Armed attack', icon: 'shield-outline', hint: 'Weapons or violent threat' },
  { value: 'livestock theft', label: 'Livestock Theft', shortLabel: 'Livestock theft', icon: 'paw-outline', hint: 'Stolen animals or rustling' },
  { value: 'suspicious activity', label: 'Suspicious Activity', shortLabel: 'Suspicious activity', icon: 'eye-outline', hint: 'Unusual or unsafe behaviour' },
  { value: 'missing person', label: 'Missing Person', shortLabel: 'Missing person', icon: 'person-outline', hint: 'Someone cannot be found' },
  { value: 'medical emergency', label: 'Medical Emergency', shortLabel: 'Medical emergency', icon: 'medkit-outline', hint: 'Injury or urgent illness' },
  { value: 'community threat', label: 'Community Threat', shortLabel: 'Community threat', icon: 'people-outline', hint: 'Risk affecting the community' },
  { value: 'other', label: 'Other', shortLabel: 'Other', icon: 'ellipsis-horizontal-circle-outline', hint: 'Anything else to report' },
];

export function getCategoryIcon(type: IncidentType | string): keyof typeof Ionicons.glyphMap {
  return INCIDENT_CATEGORIES.find((category) => category.value === type)?.icon ?? 'ellipsis-horizontal-circle-outline';
}

export function getCategoryLabel(type: IncidentType | string): string {
  return INCIDENT_CATEGORIES.find((category) => category.value === type)?.label ?? 'Other';
}

export const STATUS_LABELS: Record<IncidentStatus, string> = {
  pending: 'Pending review',
  acknowledged: 'Acknowledged',
  assigned: 'Responder assigned',
  escalated: 'Escalated',
  resolved: 'Resolved',
};

export const PRIORITY_LABELS: Record<IncidentPriority, string> = {
  low: 'Low priority',
  normal: 'Normal priority',
  high: 'High priority',
  critical: 'Critical priority',
};

export function getStatusLabel(status: IncidentStatus): string {
  return STATUS_LABELS[status] ?? status;
}
